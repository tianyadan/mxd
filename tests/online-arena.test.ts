import { classicSeed } from './classic-seed';
import { closeRange, inDanger } from '../assets/scripts/online/arena-enemies';
import { stageOrder, dungeonModes } from '../assets/scripts/online/arena-data';
import { editProfile, fighter, newProfile } from '../assets/scripts/online/progression';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weapons } from '../assets/scripts/online/progression-data';
import {
  abandon, act, aim, angleRange, arenaPacks, chargeCycleMs, chargePower, createArena, dungeonFor,
  dungeons, registerDungeons, trajectory, weaponTraits,
} from '../assets/scripts/online/arena';
import type { Arena, ArenaAction, Fighter } from '../assets/scripts/online/arena';

function team(n = 1, weapon = '01'): Fighter[] {
  return Array.from({ length: n }, (_, i) => ({
    id: String(i + 1), name: '投手' + i, hp: 160, weapon, pet: '', outfit: '01', form: 0,
    damage: weapons.find(item => item.id === weapon)!.damage,
  }));
}
function skip(a: Arena): void { act(a, a.active, { type: 'skip' }); }
function shot(a: Arena, id = a.recommended, skill: 'basic' | 'ultimate' = 'basic'): void {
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
    // 躲开锁定原地的藤蔓和霜区，保留连发所需的体力。
    if (a.intents.some(i => i.source === 'boss' && i.radius > 0 && i.radius < 60 && Math.abs(i.x - p.x) <= i.radius)) {
      act(a, a.active, { type: 'move', dx: p.x - a.origin < 180 ? 60 : -60 });
    }
    if (a.threat && a.dungeonId === 'star-tide-court' && a.stage === 2 && a.threat === 'left') {
      shot(a, 'right');
    } else if (!a.recommended) skip(a);
    else if (a.recommended === 'boss' || a.recommended.startsWith('mob')) {
      const hint = aim(a);
      assert.ok(hint, [a.dungeonId, a.stage, a.round, a.active, a.recommended, a.wind, a.hint].join(' '));
      if (p.stamina >= 180) {
        act(a, a.active, { type: 'shoot', ...hint, combo: { extra: 2, fork: false, boost: p.stamina >= 195 ? 50 : 30 } });
      } else shot(a, a.recommended, p.rage === 100 ? 'ultimate' : 'basic');
    } else shot(a);
  }
  return a;
}

const difficulties=['easy','normal','hard'] as const;
for(const base of dungeons) for(const route of (base.id==='twilight-warden' || base.id==='first-seed'?dungeonModes(base):['easy'] as const)) {
  const dungeon=dungeonFor(base.id,route);
  const modes=base.id==='twilight-warden' || base.id==='first-seed'?[route]:difficulties;
  for(const stage of stageOrder(dungeon)) {
    test(dungeon.name + (dungeon.variant?' · '+route:'') + ' · ' + dungeon.stages[stage - 1] + ' 可通关、可失败、重开清零', () => {
      for (const difficulty of modes) for (const { id: weapon } of weapons) {
        for (const count of [1, 2, 3, 4]) {
          const p = newProfile('投手');
          p.level=Math.min(70,dungeon.level+4);
          p.weapon=weapon;
          p.weapons[weapon]={...p.weapons['01']!,level:Math.min(12,Math.ceil(p.level/3))};
          const roster=team(count).map(f=>fighter(p,f.id));
          const a = play(createArena(dungeon.id, stage, roster, count, difficulty));
          if(stage===dungeon.stages.length && a.status==='won') assert.equal(a.targets.some(t=>t.kind==='boss' && t.hp>0),false);
          assert.equal(a.status, 'won', [dungeon.id, stage, difficulty, weapon, count, a.round, a.message].join(' '));
        }
      }
      const failed = createArena(dungeon.id, stage, team(),1,route);
      for (let i = 0; i <= failed.limit && failed.status === 'playing'; i++) skip(failed);
      assert.equal(failed.status, 'lost');
      assert.throws(() => skip(failed), /结束/);
      const fresh = createArena(dungeon.id, stage, team(),1,route);
      assert.equal(fresh.progress, 0);
      assert.equal(fresh.round, 1);
      assert.equal(fresh.lastShot, null);
    });
  }
}

