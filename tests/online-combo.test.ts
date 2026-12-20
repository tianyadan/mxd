import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  act, aim, comboAngles, comboCost, createArena, playbackDuration, trajectory, validateShot,
  type Arena, type Combo, type Fighter, type ShotSkill,
} from '../assets/scripts/online/arena';
import { actionDelay, addComboCard, bestBoosts } from '../assets/scripts/online/combat';

const nine: Combo = { extra: 2, fork: true, boost: 50 };
const hero: Fighter = {
  id: 'A', name: '投手', weapon: '01', hp: 160, damage: 36, agility:2074, pierce:100, shred:500, pet: '02', petStars: 4, form: 0, outfit: '01',
};
const ally: Fighter = { ...hero, id: 'B' };

function fire(a: Arena, target: string, combo?: Combo, skill: ShotSkill = 'basic') {
  const input = aim(a, target);
  assert.ok(input, '找不到目标 ' + target);
  act(a, a.active, { type: 'shoot', ...input, combo, skill });
  return a.lastShot!;
}

test('追加可重复和混用，限一次三叉，体力不足保留已选组合', () => {
  const empty: Combo = { extra: 0, fork: false, boost: 0 };
  const one = addComboCard(empty, 'plus1', 220)!;
  const two = addComboCard(one, 'plus1', 220)!;
  assert.equal(comboCost(one), 110);
  assert.equal(comboCost(two), 220);
  assert.equal(addComboCard(two, 'plus2', 329), undefined);
  const mixed = addComboCard(two, 'plus2', 330)!;
  assert.equal(comboCost(mixed), 330);
  assert.equal(comboCost(addComboCard(mixed, 'plus2', 440)), 440);
  const fork = addComboCard(mixed, 'fork', 440)!;
  assert.equal(addComboCard(fork, 'fork', 1000), undefined);
  assert.equal(comboCost(fork), 440);
  assert.equal(addComboCard(empty, 'fork', 1000, true), undefined);
});

test('一键增伤按剩余体力最大化总百分比，相同时优先高档', () => {
  // 125 点可以选 30%+20%，135 点可以选 40%+20%，同分都优先 50%。
  for (const [stamina, expected] of [
    [0, []], [49, []], [50, [10]], [55, [20]], [69, [20]], [70, [30]], [80, [40]],
    [85, [50]], [125, [50]], [135, [50, 10]], [155, [50, 30]], [165, [50, 40]],
    [170, [50, 50]], [240, [50, 50, 30]], [260, [50, 50, 50]],
  ] as const) assert.deepEqual(bestBoosts(stamina), expected, String(stamina));
  const base: Combo = { extra: 2, fork: true, boost: 0 };
  assert.equal(addComboCard(base, 'boost', 269), undefined);
  assert.deepEqual(addComboCard(base, 'boost', 290), { ...base, boost: 30 });
  const all = addComboCard(base, 'boost', 385)!;
  assert.equal(comboCost(all), 385);
  assert.deepEqual(all.boost, [50, 40]);
  assert.equal(addComboCard(all, 'boost', 385), undefined);
  // 切换必杀后退回三叉，优化整个增伤组合，只多预留差价。
  const refunded = { ...all, fork: false };
  const upgrade = addComboCard(refunded, 'boost', 385, true)!;
  assert.deepEqual(upgrade.boost, [50, 50, 50]);
  assert.equal(comboCost(upgrade) - comboCost(refunded), 90);
});

test('额外波次和增伤逐次计费、累计延迟和伤害，多次追加不能少发或少扣', () => {
  for (const [extra, count, delay] of [
    [[1, 1], 3, 1000], [[1, 2], 4, 1100], [[2, 2], 5, 1200],
  ] as const) {
    const a = createArena('twilight-warden', 2, [hero, ally]);
    const p = a.players[0]!;
    const combo = { extra, fork: false, boost: 50 };
    const shot = fire(a, 'boss', combo);
    assert.equal(p.stamina, 4);
    assert.equal(p.readyAt, 840 + delay + 400);
    assert.equal(shot.bullets.length, count);
    assert.equal(shot.damage, 140); // 36 × (1 + 2 × 0.8) × 1.5
    assert.equal(shot.bullets.reduce((sum,b)=>sum+b.damage,0), 140);
    let end = 0;
    for (const bullet of shot.bullets) {
      if (end) assert.ok(bullet.delay<end && bullet.delay+bullet.flightMs!>end);
      else assert.ok(bullet.delay>0);
      end = bullet.delay + bullet.flightMs!;
    }
    assert.equal(a.events.find(e=>e.kind==='shoot')!.duration, end);
  }
  const a = createArena('twilight-warden', 2, [hero, ally]);
  const combo = { extra: 1, fork: false, boost: [50,40] } as const;
  assert.equal(actionDelay(hero, combo), 2080);
  const shot = fire(a, 'boss', combo);
  assert.equal(shot.damage, 123); // 36 × 1.8 × (1 + 0.5 + 0.4)
  assert.equal(a.players[0]!.stamina, 34);
});

