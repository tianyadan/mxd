import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, aim, comboCost, createArena, nextActor, type Fighter } from '../assets/scripts/online/arena';
import {
  actionDelay,
  critRate,
  maxStamina,
  meanHit,
  multiplier,
  poisonTick,
  rating,
  stolen,
  waveMultiplier,
} from '../assets/scripts/online/combat';
import { editProfile, fighter, newProfile, stats, upgradeProfile } from '../assets/scripts/online/progression';

const hero: Fighter = { id: 'a', name: '苔苔', weapon: '01', pet: '', outfit: '01', form: 0, hp: 160, damage: 36 };
const ally = { ...hero, id: 'b', name: '花花' };
const nine = { extra: 2, fork: true, boost: 50 } as const;

test('体力门槛和行动延迟分开计算，快手可连动，爆发会把行动权让给队友', () => {
  assert.deepEqual([0, 29, 30, 900, 1949, 1950, 2074].map(maxStamina), [240, 240, 241, 270, 304, 305, 309]);
  assert.equal(comboCost(nine), 305);
  assert.equal(actionDelay({ agility: 2074, attack: 50 }, nine), 2490);
  const p = { ...hero, agility: 2074 };
  const a = createArena('twilight-warden', 2, [p]);
  assert.equal(nextActor(a), '自己');
  assert.equal(nextActor(a, nine), '敌方');
  act(a, 'a', { type: 'skip' });
  assert.deepEqual([a.turn, a.round, a.clock, a.players[0]!.hp], [2, 1, 840, 160]);
  act(a, 'a', { type: 'skip' });
  assert.equal(a.round, 2);
  const b = createArena('twilight-warden', 2, [p, ally]);
  act(b, 'a', { type: 'shoot', ...aim(b, 'boss')!, combo: nine });
  assert.equal(b.active, 'b');
  act(b, 'b', { type: 'skip' });
  assert.equal(b.active, 'b');
  assert.equal(b.round, 2);
  const resume = JSON.parse(JSON.stringify(b));
  act(b, 'b', { type: 'skip' });
  act(resume, 'b', { type: 'skip' });
  assert.deepEqual(JSON.parse(JSON.stringify(b)), resume);
  assert.equal(b.active, 'a');
  assert.equal(b.players[0]!.stamina, 309);
});

test('隐身躲点名，范围照常命中，飞行消耗行动且无效落点不会扣费', () => {
  const a = createArena('twilight-warden', 2, [hero, ally]);
  const p = a.players[0]!;
  act(a, 'a', { type: 'hide' });
  assert.equal(p.stamina, 190);
  assert.throws(() => act(a, 'a', { type: 'hide' }));
  for (const x of [-1, NaN, 320.1, 930, p.x]) assert.throws(() => act(a, 'a', { type: 'fly', x }));
  assert.equal(p.stamina, 190);
  act(a, 'a', { type: 'fly', x: 400 });
  assert.deepEqual([p.x, p.stamina, p.readyAt], [400, 40, 2000]);
  act(a, 'b', { type: 'skip' });
  assert.equal(p.hp, 160);
  assert.ok(a.events.some((e) => e.text?.includes('隐身躲避')));
  act(a, 'b', { type: 'skip' });
  assert.equal(p.hidden, false);
  assert.throws(() => act(a, 'a', { type: 'fly', x: 360 }), /冷却/);
  const b = createArena('first-seed', 1, [hero]);
  act(b, 'a', { type: 'hide' });
  act(b, 'a', { type: 'skip' });
  assert.equal(b.players[0]!.hp, 152);
});

test('破防破甲各自封顶，三叉同波不会叠加削甲，抗性与吸血有边界', () => {
  const guard = { defense: 20, armor: 130 };
  assert.ok(multiplier({ pierce: 20 }, guard) < 1);
  assert.ok(multiplier({ shred: 130 }, guard) < 1);
  assert.equal(multiplier({ pierce: 900, shred: 900 }, guard), 1);
  assert.ok(waveMultiplier({}, guard, 1) > waveMultiplier({}, guard, 0));
  assert.equal(waveMultiplier({}, guard, 2), 100 / 120);
  assert.equal(critRate({ crit: 200 }, { resist: 210 }), 0);
  assert.equal(critRate({ crit: 9999 }, {}), 0.6);
  assert.ok(meanHit({ crit: 500, surge: 200 }, {}, 100) > meanHit({ crit: 500 }, {}, 100));
  assert.equal(stolen({ drain: 999 }, { suppress: 50 }, 100), 6);
  assert.ok(poisonTick({ venom: 100 }, { antidote: 300 }) < poisonTick({ venom: 100 }, {}));
  const sheet = { hp: 160, shot: 36 };
  for (const bonus of [
    { drain: 60 },
    { resist: 80 },
    { pierce: 8 },
    { shred: 50 },
    { antidote: 150 },
    { crit: 100 },
    { venom: 42 },
    { speed: 50 },
  ]) {
    assert.ok(rating({ ...sheet, ...bonus }) > rating(sheet), JSON.stringify(bonus));
  }
});

