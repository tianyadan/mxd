import { dungeonFor, petTraits, weaponTraits } from './arena-data';
import { aim, angleRange, ground, trajectory, volumes } from './arena-aim';
import { beginRound, enemyPhase, finish, hitMechanism, refresh, spawn, strike, useRelic } from './arena-rules';
import type { Look } from './look';

export { aim, angleRange, trajectory };
export { ground } from './arena-aim';
export * from './arena-data';

export type Direction = -1 | 1;
export type Difficulty = 'easy' | 'normal' | 'hard';
export interface Point { x: number; y: number }
export interface Aim { angle: number; power: number; direction: Direction }
export interface Flight { path: Point[]; hit: string }
export interface Combo { extra: 0 | 1 | 2; fork: boolean; boost: number }
export interface Bullet extends Flight { angle: number; delay: number; damage: number }
export type ShotSkill = 'basic' | 'fire' | 'ultimate';
export interface Shot extends Flight, Aim {
  playerId: string; turn: number; damage: number; skill: ShotSkill;
  bullets: Bullet[]; critical: boolean;
}
export interface BattleEvent {
  seq: number; round: number; turn: number; stage: 1 | 2;
  kind: 'shoot' | 'hit' | 'miss' | 'block' | 'heal' | 'shield' | 'skill' | 'assist' | 'mechanism'
    | 'attack' | 'summon' | 'phase' | 'death' | 'move' | 'item' | 'skip';
  source: string; target: string; duration: number;
  from?: Point; to?: Point; before?: number; after?: number; amount?: number;
  text?: string; bubble?: string; bullet?: number;
}
export type Skill = 'fire' | 'heal' | 'dew' | 'shield' | 'pet';
export interface Fighter {
  id: string; name: string; weapon: string; pet: string; outfit: string;
  look?: Look; trial?: string;
  hp: number; damage: number; form: number;
  offhand?: string; uses?: number; petStars?: number; skills?: string[]; defense?: number; agility?: number; luck?: number; armor?: number;
}
export interface Player extends Fighter {
  maxHp: number; x: number; movement: number; energy: number; rage: number; petEnergy: number;
  stamina: number; moved: number; protection: number;
  uses: number; ward: boolean; bloom: boolean;
  spirit: number; assisted: boolean; guide: boolean; barrier: number; warmed: boolean;
  shield: number; rooted: number; cooldown: Record<Skill, number>; lastAim: Aim | null;
}
export interface Target extends Point {
  id: string; name: string; kind: 'enemy' | 'boss' | 'mechanism' | 'ground' | 'plate';
  radius: number; hp: number; maxHp: number; lit: boolean; burn: number;
  stance?: number;
}
export interface Intent {
  source: string; target: string; x: number; radius: number; amount: number; text: string; all?: boolean;
}
export type ArenaAction =
  | { type: 'shoot'; power: number; angle: number; direction?: Direction; skill?: ShotSkill; combo?: Combo }
  | { type: 'move'; dx: number }
  | { type: 'item'; target?: string }
  | { type: 'rage' }
  | { type: 'skip' }
  | { type: 'skill'; skill: 'heal' | 'shield' | 'dew' | 'pet' | 'offhand'; target?: string }
  | { type: 'assist'; skill: 'guide' | 'shield' | 'heal'; target?: string };

export interface Arena {
  dungeonId: string; stage: 1 | 2; status: 'playing' | 'won' | 'lost'; round: number; turn: number;
  difficulty: Difficulty; practice: boolean; seq: number; events: BattleEvent[]; prevWind: number;
  intents: Intent[]; phaseRound: number; restUntil: number; relic: string; relicUsed: boolean;
  limit: number; active: string; players: Player[]; targets: Target[]; wind: number;
  objective: string; hint: string; warning: string; message: string; lastShot: Shot | null;
  progress: number; phase: number; durability: number; sand: number; flags: number[];
  interrupt: string; waiting: boolean; recommended: string; threat: string;
  windSeed: number; critSeed: number;
}

type EventInput = Omit<BattleEvent, 'seq' | 'round' | 'turn' | 'duration' | 'stage'> & { duration?: number };

/** 同一关内单调递增，默认零时长事件与上一动作同时完成。 */
export function emit(a: Arena, event: EventInput): BattleEvent {
  const record = { duration: 0, ...event, stage: a.stage, round: a.round, turn: a.turn, seq: ++a.seq };
  a.events.push(record);
  return record;
}

