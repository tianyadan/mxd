import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { botFighter, pickBot, saveBot, adminBots } from '../server/bots';
import { social } from '../server/relations';
import { patchItem } from '../server/catalog';
import { canWearLook, genderForSet } from '../assets/scripts/online/look';
import { fighter, newProfile } from '../assets/scripts/online/progression';
import { weapons } from '../assets/scripts/online/progression-data';
import { gameServer } from '../server/http';
import { Store } from '../server/store';
import { highlandBots } from '../server/bots-schema';

test('新服预置可参战的机器人，不创建任何玩家账号', () => {
  const store = new Store(':memory:');
  try {
    const { bots, count } = adminBots(store);
    assert.ok(count >= 7 && count === bots.length);
    for (const bot of bots) {
      assert.equal(genderForSet(bot.outfit), bot.gender);
      assert.ok(weapons.some(w => w.id === bot.weapon));
    }
    assert.equal(store.db.prepare('SELECT count(*) AS n FROM users').get()!.n, 0);
  } finally { store.close(); }
});

test('只有原封不动的默认名单扩充，旧服禁用、改名和自定义数量均保留', t => {
  const store = new Store(':memory:');
  t.after(()=>store.close());
  const db=store.db;
  db.exec("DELETE FROM pvp_bots WHERE id>'bot:04'");
  const original=adminBots(store).bots;
  assert.equal(original.length,4);
  for(const change of ["UPDATE pvp_bots SET enabled=0", "UPDATE pvp_bots SET name='海盐' WHERE id='bot:01'",
    "DELETE FROM pvp_bots WHERE id='bot:04'"]) {
    db.exec('SAVEPOINT custom');
    db.exec(change);
    const config=adminBots(store).bots;
    db.exec(highlandBots);
    assert.deepEqual(adminBots(store).bots,config);
    db.exec('ROLLBACK TO custom; RELEASE custom');
  }
  db.exec(highlandBots);
  db.exec(highlandBots);
  assert.equal(adminBots(store).count,8);
});

