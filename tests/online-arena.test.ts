import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weapons } from '../assets/scripts/online/progression-data';
import {
  abandon, act, aim, angleRange, arenaPacks, chargePower, createArena, dungeonFor,
  dungeons, petSkill, petTraits, registerDungeons, trajectory, weaponTraits,
} from '../assets/scripts/online/arena';
import type { Arena, ArenaAction, Fighter } from '../assets/scripts/online/arena';

function team(n = 1, weapon = '01'): Fighter[] {
  return Array.from({ length: n }, (_, i) => ({
    id: String(i + 1), name: '投手' + i, hp: 160, weapon, pet: '', outfit: '01', form: 0,
    damage: weapons.find(item => item.id === weapon)!.damage,
  }));
}
function skip(a: Arena): void { act(a, a.active, { type: 'skip' }); }
function shot(a: Arena, id = a.recommended, skill: 'basic' | 'fire' | 'ultimate' = 'basic'): void {
  const hint = aim(a, id);
  assert.ok(hint, [a.dungeonId, a.stage, a.round, a.active, id, a.wind, a.hint].join(' '));
  assert.equal(trajectory(a, hint.angle, hint.power, hint.direction).hit, id);
  act(a, a.active, { type: 'shoot', ...hint, skill });
}

// Only use public inputs. Simulate reconnecting after each command.
function play(a: Arena): Arena {
  for (let i = 0; i < 140 && a.status === 'playing'; i++) {
    a = JSON.parse(JSON.stringify(a)) as Arena;
    const p = a.players.find(t => t.id === a.active)!;
    const plate = a.targets.find(t => t.kind === 'plate' && t.lit);
    if (plate && !a.players.some(seat => seat.hp > 0 && Math.abs(seat.x - plate.x) <= plate.radius)) {
      act(a, a.active, { type: 'move', dx: plate.x - p.x });
      if (Math.abs(p.x - plate.x) > plate.radius) { skip(a); continue; }
    }
    if (!a.recommended) skip(a);
    else if (a.recommended === 'boss' && p.hp <= 42 && p.energy >= 2 && !p.cooldown.heal) {
      act(a, a.active, { type: 'skill', skill: 'heal' });
    } else if (a.recommended === 'boss' && p.rage === 100) shot(a, 'boss', 'ultimate');
    else if (a.recommended === 'boss' && p.energy >= 2 && !p.cooldown.fire) shot(a, 'boss', 'fire');
    else shot(a);
  }
  return a;
}

for (const dungeon of dungeons) for (const stage of [1, 2] as const) {
  test(dungeon.name + ' · ' + dungeon.stages[stage - 1] + ' 可通关、可失败、重开清零', () => {
    for (const { id: weapon } of weapons) {
      for (const count of [1, 2, 3, 4]) {
        const a = play(createArena(dungeon.id, stage, team(count, weapon)));
        assert.equal(a.status, 'won', [dungeon.id, stage, weapon, count, a.round, a.message].join(' '));
      }
    }
    const failed = createArena(dungeon.id, stage, team());
    for (let i = 0; i <= failed.limit && failed.status === 'playing'; i++) skip(failed);
    assert.equal(failed.status, 'lost');
    assert.throws(() => skip(failed), /结束/);
    const fresh = createArena(dungeon.id, stage, team());
    assert.equal(fresh.progress, 0);
    assert.equal(fresh.round, 1);
    assert.equal(fresh.lastShot, null);
  });
}