test('蓄力曲线、越界输入、未装备技能与越权操作', () => {
  assert.equal(chargeCycleMs, 4800);
  assert.deepEqual([-1, 0, 23, 24, 600, 1200, 1800, 2399, 2400, 2424, 3600, 4799, 4800, 5000].map(chargePower),
    [0, 0, 0, 1, 25, 50, 75, 99, 100, 99, 50, 1, 0, 0]);
  const roster = team(2, '04');
  roster[0]!.skills = ['hide'];
  const a = classicSeed(roster);
  const snapshot = JSON.stringify(a);
  const invalid: unknown[] = [
    { type: 'shoot', power: 100, angle: 71 }, { type: 'shoot', power: -1, angle: 42 },
    { type: 'shoot', power: 300, angle: 42 }, { type: 'shoot', power: 55, angle: NaN },
    { type: 'shoot', power: 50, angle: 42, skill: 'fire' }, { type: 'move', dx: Infinity },
    { type: 'skill', skill: 'dew', target: '2' }, { type: 'assist', skill: 'shield' },
    { type: 'skill', skill: 'offhand' }, { type: 'skill', skill: 'pet' },
  ];
  for (const action of invalid) assert.throws(() => act(a, '1', action as ArenaAction));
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
  assert.equal(alive!.hp, 146);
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
  const a = createArena('twilight-warden', 2, team().map(p => ({ ...p, damage: 900 })));
  shot(a, 'boss');
  assert.equal(a.phase, 1);
  assert.equal(a.players[0]!.hp, 132);
  shot(a, 'boss');
  assert.equal(a.phase, 2);
  assert.equal(a.players[0]!.hp, 132);
  assert.equal(a.players[0]!.protection, 12);
  assert.equal(a.targets.find(t => t.kind === 'boss')?.hp, 495);
  shot(a, 'boss');
  assert.equal(a.lastShot!.damage, 0);
  shot(a, 'right');
  assert.equal(a.phase, 2);
  shot(a, 'left');
  assert.equal(a.phase, 3);
  assert.equal(a.players[0]!.hp, 102);
  shot(a, 'boss');
  assert.equal(a.status, 'playing');
  shot(a, 'boss');
  assert.equal(a.status, 'won');
});