test('管理接口读写均校验密钥，普通玩家不能关闭机器人', async t => {
  const secret = 'bots-test-key-only-for-local-tests';
  const old = process.env.MOSS_ADMIN_KEY;
  process.env.MOSS_ADMIN_KEY = secret;
  const root = mkdtempSync(join(tmpdir(), 'bot-api-'));
  const { server, stop } = gameServer(':memory:', root);
  t.after(async () => {
    if (old === undefined) delete process.env.MOSS_ADMIN_KEY;
    else process.env.MOSS_ADMIN_KEY = old;
    const closed = once(server, 'close');
    stop();
    await closed;
    rmSync(root, { recursive: true, force: true });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const request = (key: string, payload?: object) => fetch(`http://127.0.0.1:${address.port}/api/admin/bots`, {
    method: payload ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const disable = { type: 'count', count: 0 };
  assert.equal((await request('invalid')).status, 403);
  assert.equal((await request('invalid', disable)).status, 403);
  assert.ok((await (await request(secret)).json()).count > 0);
  assert.equal((await request(secret, { type: 'count', count: -1 })).status, 400);
  assert.equal((await (await request(secret, disable)).json()).count, 0);
  assert.equal((await (await request(secret)).json()).count, 0);
});

test('调小再调大启用数保留配置，停用和占用中的机器人都不会被匹配，重启不恢复默认数', t => {
  const root = mkdtempSync(join(tmpdir(), 'bot-count-'));
  const db = join(root, 'bots.sqlite');
  let store = new Store(db);
  t.after(() => { store.close(); rmSync(root, { recursive: true, force: true }); });
  const all = adminBots(store);
  const first = pickBot(store, new Set(), () => 0)!;
  const last = pickBot(store, new Set(), () => .999)!;
  assert.notEqual(first.id, last.id);
  saveBot(store, { type: 'toggle', id: first.id, enabled: false });
  const busy = new Set(all.bots.filter(b => b.id !== first.id).map(b => b.id));
  assert.equal(pickBot(store, busy), undefined);
  busy.delete(last.id);
  assert.equal(pickBot(store, busy)?.id, last.id);
  saveBot(store, { type: 'count', count: 0 });
  store.close();
  store = new Store(db);
  assert.equal(pickBot(store), undefined);
  assert.equal(adminBots(store).count, 0);
  saveBot(store, { type: 'count', count: all.count });
  assert.deepEqual(adminBots(store).bots, all.bots);
  saveBot(store, { type: 'count', count: all.count + 7 });
  assert.equal(adminBots(store).count, all.count + 7);
  assert.equal(adminBots(store).bots.length, all.bots.length + 7);
});

test('批量随机生成仅使用现有男女装和武器，满足等级要求且不重名，超过容量整批回滚', t => {
  const store = new Store(':memory:');
  t.after(() => store.close());
  const { max, bots } = adminBots(store);
  saveBot(store, { type: 'random', count: max - bots.length });
  const { bots: roster, maxLevel, equipment } = adminBots(store);
  const generated = roster.filter(b => !bots.some(old => old.id === b.id));
  assert.equal(roster.length, max);
  assert.equal(new Set(roster.map(b => b.name)).size, max);
  assert.deepEqual(new Set(generated.map(b => b.gender)), new Set(['male', 'female']));
  for (const b of generated) {
    const gear=equipment[b.id]!;
    assert.equal(gear.length,2);
    assert.equal(genderForSet(b.outfit), b.gender);
    assert.ok(weapons.some(w => w.id === b.weapon));
    assert.ok(Number.isInteger(b.level) && b.level >= 1 && b.level <= maxLevel);
  }
  assert.throws(() => saveBot(store, { type: 'random', count: 2 }));
  assert.deepEqual(adminBots(store).bots, roster);
});

test('管理员可添加、编辑和移除机器人，配置的装扮、武器及目录特效真正用于对战', t => {
  const store = new Store(':memory:');
  t.after(() => store.close());
  saveBot(store, { type: 'count', count: 0 });
  const input = { name: '雾里看花', gender: 'male', outfit: '29', weapon: '02', level: 35, enabled: true };
  saveBot(store, { type: 'save', bot: input });
  const { id } = pickBot(store)!;
  const updated = { ...input, id, level: 70, gender: 'female', outfit: '31', weapon: '10' };
  saveBot(store, { type: 'save', bot: updated });
  patchItem(store, 'weapon:10', 0, { name: '彩蛋', weapon: { base: [1, 1, 1, 1], damage: 122, effect: '07' } });
  const data = adminBots(store);
  assert.deepEqual(data.bots.find(b => b.id === id), updated);
  assert.equal(data.weapons.find(w => w.id === '10')?.name, '彩蛋');
  assert.equal(data.outfits.find(o => o.id === '31')?.gender, 'female');
  const opponent = botFighter(pickBot(store)!, fighter(newProfile('遇到的玩家'), 'p'));
  assert.equal(opponent.id, id);
  assert.equal(opponent.look?.hat, '31');
  assert.ok(canWearLook(opponent.look!, 'female'));
  assert.equal(opponent.weapon, '10');
  assert.equal(opponent.effect, '07');
  saveBot(store, { type: 'remove', id });
  assert.equal(pickBot(store), undefined);
  assert.ok(!adminBots(store).bots.some(b => b.id === id));
});

for (const [weapon,name] of [['11','祥云火炬'],['12','虹糖泡泡'],['17','星河飞帚']] as const)
test(name+'可用于机器人和定制特效，但不能通过商品编辑改成在售', t => {
  const store = new Store(':memory:');
  t.after(() => store.close());
  const data = adminBots(store);
  assert.deepEqual(data.weapons.find(w => w.id === weapon), { id: weapon, name, art: 'weapon/'+weapon+'-01' });
  assert.throws(() => patchItem(store, 'weapon:'+weapon, 0, { listed: true, price: 2000 }), /不支持上架/);
  saveBot(store, { type: 'count', count: 0 });
  const bot = { ...data.bots[0]!, enabled: true, weapon };
  saveBot(store, { type: 'save', bot });
  const player = fighter(newProfile('炬光'), 'p');
  assert.equal(botFighter(pickBot(store)!, player).weapon, weapon);
  patchItem(store, 'weapon:01', 0, { weapon: { damage: 120, base: [1, 2, 3, 4], effect: weapon } });
  saveBot(store, { type: 'save', bot: { ...bot, weapon: '01' } });
  const opponent = botFighter(pickBot(store)!, player);
  assert.equal(opponent.weapon, '01');
  assert.equal(opponent.effect, weapon);
});

test('拒绝越界数量、异常等级、不存在的武器、异性装扮、冒名编辑和重复名，不更改原阵容', t => {
  const store = new Store(':memory:');
  t.after(() => store.close());
  const initial = adminBots(store);
  const bot = initial.bots[0]!;
  for (const count of [-1, 1.5, null, '1', initial.max + 1]) {
    assert.throws(() => saveBot(store, { type: 'count', count }));
    assert.throws(() => saveBot(store, { type: 'random', count }));
  }
  for (const bad of [
    { level: 0 }, { level: initial.maxLevel + 1 }, { level: '20' }, { level: 10.1 },
    { weapon: '999' }, { gender: 'other' }, { outfit: '999' }, { gender: 'male', outfit: '31' },
    { name: '<bad>' }, { name: initial.bots[1]!.name }, { id: 'p' }, { enabled: 1 }, { hp: 999 },
  ]) assert.throws(() => saveBot(store, { type: 'save', bot: { ...bot, ...bad } }));
  assert.throws(() => saveBot(store, { type: 'toggle', id: bot.id, enabled: 'false' }));
  assert.throws(() => saveBot(store, { type: 'remove', id: 'unknown' }));
  assert.deepEqual(adminBots(store), initial);
});

test('按本场玩家的属性随机提高或降低战力，不复制玩家资料', t => {
  const store = new Store(':memory:');
  t.after(() => store.close());
  const bot = pickBot(store)!;
  const player = { ...fighter(newProfile('小溪流', 'male'), 'player'), armor: 90, agility: 400, crit: 130 };
  const before = structuredClone(player);
  const weaker = botFighter(bot, player, () => 0);
  const stronger = botFighter(bot, player, () => .99);
  for (const stat of ['hp', 'damage', 'armor', 'agility', 'crit'] as const) {
    assert.ok(weaker[stat]! > 0 && weaker[stat]! < player[stat]);
    assert.ok(stronger[stat]! > player[stat]);
  }
  const veteran = botFighter(bot, { ...player, hp: 1200, damage: 890 }, () => 0);
  assert.ok(veteran.hp > stronger.hp && veteran.damage > stronger.damage);
  assert.deepEqual(player, before);
  assert.equal(weaker.display, undefined);
  assert.equal(weaker.name, bot.name);
});

test('真人不能搜索、查看或加新生成的机器人为好友', async t => {
  const store = new Store(':memory:');
  t.after(() => store.close());
  const id = store.authenticate(await store.register('小溪流', 'moss-light', 'male'));
  saveBot(store, { type: 'count', count: 0 });
  saveBot(store, { type: 'random', count: 1 });
  const bot = pickBot(store)!;
  assert.deepEqual(social(store, id, { action: 'search', query: bot.name }, '', false).search, []);
  for (const action of ['inspect', 'request']) {
    assert.throws(() => social(store, id, { action, target: bot.id }, '', false), { status: 404 });
  }
  assert.deepEqual(social(store, id, {}, '', false).outgoing, []);
});

test('管理页保存时拒绝覆盖其他管理员已提交的新配置', () => {
  const store = new Store(':memory:');
  try {
    const { bots, revision } = adminBots(store);
    const id = bots[0]!.id;
    saveBot(store, { type: 'toggle', id, enabled: false, revision });
    assert.throws(() => saveBot(store, { type: 'remove', id, revision }), /刷新/);
    assert.equal(adminBots(store).bots.find(b => b.id === id)?.enabled, false);
  } finally { store.close(); }
});
