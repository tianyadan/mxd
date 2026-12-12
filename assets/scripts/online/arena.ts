import { dungeonFor, petTraits, weaponTraits } from './arena-data';
import { aim, angleRange, trajectory, volumes } from './arena-aim';
import { beginRound, enemyPhase, finish, hitMechanism, refresh, spawn, strike } from './arena-rules';

export { aim, angleRange, trajectory };
export { ground } from './arena-aim';
export * from './arena-data';

export type Direction = -1 | 1;
export interface Point { x: number; y: number }
export interface Aim { angle: number; power: number; direction: Direction }
export interface Flight { path: Point[]; hit: string }
export interface Shot extends Flight, Aim { playerId: string; turn: number; damage: number }
export type Skill = 'fire' | 'heal' | 'dew' | 'shield' | 'pet';
export interface Fighter {
  id: string; name: string; weapon: string; pet: string; outfit: string;
  hp: number; damage: number; form: number;
  offhand?: string; uses?: number; petStars?: number; skills?: string[]; defense?: number; agility?: number; luck?: number; armor?: number;
}
export interface Player extends Fighter {
  maxHp: number; x: number; movement: number; energy: number; rage: number; petEnergy: number;
  uses: number; ward: boolean; bloom: boolean;
  spirit: number; assisted: boolean; guide: boolean; barrier: number; warmed: boolean;
  shield: number; rooted: number; cooldown: Record<Skill, number>; lastAim: Aim | null;
}
export interface Target extends Point {
  id: string; name: string; kind: 'enemy' | 'boss' | 'mechanism' | 'ground' | 'plate';
  radius: number; hp: number; maxHp: number; lit: boolean; burn: number;
}
export type ArenaAction =
  | { type: 'shoot'; power: number; angle: number; direction?: Direction; skill?: 'basic' | 'fire' | 'ultimate' }
  | { type: 'move'; dx: number }
  | { type: 'skip' }
  | { type: 'skill'; skill: 'heal' | 'shield' | 'dew' | 'pet' | 'offhand'; target?: string }
  | { type: 'assist'; skill: 'guide' | 'shield' | 'heal'; target?: string };

export interface Arena {
  dungeonId: string; stage: 1 | 2; status: 'playing' | 'won' | 'lost'; round: number; turn: number;
  limit: number; active: string; players: Player[]; targets: Target[]; wind: number;
  objective: string; hint: string; warning: string; message: string; lastShot: Shot | null;
  progress: number; phase: number; durability: number; sand: number; flags: number[];
  interrupt: string; waiting: boolean; recommended: string; threat: string;
  windSeed: number; critSeed: number;
}
export function chargePower(ms: number): number {
  return Math.min(100, Math.max(0, Math.floor(ms / 16)));
}

function startTurn(a: Arena, p: Player): void {
  a.active = p.id;
  a.turn++;
  p.movement = p.rooted ? 0 : 90 + Math.min(30, p.agility ?? 0);
  if (a.round > 1) {
    p.energy = Math.min(3, p.energy + 1);
    p.petEnergy = Math.min(60, p.petEnergy + 10);
    for (const key of Object.keys(p.cooldown) as Skill[]) p.cooldown[key] = Math.max(0, p.cooldown[key] - 1);
  }
  p.guide = a.stage === 1 && dungeonFor(a.dungeonId).rule === 'first-seed';
  refresh(a);
}

export function createArena(dungeonId: string, stage: 1 | 2, players: Fighter[], partySize = players.length): Arena {
  const dungeon = dungeonFor(dungeonId);
  if (stage !== 1 && stage !== 2) throw new Error('找不到关卡');
  if (!players.length || players.length > partySize || partySize > 4 || !Number.isInteger(partySize) ||
    new Set(players.map(p => p.id)).size !== players.length) throw new Error('队伍需要 1 至 4 名不同的玩家');
  const seats: Player[] = players.map((p, i) => {
    const hp = (p as Player).maxHp ?? p.hp;
    if (!p.id || !Number.isFinite(hp) || hp <= 0 || !Number.isFinite(p.damage) || p.damage <= 0) throw new Error('角色信息无效');
    return {
      ...p, ...(p.skills ? { skills: p.skills.slice() } : {}), maxHp: hp, hp,
      x: dungeon.rule === 'dew-gallery' && stage === 1 ? [640, 550, 730, 820][i]! : 126 + i * 70,
      movement: 0, energy: 3, rage: 0, petEnergy: 30, spirit: 0, assisted: false,
      guide: false, barrier: 0, warmed: false, shield: 0, rooted: 0, lastAim: null,
      cooldown: { fire: 0, heal: 0, dew: 0, pet: 0, shield: 0 },
      uses: p.uses ?? (p.offhand ? 1 : 0), ward: false, bloom: false,
    };
  });
  const a: Arena = {
    dungeonId, stage, players: seats, status: 'playing', round: 1, active: '', turn: 0,
    limit: dungeon.limits[stage - 1]!, wind: 0, targets: [], objective: '', hint: '', warning: '',
    message: '', lastShot: null, progress: 0, phase: 1, durability: 0, sand: 0, flags: [0, 0, 0],
    interrupt: '', waiting: false, recommended: '', threat: '',
    windSeed: Math.floor(Math.random() * 4294967296), critSeed: Math.floor(Math.random() * 4294967296),
  };
  spawn(a, partySize);
  beginRound(a);
  startTurn(a, seats[0]!);
  return a;
}