test('蓄力曲线、越界输入、未装备技能与越权操作', () => {
  assert.deepEqual([-1, 0, 15, 16, 400, 800, 1200, 1600, 5000].map(chargePower), [0, 0, 0, 1, 25, 50, 75, 100, 100]);
  const roster = team(2, '04');
  roster[0]!.skills = ['shield', 'heal', 'dew'];
  const a = createArena('first-seed', 1, roster);
  const snapshot = JSON.stringify(a);
  const invalid: ArenaAction[] = [
    { type: 'shoot', power: 100, angle: 71 }, { type: 'shoot', power: -1, angle: 42 },
    { type: 'shoot', power: 300, angle: 42 }, { type: 'shoot', power: 55, angle: NaN },
    { type: 'shoot', power: 50, angle: 42, skill: 'fire' }, { type: 'move', dx: Infinity },
    { type: 'skill', skill: 'dew', target: '2' }, { type: 'assist', skill: 'shield' },
    { type: 'skill', skill: 'offhand' }, { type: 'skill', skill: 'pet' },
  ];
  for (const action of invalid) assert.throws(() => act(a, '1', action));
  assert.throws(() => act(a, '2', { type: 'skip' }));
  assert.equal(JSON.stringify(a), snapshot);
  shot(a, 'right');
  assert.equal(a.progress, 0);
  assert.equal(a.turn, 2);
  assert.equal(a.round, 1);
  shot(a);
  assert.equal(a.progress, 1);
  assert.equal(a.round, 2);
  assert.ok(!a.targets.some(t => t.id === 'left'));
  shot(a);
  assert.equal(a.status, 'won');
});

test('精灵助力不占行动，重复或冲突不扣费，离开队员不能助战', () => {
  const roster = team(3);
  roster[0]!.hp = 1;
  roster[2]!.hp = 1;
  const a = createArena('twilight-warden', 2, roster);
  for (let i = 0; i < 5; i++) skip(a);
  assert.equal(a.round, 3);
  assert.equal(a.active, '2');
  const [dead, alive, other] = a.players;
  assert.equal(dead!.spirit, 2);
  assert.equal(other!.spirit, 1);
  const token = a.turn;
  act(a, '3', { type: 'assist', skill: 'shield', target: '2' });
  assert.equal(alive!.barrier, 12);
  assert.throws(() => act(a, '1', { type: 'assist', skill: 'shield' }));
  assert.throws(() => act(a, '1', { type: 'assist', skill: 'guide', target: '3' }));
  assert.equal(dead!.spirit, 2);
  act(a, '1', { type: 'assist', skill: 'guide' });
  assert.throws(() => act(a, '1', { type: 'assist', skill: 'heal' }));
  assert.equal(alive!.guide, true);
  assert.equal(a.turn, token);
  skip(a);
  assert.equal(alive!.hp, 150);
  act(a, '1', { type: 'assist', skill: 'heal' });
  assert.equal(alive!.hp, 160);
  assert.equal(dead!.spirit, 0);
  assert.equal(alive!.guide, false);
  abandon(a, '1');
  assert.throws(() => act(a, '1', { type: 'assist', skill: 'guide' }));
  abandon(a, '2');
  assert.equal(a.status, 'lost');
});

test('树心王庭半血截停，破盾免伤与跨轮解锁', () => {
  const a = createArena('twilight-warden', 2, team().map(p => ({ ...p, damage: 500 })));
  shot(a, 'boss');
  assert.equal(a.phase, 2);
  assert.equal(a.players[0]!.hp, 148);
  assert.equal(a.targets.find(t => t.kind === 'boss')?.hp, 92);
  shot(a, 'boss');
  assert.equal(a.lastShot!.damage, 0);
  shot(a, 'right');
  assert.equal(a.phase, 2);
  shot(a, 'left');
  assert.equal(a.phase, 3);
  assert.equal(a.players[0]!.hp, 94);
  shot(a, 'boss');
  assert.equal(a.status, 'won');
});

test('终夜钟庭双封印强制执行，转阶段当轮不开逆潮', () => {
  const a = createArena('star-tide-court', 2, team(2).map(p => ({ ...p, damage: 999 })));
  shot(a, 'boss');
  assert.equal(a.phase, 2);
  assert.equal(a.targets.find(t => t.kind === 'boss')?.hp, Math.round(429 * .65));
  assert.equal(a.targets.filter(t => t.kind === 'enemy').length, 0);
  shot(a, 'left');
  assert.equal(a.progress, 0);
  assert.equal(a.targets.filter(t => t.kind === 'enemy').length, 2);
  assert.ok(a.players.every(p => p.hp === 160));
  shot(a, 'mob0');
  shot(a, 'mob1');
  shot(a, 'right');
  shot(a, 'left');
  assert.equal(a.phase, 3);
  assert.ok(a.players.every(p => p.hp === 160));
  assert.ok(a.threat);
  shot(a, 'boss');
  assert.equal(a.status, 'won');
});

