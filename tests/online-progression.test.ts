import { grantCard } from '../server/loot';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dungeons } from '../assets/scripts/online/arena';
import {
  canEnter, currencies, editProfile, extensions, fighter, grantVictory, newProfile, outfits, petStats,
  stats, upgradeProfile, walletSnapshot, weaponForm, weapons, type Profile, type ProfileAction,
} from '../assets/scripts/online/progression';

function rejected(profile: Profile, action: unknown) {
  const before = structuredClone(profile);
  assert.throws(() => editProfile(profile, action as ProfileAction), /[\u4e00-\u9fff]/);
  assert.deepEqual(profile, before);
}

test('首通、升级、一次强化和换装在重载后保留，战局沿用开局资料', () => {
  const player = newProfile('苔苔','female');
  editProfile(player, {type:'equip', kind:'weapon', id:'01'});
  player.xp=30; player.pollen=60; player.sand=5;
  const before = fighter(player, 'a');
  assert.equal(stats(player).power, 2153);
  assert.equal(before.damage, 114);
  assert.match(grantVictory(player, 'first-seed', 6, 2), /首通/);
  assert.equal(player.level, 2);
  editProfile(player, { type: 'enhance', id: '01' });
  const equipped = stats(player);
  assert.equal(equipped.power, 2391);
  assert.equal(equipped.shot, 128);
  const balance = player.pollen;
  editProfile(player, { type: 'buy', kind: 'outfit', id: '02' });
  assert.equal(player.pollen, balance - outfits[1]!.price);
  assert.equal(player.outfit, '01');
  editProfile(player, { type: 'equip', kind: 'outfit', id: '02' });
  const restored = upgradeProfile(JSON.parse(JSON.stringify(player)));
  assert.deepEqual(restored, player);
  assert.deepEqual(stats(restored),stats(player));
  assert.equal(stats(restored).attack,equipped.attack+20);
  assert.equal(stats(restored).armor,100);
  assert.equal(fighter(restored, 'a').outfit, '02');
  assert.equal(before.outfit, '01');
  assert.equal(before.damage, 114);
});

test('购买与图鉴合并结算，余额不足、重复激活或伪造命令均不改变存档', () => {
  const player = newProfile('试衣镜');
  editProfile(player, {type:'equip', kind:'weapon', id:'01'});
  const purchase = { type: 'buy', kind: 'weapon', id: '04', activate: true } as const;
  player.gold = 349;
  rejected(player, purchase);
  player.gold = 350;
  editProfile(player, purchase);
  assert.equal(player.gold, 0);
  assert.equal(player.weapon, '01');
  assert.equal(stats(player).damage, 111);
  editProfile(player, { type: 'equip', kind: 'weapon', id: '04' });
  assert.equal(stats(player).damage, 121);
  player.gold = 500;
  rejected(player, purchase);
  rejected(player, { type: 'activate', kind: 'weapon', id: '04' });
  rejected(player, { type: 'equip', kind: 'weapon', id: '05' });
  rejected(player, { type: 'advance', id: '04' });
  rejected(player, { type: 'buy', kind: 'weapon', id: '__proto__' });
  rejected(player, { type: 'enhance', kind: 'pet', id: '02' });
  rejected(player, { type: 'buy', kind: 'weapon', id: '05', price: 0 });
  rejected(player, { type: 'buy', kind: 'constructor', id: '01' });
  rejected(player, { type: 'equip', kind: 'outfit', id: '' });
  rejected(player, { type: 'star', id: 1 });
  rejected(player, null);
  for (const [kind, entry] of Object.entries(extensions)) {
    assert.equal(entry.enabled, kind === 'pvp' || kind === 'vip');
    rejected(player, { type: 'buy', kind, id: '01' });
  }
});

test('商城按商品配置币种，独立激活与合购同价，流水快照不随余额变动', t => {
  const player = newProfile('商旅');
  assert.deepEqual(walletSnapshot(player),{gold:10000,pollen:0,diamonds:0,sand:0,stones:0});
  player.stones=60;
  const initial = walletSnapshot(player);
  assert.deepEqual(Object.keys(initial), Object.keys(currencies));
  const id = 'test-catalog-entry';
  weapons.push({ ...weapons[0]!, id, currency: 'stones', price: 50, activation: 10 });
  t.after(() => { weapons.pop(); });
  const purchase = { type: 'buy', kind: 'weapon', id } as const;
  rejected(player, { ...purchase, currency: 'gold' });
  editProfile(player, purchase);
  assert.equal(player.stones, 10);
  editProfile(player, { type: 'activate', kind: 'weapon', id });
  assert.equal(initial.stones, 60);
  assert.deepEqual(walletSnapshot(player), { ...initial, stones: 0 });
  const bundled = newProfile('商旅');
  bundled.stones = 59;
  rejected(bundled, { ...purchase, activate: true });
  bundled.stones = 60;
  editProfile(bundled, { ...purchase, activate: true });
  assert.deepEqual(upgradeProfile(bundled), player);
});