test('叠加后每拍均执行三叉，体力不足拒绝整组且不改变战局', () => {
  const a = createArena('twilight-warden', 2, [{...hero, agility:2700}, ally]);
  const combo = { extra: [2, 2], fork: true, boost: 0 } as const;
  const before = JSON.stringify(a);
  assert.throws(()=>fire(a, 'boss', { ...combo, boost:10 }), /体力还差 50/);
  assert.throws(()=>fire(a, 'boss', combo, 'ultimate'), /不能叠加/);
  assert.equal(JSON.stringify(a),before);
  const shot = fire(a, 'boss', combo);
  assert.equal(shot.bullets.length, 15);
  assert.equal(new Set(shot.bullets.map(b=>b.delay)).size, 5);
  assert.equal(new Set(shot.bullets.map(b=>b.angle)).size, 3);
  assert.equal(shot.damage, 140);
  assert.equal(a.players[0]!.stamina, 0);
});

test('组合计费、角度边界及伪造指令', () => {
  assert.deepEqual([0, 10, 20, 30, 40, 50].map(boost => comboCost({ extra: 0, fork: false, boost })), [0, 50, 55, 70, 80, 85]);
  assert.equal(comboCost(nine), 305);
  assert.deepEqual(comboAngles('01', 15, nine), [21, 27, 15]);
  assert.deepEqual(comboAngles('04', 70, nine), [64, 70, 58]);
  const a = createArena('twilight-warden', 2, [{...hero,agility:0}]);
  const before = JSON.stringify(a);
  for (const invalid of [null, {}, { ...nine, boost: 60 }, { ...nine, boost: '10' }, { ...nine, extra: -1 },
    { ...nine, extra: 3 }, { ...nine, fork: 1 }, { ...nine, multiplier: 2 },
    { ...nine, extra: [1,0] }, { ...nine, extra: [2,3] }, { ...nine, extra: [1,'2'] },
    { ...nine, boost: [50, -10] }, { ...nine, boost: [50, 0] }, { ...nine, boost: [100] },
    { ...nine, extra: [] }, { ...nine, boost: [] }, { ...nine, fork: [true, true] }]) {
    assert.throws(() => fire(a, 'boss', invalid as Combo), /组合/);
  }
  assert.throws(() => fire(a, 'boss', nine, 'ultimate'), /不能叠加/);
  assert.throws(() => fire(a, 'boss', nine, 'fire' as ShotSkill), /未知/);
  assert.throws(() => act(a, 'A', { type: 'rage' }), /练习/);
  assert.equal(JSON.stringify(a), before);
});

test('移动按累计实际路程扣体力，折返不免费，校验失败不扣费', () => {
  const a = createArena('twilight-warden', 2, [hero, ally]);
  const p = a.players[0]!;
  for (const dx of [1, -1, 1]) act(a, p.id, { type: 'move', dx });
  assert.equal(p.stamina, 307);
  act(a, p.id, { type: 'move', dx: 27 });
  assert.deepEqual([p.moved, p.stamina], [30, 294]);
  const before = JSON.stringify(a);
  assert.throws(() => validateShot(p, 'basic', nine), /差 11/);
  assert.throws(() => fire(a, 'boss', nine), /差 11/);
  assert.equal(JSON.stringify(a), before);
  const shot = fire(a, 'boss', { ...nine, fork: false });
  assert.equal(shot.damage, 97);
  assert.equal(p.stamina, 99);
  act(a, ally.id, { type: 'skip' });
  for(let i=0;i<3 && a.active===ally.id;i++) act(a, ally.id, {type:'skip'});
  assert.equal(a.active,hero.id);
  assert.deepEqual([p.moved, p.stamina], [0, 309]);
});