test('车与船先受损再结算，全程守满六轮才起飞', () => {
  const a = createArena('mushroom-crossing', 2, team());
  for (let i = 0; i < 3; i++) shot(a);
  assert.equal(a.durability, 54);
  assert.equal(a.round, 3);
  assert.equal(a.status, 'won');
  const b = createArena('sky-harbor', 2, team().map(p => ({ ...p, hp: 400 })));
  for (let i = 1; i <= 6; i++) {
    assert.equal(b.status, 'playing');
    if (i === 3) shot(b, 'repair'); else skip(b);
  }
  assert.equal(b.round, 6);
  assert.equal(b.durability, 0);
  assert.equal(b.status, 'lost');
});

test('救援第七轮仍能破冰，失败时生命恢复无效', () => {
  const a = createArena('snow-observatory', 2, team());
  shot(a, 'boss', 'fire');
  assert.equal(a.lastShot!.damage, 0);
  skip(a); skip(a);
  for (let i = 0; i < 4; i++) shot(a);
  assert.equal(a.progress, 2);
  assert.equal(a.round, 8);
  const b = createArena('snow-observatory', 2, team());
  for (let i = 0; i < 6; i++) skip(b);
  act(b, '1', { type: 'skill', skill: 'heal' });
  assert.equal(b.status, 'lost');
  assert.equal(b.message, '冰笼已冻结');
});

test('装备与技能快照、完整冷却、转场复原与人数倍率', () => {
  const roster = team(2);
  Object.assign(roster[0]!, { pet: '01', petStars: 3, offhand: '02', uses: 2 });
  const a = createArena('twilight-warden', 1, roster);
  const p = a.players[0]!;
  act(a, '1', { type: 'skill', skill: 'pet' });
  assert.equal(p.petEnergy, 0);
  assert.equal(p.cooldown.pet, 3);
  skip(a);
  assert.equal(p.cooldown.pet, 2);
  assert.equal(p.petEnergy, 10);
  assert.throws(() => act(a, '1', { type: 'move', dx: 15 }));
  act(a, '1', { type: 'skill', skill: 'offhand' });
  abandon(a, '2');
  assert.equal(p.movement, 90);
  assert.equal(a.active, '1');
  assert.equal(a.round, 3);
  skip(a);
  assert.equal(p.petEnergy, 30);
  assert.equal(p.cooldown.pet, 0);
  const won = play(a);
  const b = createArena('twilight-warden', 2, won.players, 2);
  assert.equal(b.players[0]!.uses, 1);
  assert.equal(b.players[0]!.lastAim, null);
  assert.equal(b.targets.find(t => t.kind === 'boss')?.hp, Math.round(184 * 1.65));
  assert.equal(roster[0]!.uses, 2);
});

test('光板由队友接力，离场立即断电，单人仍可走位完成', () => {
  const a = createArena('dew-gallery', 1, team(2));
  skip(a);
  act(a, '2', { type: 'move', dx: -45 });
  skip(a);
  assert.match(a.hint, /光已接通/);
  const turn = a.turn;
  abandon(a, '2');
  assert.equal(a.turn, turn);
  assert.match(a.hint, /移动到左板/);
  shot(a);
  assert.equal(a.progress, 0);
  assert.equal(play(a).status, 'won');
});

test('同一轮多个队员可以驱蟹再解扣，随意击中边扣不能跳过中扣', () => {
  const a = createArena('sky-harbor', 1, team(4));
  shot(a, 'right');
  assert.equal(a.progress, 0);
  shot(a, 'middle');
  shot(a, 'left');
  assert.equal(a.progress, 1);
  shot(a, 'left');
  assert.equal(a.progress, 2);
  assert.equal(a.round, 2);
  assert.equal(play(a).status, 'won');
});

test('两拍小节错音回到节首，最后一轮完成仍有效', () => {
  const a = createArena('star-tide-court', 1, team());
  shot(a, 'left');
  shot(a, 'right');
  shot(a, 'right');
  shot(a, 'right');
  assert.equal(a.progress, 2);
  for (let i = 0; i < 4; i++) skip(a);
  shot(a, 'right');
  shot(a, 'left');
  assert.equal(a.status, 'won');
  assert.equal(a.round, 10);
});