test('每把武器都有七个演出阶段，+12 达到基础伤害的 314%，进阶继续成长', () => {
  for (const weapon of weapons) {
    const player = newProfile('工匠');
    const id = weapon.id;
    if(weapon.dropOnly||weapon.quality==='传说') {
      rejected(player,{type:'buy',kind:'weapon',id});
      grantCard(player,{key:'weapon/'+id,count:1,weight:1});
    }
    if (!player.weapons[id]) editProfile(player, { type: 'buy', kind: 'weapon', id });
    editProfile(player, { type: 'equip', kind: 'weapon', id });
    const gear = player.weapons[id]!;
    player.gold = 7800;
    player.sand = 3536;
    const expected = [0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3];
    for (const [level, form] of expected.entries()) {
      if (level) editProfile(player, { type: 'enhance', id });
      assert.equal(weaponForm(gear), form);
      assert.equal(fighter(player, 'a').weaponLevel, level);
      assert.equal(stats(player).damage, Math.round(weapon.damage * 3.14 ** (level/12)));
    }
    assert.equal(player.gold, 0);
    assert.equal(player.sand, 0);
    rejected(player, { type: 'enhance', id });
    const statsBefore = stats(player);
    player.stones = 1800;
    for (const [index, count] of [300, 500, 1000].entries()) {
      const remaining = player.stones - count;
      editProfile(player, { type: 'advance', id, count }, size=>size-1);
      assert.equal(player.stones, remaining);
      assert.equal(fighter(player, 'a').form, 4 + index);
      assert.equal(stats(player).damage,Math.round(weapon.damage*3.14*(1+.06*(index+1))));
      assert(stats(player).power>statsBefore.power);
    }
    rejected(player, { type: 'advance', id });
  }
});

test('副手可独立强化与卸下，激活效果常驻，缺少材料时不扣金币', () => {
  const player = newProfile('守护者');
  editProfile(player, {type:'equip', kind:'weapon', id:'01'});
  const id = '02';
  editProfile(player, { type: 'buy', kind: 'offhand', id });
  editProfile(player, { type: 'activate', kind: 'offhand', id });
  editProfile(player, { type: 'equip', kind: 'offhand', id });
  const action = { type: 'enhance', kind: 'offhand', id } as const;
  player.sand = 1;
  rejected(player, action);
  player.sand = 65;
  for (let level = 0; level <= 10; level++) {
    if (level) editProfile(player, action);
    assert.equal(fighter(player, 'a').uses, level < 5 ? 1 : level < 10 ? 2 : 3);
  }
  rejected(player, action);
  editProfile(player, { type: 'equip', kind: 'offhand', id: '' });
  assert.equal(fighter(player, 'a').uses, 0);
  assert.equal(stats(player).defense, 5);
  assert.equal(player.weapons['01']!.level, 0);
});