function advanceTurn(a: Arena, index: number): void {
  if (a.status !== 'playing') return;
  const next = a.players.slice(index).find(p => p.hp > 0);
  if (next) { startTurn(a, next); return; }
  enemyPhase(a);
  if (a.status !== 'playing') return;
  if (a.round >= a.limit) { finish(a, false, '已达轮数上限'); return; }
  for (const p of a.players) {
    p.shield = Math.max(0, p.shield - 1);
    p.rooted = Math.max(0, p.rooted - 1);
  }
  a.round++;
  beginRound(a);
  startTurn(a, a.players.find(p => p.hp > 0)!);
}

export function abandon(a: Arena, id: string): void {
  const index = a.players.findIndex(p => p.id === id);
  if (index < 0 || a.status !== 'playing') return;
  a.players.splice(index, 1);
  if (!a.players.some(p => p.hp > 0)) finish(a, false, '没有可继续行动的队员');
  else if (id === a.active) advanceTurn(a, index);
  else refresh(a);
}

function heal(p: Player, amount: number): void {
  if (p.hp <= 0 || p.hp >= p.maxHp) throw new Error('请选择生命未满的存活队员');
  p.hp = Math.min(p.maxHp, p.hp + amount);
}

function assist(a: Arena, p: Player, action: Extract<ArenaAction, {type: 'assist'}>): void {
  if (p.hp !== 0) throw new Error('仅倒下的队员可助战');
  const ally = a.players.find(t => t.id === a.active);
  if (!ally || !ally.hp || (action.target !== undefined && action.target !== ally.id)) throw new Error('只能助力当前行动者');
  const cost = action.skill === 'heal' ? 2 : 1;
  if (p.assisted || p.spirit < cost) throw new Error('本轮已助战或精灵能量不足');
  switch (action.skill) {
    case 'guide':
      if (ally.guide) throw new Error('已有完整预览');
      ally.guide = true;
      break;
    case 'shield':
      if (ally.barrier) throw new Error('已有微光护佑');
      ally.barrier = 12;
      break;
    case 'heal':
      if (ally.warmed) throw new Error('已受暖芽治疗');
      heal(ally, 18);
      ally.warmed = true;
      break;
    default: throw new Error('未知助力');
  }
  p.spirit -= cost;
  p.assisted = true;
  a.message = p.name + ' 助力了 ' + ally.name;
}

function checkSkill(p: Player, skill: Skill): void {
  if (skill !== 'pet' && p.skills && !p.skills.includes(skill)) throw new Error('本局未装备该技能');
  if (p.cooldown[skill]) throw new Error('技能尚未冷却');
  if (skill === 'pet') {
    if (!p.pet || p.petEnergy < 30) throw new Error('未携带宠物或宠物能量不足');
  } else if (p.energy < (skill === 'shield' ? 1 : 2)) throw new Error('角色能量不足');
}

function useSkill(a: Arena, p: Player, action: Extract<ArenaAction, {type: 'skill'}>): void {
  const skill = action.skill;
  if (skill === 'offhand') {
    if (!p.offhand || p.uses < 1) throw new Error('副手不可用');
    if (p.offhand === '01') heal(p, 30);
    else p.ward = true;
    p.uses--;
    a.message = p.offhand === '01' ? '晨露铃恢复生命' : '叶脉护符抵挡伤害';
    return;
  }
  checkSkill(p, skill);
  switch (skill) {
    case 'heal': heal(p, 38); a.message = '回春芽恢复生命'; break;
    case 'dew': {
      const ally = a.players.find(other => other.id === (action.target ?? p.id));
      if (!ally) throw new Error('队员不在场');
      heal(ally, 30);
      a.message = '露滴治疗了 ' + ally.name;
      break;
    }
    case 'shield': p.shield = 2; a.message = '叶片盾已展开'; break;
    case 'pet': {
      const stars = p.petStars ?? 1;
      const traits = petTraits(p.pet);
      if (traits.skill === 'root') p.rooted = 2;
      else heal(p, stars >= 5 ? 36 : stars >= 3 ? 28 : 20);
      a.message = traits.label;
      break;
    }
    default: throw new Error('未知技能');
  }
  if (skill === 'pet') p.petEnergy -= 30;
  else p.energy -= skill === 'shield' ? 1 : 2;
  p.cooldown[skill] = skill === 'heal' ? 4 : 3;
}

