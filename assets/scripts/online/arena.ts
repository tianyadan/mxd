import { lampCapacity } from './first-seed';
import { soulTurn, useSoul, type Gift, type Soul, type SoulAction, type SoulBuff } from './duel-souls';
import { petShell, petSkillCost, petTurn } from './pets';
import { followPet, petAttackState } from './pet-attack';
import { arrivalMs, scheduleVolley, scheduleWave, type SkyInterval } from './flight-clock';
import type { Terrain, Crater } from './duel-shapes';
import { pickDuelMap, duelSpawns, duelPool, duelMaps } from './duel-maps';
import { carveVolley } from './duel-craters';
import { type Ratings, actionDelay, boostLevels, comboTotal, critBonus, critRate, duelRecovery, enemyPeriod, maxStamina,
  spiritUltimate, toolsCost, waveMultiplier, perBullet, poisonTick, stolen, tally } from './combat';
import { isMeadow, stageOrder, type Stage, dungeonRounds, dungeonFor, defaultSkills, skillLoadout, type Tactic, ultimateMs, finisher, weaponTraits } from './arena-data';
import { previewWalk, distanceUnit, aim, angleRange, ground, trajectory, volumes, planeRoute, type PlaneRoute } from './arena-aim';
import { beginRound, enemyPhase, finish, hitMechanism, refresh, seatX, spawn, strike, useRelic } from './arena-rules';
import { orbTypes, type OrbKind, type EquippedOrb } from './orbs';
import { offhands, offhandHeal, offhandWard } from './progression-data';
import { canDefeat, guardDamage } from './arena-enemies';
import { pveImpact } from './encounter';
import { duelLimit, duelOver, duelTargets, sameTeam, duelTurn, duelStats, duelMultiplier, duelImpact } from './duel';
import type { Guard } from './meadow';
import type { Look } from './look';
import type { EquippedCard } from './cards';
import type { TrainingStat } from './training';
import type { Slot, Study } from './pack';
import { tacticState, useTactic, type TacticId, type TacticLevels, type TacticUses } from './tactics';

export { aim, angleRange, trajectory };
export { ground } from './arena-aim';
export * from './arena-data';

export type Direction = -1 | 1;
export type Difficulty = 'easy' | 'normal' | 'hard';
export interface Point { x: number; y: number }
export interface Aim { angle: number; power: number; direction: Direction }
/** Empty hit can still mean a ground impact. An off-map path has no impact. */
export interface Flight { simMs?:number; path: Point[]; hit: string; offMap?: true; terrainHit?:boolean }
export interface Combo {
  extra: 0 | 1 | 2 | readonly (1 | 2)[];
  fork: boolean;
  boost: number | readonly number[];
}
export interface Bullet extends Flight { flightMs?:number; sky?:SkyInterval; crater?:Crater; angle: number; delay: number; damage: number }
export type ShotSkill = 'basic' | 'ultimate' | 'pet';
export interface Shot extends Flight, Aim {
  playerId: string; turn: number; damage: number; skill: ShotSkill;
  soul?:SoulBuff;
  bullets: Bullet[]; critical: boolean; combo?: Combo;
}
export interface BattleEvent {
  seq: number; round: number; turn: number; stage: Stage;
  kind: 'ultimate' | 'shoot' | 'hit' | 'miss' | 'block' | 'heal' | 'shield' | 'skill' | 'assist' | 'mechanism'
    | 'attack' | 'summon' | 'phase' | 'death' | 'fall' | 'move' | 'item' | 'skip';
  source: string; target: string; duration: number;
  from?: Point; to?: Point; before?: number; after?: number; amount?: number;
  petSkill?: string;
  soulGift?: Gift;
  petStrike?: 'ram';
  critical?: boolean;
  craterTimes?: number[]; // public impact clock when the shooter is concealed
  staminaAfter?: number; text?: string; bubble?: string; bullet?: number; flight?: PlaneRoute; cast?: string;
}
// Public, equipped-only snapshot at entry. No account or inventory records.
export interface BattleProfile {
  level: number; xp: number; power: number; petLevel: number;
  baseDamage?: number;
  offhandLevel?: number;
  training?: Record<TrainingStat, number>;
  cards?: EquippedCard[];
  studies: Record<Study, number>; worn: Partial<Record<Slot, string>>;
}
export interface Fighter extends Ratings {
  vipLevel?: number;
  fashionGlow?: import('./smith').FashionGlow;
  tacticLevels?:TacticLevels;
  team?:0|1;
  gilded?: {weapon:boolean;body:boolean;hat:boolean};
  orbs?:EquippedOrb[];
  effect?: string;
  craterStars?: number;
  ultimateSkin?: string;
  display?: BattleProfile;
  id: string; name: string; weapon: string; pet: string; outfit: string;
  look?: Look; trial?: string;
  hp: number; damage: number; form: number; weaponLevel?: number;
  offhand?: string; uses?: number; petStars?: number; skills?: Tactic[];
}
export interface Player extends Fighter {
  tacticUses?:TacticUses;
  tacticTurn?:number;
  guided?:true; // Next shot tracks visible enemies. The guide flag below only previews landings.
  noPit?:number;
  weaken?:number;
  petBoost?: number;
  y?:number; duelTempo?: number; frost?:number;
  orbReady?:Partial<Record<OrbKind,number>>;
  maxHp: number; x: number; facing: Direction; rage: number; petEnergy: number;
  skills:Tactic[]; hideUses:number; hideUntil:number; hidden:boolean; extraDelay:number; hideAt:number; flyAt:number;
  stamina: number; maxStamina:number; readyAt:number; turns:number; poison?:Poison; moved: number; protection: number;
  uses: number; ward: boolean;
  soul?:Soul; soulBuff?:SoulBuff; forfeit?:true;
  spirit: number; assisted: boolean; guide: boolean; barrier: number; warmed: boolean;
  shield: number; rooted: number; lastAim: Aim | null;
}
export interface Poison { amount:number; left:number }
export interface Target extends Point, Ratings {
  weaken?:number;
  footY?:number; chill?:number; hidden?:boolean;
  guard?: Guard;
  behavior?: 'melee' | 'ranged';
  spawnX?: number;
  poison?:Poison;
  id: string; name: string; kind: 'enemy' | 'boss' | 'mechanism' | 'ground' | 'plate';
  radius: number; hp: number; maxHp: number; lit: boolean; burn: number;
  stance?: number; guarded?: boolean;
}
export interface Intent {
  /** Remaining damage the party must inflict before this attack to interrupt it. */
  breakDamage?: number;
  source: string; target: string; x: number; radius: number; amount: number; text: string; all?: boolean;
}
export type ArenaAction = SoulAction
  | { type: 'shoot'; power: number; angle: number; direction?: Direction; skill?: ShotSkill; combo?: Combo }
  | { type: 'move'; dx: number }
  | ({ type:'fly' } & Aim)
  | { type:'hide' }
  | { type:'tactic'; id:TacticId }
  | { type: 'item'; target?: string }
  | { type: 'rage' }
  | { type: 'skip' }
  | { type: 'skill'; skill: 'offhand'; target?: string }
  | { type: 'assist'; skill: 'guide' | 'shield' | 'heal'; target?: string };

