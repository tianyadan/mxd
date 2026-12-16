import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Tune } from '../assets/scripts/online/market';
import { fighter, newProfile, stats, weapons } from '../assets/scripts/online/progression';
import { CONTENT_VERSION, type Command } from '../assets/scripts/online/protocol';
import { botFighter, pickBot } from '../server/bots';
import { Camp } from '../server/camp';
import { catalogFor, patchItem } from '../server/catalog';
import { dashboard, manage } from '../server/post';
import { Store } from '../server/store';

test('全武器默认两星，旧模板保留伤害和特效，旧版编辑不会覆盖已设置的深度', t => {
  const root = mkdtempSync(join(tmpdir(), 'crater-admin-'));
  const file = join(root, 'catalog.sqlite');
  let store = new Store(file);
  t.after(() => { store.close(); rmSync(root, {recursive:true, force:true}); });
  const key = 'weapon:01';
  const weapon:Tune = { damage:148, base:[9, 1, 2, 3], effect:'07' };
  store.db.prepare('INSERT INTO market_edits(code,patch,created) VALUES(?,?,?)')
    .run(key, JSON.stringify({weapon}), Date.now());
  const templates = dashboard(store).items.filter(item => item.weapon);
  assert.equal(templates.length, weapons.length);
  for (const item of templates) {
    assert.equal(item.weapon!.craterStars, 2, item.key);
    assert.equal(item.craterShape, item.key === 'weapon:18' ? 'square' : 'round', item.key);
  }
  const current = () => catalogFor(store).keyed.get(key)!.weapon!;
  assert.deepEqual(current(), {...weapon, craterStars:2});
  patchItem(store, key, 1, {weapon:{...weapon, craterStars:5}});
  patchItem(store, key, 2, {weapon:{...weapon, damage:180}});
  store.close();
  store = new Store(file);
  assert.deepEqual(current(), {...weapon, damage:180, craterStars:5});
  const p = {...newProfile('旧模板'), weapon:'01', tuning:catalogFor(store).tuning};
  assert.equal(fighter(p, 'p').craterStars, 5);
  assert.equal(stats(p).damage, 180);
});

test('管理台接受一至五星整数，拒绝其他值、非武器和伪造形状，失败不写版本', t => {
  const store = new Store(':memory:');
  t.after(() => store.close());
  const camp = new Camp(store);
  const key = 'weapon:16';
  const weapon = catalogFor(store).keyed.get(key)!.weapon!;
  const update = (revision:number, craterStars:number) =>
    manage(store, camp, {type:'item', key, revision, patch:{weapon:{...weapon, craterStars}}});
  for (const bad of [0, 6, 1.5, '2', false, null, NaN]) assert.throws(() => update(0, bad as number), /破坏深度/);
  assert.throws(() => patchItem(store, 'potion:1', 0, {weapon:{...weapon, craterStars:1}}), /武器/);
  const forged = {...weapon, craterShape:'square'};
  assert.throws(() => patchItem(store, key, 0, {weapon:forged}), /武器/);
  for (let stars = 1; stars <= 5; stars++) {
    update(stars - 1, stars);
    assert.equal(catalogFor(store).keyed.get(key)!.weapon!.craterStars, stars);
  }
  assert.throws(() => update(4, 2), /更新/);
  assert.equal(catalogFor(store).data.revision, 5);
  assert.equal(catalogFor(store).keyed.get('weapon:01')!.weapon!.craterStars, 2);
});

test('玩家定制武器和教练按开战时的武器编号取星级，改模板不影响已开局的战斗', async t => {
  const store = new Store(':memory:');
  t.after(() => store.close());
  const camp = new Camp(store);
  const id = store.authenticate(await store.register('星落', '123456', 'female'));
  const profile = store.profile(id);
  assert.equal(fighter(profile, id).craterStars, 2);
  const custom:Tune = {damage:201, base:[7, 6, 5, 4], effect:'01'};
  const forged = {...custom, craterStars:4};
  assert.throws(() => manage(store, camp, {type:'mail', id, subject:'试装', body:'',
    nonce:randomUUID().replace(/-/g,''), attachments:[{key:'weapon:16', count:1, bound:false, custom:forged}]}), /定制属性/);
  profile.weapons['16']!.custom = custom;
  store.save(id, profile);
  function send(command:Command) {
    const r = camp.state(id).room;
    return camp.execute(id, {version:CONTENT_VERSION, nonce:randomUUID(), room:r?.code ?? '',
      revision:r?.revision ?? 0, command}).room!;
  }
  const loading = send({type:'match'});
  const tune = (key:string, revision:number, craterStars:number) =>
    patchItem(store, key, revision, {weapon:{...catalogFor(store).keyed.get(key)!.weapon!, craterStars}});
  tune('weapon:16', 0, 5);
  tune('weapon:01', 1, 1);
  const player = fighter(store.profile(id), id);
  assert.equal(stats(store.profile(id)).damage, 201);
  assert.equal(player.effect, '01');
  const battle = send({type:'loaded', token:loading.token}).arena!;
  assert.deepEqual(battle.players.map(p => [p.weapon, p.craterStars]), [['16', 5], ['01', 1]]);
  tune('weapon:16', 2, 3);
  assert.equal(fighter(store.profile(id), id).craterStars, 3);
  assert.equal(camp.state(id).room!.arena!.players.find(p => p.id === id)!.craterStars, 5);
  assert.doesNotMatch(store.db.prepare('SELECT profile FROM users WHERE id=?').get(id)!.profile as string, /craterStars/);
});

test('匹配机器人只取自己武器的星级，数值缩放不会复制玩家星级', t => {
  const store = new Store(':memory:');
  t.after(() => store.close());
  const player = {...fighter(newProfile('风铃'), 'p'), craterStars:5};
  const choose = () => pickBot(store, new Set(), () => 0)!;
  const key = 'weapon:' + choose().weapon;
  assert.equal(botFighter(choose(), player).craterStars, 2);
  patchItem(store, key, 0, {weapon:{...catalogFor(store).keyed.get(key)!.weapon!, craterStars:4}});
  assert.equal(botFighter(choose(), player).craterStars, 4);
});