export function playbackDuration(a: Arena, afterSeq: number): number {
  return a.events.reduce((ms, event) => ms + (event.seq > afterSeq ? event.duration : 0), 0);
}

export function comboCost(combo?: Combo): number {
  if (combo === undefined) return 0;
  if (!combo || typeof combo !== 'object' || Array.isArray(combo)
    || Object.keys(combo).some(key => !['extra', 'fork', 'boost'].includes(key))
    || ![0, 1, 2].includes(combo.extra) || typeof combo.fork !== 'boolean'
    || ![0, 10, 20, 30, 40, 50].includes(combo.boost)) throw new Error('投射组合无效');
  return [0, 20, 36][combo.extra]! + (combo.fork ? 28 : 0) + [0, 8, 14, 20, 26, 34][combo.boost / 10]!;
}

/** 预览与实际投射共用中心角。临界角整组三路向内移动，不能把两路挤成同一路。 */
export function comboAngles(weapon: string, angle: number, combo?: Combo): number[] {
  if (!combo?.fork) return [angle];
  const [min, max] = angleRange(weapon);
  const center = Math.max(min + 6, Math.min(max - 6, angle));
  return [center, center + 6, center - 6];
}

export function chargePower(ms: number): number {
  return Math.min(100, Math.max(0, Math.floor(ms / 16)));
}

function startTurn(a: Arena, p: Player): void {
  a.active = p.id;
  a.turn++;
  p.movement = p.rooted ? 0 : 90 + Math.min(30, p.agility ?? 0);
  p.moved = 0;
  if (a.round > 1) {
    p.stamina = Math.min(100, p.stamina + 60);
    p.energy = Math.min(3, p.energy + 1);
    p.petEnergy = Math.min(60, p.petEnergy + 10);
    for (const key of Object.keys(p.cooldown) as Skill[]) p.cooldown[key] = Math.max(0, p.cooldown[key] - 1);
  }
  p.guide = a.stage === 1 && dungeonFor(a.dungeonId).rule === 'first-seed';
  refresh(a);
}