test('伙伴碎片翻卡升级，通关不直接升伙伴，图鉴按已激活最高星结算', () => {
  const player = newProfile('驯养师');
  const id = '01';
  rejected(player, { type: 'buy', kind: 'pet', id });
  player.pets[id]={level:1,stars:1,xp:0,active:0};
  player.level=5;
  grantVictory(player, 'first-seed', 4, 2);
  const shards = player.shards[id]!;
  grantVictory(player, 'mushroom-crossing', 6, 2);
  assert.equal(player.shards[id], shards);
  assert.equal(player.pets[id]!.xp, 0);
  editProfile(player, { type: 'equip', kind: 'pet', id });
  for (let i = 0; i < 4; i++) grantVictory(player, 'first-seed', 3, 2);
  assert.equal(player.pets[id]!.xp,0);
  grantCard(player,{key:'shard/01',count:4,weight:1});
  assert.deepEqual(player.pets[id],{level:2,xp:50,stars:1,active:0});
  grantCard(player,{key:'shard/01',count:1,weight:1});
  assert.deepEqual(player.pets[id],{level:3,xp:15,stars:1,active:0});
  assert.deepEqual(petStats(id, player.pets[id]!), { hp: 30, attack: 6, defense: 10, agility: 4, luck: 4 });
  const hp = stats(player).hp;
  editProfile(player, { type: 'activate', kind: 'pet', id });
  assert.equal(stats(player).hp, hp + 2);
  editProfile(player, { type: 'equip', kind: 'pet', id: '' });
  assert.equal(stats(player).hp, hp + 2 - 6);
  player.shards[id] = 50;
  const gold = player.gold;
  for (let i = 0; i < 4; i++) editProfile(player, { type: 'star', id });
  assert.equal(player.gold, gold - 1000);
  assert.equal(player.shards[id], 0);
  assert.equal(player.pets[id]!.active, 1);
  editProfile(player, { type: 'activate', kind: 'pet', id });
  assert.equal(stats(player).hp, hp + 10 - 6);
  rejected(player, { type: 'star', id });
  rejected(player, { type: 'activate', kind: 'pet', id });
});

test('两条路线汇合后开放最终副本，独立刷新成绩，重玩只给常规资源', () => {
  const player = newProfile('探险家');
  const start = structuredClone(player);
  assert.equal(canEnter(player, 'missing'), false);
  assert.throws(() => grantVictory(player, 'dew-gallery', 10, 3));
  assert.throws(() => grantVictory(player, 'first-seed', 0, 3));
  assert.throws(() => grantVictory(player, 'first-seed', 2, 4));
  assert.deepEqual(player, start);
  for (const dungeon of dungeons) {
    if (dungeon.id === 'sky-harbor') assert(!canEnter(player, 'dew-gallery'));
    player.level=dungeon.level; player.xp=0;
    assert(canEnter(player, dungeon.id));
    grantVictory(player, dungeon.id, 6, 2);
  }
  assert.equal(player.level,68);
  assert.equal(player.xp,314440);
  assert.deepEqual(player.pets,start.pets);
  assert.deepEqual(player.offhands,start.offhands);
  grantVictory(player, 'star-tide-court', 8, 3);
  grantVictory(player, 'star-tide-court', 5, 1);
  assert.deepEqual(player.cleared['star-tide-court'], { bestRounds: 5, stars: 3 });
  assert.equal(player.pollen, start.pollen);
  assert.equal(player.stones, start.stones);
  assert.equal(player.gold, start.gold + dungeons.reduce((sum,d)=>sum+120+10*(d.level-1),0)+290);
  assert.equal(player.sand, start.sand);
  player.gold = Number.MAX_SAFE_INTEGER;
  const before = structuredClone(player);
  assert.throws(() => grantVictory(player, 'first-seed', 4, 3));
  assert.deepEqual(player, before);
});

test('兼容旧角色档与旧进度，保留扩展字段，拒绝损坏或未来版本存档', () => {
  const old = {
    version: 1, pollen: 0, cleared: { 'first-seed': { stars: 3, bestRounds: 4 } },
    settings: { reducedMotion: true }, loadout: { clothes: 'sky-captain', weapon: 'sun-bomber' },
  };
  const migrated = upgradeProfile(old);
  assert.equal(migrated.weapon, '02');
  assert.equal(migrated.outfit, '03');
  assert.equal(migrated.pollen, 0);
  assert.deepEqual(Reflect.get(migrated, 'settings'), old.settings);
  assert.deepEqual(upgradeProfile(migrated), migrated);
  assert.equal(upgradeProfile({ name: '玩家', gold: 0 }).gold, 0);
  const partial = upgradeProfile({ version: 1, name: '试炼', weapons: { '01': { level: 5 } } });
  assert.deepEqual(partial.weapons['01'], { level: 5, tier: 0, active: false, bound:true });
  for (const value of [null, {}, [], { version: 1 }, { ...migrated, version: 999 },
    { ...migrated, gold: -1 }, { ...migrated, pollen: NaN }, { ...migrated, gold: null },
    { ...migrated, weapons: { '01': { tier: 1, active: true, level: 4 } } },
    { ...migrated, weapon: '04' }, { ...migrated, cleared: { x: { stars: 4, bestRounds: 1 } } },
  ]) assert.throws(() => upgradeProfile(value));
});