test('终夜钟庭双封印强制执行，转阶段当轮不开逆潮', () => {
  const a = createArena('star-tide-court', 2, team(2).map(p => ({ ...p, damage: 5000 })));
  shot(a, 'boss');
  assert.equal(a.phase, 2);
  assert.equal(a.targets.find(t => t.kind === 'boss')?.hp, Math.round(3755 * .65));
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

test('飞船先受损再结算，全程守满六轮才起飞', () => {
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
  shot(a,'boss');
  assert.equal(a.lastShot!.damage, 0);
  skip(a); skip(a);
  for (let i = 0; i < 4; i++) shot(a);
  assert.equal(a.progress, 2);
  assert.equal(a.round, 8);
  const b = createArena('snow-observatory', 2, [{...team()[0]!,offhand:'01'}]);
  for (let i = 0; i < 6; i++) skip(b);
  act(b, '1', { type: 'skill', skill: 'offhand' });
  assert.equal(b.status, 'lost');
  assert.equal(b.message, '冰笼已冻结');
});

test('星羽天使在副本和对战中只治疗自己，向上取整并仅显示实际恢复，失败不扣次数', () => {
  const profile = newProfile('星羽');
  const gear = {kind:'offhand',id:'03'} as const;
  editProfile(profile, {type:'buy',...gear,activate:true});
  assert.equal(profile.gold,10000-350-60);
  editProfile(profile, {type:'equip',...gear});
  profile.sand=65;
  for(let level=0;level<=10;level++) {
    if(level) editProfile(profile,{type:'enhance',...gear});
    assert.equal(fighter(profile,'1').uses,1+Math.floor(level/5));
  }
  const hero=fighter(profile,'1');
  assert.equal(hero.hp,166);
  const use = {type:'skill',skill:'offhand'} as const;
  for(const duel of [false,true]) for(const missing of duel?[400,100,4]:[100,4]) {
    const a=createArena('first-seed',1,[hero,team(2)[1]!],2,'easy',duel);
    const p=a.players[0]!;
    assert.throws(()=>act(a,p.id,use),/生命未满/);
    p.hp-=missing;
    assert.throws(()=>act(a,p.id,{...use,target:'2'}),/自己/);
    assert.equal(p.uses,3);
    act(a,p.id,use);
    const e=a.events.find(e=>e.kind==='heal')!;
    assert.deepEqual([e.source,e.target,e.text,e.cast],['1','1','星羽天使','星羽天使']);
    if(duel) assert.ok(p.maxHp>hero.hp);
    else assert.equal(p.maxHp,166);
    const expected=Math.min(missing,Math.ceil(p.maxHp*3/10));
    assert.deepEqual([e.before,e.after,e.amount],[p.maxHp-missing,p.hp,expected]);
    assert.equal(p.hp,p.maxHp-missing+expected);
    assert.equal(p.uses,2);
  }
});

test('装备与技能快照、宠物能量、转场复原与人数倍率', () => {
  const roster = team(2);
  Object.assign(roster[0]!, { pet: '01', petStars: 3, offhand: '02', uses: 2 });
  const a = createArena('twilight-warden', 1, roster);
  const p = a.players[0]!;
  assert.equal(p.petEnergy,30);
  assert.throws(()=>act(a,'1',{type:'skill',skill:'pet'} as unknown as ArenaAction));
  skip(a); skip(a);
  assert.equal(p.petEnergy,40);
  act(a, '1', { type: 'move', dx: 15 });
  act(a, '1', { type: 'skill', skill: 'offhand' });
  abandon(a, '2');
  assert.equal(p.rooted, 0);
  assert.equal(p.stamina, p.maxStamina);
  assert.equal(a.active, '1');
  assert.equal(a.round, 3);
  skip(a);
  assert.equal(p.petEnergy,60);
  const won = play(a);
  const b = createArena('twilight-warden', 2, won.players, 2);
  assert.equal(b.players[0]!.uses, 1);
  assert.equal(b.players[0]!.lastAim, null);
  assert.equal(b.targets.find(t => t.kind === 'boss')?.hp, Math.round(990 * 1.65));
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
  assert.equal(grove.version, 11);
  const first = dungeonFor('first-seed');
  const extra = { ...first, id: 'orchard', art: '09', requires: ['star-tide-court'] };
  const list = registerDungeons([
    { id: 'orchard-camp', version: 1, dungeons: [extra] },
    { ...grove, version: 2, dungeons: [...grove.dungeons].reverse() },
  ]);
  assert.equal(list[0]!.rule, 'first-seed');
  assert.equal(list[0]!.art, '09');
  assert.equal(list.find(d => d.id === 'first-seed')?.art, '01');
  assert.deepEqual(list.find(d => d.id === 'first-seed')?.deck, [548, 550, 532]);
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

test('新增武器沿用默认参数，未开放宠物技能', () => {
  assert.deepEqual(weaponTraits('future-weapon'), { angles: [15, 80], radius: 8, extraRange: 0, ultimate: 1.5 });
  assert.deepEqual(angleRange('04'), [25, 70]);
  assert.equal(weaponTraits('04').ultimate, 1.6);
  assert.equal(weaponTraits('02').extraRange, 80);
  assert.equal(weaponTraits('03').radius, 6);
  const a = createArena('twilight-warden', 2, team().map(p => ({ ...p, pet: 'future-companion', weapon: 'future-weapon' })));
  shot(a);
  assert.equal(a.lastShot?.damage, 77);
  assert.throws(()=>act(a,'1',{type:'skill',skill:'pet'} as unknown as ArenaAction),/未装备/);
  assert.equal(a.players[0]?.hp, 160 - 28);
});

test('全部 56 关首轮均有真实意图和可追溯的主动行动，压制关不冒充生命条', () => {
  for (const d of dungeons) for (const stage of stageOrder(d)) {
    const a = createArena(d.id, stage, team());
    const source = (a.intents.find(i => a.targets.some(t => t.id === i.source && t.guard==='berry')) ?? a.intents[0]!).source;
    const t = a.targets.find(t => t.id === source)!;
    assert.ok(t && (t.hp || t.stance), d.id);
    if (t.stance !== undefined) assert.equal(t.maxHp, 0);
    skip(a);
    const attack = a.events.find(e => e.kind === 'attack' && e.source === source)!;
    assert.ok(attack.duration && attack.from && attack.to, d.id);
    assert.ok(a.events.some(e => e.seq > attack.seq && e.source === source && (e.kind === 'hit' || e.kind === 'miss' || e.kind === 'block')),d.id);
  }
});

test('旧存档芽灵锁定原地，站定、走出、压制和多人首轮扎根分别结算', () => {
  const stationary = classicSeed(team());
  shot(stationary);
  assert.equal(stationary.progress, 1);
  assert.equal(stationary.players[0]!.hp, 151);
  shot(stationary, 'mob0');
  assert.equal(stationary.players[0]!.hp, 151);
  assert.equal(stationary.intents[0]!.source, 'mob0');
  const dodge = classicSeed(team());
  act(dodge, '1', { type: 'move', dx: 60 });
  assert.equal(dodge.intents[0]!.x, 126);
  skip(dodge);
  assert.equal(dodge.players[0]!.hp, 160);
  assert.ok(dodge.events.some(e => e.kind === 'miss' && e.to?.x === 126));
  const coop = classicSeed(team(3));
  shot(coop, 'left');
  assert.equal(coop.recommended, 'mob0');
  shot(coop, 'right');
  assert.equal(coop.progress, 1);
  shot(coop, 'mob0');
  assert.equal(coop.round, 2);
  assert.equal(coop.players[0]!.hp, 160);
  shot(coop);
  assert.equal(coop.status, 'won');
});

test('旧存档鹿王护层、花芽卫延迟出手、半血反击和藤圈打断', () => {
  const a = classicSeed(team().map(p => ({ ...p, damage: 420 })),3);
  const p = a.players[0]!;
  assert.equal(a.limit, 200);
  shot(a, 'boss');
  assert.equal(a.lastShot!.damage, 0);
  assert.equal(p.hp, 145);
  shot(a, 'left');
  assert.equal(p.hp, 145);
  shot(a, 'right');
  assert.deepEqual(a.targets.filter(t=>t.name==='花芽卫').map(t=>t.hp),[132,94]);
  assert.equal(p.hp, 130);
  shot(a, 'boss');
  assert.equal(a.phase, 1);
  assert.equal(p.hp, 101);
  shot(a, 'boss');
  assert.equal(a.phase, 2);
  assert.equal(a.targets.find(t => t.id === 'boss')!.hp, 300);
  assert.equal(p.hp, 94); // 远程卫命中，近战卫仍在追击。
  assert.equal(p.protection, 12);
  assert.equal(a.intents[0]!.amount, 16);
  shot(a);
  assert.equal(p.hp, 92); // 两名花芽卫合击 14，保护抵消 12。
  assert.equal(p.protection, 0);
  assert.equal(a.phase, 3);
  shot(a, 'boss');
  assert.equal(a.status, 'playing');
  shot(a, 'boss');
  assert.equal(a.status, 'won');
});

test('被点名的队员离场不会转移攻击', () => {
  const teamArena = createArena('twilight-warden', 2, team(2));
  abandon(teamArena, '1');
  assert.equal(teamArena.intents.length, 0);
  skip(teamArena);
  assert.equal(teamArena.players[0]!.hp, 160);
});

test('三档菇王均可开场直击，首次走位后重新瞄准，孢子只攻击轮首的落点', () => {
  for (const difficulty of difficulties) {
    const a = createArena('mushroom-crossing', 2, team(), 1, difficulty);
    assert.equal(a.recommended,'boss');
    assert.ok(a.targets.every(t => t.hp>0 && !t.guarded));
    const king = a.targets.find(t=>t.id==='boss')!;
    const start = king.x;
    const spore = a.intents.find(i=>i.source==='boss')!;
    const p = a.players[0]!;
    assert.equal(spore.text,'爆裂孢子');
    assert.equal(spore.x,p.x);
    act(a,p.id,{type:'move',dx:-60});
    assert.ok(Math.abs(spore.x-p.x)>spore.radius);
    shot(a);
    assert.ok(king.hp<king.maxHp);
    assert.equal(a.lastShot!.damage,king.maxHp-king.hp);
    assert.ok(king.x<start);
    const move=a.events.find(e=>e.kind==='move' && e.source==='boss')!;
    assert.equal(move.from!.x,start);
    assert.equal(move.to!.x,king.x);
    const cast=a.events.find(e=>e.kind==='attack' && e.source==='boss')!;
    assert.equal(cast.from!.x,king.x);
    assert.equal(cast.to!.x,spore.x);
    assert.equal(p.hp,p.maxHp);
    assert.ok(a.events.some(e=>e.kind==='miss' && e.source==='boss'));
    assert.ok(aim(a,'boss'));
    const still = createArena('mushroom-crossing', 2, team(), 1, difficulty);
    skip(still);
    assert.equal(still.players[0]!.hp,{easy:140,normal:138,hard:136}[difficulty]);
  }
});

test('菇王进逼时停在玩家安全距离之外，主动踏入红圈仍会触发近身绝击', () => {
  const a=createArena('mushroom-crossing',2,team());
  const boss=a.targets.find(t=>t.kind==='boss')!;
  const start=boss.x;
  act(a,a.active,{type:'fly',angle:45,power:31,direction:1});
  const p=a.players[0]!;
  assert.ok(boss.x<start && boss.x-p.x>closeRange);
  assert.equal(inDanger(a,p.x),false);
  act(a,a.active,{type:'move',dx:10});
  assert.equal(inDanger(a,p.x),true);
  skip(a);
  assert.equal(a.status,'lost');
  assert.match(a.message,/近身绝击/);
});

test('碎轨重锤按本轮实际掉血累计打断，换席、移动和重连保留缺口，缚藤夹全队共享', () => {
  let a = createArena('mushroom-crossing', 2, team(2).map(p=>({...p,damage:135})), 2, 'hard');
  assert.throws(() => act(a, '1', { type: 'item', target: 'boss' }), /首领/);
  assert.equal(a.relicUsed, false);
  act(a, '1', { type: 'item' });
  assert.equal(a.turn, 1);
  assert.equal(a.active, '1');
  skip(a);
  assert.throws(() => act(a, '2', { type: 'item' }), /道具/);
  skip(a);
  assert.equal(a.durability, 90);
  const hammer=a.intents.find(i=>i.text==='碎轨重锤' && i.target==='cart')!;
  assert.equal(hammer.breakDamage,169);
  const hint=a.hint;
  shot(a);
  assert.notEqual(a.hint,hint);
  assert.equal(hammer.breakDamage,169-a.lastShot!.damage);
  assert.ok(a.hint.includes(String(hammer.breakDamage)));
  assert.match(a.hint,/打断/);
  const partial=a.hint;
  a=JSON.parse(JSON.stringify(a));
  act(a,a.active,{type:'move',dx:-10});
  assert.equal(a.hint,partial);
  shot(a);
  assert.equal(a.events.filter(e=>e.kind==='block' && e.target==='boss').length,1);
  assert.ok(!a.events.some(e=>e.kind==='attack' && e.text==='碎轨重锤'));
  assert.equal(a.durability,82);
});

test('四人高伤不能跳过完整反击轮，双月印可提前破，退出不改初始人数', () => {
  const a = createArena('twilight-warden', 3, team(4).map(p => ({ ...p, damage: 9999 })), 4, 'hard');
  const boss = a.targets.find(t => t.id === 'boss')!;
  assert.equal(boss.maxHp, Math.round(1485 * 2.95));
  for(let i=0;i<3;i++) {
    shot(a,'boss');
    assert.equal(a.phase,1);
  }
  shot(a, 'boss');
  assert.equal(boss.hp, Math.round(boss.maxHp / 2));
  assert.equal(a.phase, 2);
  assert.equal(a.targets.some(t => t.id === 'lunar2'), false);
  shot(a, 'lunar0'); shot(a, 'lunar2'); shot(a, 'boss');
  assert.equal(a.lastShot!.damage, 0);
  assert.equal(a.phase, 2);
  assert.equal(a.round, 2);
  for (const id of ['3', '1']) abandon(a, id);
  assert.equal(a.players[0]!.protection, 12);
  assert.equal(a.active,'4');
  abandon(a,'4');
  assert.equal(a.phase, 3);
  assert.equal(a.players[0]!.hp, 160);
  assert.equal(boss.maxHp, Math.round(1485 * 2.95));
  for(let i=0;i<4;i++) shot(a, 'boss');
  assert.equal(a.status, 'won');
});

test('灼烧触线截停，取消旧招并清除旧段灼烧', () => {
  const a = createArena('twilight-warden', 2, team());
  const boss = a.targets.find(t => t.id === 'boss')!;
  // Isolate the 3-point DOT transition at a calibrated attack and defense.
  a.players[0]!.damage=36;
  Object.assign(boss,{maxHp:288,hp:183,armor:40,defense:18});
  boss.burn=2;
  a.players[0]!.damage=46;
  shot(a,'boss');
  assert.equal(boss.hp, 144);
  assert.equal(boss.burn, 0);
  assert.equal(a.phase, 2);
  assert.equal(a.players[0]!.hp, 160);
  assert.ok(a.events.some(e => e.kind === 'hit' && e.source === 'burn' && e.amount === 3));
  assert.equal(a.events.some(e => e.kind === 'attack'), false);
});

test('复现旧版霜羽领主 140 点暴击，新版停在 192 并产生 1 点保护，暖灯不能挡俯冲', () => {
  const a = createArena('snow-observatory', 2, team().map(p => ({ ...p, damage: 73, luck: 4, pierce:8, shred:100, crit:180 })));
  for (let i = 0; i < 4; i++) shot(a);
  Object.assign(a.targets[0]!,{maxHp:320,hp:320,armor:100,defense:8});
  a.critSeed = 1972;
  a.players[0]!.damage=73*46/36;
  shot(a,'boss');
  assert.equal(a.lastShot!.critical, true);
  assert.equal(a.lastShot!.damage, 128);
  assert.equal(a.targets.find(t => t.id === 'boss')!.hp, 192);
  assert.equal(a.players[0]!.protection, 1);
  assert.throws(() => act(a, '1', { type: 'item' }), /俯冲/);
  const before = a.players[0]!.hp;
  skip(a);
  assert.equal(a.players[0]!.hp, before - 32);
  assert.equal(a.phase, 3);
  act(a, '1', { type: 'item' });
  assert.equal(a.intents.some(i => i.text === '结霜'), false);
  assert.equal(a.intents.some(i => i.text === '霜击'), true);
});

test('映潮镜只重放提示，错封不退档，正确封镜取消反击', () => {
  const a = createArena('dew-gallery', 2, team(), 1, 'hard');
  const saved = [a.turn, a.progress, a.recommended, a.hint];
  act(a, '1', { type: 'item' });
  assert.deepEqual([a.turn, a.progress, a.recommended, a.hint], saved);
  assert.match(a.hint, /方边/);
  shot(a, 'mirror0');
  assert.equal(a.players[0]!.hp, 127);
  assert.equal(a.progress, 0);
  shot(a);
  assert.equal(a.progress, 1);
  assert.equal(a.players[0]!.hp, 127);
});

test('新号首个副本，神风和原始橡果单发均能过简单档', () => {
  const dungeon = 'first-seed';
  for (const weapon of ['01','16']) for (const stage of stageOrder(dungeonFor(dungeon))) {
    const a = createArena(dungeon, stage, [fighter({...newProfile('萌新'),weapon},'1')]);
    while (a.status === 'playing') {
      if (a.recommended) shot(a); else skip(a);
    }
    assert.equal(a.status, 'won');
    assert.equal(a.relicUsed, false);
  }
});

test('夜班车不打断重锤会被砸毁，清掉芽灵后集火能满耐久通关，暴怒不锁血', () => {
  const roster=team().map(p=>({...p,damage:180,hp:1000}));
  const idle = createArena('mushroom-crossing',2,roster,1,'hard');
  while(idle.status==='playing') skip(idle);
  assert.equal(idle.message,'蘑菇车损毁');
  const a = createArena('mushroom-crossing',2,roster,1,'hard');
  const boss=a.targets.find(t=>t.kind==='boss')!;
  const spells:string[]=[], places=new Set<number>();
  let enrages=0;
  while(a.status==='playing') {
    assert.equal(boss.guarded,false);
    const intent=a.intents.find(i=>i.source==='boss')!;
    spells.push(intent.text);
    places.add(boss.x);
    if(intent.text==='追踪毒菇') act(a,'1',{type:'hide'});
    const seq=a.seq;
    const hp=boss.hp;
    shot(a,a.round===1?'mob0':'boss');
    if(hp>boss.maxHp/2 && boss.hp<=boss.maxHp/2) assert.ok(boss.hp<boss.maxHp/2);
    const events=a.events.filter(e=>e.seq>seq);
    if(intent.text==='追踪毒菇') assert.ok(!events.some(e=>e.kind==='hit' && e.source==='boss'));
    if(intent.all) assert.ok(events.some(e=>e.kind==='hit' && e.text==='震地冲击'));
    enrages+=events.filter(e=>e.kind==='phase' && e.text==='菇王暴怒').length;
  }
  assert.deepEqual(spells.slice(0,4),['爆裂孢子','碎轨重锤','震地冲击','追踪毒菇']);
  assert.ok(places.size>=3);
  assert.equal(enrages,1);
  assert.equal(a.status,'won');
  assert.equal(a.durability,90);
  assert.equal(a.relicUsed,false);
});

test('风暴浪伤不重复，困难假鳍不消浪，真正打断仍结算蟹伤', () => {
  for (const correct of [true, false]) {
    const a = createArena('sky-harbor', 2, team(), 1, 'hard');
    skip(a);
    assert.equal(a.durability, 90);
    const fin = a.targets.find(t => t.name === (correct ? '缺口鳍' : '反光鳍'))!;
    shot(a, fin.id);
    assert.equal(a.durability, correct ? 80 : 60);
    assert.equal(a.events.filter(e => e.kind === 'hit' && e.source === 'boss' && e.target === 'ship').length, correct ? 0 : 1);
  }
});

test('困难鸣钟、俯冲和逆潮打断后，首领下一轮休整再出手', () => {
  const roster = team().map(p => ({ ...p, damage: 4000 }));
  const tree = createArena('twilight-warden', 3, roster, 1, 'hard');
  skip(tree); skip(tree);
  assert.match(tree.hint, /鸣钟/);
  shot(tree, tree.interrupt);
  const ice = createArena('snow-observatory', 2, roster, 1, 'hard');
  for (let i = 0; i < 5; i++) shot(ice);
  assert.match(ice.hint, /先收/);
  shot(ice, ice.interrupt);
  const clock = createArena('star-tide-court', 2, roster, 1, 'hard');
  for (const id of ['boss', 'mob0', 'left', 'mob1', 'right']) shot(clock, id);
  assert.equal(clock.phase, 3);
  assert.match(clock.hint, /假拍.*摆锤/);
  const before = clock.threat;
  act(clock, '1', { type: 'item' });
  assert.equal(clock.threat, before);
  shot(clock, before === 'left' ? 'right' : 'left');
  for (const arena of [tree, ice, clock]) {
    assert.equal(arena.restUntil, arena.round);
    assert.equal(arena.intents.length, 0);
    skip(arena);
    assert.ok(arena.intents.length);
  }
});