test('步行与道具共用体力，越过旧上限、折返和边缘截停按实走计费', () => {
  const a = createArena('twilight-warden', 2, [{ ...hero, agility: 0 }, ally]);
  const p = a.players[0]!;
  const walk = (dx: number) => act(a, p.id, { type: 'move', dx });
  walk(135);
  assert.deepEqual([p.x, p.moved, p.stamina, p.facing], [261, 135, 172, 1]);
  walk(-300);
  walk(-45);
  assert.deepEqual([p.x, p.moved, p.stamina, p.facing], [60, 336, 72, -1]);
  assert.equal(p.lastAim, null);
  act(a, p.id, { type: 'hide' });
  assert.equal(p.stamina, 22);
  assert.throws(() => validateShot(p, 'basic', { ...nine, fork: false }), /体力/);
  walk(43);
  assert.equal(p.stamina, 0);
  walk(45); // 上一点体力已付过的余下一单位
  assert.deepEqual([p.x, p.moved, p.stamina, p.facing], [104, 380, 0, 1]);
  assert.throws(() => walk(1), /体力/);
  assert.throws(() => walk(NaN), /移动/);
});

test('九枚同中按目标累计取整，一次暴击判定、一次回怒和宠能奖励', () => {
  const a = createArena('twilight-warden', 2, [hero, ally]);
  a.critSeed = 6;
  const turn = a.turn, seq = a.seq;
  const shot = fire(a, 'boss', nine);
  assert.equal(shot.damage, 146);
  assert.equal(shot.bullets.length, 9);
  assert.equal(shot.bullets.reduce((sum, b) => sum + b.damage, 0), shot.damage);
  const [first,second,third]=[0,3,6].map(i=>shot.bullets[i]!.delay);
  const span=a.events.find(e=>e.kind==='shoot')!.duration-third!;
  assert.ok(first!>0 && second!>first! && third!>second!);
  assert.ok(second!-first!<span && third!-second!<span);
  assert.deepEqual(shot.bullets.map(b => b.delay), [first,first,first,second,second,second,third,third,third]);
  assert.equal(new Set(shot.bullets.map(b => b.angle)).size, 3);
  assert.equal(a.critSeed, (Math.imul(6, 1664525) + 1013904223) >>> 0);
  assert.equal(a.turn, turn + 1);
  const p = a.players[0]!;
  assert.deepEqual([p.stamina, p.rage, p.petEnergy], [4, 25, 30]);
  const hits = a.events.filter(e => e.kind === 'hit' && e.target === 'boss');
  assert.deepEqual(hits.map(h => h.bullet), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(hits.reduce((sum, hit) => sum + hit.before! - hit.after!, 0), shot.damage);
  assert.equal(playbackDuration(a, seq), a.events.find(e => e.kind === 'shoot')!.duration);
  assert.equal(playbackDuration(a, a.seq), 0);
  act(a, ally.id, { type: 'skip' });
  assert.equal(p.stamina,4);
  for(let i=0;i<3 && a.active===ally.id;i++) act(a, ally.id, {type:'skip'});
  assert.equal(a.active,hero.id);
  assert.equal(p.stamina,309);
});

test('旧版 36 种基础组合的伤害、次数与扣费一致', () => {
  for (const extra of [0, 1, 2] as const) for (const fork of [false, true]) {
    for (const boost of [0, 10, 20, 30, 40, 50]) {
      const a = createArena('twilight-warden', 2, [hero, ally]);
      const combo = { extra, fork, boost };
      const shot = fire(a, 'boss', combo);
      const total = 36 * [100, 180, 180][extra]! * (fork ? 150 : 100) * (100 + boost);
      assert.equal(shot.damage, Math.round(total / 1_000_000), JSON.stringify(combo));
      assert.equal(shot.bullets.length, (extra + 1) * (fork ? 3 : 1));
      assert.equal(a.players[0]!.stamina, 309 - comboCost(combo));
    }
  }
});

test('三叉分路命中啃车芽灵与石壳菇，各自结算命中枚数', () => {
  const a = createArena('mushroom-crossing', 2, [hero, ally]);
  act(a, hero.id, { type: 'shoot', power: 30, direction: 1, angle: 30, combo: nine });
  const shot = a.lastShot!;
  assert.equal(shot.bullets.filter(b => b.hit === 'mob0').length, 3);
  assert.equal(shot.bullets.filter(b => b.hit === 'mob2').length, 6);
  assert.equal(shot.damage, 146);
  assert.equal(a.targets.find(t=>t.id==='mob0')!.hp,Math.round(98*1.4)-49);
  assert.equal(a.targets.find(t=>t.id==='mob2')!.hp,Math.round(158*1.4)-97);
  assert.equal(a.waiting, false);
  assert.ok(!a.events.some(e => e.kind === 'mechanism'));
});

test('三叉侧路碰到冰笼不解锁机关，正路击中受保护的领主不扣血', () => {
  const a = createArena('snow-observatory', 2, [hero, ally]);
  act(a, hero.id, { type:'shoot',power:38,direction:1,angle:30,combo:nine });
  const shot = a.lastShot!;
  assert.equal(shot.bullets.filter(b => b.hit === 'left').length, 3);
  assert.equal(shot.bullets.filter(b => b.hit === 'boss').length, 6);
  assert.equal(shot.damage, 0);
  assert.equal(a.flags[0],0);
  assert.ok(!a.events.some(e => e.kind==='mechanism'));
});

test('体力耗尽仍可免费普通投射或必杀，无法支付组合体力', () => {
  for (const skill of ['basic', 'ultimate'] as const) {
    const a = createArena('twilight-warden', 2, [hero, ally]);
    a.practice = true;
    const p = a.players[0]!;
    p.stamina = 0;
    act(a, hero.id, { type: 'rage' });
    assert.throws(() => fire(a, 'boss', nine, skill));
    assert.equal(p.rage, 100);
    const shot = fire(a, 'boss', undefined, skill);
    assert.equal(shot.damage, skill === 'basic' ? 36 : 54);
    assert.equal(p.rage, skill === 'basic' ? 100 : 0);
    assert.equal(p.stamina, 0);
  }
});

test('落空仍计费，三叉触及角度边缘时预览与结算一致', () => {
  const a = createArena('twilight-warden', 2, [hero, ally]);
  const paths = comboAngles(hero.weapon, 15, nine).map(angle => trajectory(a, angle, 0, -1));
  act(a, hero.id, { type: 'shoot', angle: 15, direction: -1, power: 0, combo: nine });
  assert.equal(a.lastShot!.angle, 21);
  assert.equal(a.lastShot!.damage, 0);
  a.lastShot!.bullets.forEach((b, i) => assert.deepEqual(b.path, paths[i % 3]!.path));
  const misses = a.events.filter(e => e.kind === 'miss');
  assert.equal(misses.length, 9);
  assert.ok(misses.every(e => e.to && !e.text));
  assert.equal(a.events.find(e => e.kind === 'shoot')!.staminaAfter, 4);
  assert.deepEqual([a.players[0]!.stamina, a.players[0]!.rage, a.players[0]!.petEnergy], [4, 0, 30]);
});

test('左右飞出地图的投射不产生落点或溅射，照常交棒', () => {
  for (const direction of [-1, 1] as const) {
    const a = createArena('first-seed', 1, [{...hero, weapon:'02'}, ally]);
    a.wind = 0;
    const edge = direction === -1 ? 0 : a.width;
    const p = a.players[0]!;
    p.x = edge - direction * 60;
    // Behind the thrower, inside splash range of the old edge explosion.
    a.targets[0] = { id:'mob', name:'芽灵', kind:'enemy', x:edge-direction*120, y:440, radius:36,
      hp:90, maxHp:90, burn:0, lit:false };
    const before = structuredClone(a.targets), seed = a.critSeed;
    act(a, hero.id, {type:'shoot', skill:'basic', direction, angle:45, power:100});
    const shot = a.lastShot!;
    assert.equal(shot.damage, 0);
    assert.equal(shot.offMap, true);
    assert.ok(direction * (shot.path.at(-1)!.x - edge) > 0);
    assert.deepEqual(a.targets, before);
    assert.deepEqual(a.events.map(e => e.kind), ['shoot']);
    assert.equal(a.critSeed, seed);
    assert.deepEqual([p.rage, p.petEnergy, a.active], [0, 30, ally.id]);
  }
});

test('三叉逐路判断出界，跨屏和越过上沿后仍能在地图内落地', () => {
  const a = createArena('first-seed', 1, [{...hero, weapon:'02'}, ally]);
  a.targets = [];
  a.wind = 0;
  const high = trajectory(a, 75, 70);
  assert.ok(high.path.some(q => q.y < 0));
  assert.ok(high.path.at(-1)!.x > 1280 && high.path.at(-1)!.x < a.width);
  assert.equal(high.path.at(-1)!.y, 499);
  assert.ok(!high.offMap);
  act(a, hero.id, {type:'shoot', angle:46, power:50, combo:nine});
  assert.deepEqual(a.lastShot!.bullets.map(b => !!b.offMap), [true,false,true,true,false,true,true,false,true]);
  assert.deepEqual(a.events.filter(e => e.kind === 'miss').map(e => e.bullet), [1,4,7]);
});

test('同一步跨过地面和地图边缘时，只有先落地才触发土床', () => {
  const a = createArena('first-seed', 1, [hero, ally]);
  a.wind = 0;
  a.targets = [{ ...a.targets.find(t => t.id === 'left')!, x:a.width-2, radius:5 }];
  const p = a.players[0]!;
  p.x = a.width - 1280;
  assert.equal(trajectory(a, 30, 48).hit, 'left');
  p.x++;
  act(a, hero.id, {type:'shoot', angle:30, power:48});
  assert.equal(a.lastShot!.offMap, true);
  assert.equal(a.progress, 0);
  assert.deepEqual(a.events.map(e => e.kind), ['shoot']);
});

test('组合只有第一拍中路可击中冰笼，练习怒气独立且不跨场', () => {
  const a = createArena('snow-observatory', 2, [hero, ally]);
  a.practice = true;
  act(a, hero.id, { type: 'rage' });
  assert.equal(a.players[0]!.rage, 100);
  assert.throws(() => act(a, hero.id, { type: 'rage' }));
  fire(a, 'left', nine);
  assert.equal(a.flags[0], 1);
  assert.equal(a.progress, 0);
  assert.deepEqual(a.events.filter(e => e.kind === 'mechanism').map(e => e.bullet), [0]);
  const b = createArena('twilight-warden', 2, a.players);
  assert.equal(b.players[0]!.stamina, 309);
  assert.equal(b.players[0]!.rage, 0);
  assert.equal(b.practice, false);
});

test('同一行动保留独立的治疗与受击事件，回放只留最近两轮', () => {
  const a = createArena('twilight-warden', 2, [{...hero,agility:0}]);
  a.players[0]!.offhand='01'; a.players[0]!.uses=1;
  a.players[0]!.hp = 70;
  act(a, hero.id, { type: 'skill', skill: 'offhand' });
  const heal = a.events.find(e => e.kind === 'heal')!;
  const hurt = a.events.find(e => e.target === hero.id && e.before === 100 && e.after === 72)!;
  assert.deepEqual([heal.before, heal.after, heal.amount], [70, 100, 30]);
  assert.ok(heal.seq < hurt.seq);
  assert.equal(a.players[0]!.hp, 72);
  const seq = a.seq;
  act(a, hero.id, { type: 'skip' });
  assert.ok(a.events.every(e => e.round >= 2 && e.seq > seq));
  assert.ok(playbackDuration(a, seq) > 0 && playbackDuration(a, seq) <= 3500);
});

test('整组九枚暴击触发一次阶段保护，锁血后余弹不跨阶段', () => {
  const a = createArena('twilight-warden', 2, [{ ...hero, damage: 91, luck: 4 }]);
  a.critSeed = 1972;
  Object.assign(a.targets[0]!,{hp:288,maxHp:288});
  const shot = fire(a, 'boss', nine);
  assert.equal(shot.critical, true);
  assert.equal(shot.damage, 144);
  assert.equal(a.phase, 2);
  assert.equal(a.players[0]!.protection, 12);
  assert.equal(a.events.filter(e => e.kind === 'phase').length, 1);
  assert.equal(a.events.filter(e => e.kind === 'shield').length, 1);
  assert.ok(a.events.some(e => e.kind === 'block' && e.target === 'boss'));
  assert.equal(a.targets.find(t => t.id === 'boss')!.hp, 144);
  assert.equal(shot.bullets.reduce((sum, b) => sum + b.damage, 0), 144);
});

test('伤害超过当前血段 89 点换 8 点盾，精灵护盾另计', () => {
  const a = createArena('twilight-warden', 2, [{...hero,agility:0}]);
  Object.assign(a.targets[0]!,{hp:152,maxHp:288});
  const shot = fire(a, 'boss', { ...nine, fork: false });
  assert.equal(shot.damage, 8);
  const p = a.players[0]!;
  assert.deepEqual([p.protection, p.barrier], [8, 0]);
  const b = createArena('first-seed', 1, [{...hero,agility:0}, ally]);
  Object.assign(b.players[1]!, { hp: 0, spirit: 1 });
  act(b, ally.id, { type: 'assist', skill: 'shield' });
  assert.equal(b.turn, 1);
  act(b, hero.id, { type: 'skip' });
  assert.equal(b.players[0]!.hp, hero.hp);
  const shield = b.events.find(e => e.kind === 'shield')!;
  assert.deepEqual([shield.source, shield.target, shield.amount], ['B', 'A', 12]);
  assert.ok(b.events.some(e => e.kind === 'block' && e.target === hero.id && e.amount === 9));
});