export function createArena(dungeonId: string, stage: 1 | 2, players: Fighter[], partySize = players.length,
  difficulty: Difficulty = 'easy'): Arena {
  const dungeon = dungeonFor(dungeonId);
  if (!['easy', 'normal', 'hard'].includes(difficulty)) throw new Error('未知副本难度');
  if (stage !== 1 && stage !== 2) throw new Error('找不到关卡');
  if (!players.length || players.length > partySize || partySize > 4 || !Number.isInteger(partySize) ||
    new Set(players.map(p => p.id)).size !== players.length) throw new Error('队伍需要 1 至 4 名不同的玩家');
  const seats: Player[] = players.map((p, i) => {
    const hp = (p as Player).maxHp ?? p.hp;
    if (!p.id || !Number.isFinite(hp) || hp <= 0 || !Number.isFinite(p.damage) || p.damage <= 0) throw new Error('角色信息无效');
    return {
      ...p, ...(p.skills ? { skills: p.skills.slice() } : {}), ...(p.look ? { look: { ...p.look } } : {}), maxHp: hp, hp,
      x: dungeon.rule === 'dew-gallery' && stage === 1 ? [640, 550, 730, 820][i]! : 126 + i * 70,
      movement: 0, moved: 0, stamina: 100, protection: 0, energy: 3, rage: 0, petEnergy: 30, spirit: 0, assisted: false,
      guide: false, barrier: 0, warmed: false, shield: 0, rooted: 0, lastAim: null,
      cooldown: { fire: 0, heal: 0, dew: 0, pet: 0, shield: 0 },
      uses: p.uses ?? (p.offhand ? 1 : 0), ward: false, bloom: false,
    };
  });
  const a: Arena = {
    dungeonId, stage, players: seats, status: 'playing', round: 1, active: '', turn: 0,
    difficulty, practice: false, seq: 0, events: [], prevWind: 0,
    intents: [], phaseRound: 0, restUntil: 0, relic: '', relicUsed: false,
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
  const before = a.seq;
  enemyPhase(a);
  const duration = playbackDuration(a, before);
  if (duration > 3500) {
    for (const event of a.events) {
      if (event.seq > before) event.duration = Math.floor(event.duration * 3500 / duration);
    }
  }
  if (a.status !== 'playing') return;
  if (a.round >= a.limit) { finish(a, false, '已达轮数上限'); return; }
  for (const p of a.players) {
    p.shield = Math.max(0, p.shield - 1);
    p.rooted = Math.max(0, p.rooted - 1);
  }
  a.prevWind = a.wind;
  a.round++;
  a.events = a.events.filter(event => event.round >= a.round - 1);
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

function support(a: Arena, source: Player, p: Player, kind: 'heal' | 'shield' | 'assist' | 'skill',
  text: string, before: number, after: number): void {
  emit(a, {
    kind, source: source.id, target: p.id, before, after, amount: after - before, text,
    from: { x: source.x, y: ground - 70 }, to: { x: p.x, y: ground - 70 }, duration: 480,
  });
}

function heal(a: Arena, source: Player, p: Player, amount: number, text: string): void {
  if (p.hp <= 0 || p.hp >= p.maxHp) throw new Error('请选择生命未满的存活队员');
  const before = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + amount);
  support(a, source, p, 'heal', text, before, p.hp);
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
      support(a, p, ally, 'assist', '引路', 0, 1);
      break;
    case 'shield':
      if (ally.barrier) throw new Error('已有微光护佑');
      ally.barrier = 12;
      support(a, p, ally, 'shield', '微光护佑', 0, ally.barrier);
      break;
    case 'heal':
      if (ally.warmed) throw new Error('已受暖芽治疗');
      heal(a, p, ally, 18, '暖芽');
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
  if (skill !== 'dew' && action.target !== undefined && action.target !== p.id) throw new Error('该技能仅可对自己使用');
  if (skill === 'offhand') {
    if (!p.offhand || p.uses < 1) throw new Error('副手不可用');
    if (p.offhand === '01') heal(a, p, p, 30, '晨露铃');
    else {
      p.ward = true;
      support(a, p, p, 'shield', '叶脉护符', 0, 4);
    }
    p.uses--;
    a.message = p.offhand === '01' ? '晨露铃恢复生命' : '叶脉护符抵挡伤害';
    return;
  }
  checkSkill(p, skill);
  switch (skill) {
    case 'heal': heal(a, p, p, 38, '回春芽'); a.message = '回春芽恢复生命'; break;
    case 'dew': {
      const ally = a.players.find(other => other.id === (action.target ?? p.id));
      if (!ally) throw new Error('队员不在场');
      heal(a, p, ally, 30, '露滴');
      a.message = '露滴治疗了 ' + ally.name;
      break;
    }
    case 'shield':
      support(a, p, p, 'shield', '叶片盾', p.shield, 2);
      p.shield = 2;
      a.message = '叶片盾已展开';
      break;
    case 'pet': {
      const stars = p.petStars ?? 1;
      const traits = petTraits(p.pet);
      if (traits.skill === 'root') {
        support(a, p, p, 'skill', traits.label, p.rooted, 2);
        p.rooted = 2;
      } else heal(a, p, p, stars >= 5 ? 36 : stars >= 3 ? 28 : 20, traits.label);
      a.message = traits.label;
      break;
    }
    default: throw new Error('未知技能');
  }
  if (skill === 'pet') p.petEnergy -= 30;
  else p.energy -= skill === 'shield' ? 1 : 2;
  p.cooldown[skill] = skill === 'heal' ? 4 : 3;
}

/** 蓄力和松手共用同一套校验。失败不改变费用、冷却或随机数状态。 */
export function validateShot(p: Player, skill: ShotSkill = 'basic', combo?: Combo): void {
  if (p.hp <= 0) throw new Error('倒下的队员不能投射');
  const cost = comboCost(combo);
  if (skill !== 'basic' && skill !== 'fire' && skill !== 'ultimate') throw new Error('未知投射技能');
  if (skill !== 'basic' && cost) throw new Error('星火果和必杀不能叠加投射组合');
  if (cost > p.stamina) throw new Error('体力还差 ' + (cost - p.stamina) + ' 点');
  if (skill === 'fire') checkSkill(p, 'fire');
  if (skill === 'ultimate' && p.rage < 100) throw new Error('怒气不足');
}

/** 每拍中、上、下三路。所有轨迹以松手时的同一帧做碰撞检测。 */
function volley(a: Arena, aim: Aim, angles: number[], repeats: number): Bullet[] {
  const routes = angles.map(angle => ({ ...trajectory(a, angle, aim.power, aim.direction), angle }));
  const bullets: Bullet[] = [];
  for (let beat = 0; beat <= repeats; beat++) {
    for (const route of routes) bullets.push({ ...route, damage: 0, delay: beat * 140 });
  }
  return bullets;
}

// 按弹序记录落点，再按目标审核这一次行动的总伤害。只有一次转阶段、溢出保护和灼烧。
function resolveHits(a: Arena, shot: Shot, targets: Target[], unit: number, range: number): void {
  const source = shot.playerId;
  const contacts = new Map<Target, BattleEvent[]>();
  for (const [bullet, projectile] of shot.bullets.entries()) {
    const from = projectile.path[0]!;
    const to = projectile.path[projectile.path.length - 1]!;
    const direct = targets.find(t => t.id === projectile.hit);
    if (direct && (direct.kind === 'ground' || direct.kind === 'mechanism' || direct.stance !== undefined)) {
      if (bullet === 0) {
        const before = a.progress;
        hitMechanism(a, direct);
        emit(a, { kind: 'mechanism', source, target: direct.id, from, to, bullet, text: a.message, before, after: a.progress });
        if (a.status !== 'playing') return;
      }
      continue;
    }
    let hit = false;
    for (const t of targets) {
      if (t.hp <= 0 || t.stance !== undefined ||
          !volumes(t).some(v => Math.hypot(v.x - to.x, v.y - to.y) <= range + v.radius)) continue;
      const record = emit(a, { kind: 'hit', source, target: t.id, from, to, bullet });
      if (!contacts.has(t)) contacts.set(t, []);
      contacts.get(t)!.push(record);
      hit = true;
    }
    if (!hit) emit(a, { kind: 'miss', source, target: '', from, to, bullet, text: '落空' });
  }
  for (const [t, impacts] of contacts) {
    let hp = t.hp;
    const total = Math.round(unit * impacts.length);
    let remaining = a.status === 'playing' ? strike(a, t, total, shot.skill === 'fire') : 0;
    shot.damage += remaining;
    for (const [index, impact] of impacts.entries()) {
      // 累计后相减，避免九枚分别取整将 87 点变成 90 点。锁血后的余弹不再扣血。
      const nominal = Math.round(unit * (index + 1)) - Math.round(unit * index);
      const dealt = Math.min(remaining, nominal);
      const projectile = shot.bullets[impact.bullet!]!;
      projectile.damage += dealt;
      impact.before = hp;
      impact.amount = dealt;
      hp -= dealt;
      impact.after = hp;
      remaining -= dealt;
      if (!dealt) {
        impact.kind = hp ? 'block' : 'miss';
        impact.text = hp ? (index ? '护盾' : a.message) : '已击败';
      }
    }
  }
}

function shoot(a: Arena, p: Player, action: Extract<ArenaAction, {type: 'shoot'}>): void {
  const { angle, power, direction = 1, skill = 'basic', combo } = action;
  const [min, max] = angleRange(p.weapon);
  if (!Number.isFinite(angle) || angle < min || angle > max || !Number.isInteger(power) || power < 0 || power > 100 ||
    (direction !== -1 && direction !== 1)) throw new Error('角度、方向或力度不合法');
  validateShot(p, skill, combo);
  const angles = comboAngles(p.weapon, angle, combo);
  const extra = combo?.extra ?? 0;
  const aim = { angle: angles[0]!, power, direction };
  const bullets = volley(a, aim, angles, extra);
  const primary = bullets[0]!;
  p.stamina -= comboCost(combo);
  if (skill === 'fire') {
    p.energy -= 2;
    p.cooldown.fire = 3;
  }
  if (skill === 'ultimate') p.rage = 0;
  p.lastAim = aim;
  const weapon = weaponTraits(p.weapon);
  const range = (skill === 'fire' ? 125 : 35) + weapon.extraRange;
  const ratio = skill === 'fire' ? 46 / 36 : skill === 'ultimate' ? weapon.ultimate :
    [1, .6, .45][extra]! * (combo?.fork ? .4 : 1) * (100 + (combo?.boost ?? 0)) / 100;
  const stars = p.petStars ?? 1;
  const modifier = !p.rooted ? 1 : stars >= 5 ? .9 : stars >= 3 ? .88 : .85;
  const wanted = a.targets.find(t => t.id === a.recommended);
  const end = primary.path[primary.path.length - 1]!;
  a.message = wanted ? ((end.x - wanted.x) * direction < 0 ? '再多蓄一会' : '提前松手') : '落空';
  // 旧版纯机关投射不消耗暴击序列，普通单发读档复现仍沿用该顺序。
  const target = a.targets.find(t => t.id === primary.hit);
  const canCrit = bullets.length > 1 || !target || target.hp > 0;
  if (canCrit) a.critSeed = (Math.imul(a.critSeed, 1664525) + 1013904223) >>> 0;
  const critical = canCrit && a.critSeed / 4294967296 < Math.min(.2, (p.luck ?? 0) * .005);
  const shot: Shot = { ...aim, hit: primary.hit, path: primary.path, damage: 0, turn: a.turn, playerId: p.id, skill, bullets, critical };
  a.lastShot = shot;
  const flightMs = Math.min(610, Math.max(285, ...bullets.map(b => b.path.length * 16)));
  emit(a, { kind: 'shoot', source: p.id, target: shot.hit, from: shot.path[0], to: end,
    duration: flightMs + extra * 140, text: skill === 'fire' ? '星火果' : skill === 'ultimate' ? '必杀' : '种子弹' });
  resolveHits(a, shot, a.targets.slice(), p.damage * ratio * (critical ? 1.5 : 1) * modifier, range);
  if (shot.damage) {
    if (skill !== 'ultimate') p.rage = Math.min(100, p.rage + 25);
    if (petTraits(p.pet).passive === 'light' && stars >= 2) {
      p.petEnergy = Math.min(60, p.petEnergy + (stars >= 4 ? 6 : 3));
    }
  }
}

export function act(a: Arena, playerId: string, action: ArenaAction): void {
  if (a.status !== 'playing') throw new Error('本关已经结束');
  const index = a.players.findIndex(p => p.id === playerId);
  const p = a.players[index];
  if (!p || !action || typeof action !== 'object') throw new Error('无效的行动者或指令');
  if (action.type !== 'shoot' && 'combo' in action) throw new Error('只有基础投射允许组合');
  if (action.type === 'assist') { assist(a, p, action); return; }
  if (playerId !== a.active || p.hp <= 0) throw new Error('还没轮到你行动');
  switch (action.type) {
    case 'move': {
      if (!Number.isSafeInteger(action.dx) || !action.dx || !p.movement) throw new Error('无法移动');
      const dx = Math.sign(action.dx) * Math.min(Math.abs(action.dx), p.movement);
      let x = Math.min(1220, Math.max(60, p.x + dx));
      for (const t of a.targets) {
        if (t.hp <= 0) continue;
        const gap = t.radius + 26;
        if (dx > 0 && t.x > p.x) x = Math.min(x, Math.max(p.x, t.x - gap));
        if (dx < 0 && t.x < p.x) x = Math.max(x, Math.min(p.x, t.x + gap));
      }
      // 来回、分段按累计实走距离计费。撞墙或被敌人拦下的路程不收费。
      const distance = Math.abs(x - p.x);
      const cost = Math.ceil((p.moved + distance) / 3) - Math.ceil(p.moved / 3);
      if (cost > p.stamina) throw new Error('移动体力不足');
      p.stamina -= cost;
      p.moved += distance;
      p.movement -= distance;
      if (distance) emit(a, { kind: 'move', source: p.id, target: p.id, from: { x: p.x, y: ground }, to: { x, y: ground } });
      p.x = x;
      refresh(a);
      return;
    }
    case 'shoot': shoot(a, p, action); break;
    case 'skill': useSkill(a, p, action); break;
    case 'item': useRelic(a, action.target); return;
    case 'rage':
      if (!a.practice) throw new Error('仅可在练习场补充怒气');
      if (p.rage >= 100) throw new Error('怒气已满');
      emit(a, { kind: 'skill', source: p.id, target: p.id, before: p.rage, after: 100, text: '试招 · 怒气已满' });
      p.rage = 100;
      return;
    case 'skip':
      a.message = p.name + ' 跳过了行动';
      emit(a, { kind: 'skip', source: p.id, target: p.id, text: a.message });
      break;
    default: throw new Error('不支持的行动');
  }
  advanceTurn(a, index + 1);
}