test('冰灯相隔两轮会熄灭，已封镜面每大轮只能推进一次', () => {
  const lamps = createArena('snow-observatory', 1, team());
  shot(lamps, 'left');
  skip(lamps);
  shot(lamps, 'right');
  assert.equal(lamps.status, 'playing');
  shot(lamps, 'left');
  assert.equal(lamps.status, 'won');
  const mirrors = createArena('dew-gallery', 2, team(2));
  shot(mirrors);
  assert.equal(mirrors.recommended, '');
  shot(mirrors, 'mirror0');
  assert.equal(mirrors.progress, 1);
  assert.equal(mirrors.round, 2);
});

test('副本按稳定 ID 引用美术和地面，跨包前置不受登记顺序影响', () => {
  const grove = arenaPacks.find(p => p.id === 'grove')!;
  const first = dungeonFor('first-seed');
  const extra = { ...first, id: 'orchard', art: '09', requires: ['star-tide-court'] };
  const list = registerDungeons([
    { id: 'orchard-camp', version: 1, dungeons: [extra] },
    { ...grove, version: 2, dungeons: [...grove.dungeons].reverse() },
  ]);
  assert.equal(list[0]!.rule, 'first-seed');
  assert.equal(list[0]!.art, '09');
  assert.equal(list.find(d => d.id === 'first-seed')?.art, '01');
  assert.deepEqual(list.find(d => d.id === 'first-seed')?.deck, [548, 532]);
  assert.equal(list.find(d => d.id === 'star-tide-court')?.art, '08');
  assert.deepEqual(list.find(d => d.id === 'star-tide-court')?.deck, [570, 548]);
  assert.equal(dungeonFor('first-seed'), first);
  assert.throws(() => dungeonFor('orchard'), /找不到关卡/);
});

test('拒绝重复内容包、重复关卡、无效版本、美术路径、缺失前置与环状依赖', () => {
  const base = dungeonFor('first-seed');
  const pack = { id: 'pack', version: 1, dungeons: [base] };
  assert.throws(() => registerDungeons([pack, { ...pack, version: 2 }]), /内容包重复/);
  assert.throws(() => registerDungeons([pack, { ...pack, id: 'extra' }]), /副本 ID 重复/);
  assert.throws(() => registerDungeons([{ ...pack, version: 0 }]), /版本/);
  assert.throws(() => registerDungeons([{ ...pack, dungeons: [{ ...base, art: '../other' }] }]), /美术/);
  assert.throws(() => registerDungeons([{ ...pack, dungeons: [{ ...base, requires: ['missing'] }] }]), /未登记/);
  assert.throws(() => registerDungeons([{ ...pack, dungeons: [{ ...base, requires: [base.id] }] }]), /前置循环/);
  assert.throws(() => registerDungeons([
    { ...pack, dungeons: [{ ...base, requires: ['second'] }] },
    { ...pack, id: 'extra', dungeons: [{ ...base, id: 'second', requires: [base.id] }] },
  ]), /前置循环/);
});

test('武器和宠物按配置复用招式，新增普通武器与治疗伙伴沿用通用参数', () => {
  assert.deepEqual(weaponTraits('future-weapon'), { angles: [15, 80], radius: 8, extraRange: 0, ultimate: 1.5 });
  assert.deepEqual(angleRange('04'), [25, 70]);
  assert.equal(weaponTraits('04').ultimate, 1.6);
  assert.equal(weaponTraits('02').extraRange, 80);
  assert.equal(weaponTraits('03').radius, 6);
  assert.equal(petSkill('01'), 'root');
  assert.equal(petTraits('01').passive, 'bloom');
  assert.equal(petSkill('02'), 'heal');
  assert.equal(petTraits('02').passive, 'light');
  assert.equal(petTraits('future-companion').passive, 'none');
  const a = createArena('twilight-warden', 2, team().map(p => ({ ...p, pet: 'future-companion', weapon: 'future-weapon' })));
  shot(a);
  assert.equal(a.lastShot?.damage, 36);
  act(a, '1', { type: 'skill', skill: 'pet' });
  assert.equal(a.players[0]?.hp, 160 - 24 + 20 - 24);
});
