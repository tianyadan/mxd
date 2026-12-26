import { classicSeed } from './classic-seed';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, aim, comboCost, createArena, nextActor, type Fighter } from '../assets/scripts/online/arena';
import {
  actionDelay,
  availableWalk,
  toolsCost,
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

test('副本隐身避开点名，范围照常命中，飞行消耗行动且非法参数不扣费', () => {
  const a = createArena('twilight-warden', 2, [hero, ally]);
  const p = a.players[0]!;
  act(a, 'a', { type: 'hide' });
  assert.equal(p.stamina, 190);
  assert.throws(() => act(a, 'a', { type: 'hide' }));
  for (const angle of [-1, NaN, 320.1, 930, p.x]) assert.throws(() => act(a, 'a', { type:'fly',angle,direction:1,power:30 }));
  assert.equal(p.stamina, 190);
  act(a, 'a', { type: 'fly', angle:45,direction:1,power:20 });
  assert.deepEqual([p.x, p.stamina, p.readyAt], [386, 40, 2000]);
  assert.equal(a.events.find(e => e.flight)?.staminaAfter, 40);
  act(a, 'b', { type: 'skip' });
  assert.equal(p.hp, 160);
  assert.ok(!a.events.some(e=>e.kind==='attack' && e.target===p.id));
  act(a, 'b', { type: 'skip' });
  assert.equal(p.hidden, true);
  assert.throws(() => act(a, 'a', { type: 'fly', angle:45,direction:1,power:20 }), /冷却/);
  const b = classicSeed([hero]);
  act(b, 'a', { type: 'hide' });
  act(b, 'a', { type: 'skip' });
  assert.equal(b.players[0]!.hp, 151);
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
  // Keep exactly three HP above the phase transition before poison ticks.
  Object.assign(b.targets[0]!,{maxHp:288,hp:175,defense:18,armor:40});
  act(b, 'a', { type: 'shoot', ...aim(b, 'boss')! });
  assert.equal(b.phase, 2);
  assert.equal(b.targets[0]!.hp, 144);
  assert.equal(b.targets[0]!.poison, undefined);
  assert.equal(b.events.filter((e) => e.source === 'poison' && e.amount === 3).length, 1);
  assert.equal(b.events.filter((e) => e.kind === 'phase').length, 1);
});

test('同名装备单独强化，武器换回时恢复进阶，图鉴不重复计入', () => {
  const p = newProfile('试装');
  p.pack.gift=1; p.sand=10;
  editProfile(p, { type: 'use', id: 'gift' });
  editProfile(p, { type: 'craft', id: 'ruby' });
  editProfile(p, { type: 'wear', slot: 'ring1', id: 'ruby' });
  editProfile(p, { type: 'wear', slot: 'ring2', id: 'ruby-2' });
  assert.equal(stats(p).crit, 145);
  assert.equal(stats(p).attack, 8);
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

test('纸飞机低飞沿墙滑落，越顶可落回，落点可与目标重叠，越墙出界不传送', () => {
  const fly = (angle: number, power: number, direction: -1 | 1, barrier = false) => {
    const a = createArena('first-seed', 1, [hero, ally]);
    const p = a.players[0]!;
    if (barrier) Object.assign(a.targets[0]!, { hp: 20, x: 392 });
    act(a, 'a', {type:'fly', angle, power, direction});
    assert.equal(p.stamina, 90);
    assert.equal(a.active, 'b');
    assert.equal(a.progress, 0);
    assert.equal(a.lastShot, null);
    const route = a.events.find(e=>e.flight)!.flight!;
    return {x:p.x, route};
  };
  const low = fly(15, 35, -1);
  assert.equal(low.route.hit, 'wall');
  assert.equal(low.x, 60);
  const slide = low.route.path.slice(low.route.wallIndex!);
  assert.ok(slide.length > 2 && slide.every((v,i)=>v.x===60 && (!i || v.y>slide[i-1]!.y)));
  assert.equal(slide.at(-1)!.y,510);
  const failed=fly(70,75,-1);
  assert.equal(failed.route.hit,'');
  assert.equal(failed.x,126);
  const occupied=fly(45,20,1,true);
  assert.equal(occupied.route.hit,'ground');
  assert.equal(occupied.x,392);
  assert.equal(fly(45,20,1).x,392);
  const high=fly(80,100,1);
  assert.ok(high.route.path.some(p=>p.y<0));
  assert.equal(high.x,1465);
});

test('近战追击到位才伤人，远程在出生点两边巡逻并继续投射', () => {
  const a = createArena('mushroom-crossing', 2, [{...hero,hp:1000}]);
  const near = a.targets.find(t=>t.behavior==='melee')!;
  const far = a.targets.find(t=>t.behavior==='ranged')!;
  const visited = new Set<number>();
  let touched = false;
  for (let i=1;i<=7;i++) {
    const before = near.x;
    act(a,'a',{type:'skip'});
    visited.add(far.x);
    assert.ok(Math.abs(far.x-far.spawnX!)<=24);
    assert.ok(near.x<=before && near.x>=a.players[0]!.x+100);
    const events=a.events.filter(e=>e.round===i);
    assert.ok(events.some(e=>e.source===far.id && e.kind==='attack'));
    const hit=events.some(e=>e.source===near.id && e.kind==='hit');
    assert.equal(hit,near.x-a.players[0]!.x<=150);
    touched ||= hit;
  }
  assert.ok(touched);
  assert.deepEqual([...visited].sort(),[618,642,666]);
});

test('第 200 回合仍可获胜，超出回合后不可继续行动', () => {
  const a = createArena('first-seed', 1, [{...hero,hp:10000}]);
  for(let i=1;i<200;i++) act(a,'a',{type:'skip'});
  assert.equal(a.status,'playing');
  assert.equal(a.round,200);
  act(a,'a',{type:'skip'});
  assert.equal(a.status,'lost');
  assert.match(a.message,/200/);
  assert.throws(()=>act(a,'a',{type:'skip'}),/结束/);
  const last = createArena('sky-harbor', 2, [hero]);
  last.roundOffset = 193;
  last.limit = 7;
  last.durability=1000;
  for(let i=0;i<6;i++) act(last,'a',{type:'skip'});
  assert.equal(last.status,'playing');
  last.targets.find(t=>t.id==='boss')!.hp=1;
  act(last,'a',{type:'shoot', ...aim(last,'boss')!});
  assert.equal(last.status,'won');
  assert.equal(last.round+last.roundOffset,200);
});

test('移动保留道具费用，取消释放余量，单人下一回合回满且演出读数不变', () => {
  const a = createArena('first-seed', 1, [hero]);
  const p = a.players[0]!;
  const combo = { extra: 2, fork: true, boost: 0 } as const;
  assert.equal(availableWalk(p, toolsCost.fly), 180);
  assert.equal(availableWalk(p, comboCost(combo)), 40);
  act(a, p.id, { type: 'move', dx: 25 });
  assert.equal(availableWalk(p, comboCost(combo)), 15);
  assert.equal(availableWalk(p), 455);
  act(a, p.id, { type: 'move', dx: -15 });
  assert.equal(availableWalk(p, comboCost(combo)), 0);
  assert.equal(availableWalk({ ...p, rooted: 1 }), 0);
  act(a, p.id, { type: 'shoot', angle: 45, power: 0, direction: -1, combo });
  assert.equal(a.events.find(e => e.kind === 'shoot')?.staminaAfter, 0);
  assert.equal(p.stamina, p.maxStamina);
  assert.equal(p.facing, -1);
});