export interface Arena {
  legacyTwilight?:true;
  /** Absent on archived battles which must finish under their original rules. */
  seedTrial?:'nursery'|'canal'|'stag';
  watch?: { west:number; east:number; screen:boolean; started:number };
  duel?:{ winner?:string };
  terrain?:Terrain;
  dungeonId: string; stage: Stage; status: 'playing' | 'won' | 'lost'; round: number; turn: number;
  difficulty: Difficulty; practice: boolean; seq: number; events: BattleEvent[]; prevWind: number;
  intents: Intent[]; phaseRound: number; restUntil: number; relic: string; relicUsed: boolean;
  partySize: number; width: number; origin: number; roundOffset: number; limit: number; active: string; players: Player[]; targets: Target[]; wind: number;
  objective: string; hint: string; warning: string; message: string; lastShot: Shot | null;
  ridgeX?: number; broken?: boolean; progress: number; phase: number; durability: number; sand: number; flags: number[];
  interrupt: string; waiting: boolean; recommended: string; threat: string;
  clock:number; enemyAt:number; windSeed: number; critSeed: number;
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

function validPicks(value: number | readonly number[], choices: readonly number[]) {
  if (typeof value === 'number') return value === 0 || choices.includes(value);
  if (!Array.isArray(value) || !value.length) return false;
  for (const card of value) if (!choices.includes(card)) return false;
  return true;
}

export function comboCost(combo?: Combo): number {
  if (combo === undefined) return 0;
  if (!combo || typeof combo !== 'object' || Array.isArray(combo)
    || Object.keys(combo).some(key => !['extra', 'fork', 'boost'].includes(key))
    || !validPicks(combo.extra, [1, 2]) || typeof combo.fork !== 'boolean'
    || !validPicks(combo.boost, boostLevels)) throw new Error('投射组合无效');
  return tally(combo);
}

const forkOffset = 6;
export function centerAngleRange(weapon: string, combo?: Combo): [number, number] {
  const [min, max] = angleRange(weapon);
  return combo?.fork ? [min + forkOffset, max - forkOffset] : [min, max];
}

/** 预览与实际投射共用中心角。临界角整组三路向内移动，不能把两路挤成同一路。 */
export function comboAngles(weapon: string, angle: number, combo?: Combo): number[] {
  if (!combo?.fork) return [angle];
  const [min, max] = centerAngleRange(weapon, combo);
  const center = Math.max(min, Math.min(max, angle));
  return [center, center + forkOffset, center - forkOffset];
}

export const chargeStepMs = 24;
export const chargeCycleMs = chargeStepMs * 200;
export function chargePower(ms: number): number {
  const step = Math.floor(ms / chargeStepMs);
  return Math.max(0, Math.min(step, 200 - step));
}

function startTurn(a: Arena, p: Player): void {
  a.active = p.id;
  a.turn++;
  p.moved = 0;
  p.extraDelay=0;
  a.clock=p.readyAt;
  p.stamina=p.maxStamina;
  if (p.turns++ > 0 && p.pet) p.petEnergy = Math.min(60, p.petEnergy + 10);
  p.hidden=p.turns<p.hideUntil;
  if(p.noPit && --p.noPit===0) delete p.noPit;
  if(a.duel) { duelTurn(a); soulTurn(a); }
  for (const event of petTurn(a,p)) {
    const {kind,target,text,before,after}=event;
    emit(a,{kind,source:p.id,target:target.id,before,after,amount:after-before,text,petSkill:p.pet,
      from:{x:p.x,y:(p.y??ground)-65},to:{x:target.x,y:(target.y??ground)-65}});
  }
  if(a.duel) return;
  p.guide = a.stage === 1 && dungeonFor(a.dungeonId).rule === 'first-seed';
  refresh(a);
}

export function createArena(dungeonId: string, stage: Stage, players: Fighter[], partySize = players.length,
  difficulty: Difficulty = 'easy', duel = false, mapSeed?:number): Arena {
  const dungeon = dungeonFor(dungeonId,difficulty);
  if (!['easy', 'normal', 'hard'].includes(difficulty)) throw new Error('未知副本难度');
  if (!stageOrder(dungeon).includes(stage) && !(dungeonId==='first-seed' && stage===2 && difficulty==='easy')) throw new Error('找不到关卡');
  if (!players.length || players.length > partySize || partySize > (duel?8:4) || !Number.isInteger(partySize) ||
    new Set(players.map(p => p.id)).size !== players.length) throw new Error(duel?'竞技场需要人数对等且不重复的玩家':'队伍需要 1 至 4 名不同的玩家');
  const seats: Player[] = players.map((p, i) => {
    const prev = p as Partial<Player>;
    const hp = prev.maxHp ?? p.hp;
    const skills=skillLoadout(p.skills??defaultSkills());
    // Cooldowns count personal actions, including across stage transitions.
    const remaining=(until=0)=>Math.max(0,until-(prev.turns??0));
    if (!p.id || !Number.isFinite(hp) || hp <= 0 || !Number.isFinite(p.damage) || p.damage <= 0) throw new Error('角色信息无效');
    return {
      ...p, orbReady:{}, skills, ...(p.look ? { look: { ...p.look } } : {}), maxHp: hp, hp,
      ...(p.tacticLevels ? {tacticLevels:Object.fromEntries(Object.entries(p.tacticLevels)
        .filter(([id])=>skills.includes(id as Tactic)))} : {}),
      x: duel ? 0 : seatX(dungeon.rule, stage, i, players.length),
      facing: 1, moved: 0, stamina:maxStamina(p.agility), maxStamina:maxStamina(p.agility),
      hideUses:prev.hideUses??0, hideUntil:remaining(prev.hideUntil), hidden:remaining(prev.hideUntil)>1,
      tacticTurn:undefined, guided:undefined, noPit:undefined, weaken:undefined,
      ...(prev.tacticUses ? {tacticUses:Object.fromEntries(Object.entries(prev.tacticUses)
        .map(([id,{used,readyAt}])=>[id,{used,readyAt:remaining(readyAt)}]))} : {}),
      extraDelay:0, hideAt:remaining(prev.hideAt), flyAt:remaining(prev.flyAt), readyAt:0, turns:0, poison:undefined, protection: 0, rage: 0, petEnergy:p.pet?30:0, spirit: 0, assisted: false,
      guide: false, barrier: 0, warmed: false, shield: 0, rooted: 0, lastAim: null,
      uses: p.uses ?? (p.offhand ? 1 : 0), ward: false,
    };
  });
  const a: Arena = {
    dungeonId, stage, partySize, players: seats, status: 'playing', round: 1, active: '', turn: 0,
    clock:0,enemyAt:enemyPeriod,difficulty, practice: false, seq: 0, events: [], prevWind: 0,
    intents: [], phaseRound: 0, restUntil: 0, relic: '', relicUsed: false,
    width: dungeon.distances[stage - 1]! * distanceUnit, origin: 0, roundOffset: 0, limit: dungeonRounds, wind: 0, targets: [], objective: '', hint: '', warning: '',
    message: '', lastShot: null, progress: 0, phase: 1, durability: 0, sand: 0, flags: [0, 0, 0],
    interrupt: '', waiting: false, recommended: '', threat: '',
    windSeed: dungeon.level * 83 + stage * 17, critSeed: Math.floor(Math.random() * 4294967296),
  };
  if(duel) {
    if (![2,4,8].includes(seats.length) || seats.length!==partySize) throw new Error('竞技场仅支持 1v1、2v2 或 4v4');
    const assigned=seats.some(p=>p.team!==undefined);
    seats.forEach((p,i)=>{
      if(!assigned) p.team=i%2===0?0:1;
      if(p.team!==0 && p.team!==1) throw new Error('竞技场阵营无效');
      Object.assign(p,duelStats(p));
    });
    if(seats.filter(p=>p.team===0).length!==seats.length/2) throw new Error('双方人数必须相等');
    a.duel={};
    const pool=duelPool(seats.length);
    const seed=mapSeed??(Math.floor(Math.random()*1152)*duelMaps.length+
      duelMaps.indexOf(pool[Math.floor(Math.random()*pool.length)]!));
    const map=pickDuelMap(seed);
    if(!!map.eightOnly!==(seats.length===8)) throw Error('地图与竞技场人数不符');
    const slots=duelSpawns(map,seed);
    a.terrain={mapId:map.id,holes:[]};
    a.width=map.width;
    a.windSeed=a.critSeed ^ 0x56c4179a;
    a.limit=duelLimit;
    // Alternating spawn slots belong to the same side regardless of the
    // order in which invitees, opposing players and bots joined the room.
    const nextSlot:[number,number]=[0,1];
    seats.forEach(player=>{
      const side=player.team===seats[0]!.team ? 0 : 1;
      Object.assign(player,slots[nextSlot[side]]);
      nextSlot[side]+=2;
      player.facing=player.x<a.width/2?1:-1;
    });
    startTurn(a,seats[0]!);
    return a;
  }
  if(dungeonId==='first-seed' && !(stage===2 && difficulty==='easy'))
    a.seedTrial=stage===1?'nursery':stage===2?'canal':'stag';
  spawn(a, partySize);
  beginRound(a);
  startTurn(a, seats[0]!);
  return a;
}

// PVE ties keep stable seats and enemy priority. In a PvP mirror, always
// preferring seat 0 would let the opener win every perfect-aim duel.
// Take the high bit of the already committed wind seed on exact ties;
// nextActor, reconnects and settlement all see the same order.
function soonest(a:Arena, ready=(p:Player)=>p.readyAt):Player {
  const actor=a.duel && a.players.length>=4 && a.players.find(p=>p.id===a.active);
  return a.players.filter(p=>p.hp>0).reduce((x,y)=>{
    const delta=ready(x)-ready(y);
    // At equal readiness give the opposing side a reply, then break
    // teammate ties with the same committed seed as the 1v1 queue.
    if(!delta && actor && !sameTeam(x,y)) return sameTeam(x,actor)?y:x;
    if(a.duel && !delta) return a.windSeed>>>31 ? y : x;
    return delta<=0 ? x : y;
  });
}
export function nextActor(a:Arena, combo?:Combo):string {
  const current=a.players.find(p=>p.id===a.active);
  if(!current || a.status!=='playing') return '';
  const nextTime=a.clock+actionDelay(current,combo);
  const ready=(p:Player)=>p===current?nextTime:p.readyAt;
  const next=soonest(a,ready);
  return !a.duel && ready(next)>=a.enemyAt?'敌方':next===current?'自己':next.name;
}
function advanceTurn(a: Arena): void {
  if (a.status !== 'playing') return;
  if(a.duel) {
    if(!duelOver(a)) startTurn(a,soonest(a));
    return;
  }
  const next=soonest(a);
  // Do not hand out empty turns after clearing a wave or breaking the heart.
  const waveCleared=(a.seedTrial==='nursery' || (isMeadow(a) && !a.seedTrial)) && !a.targets.some(t=>t.hp);
  const stagChanging=a.seedTrial==='stag' && a.phase===2 && !a.interrupt;
  // No more targets can benefit from another action when both lamps are full.
  const lampsReady=a.watch && (a.watch.started===a.round || (a.watch.west===lampCapacity && a.watch.east===lampCapacity));
  if(waveCleared || stagChanging || lampsReady) a.enemyAt=Math.min(next.readyAt,a.enemyAt);
  if (next.readyAt<a.enemyAt) { startTurn(a, next); return; }
  const before = a.seq;
  enemyPhase(a);
  const duration = playbackDuration(a, before);
  if (duration > 3500) {
    for (const event of a.events) {
      if (event.seq > before) event.duration = Math.floor(event.duration * 3500 / duration);
    }
  }
  if (a.status !== 'playing') return;
  if (a.round >= a.limit) { finish(a, false, '已达副本 200 回合上限'); return; }
  for (const p of a.players) {
    p.shield = Math.max(0, p.shield - 1);
    p.rooted = Math.max(0, p.rooted - 1);
  }
  a.prevWind = a.wind;
  a.round++;
  a.events = a.events.filter(event => event.round >= a.round - 1);
  beginRound(a);
  // 若全队都处于长延迟，保留一次响应预警的机会，禁止连续跳过敌方预告。
  const first=soonest(a);
  a.enemyAt=Math.max(a.enemyAt+enemyPeriod,first.readyAt+1);
  startTurn(a, first);
}

export function abandon(a: Arena, id: string): void {
  const index = a.players.findIndex(p => p.id === id);
  if (index < 0 || a.status !== 'playing') return;
  if(a.duel) {
    const quitter=a.players[index]!;
    quitter.forfeit=true;
    delete quitter.soul;
    if(!quitter.hp) return;
    quitter.hp=0;
    quitter.hidden=false;
    emit(a,{kind:'death',source:id,target:id,text:quitter.name+' 已离场'});
    if(a.active===id) advanceTurn(a);
    else if(!a.players.some(p=>p.hp && sameTeam(p,quitter))) duelOver(a);
    return;
  }
  a.players.splice(index, 1);
  if (!a.players.some(p => p.hp > 0)) finish(a, false, '没有可继续行动的队员');
  else if (id === a.active) advanceTurn(a);
  else refresh(a);
}

function support(a: Arena, source: Player, p: Player, kind: 'heal' | 'shield' | 'assist' | 'skill',
  text: string, before: number, after: number): void {
  emit(a, {
    kind, source: source.id, target: p.id, before, after, amount: after - before, text,
    from: { x: source.x, y: (source.y??ground) - 70 }, to: { x: p.x, y: (p.y??ground) - 70 }, duration: 480,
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
      if (ally.guide) throw new Error('已有落点预览');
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

function useSkill(a: Arena, p: Player, action: Extract<ArenaAction, {type: 'skill'}>): void {
  if(action.skill!=='offhand') throw new Error('未装备该技能');
  if(action.target!==undefined && action.target!==p.id) throw new Error('副手仅可对自己使用');
  const item=offhands.find(o=>o.id===p.offhand);
  if (!item || p.uses < 1) throw new Error('副手不可用');
  if (item.id==='02') {
    p.ward = true;
    support(a, p, p, 'shield', item.name, 0, offhandWard(p.maxHp,!!a.duel));
    a.message = item.name+'抵挡伤害';
  } else {
    heal(a, p, p, offhandHeal(item.id,p.maxHp,a.duel?a.turn:0), item.name);
    a.message = item.name+'恢复生命';
  }
  p.uses--;
}

export function shotPattern(weapon:string, skill:ShotSkill, combo?:Combo):Combo|undefined {
  if(skill!=='ultimate') return combo;
  return { extra:combo?.extra??0, fork:!!finisher(weapon).fork, boost:combo?.boost??0 };
}
export function shotRatio(weapon:string, skill:ShotSkill, combo?:Combo, source?:Ratings) {
  if(skill==='pet') return petShell.amount/100;
  const bonus=skill==='ultimate'?weaponTraits(weapon).ultimate*spiritUltimate(source):1;
  return perBullet(combo)*bonus*(skill==='ultimate' && finisher(weapon).fork ? .72 : 1);
}

// Physical hits and the pet's finishing blow share one curve per target.
export function shotImpact(a:Arena,p:Player,t:Target,total:number,skill:ShotSkill) {
  return a.duel ? duelImpact(total,t.maxHp,skill,a.turn)*(1-(p.weaken??0)/100)
    : pveImpact(dungeonFor(a.dungeonId),a.difficulty,t,total,skill,a.stage);
}

/** 蓄力和松手共用同一套校验。失败不改变费用、冷却或随机数状态。 */
export function validateShot(p: Player, skill: ShotSkill = 'basic', combo?: Combo): void {
  if (p.hp <= 0) throw new Error('倒下的队员不能投射');
  const cost = comboCost(combo);
  if (skill==='pet') {
    const state=petAttackState(p);
    if(!state) throw Error('请先携带宠物出战');
    if(state.reason) throw Error(state.reason);
    if(cost) throw Error('宠物炮弹只能单发，无法叠加组合');
  } else if (skill !== 'basic' && skill !== 'ultimate') throw new Error('未知投射技能');
  if (skill==='ultimate' && combo?.fork) throw new Error('必杀不能叠加三叉');
  if (cost > p.stamina) throw new Error('体力还差 ' + (cost - p.stamina) + ' 点');
  if (skill === 'ultimate' && p.rage < 100) throw new Error('怒气不足');
}

// Preserve branch order for mechanics keyed to the central projectile.
// Repeated paths in PvP are replaced once the previous wave has landed.
function volley(a:Arena, p:Player, aim:Aim, pattern:Combo|undefined, repeats:number, waveAngles:readonly number[]) {
  const bullets:Bullet[]=[];
  const routes=new Map<number,Flight>();
  for(let wave=0;wave<=repeats;wave++) {
    const angles=comboAngles(p.weapon,waveAngles[wave]??aim.angle,pattern);
    for(const angle of angles) {
      let route=routes.get(angle);
      if(!route) {
        route=trajectory(a,angle,aim.power,aim.direction);
        routes.set(angle,route);
      }
      bullets.push({...route,angle,damage:0,delay:wave});
    }
  }
  return bullets;
}

interface ImpactSeries {
  crit:boolean;
  waves:Set<number>;
  cumulative:number[];
  adjusted:number;
  branches:number[];
  impacts:BattleEvent[];
}

function mechanism(t:Target) {
  return t.kind==='ground' || t.kind==='mechanism' || t.stance!==undefined;
}

// Visit physical contacts in time order without changing branch indices in
// the replay. Subsequent waves, and even a slower branch already airborne,
// cannot stop on a monster defeated by an earlier direct or splash hit.
// Damage, penetration and the critical roll use the same ledger at settlement.
function traceContacts(a:Arena,p:Player,shot:Shot,unit:number,range:number,orb?:EquippedOrb,feet?:Map<string,number[]>) {
  const contacts=new Map<Target,ImpactSeries>();
  const scene={...a};
  const bullets=shot.bullets;
  const pending=bullets.map((_,i)=>i);
  const cut=orb?.kind==='breach' ? 1-orbTypes.breach.value(orb.level)/100 : 1;
  while(pending.length) {
    // delay still denotes the wave number until scheduleVolley runs.
    // Break ties at the same millisecond precision as the replay clock.
    pending.sort((i,j)=>bullets[i]!.delay-bullets[j]!.delay ||
      Math.round(bullets[i]!.simMs!)-Math.round(bullets[j]!.simMs!) || i-j);
    const i=pending.shift()!;
    const b=bullets[i]!;
    if(b.offMap || scene.targets.some(t=>t.id===b.hit && mechanism(t))) continue;
    const to=b.path.at(-1)!;
    const defeated=new Set<string>();
    for(const t of scene.targets) {
      const y=feet?.get(t.id)?.[i];
      if(t.hp<=0 || mechanism(t) || (feet && y===undefined) ||
        !volumes(feet ? {...t,footY:y} : t,!!a.duel).some(v=>Math.hypot(v.x-to.x,v.y-to.y)<=range+v.radius)) continue;
      let series=contacts.get(t);
      if(!series) {
        const chance=critRate(p,t);
        const crit=shot.skill==='pet' || a.critSeed/4294967296 < (a.duel ? Math.min(.30,chance) : chance);
        series={crit,waves:new Set(),cumulative:[],adjusted:0,branches:[],impacts:[]};
        contacts.set(t,series);
      }
      const {crit,waves,cumulative,branches}=series;
      branches.push(i);
      waves.add(b.delay);
      const defense=cut===1?t:{...t,armor:(t.armor??0)*cut,defense:(t.defense??0)*cut};
      // The 200% pet critical is fixed in shotRatio. Do not multiply it
      // again by the random weapon crit bonus.
      const weaponCrit=crit && shot.skill!=='pet';
      const hit=a.duel ? unit*duelMultiplier(p,defense,waves.size-1,weaponCrit)
        : unit*waveMultiplier(p,defense,waves.size-1)*(weaponCrit?1+critBonus(p):1);
      const sum=(cumulative.at(-1)??0)+hit;
      cumulative.push(sum);
      series.adjusted=shotImpact(a,p,t,sum,shot.skill);
      if(!a.duel && Math.round(series.adjusted)>=t.hp && canDefeat(a,t)) defeated.add(t.id);
    }
    if(!defeated.size) continue;
    scene.targets=scene.targets.filter(t=>!defeated.has(t.id));
    for(const j of pending) {
      const next=bullets[j]!;
      if(!defeated.has(next.hit)) continue;
      const route=trajectory(scene,next.angle,shot.power,shot.direction);
      bullets[j]={...route,angle:next.angle,delay:next.delay,damage:0};
    }
  }
  return contacts;
}

// Emit in branch order for the client, apply the single burst cap per target
// in contact order, and only then commit deaths, phase changes and procs.
function resolveHits(a:Arena,p:Player,shot:Shot,contacts:Map<Target,ImpactSeries>,orb?:EquippedOrb):void {
  const source=shot.playerId;
  const targets=a.targets.slice();
  for(const [bullet,projectile] of shot.bullets.entries()) {
    if(projectile.offMap) continue;
    const from=projectile.path[0]!;
    const to=projectile.path.at(-1)!;
    const direct=targets.find(t=>t.id===projectile.hit);
    if(direct && mechanism(direct)) {
      if(bullet===0) {
        const before=a.progress;
        hitMechanism(a,direct);
        emit(a,{kind:'mechanism',source,target:direct.id,from,to,bullet,text:a.message,before,after:a.progress});
        if(a.status!=='playing') return;
      }
      continue;
    }
    let hit=false;
    for(const [t,{branches,impacts}] of contacts) {
      const index=branches.indexOf(bullet);
      if(index<0) continue;
      impacts[index]=emit(a,{kind:'hit',source,target:t.id,from,to,bullet});
      hit=true;
    }
    if(!hit) emit(a,{kind:'miss',source,target:'',from,to,bullet});
  }
  let recovery=0;
  for(const [t,{impacts,crit,cumulative,adjusted}] of contacts) {
    const sum=cumulative.at(-1)!;
    let hp=t.hp;
    const opponent=a.duel ? a.players.find(q=>q.id===t.id) : undefined;
    const total=Math.round(adjusted);
    const ward=opponent?.ward ? offhandWard(opponent.maxHp,true) : 0;
    const guard=opponent && guardDamage(a,opponent,p.id,Math.max(0,total-(opponent.absorb??0)-ward));
    if(opponent) opponent.ward=false;
    let remaining = guard ? Math.min(hp,guard.damage) : a.status === 'playing' ? strike(a, t, total, false, source, impacts.at(-1)!.bullet) : 0;
    if(guard) t.hp-=remaining;
    shot.damage += remaining;
    if(remaining>0) {
      shot.critical ||= crit;
      recovery+=stolen(p,t,remaining);
      if(orb?.kind==='siphon') recovery+=remaining*orbTypes.siphon.value(orb.level)/100;
      if(orb?.kind==='frost' && t.hp) t.chill=Math.max(t.chill??0,orbTypes.frost.value(orb.level));
      const dot=guard?.cleanse?0:poisonTick(p,t);
      if(dot && t.hp>0 && !(t.kind==='boss' && a.phase===2)) {
        t.poison={amount:Math.max(dot,t.poison?.amount??0),left:2};
        emit(a,{kind:'skill',source:p.id,target:t.id,text:'中毒 · 2 轮'});
      }
    }
    if(opponent && guard && remaining>0) {
      opponent.hp=t.hp;
      opponent.rage=Math.min(100,opponent.rage+15);
      if(!guard.cleanse) opponent.poison=t.poison;
      if(t.chill) opponent.frost=Math.max(opponent.frost??0,t.chill);
      if(!opponent.hp) emit(a,{kind:'death',source,target:t.id,duration:240,text:opponent.name+' 倒下了'});
      else if(guard.recover) heal(a,opponent,opponent,duelRecovery(guard.recover,a.turn),'回春宝珠');
    }
    // Spread mitigation proportionally across connected projectiles. Never
    // apply the duel curve separately to individual hits.
    const scale=sum>0 ? (guard?.damage??adjusted)/sum : 1;
    for (const [index, impact] of impacts.entries()) {
      // 累计后相减，避免多枚各自取整失真。锁血后的余弹不再扣血。
      const nominal = Math.round(cumulative[index]!*scale)-Math.round((cumulative[index-1]??0)*scale);
      const dealt = Math.min(remaining, nominal);
      const projectile = shot.bullets[impact.bullet!]!;
      projectile.damage += dealt;
      impact.before = hp;
      impact.amount = dealt;
      if (dealt && crit) impact.critical = true;
      hp -= dealt;
      impact.after = hp;
      remaining -= dealt;
      if (!dealt) {
        impact.kind = hp ? 'block' : 'miss';
        impact.text = hp ? (index ? '护盾' : a.message) : '已击败';
      }
    }
  }
  const drained=Math.round(recovery);
  if (drained>0 && p.hp<p.maxHp) heal(a,p,p,a.duel?duelRecovery(drained,a.turn):drained,'吸血');
}

// Derive a separate roll from immutable combat input. This leaves the existing
// critical-hit sequence intact and gives identical results after reconnect.
export function triggerOrb(a:Arena,p:Player,orb:EquippedOrb,source:string) {
  const {kind,level}=orb, spec=orbTypes[kind];
  if(spec.family==='stat' || (p.orbReady?.[kind]??0)>a.round) return false;
  let hash=a.critSeed;
  for(const c of [a.round,a.turn,p.id,source,kind].join('/')) hash=Math.imul(hash^c.charCodeAt(0),16777619);
  hash=Math.imul(hash^(hash>>>16),0x7feb352d);
  hash=Math.imul(hash^(hash>>>15),0x846ca68b);
  if(((hash^(hash>>>16))>>>0)/4294967296>=spec.chance(level)/100) return false;
  (p.orbReady??={})[kind]=a.round+spec.cooldown;
  emit(a,{kind:'skill',source:p.id,target:p.id,text:spec.name+'宝珠'});
  return true;
}

function shoot(a: Arena, p: Player, action: Extract<ArenaAction, {type: 'shoot'}>, waveAngles:readonly number[]): void {
  const { angle, power, direction = 1, skill = 'basic', combo } = action;
  const [min, max] = angleRange(p.weapon);
  if (!Number.isFinite(angle) || angle < min || angle > max || !Number.isInteger(power) || power < 0 || power > 100 ||
    (direction !== -1 && direction !== 1)) throw new Error('角度、方向或力度不合法');
  validateShot(p, skill, combo);
  const pattern = shotPattern(p.weapon,skill,combo);
  if(waveAngles.some(value=>!Number.isFinite(value)||value<min||value>max)) throw new Error('连发角度不合法');
  const angles = comboAngles(p.weapon, waveAngles[0]??angle, pattern);
  const extra = combo ? comboTotal(combo.extra) : 0;
  const aim = { angle: angles[0]!, power, direction };
  const bullets = volley(a, p, aim, pattern, extra, waveAngles);
  const primary = bullets[0]!;
  p.stamina -= comboCost(combo);
  if (skill==='pet') p.petEnergy-=petSkillCost;
  if (skill === 'ultimate') {
    p.rage = 0;
    emit(a,{kind:'ultimate',source:p.id,target:p.id,duration:ultimateMs,text:finisher(p.weapon).name});
  }
  p.lastAim = aim;
  p.facing = direction;
  const weapon = weaponTraits(p.weapon);
  const range = 35 + weapon.extraRange;
  // Intrinsic fork splits the power over three paths. A central hit still
  // gets a bonus, with extra damage against a group or a large target.
  const ratio=shotRatio(p.weapon,skill,combo,p);
  a.message = '';
  // 旧版纯机关投射不消耗暴击序列，普通单发读档复现仍沿用该顺序。
  const target = a.targets.find(t => t.id === primary.hit);
  const rollWeapon = skill!=='pet' && bullets.some(b => !b.offMap) && (bullets.length > 1 || !target || target.hp > 0);
  if (rollWeapon) a.critSeed = (Math.imul(a.critSeed, 1664525) + 1013904223) >>> 0;

  // Roll once per attack, not per projectile or victim. An extra shot never fans out.
  const equipped=p.orbs?.find(o=>orbTypes[o.kind].family==='offense');
  const orb=rollWeapon && equipped && triggerOrb(a,p,equipped,'shoot') ? equipped : undefined;
  if(orb?.kind==='combo') {
    const angle=comboAngles(p.weapon,waveAngles[extra+1]??aim.angle,pattern)[0]!;
    bullets.push({...trajectory(a,angle,power,direction),angle,damage:0,delay:extra+1});
  }
  let unit=p.damage*ratio*(1+(p.petBoost??0)/100);
  if(orb?.kind==='burst') unit*=1+orbTypes.burst.value(orb.level)/100;
  if(orb?.kind==='wound') unit=unit*(1+(1+orb.level)/100)+orbTypes.wound.value(orb.level);
  if(a.duel && p.frost) unit*=1-p.frost/100;
  const shot: Shot = { ...aim, hit: primary.hit, path: primary.path, offMap: primary.offMap,
    damage: 0, turn: a.turn, playerId: p.id, skill, combo, bullets, critical:false };
  if(a.duel && p.soulBuff) {
    const {plane,...attack}=p.soulBuff;
    if(attack.boost || attack.guide || attack.nuke) shot.soul=attack;
    unit*=1+(attack.boost??0)/100;
  }
  if(p.guided) (shot.soul??={}).guide=true;
  const dig=a.terrain ? carveVolley(a,shot,a.terrain) : undefined;
  const contacts=traceContacts(a,p,shot,unit,range,orb,dig?.feet);
  const first=bullets[0]!;
  shot.path=first.path;
  shot.hit=first.hit;
  shot.offMap=first.offMap;
  const duration=scheduleVolley(bullets);
  if(waveAngles.length>1) {
    const last=bullets.at(-1)!;
    p.lastAim={...aim,angle:bullets.find(b=>b.delay===last.delay)!.angle};
  }
  a.lastShot = shot;
  emit(a, { kind: 'shoot', source: p.id, target: shot.hit, staminaAfter: p.stamina, from: shot.path[0], to: shot.path.at(-1),
    duration, text: skill === 'ultimate' ? finisher(p.weapon).name : skill==='pet' ? petShell.name : '普通投射' });
  resolveHits(a,p,shot,contacts,orb);
  if(dig) {
    a.terrain=dig.terrain;
    let lastFall:BattleEvent|undefined;
    const fatal:string[]=[];
    for(const drop of dig.falls) {
      const victim=a.players.find(q=>q.id===drop.id)!;
      // Damage settles as one capped burst. A later lethal hit must not
      // cancel drops while this player still had HP on earlier contacts.
      const target=a.targets.find(t=>t.id===victim.id);
      const at=arrivalMs(bullets[drop.bullet]!);
      const next=target && contacts.get(target)?.impacts.find(e=>arrivalMs(bullets[e.bullet!]!)>at);
      const before=next?.before ?? victim.hp;
      if(!before) continue;
      victim.y=drop.to;
      if(drop.fatal) {
        victim.hp=0;
        fatal.push(victim.id);
      }
      lastFall=emit(a,{kind:'fall',source:p.id,target:victim.id,bullet:drop.bullet,
        from:{x:victim.x,y:drop.from},to:{x:victim.x,y:drop.to},before,after:drop.fatal?0:before,
        text:drop.fatal?victim.name+' 坠落出局':undefined});
    }
    // A final hold keeps the camera on the breach until the fall finishes.
    if(lastFall) {
      lastFall.duration=fatal.length?760:310;
      for(const target of fatal) emit(a,{kind:'death',source:p.id,target});
    }
  }
  followPet(a,p,shot,contacts);
  if(a.duel) {
    delete p.frost;
    if(p.soulBuff?.plane) p.soulBuff={plane:true};
    else delete p.soulBuff;
  }
  delete p.guided;
  delete p.weaken;
  if (shot.damage && skill !== 'ultimate') p.rage = Math.min(100, p.rage + 25);
}

export function validatePlane(p: Player) {
  const state=tacticState(p,'fly');
  if(state.reason) throw Error(state.reason);
  return state;
}

// waveAngles is engine-internal; network commands never supply a history.
export function act(a: Arena, playerId: string, action: ArenaAction, waveAngles:readonly number[]=[]): void {
  if (a.status !== 'playing') throw new Error('本关已经结束');
  const index = a.players.findIndex(p => p.id === playerId);
  const p = a.players[index];
  if (!p || !action || typeof action !== 'object') throw new Error('无效的行动者或指令');
  if (action.type !== 'shoot' && 'combo' in action) throw new Error('只有投射允许组合');
  if(action.type==='soulMove'||action.type==='soulGift') return useSoul(a,p,action);
  if (a.duel && (action.type==='assist' || action.type==='item')) throw new Error('竞技场不可使用副本支援');
  if (action.type === 'assist') { assist(a, p, action); return; }
  if (playerId !== a.active || p.hp <= 0) throw new Error('还没轮到你行动');
  switch (action.type) {
    case 'hide': case 'tactic': {
      if(action.type==='tactic' && Object.keys(action).length!==2) throw Error('战斗道具参数无效');
      if(useTactic(a,p,action.type==='hide'?'hide':action.id)) break;
      if(!a.duel) refresh(a);
      return;
    }
    case 'fly': {
      const {cost,cooldown}=validatePlane(p);
      const {angle,power,direction} = action;
      const [min,max] = angleRange(p.weapon);
      if (!Number.isFinite(angle) || angle < min || angle > max || !Number.isInteger(power) ||
          power < 0 || power > 100 || (direction !== -1 && direction !== 1)) throw new Error('飞行参数无效');
      const flight = planeRoute(a,angle,power,direction);
      const {x,y}=flight.landing ?? {x:p.x,y:p.y??ground};
      p.stamina -= cost;
      p.facing = direction;
      p.extraDelay += toolsCost.delay;
      if(p.soulBuff?.plane) {
        delete p.soulBuff.plane;
        if(!Object.keys(p.soulBuff).length) delete p.soulBuff;
      } else p.flyAt = p.turns + cooldown;
      const text = flight.hit === 'wall' ? '撞墙滑落' : flight.hit ? '纸飞机落地' : flight.reason + ' · 留在原位';
      emit(a,{kind:'move',source:p.id,target:p.id,flight,text,staminaAfter:p.stamina,from:{x:p.x,y:p.y??ground},to:{x,y},
        duration:scheduleWave([flight])});
      p.x = x;
      if(a.terrain) p.y=y;
      break;
    }
    case 'move': {
      if (!Number.isSafeInteger(action.dx) || !action.dx || p.rooted) throw new Error('无法移动');
      const { x, y, direction, distance, cost } = previewWalk(a, p, action.dx);
      if (cost > p.stamina) throw new Error('移动体力不足');
      p.stamina -= cost;
      p.moved += distance;
      if (distance || p.facing !== direction) emit(a, { kind: 'move', source: p.id, target: p.id, from: { x: p.x, y: p.y??ground }, to: { x, y: y??ground } });
      p.facing = direction;
      p.x = x;
      if(a.terrain) p.y=y;
      if(!a.duel) refresh(a);
      return;
    }
    case 'shoot':
      if(a.duel) {
        a.targets=duelTargets(a);
        try { shoot(a,p,action,waveAngles); } finally { a.targets=[]; }
      } else shoot(a,p,action,waveAngles);
      break;
    case 'skill': {
      useSkill(a,p,action);
      const cast = a.events[a.events.length-1]!;
      cast.cast = cast.text;
      break;
    }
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
  p.readyAt=a.clock+actionDelay(p,action.type==='shoot'?action.combo:undefined);
  if(p.hp && p.poison && a.status==='playing') {
    const before=p.hp;
    p.hp=Math.max(0,before-p.poison.amount);
    emit(a,{kind:'hit',source:'poison',target:p.id,before,after:p.hp,amount:before-p.hp,text:'毒素'});
    if(!--p.poison.left) delete p.poison;
    if(!p.hp) {
      emit(a,{kind:'death',source:'poison',target:p.id,text:'中毒倒下'});
      if(!a.duel && !a.players.some(u=>u.hp>0)) finish(a,false,'所有队员都已倒下');
    }
  }
  advanceTurn(a);
}