test('九弹吸血只计实扣，锁血不挂毒，触线毒伤不跳过反击', () => {
  const p = { ...hero, agility: 2074, venom: 100, drain: 120 };
  const a = createArena('twilight-warden', 2, [p, ally]);
  a.players[0]!.hp = 80;
  a.targets[0]!.hp = Math.round(a.targets[0]!.maxHp / 2) + 10;
  act(a, 'a', { type: 'shoot', ...aim(a, 'boss')!, combo: nine });
  assert.equal(a.lastShot!.damage, 10);
  assert.equal(a.players[0]!.hp, 81);
  assert.equal(a.targets[0]!.poison, undefined);
  assert.equal(a.phase, 2);
  const b = createArena('twilight-warden', 2, [{ ...p, agility: 0 }]);
  b.targets[0]!.hp = 175;
  act(b, 'a', { type: 'shoot', ...aim(b, 'boss')! });
  assert.equal(b.phase, 2);
  assert.equal(b.targets[0]!.hp, 144);
  assert.equal(b.targets[0]!.poison, undefined);
  assert.equal(b.events.filter((e) => e.source === 'poison' && e.amount === 3).length, 1);
  assert.equal(b.events.filter((e) => e.kind === 'phase').length, 1);
});

test('同名装备单独强化，主手换回时恢复进阶，图鉴不重复计入', () => {
  const p = newProfile('试装');
  editProfile(p, { type: 'use', id: 'gift' });
  editProfile(p, { type: 'craft', id: 'ruby' });
  editProfile(p, { type: 'wear', slot: 'ring1', id: 'ruby' });
  editProfile(p, { type: 'wear', slot: 'ring2', id: 'ruby-2' });
  assert.equal(stats(p).crit, 145);
  assert.equal(stats(p).attack, 4);
  assert.equal(stats(p).drain, 53);
  editProfile(p, { type: 'temper', id: 'ruby-2' });
  assert.equal(p.pack.instances.ruby!.level, 0);
  assert.equal(stats(p).drain, 58);
  assert.throws(() => editProfile(p, { type: 'temper', id: 'constructor' }));
  for (const kind of ['weapon', 'offhand'] as const) {
    if (kind === 'offhand') editProfile(p, { type: 'buy', kind, id: '01' });
    const id = '01';
    const gear = kind === 'weapon' ? p.weapons[id]! : p.offhands[id]!;
    gear.level = kind === 'weapon' ? 12 : 8;
    gear.active = true;
    if (kind === 'weapon') p.weapons[id]!.tier = 3;
    p.pack.fragments.metal = 20;
    editProfile(p, { type: 'duplicate', kind, id });
    assert.throws(() => editProfile(p, { type: 'duplicate', kind, id }));
    assert.equal(p.pack.fragments.metal, 10);
    const before = fighter(p, 'a');
    editProfile(p, { type: 'swapGear', kind, id });
    assert.equal(gear.level, 0);
    assert.equal(gear.active, true);
    assert.equal(fighter(p, 'a').hp, before.hp);
    editProfile(p, { type: 'enhance', kind, id });
    editProfile(p, { type: 'swapGear', kind, id });
    assert.equal(gear.level, kind === 'weapon' ? 12 : 8);
    assert.equal(gear.spare!.level, 1);
    assert.equal(p.weapons[id]!.tier, 3);
  }
  assert.deepEqual(upgradeProfile(structuredClone(p)), p);
  const bad = structuredClone(p);
  bad.pack.instances.ruby!.lines[0]![1] = 90000;
  assert.throws(() => upgradeProfile(bad));
  const broken = structuredClone(p);
  broken.weapons['01']!.spare!.tier = 3;
  assert.throws(() => upgradeProfile(broken));
});