function shoot(a: Arena, p: Player, action: Extract<ArenaAction, {type: 'shoot'}>): void {
  const { angle, power, direction = 1, skill = 'basic' } = action;
  const [min, max] = angleRange(p.weapon);
  if (!Number.isFinite(angle) || angle < min || angle > max || !Number.isInteger(power) || power < 0 || power > 100 ||
    (direction !== -1 && direction !== 1)) throw new Error('角度、方向或力度不合法');
  if (skill !== 'basic' && skill !== 'fire' && skill !== 'ultimate') throw new Error('未知投射技能');
  if (skill === 'fire') {
    checkSkill(p, 'fire');
    p.energy -= 2;
    p.cooldown.fire = 3;
  }
  if (skill === 'ultimate') {
    if (p.rage < 100) throw new Error('怒气不足');
    p.rage = 0;
  }
  p.lastAim = { angle, power, direction };
  const flight = trajectory(a, angle, power, direction);
  const shot: Shot = { ...p.lastAim, ...flight, damage: 0, turn: a.turn, playerId: p.id };
  a.lastShot = shot;
  const hit = a.targets.find(t => t.id === flight.hit);
  const end = flight.path[flight.path.length - 1]!;
  const wanted = a.targets.find(t => t.id === a.recommended);
  a.message = wanted ? ((end.x - wanted.x) * direction < 0 ? '再多蓄一会' : '提前松手') : '落空';
  if (hit && (hit.kind === 'ground' || hit.kind === 'mechanism')) {
    hitMechanism(a, hit);
    return;
  }
  const weapon = weaponTraits(p.weapon);
  const range = (skill === 'fire' ? 125 : 35) + weapon.extraRange;
  const ratio = skill === 'fire' ? 46 / 36 : skill === 'ultimate' ? weapon.ultimate : 1;
  a.critSeed = (Math.imul(a.critSeed, 1664525) + 1013904223) >>> 0;
  const critical = a.critSeed / 4294967296 < Math.min(.2, (p.luck ?? 0) * .005);
  const stars = p.petStars ?? 1;
  const modifier = !p.rooted ? 1 : stars >= 5 ? .9 : stars >= 3 ? .88 : .85;
  const damage = Math.round(p.damage * ratio * (critical ? 1.5 : 1) * modifier);
  for (const target of a.targets) {
    if (!target.hp || !volumes(target).some(v => Math.hypot(v.x - end.x, v.y - end.y) <= range + v.radius)) continue;
    shot.damage += strike(a, target, damage, skill === 'fire');
    if (a.status !== 'playing') return;
  }
  if (shot.damage) {
    if (skill !== 'ultimate') p.rage = Math.min(100, p.rage + 25);
    if (petTraits(p.pet).passive === 'light' && stars >= 2) p.petEnergy = Math.min(60, p.petEnergy + (stars >= 4 ? 6 : 3));
  }
}

export function act(a: Arena, playerId: string, action: ArenaAction): void {
  if (a.status !== 'playing') throw new Error('本关已经结束');
  const index = a.players.findIndex(p => p.id === playerId);
  const p = a.players[index];
  if (!p || !action) throw new Error('无效的行动者或指令');
  if (action.type === 'assist') { assist(a, p, action); return; }
  if (playerId !== a.active || p.hp <= 0) throw new Error('还没轮到你行动');
  switch (action.type) {
    case 'move': {
      if (!Number.isFinite(action.dx) || !action.dx || !p.movement) throw new Error('无法移动');
      const dx = Math.sign(action.dx) * Math.min(Math.abs(action.dx), p.movement);
      let x = Math.min(1220, Math.max(60, p.x + dx));
      for (const t of a.targets) {
        if (t.hp <= 0) continue;
        const gap = t.radius + 26;
        if (dx > 0 && t.x > p.x) x = Math.min(x, Math.max(p.x, t.x - gap));
        if (dx < 0 && t.x < p.x) x = Math.max(x, Math.min(p.x, t.x + gap));
      }
      p.movement -= Math.abs(x - p.x);
      p.x = x;
      refresh(a);
      return;
    }
    case 'shoot': shoot(a, p, action); break;
    case 'skill': useSkill(a, p, action); break;
    case 'skip': a.message = p.name + ' 跳过了行动'; break;
    default: throw new Error('不支持的行动');
  }
  advanceTurn(a, index + 1);
}
