import type { Crater } from './duel-shapes';
import { arenaPacks, type Stage } from './arena-data';
import type { Arena, ArenaAction, Combo, Difficulty, ShotSkill, Shot } from './arena';
import type { Gender, Look } from './look';
import type { Profile, ProfileAction } from './progression';

// Bump when the wire format, live rules or reward interpretation changes.
export const CONTENT_VERSION = arenaPacks.map((pack) => pack.id + '-' + pack.version).join('+') + '+look-4+pack-6+combat-17+market-7+quests-3+duel-6';
export const signals = ['✦ 大家好！','✓ 我准备好了','◷ 等我换装','♥ 谢谢队友','↻ 再来一局'];
export const turnMs = 10_000;
export const lessonTurnMs = 45_000;
export const adventureGuideLevel = 2;
export const victoryMs = 3000;
export const expeditionPrices = {
  revive:{pollen:20, diamonds:2},
  boss:{pollen:50, diamonds:5},
} as const;
export type ExpeditionCurrency = keyof typeof expeditionPrices.boss | 'vip';
import type { Tactic } from './arena-data';
export { tactics, type Tactic } from './arena-data';
export const difficultyNames = { easy: '简单', normal: '普通', hard: '困难' } as const;
export const trials = [
  { id: '01', name: '回声铃杖', base: '04' },
  { id: '02', name: '晴雨伞', base: '01' },
  { id: '03', name: '星砂绘笔', base: '06' },
] as const;
export interface Selection {
  dungeon: string;
  difficulty?: Difficulty;
  trial?: string;
  practice: boolean;
  stage: Stage;
}
export interface Listing extends Selection {
  code: string;
  host: string;
  hostVipLevel?: number;
  count: number;
  locked: boolean;
}
export interface Seat {
  vipLevel?: number;
  fashionGlow?: import('./smith').FashionGlow;
  gender: Gender | null;
  bubble?: Profile['pack']['bubble'];
  id: string;
  name: string;
  outfit: string;
  look: Look;
  weapon: string;
  form: number;
  weaponLevel?: number;
  pet: string;
  petClothes?: string;
  petLevel?: number;
  team?: 0 | 1;
  slot?: number;
  level: number;
  skills: Tactic[];
  ready: boolean;
  online: boolean;
  eligible: boolean;
  loaded: boolean;
  loadPercent?: number;
}
export interface Result {
  won: boolean;
  stars: number;
  rounds: number;
  reward: string;
}
export interface Prize {
  name: string;
  art: string;
  count: number;
  owner?: string;
  ownerName?: string;
  converted?: number;
}
export interface DropPreview extends Prize { key?:string; chance: number; rare?:boolean }
export interface CardBoard {
  cards: (Prize | null)[];
  picks: number;
  revealed: boolean;
  introMs: number;
}
/** Only present for characters created after the tutorial was introduced. */
export interface Journey {
  gear:boolean;
  weapon:boolean;
  outfit:boolean;
  graduated:boolean;
  duelPrize:boolean;
  bossPrize:boolean;
}
export interface Lesson {
  shots:number;
  flew:boolean;
  ultimate:boolean;
}
// Milliseconds from volley start, including any ultimate introduction.
export interface VolleyFall { at:number; target:string; from:number; to:number; fatal:boolean }
export interface LiveVolley {
  player: string;
  turn: number;
  elapsedMs: number;
  nextMs: number;
  angle?: number; // latest requested angle, visible only to the firing player
  introMs: number;
  shot?: Shot; // locked throws only, including the backswing; no provisional damage
  falls?: VolleyFall[];
  cuts?: {at:number; crater:Crater}[]; // already landed cuts from an invisible shooter
}
/** Timing is relative to the snapshot, including any unfinished battle playback. */
export interface DuelSettlement {
  introMs: number;
  pickMs: number;
  gold: number;
  xp: number;
}
export const duelLoadingMs = 90_000;
export interface DuelOptions {
  // 0 follows the actual party size. 1, 2 and 4 select a fixed team size.
  size?: 0 | 1 | 2 | 4;
  closedSlots?:number[];
  partnerSlot?: number; // 1 to 3, or 0 when the host closed the slot
  indestructible?: boolean;
  chosenMap?: string; // a selected map is a bot match, never a public queue
}
export interface DuelHall {
  players: Pick<Seat,'id'|'name'|'gender'|'level'|'vipLevel'>[];
  rooms: {code:string; host:string; hostVipLevel?:number; count:number; mapId?:string; size:number; open:boolean}[];
}
export interface Room extends Selection {
  duelSettlement?: DuelSettlement;
  volley?: LiveVolley;
  duel?: DuelOptions & { lesson?:Lesson; waitedMs:number; mapId?:string; searching?:boolean };
  board?: CardBoard;
  chargeMs?: number;
  code: string;
  solo: boolean;
  locked: boolean;
  owner: string;
  seats: Seat[];
  revision: number;
  phase: 'lobby' | 'loading' | 'battle' | 'result';
  match: string;
  arena?: Arena;
  result?: Result;
  token: string;
  chargingId: string;
  remainingMs: number;
  partySize: number;
  paused: boolean;
  playbackMs: number;
  chargingPlane?: boolean;
  chargingCombo?: Combo;
  chargingSkill?: ShotSkill;
  notice: string;
}
export interface HornNotice {
  id:string;
  at:number;
  kind:'vip';
  level:number;
  lead:string;
  name:string;
  tail:string;
}
export interface Snapshot {
  horns?:HornNotice[];
  journey?: Journey;
  serverTime?:number;
  marketRevision?: number;
  overflow?:string;
  questRevision?:number;
  questClaimable?:number;
  pvpUntil?: number;
  version: string;
  self: string;
  profile: Profile;
  profileKey: string;
  room: Room | null;
  rooms: Listing[];
}
export type Input = Exclude<ArenaAction,{type:'shoot'}>
  | (Extract<ArenaAction,{type:'shoot'}> & {live?: true})
  | { type: 'volleyAim'; angle: number }
  | { type: 'charge'; plane?: boolean; combo?: Combo; skill?: ShotSkill } | { type: 'cancel' };
export type Command =
  | { type: 'match' }
  | { type: 'duelCreate' }
  | { type: 'duelQuick' }
  | { type: 'duelMode'; size: 0 | 1 | 2 | 4 }
  | { type: 'duelSeat'; slot: number }
  | { type: 'duelMap'; mapId: string }
  | { type: 'duelProgress'; token:string; percent:number }
  | { type: 'duelCancel' }
  | { type: 'duelBot'; enabled: boolean; id?:string; slot?:number }
  | ({ type: 'create'; password: string; solo: boolean; boss?: ExpeditionCurrency } & Selection)
  | ({ type: 'map'; boss?: ExpeditionCurrency } & Selection)
  | { type: 'revive'; currency: keyof typeof expeditionPrices.revive; token: string }
  | { type: 'join'; code: string; password: string; duel?: boolean; inviter?: string }
  | { type: 'password'; password: string }
  | { type: 'kick' | 'transfer'; id: string }
  | { type: 'signal'; index: number }
  | { type: 'ready'; ready: boolean }
  | { type: 'skills'; skills: Tactic[] }
  | { type: 'start' | 'leave' | 'return' }
  | { type: 'flip'; token: string; index: number }
  | { type: 'loaded'; token: string }
  | { type: 'pause'; paused: boolean }
  | { type: 'play'; token: string; input: Input }
  | { type: 'edit'; profileKey: string; action: ProfileAction };
export interface Envelope {
  version: string;
  nonce: string;
  room: string;
  revision: number;
  command: Command;
}
export interface CampTransport {
  status(): Promise<{ urls: string[]; authenticated: boolean; remembered?:string }>;
  enter(type: 'register' | 'login', name: string, password: string, gender?: Gender, remember?:boolean, useSaved?:boolean, nickname?:string): Promise<Snapshot>;
  forget(): Promise<{ok:boolean}>;
  resume(): Promise<Snapshot>;
  logout(): Promise<{ ok: boolean }>;
  state(): Promise<Snapshot>;
  command(envelope: Envelope): Promise<Snapshot>;
  subscribe(changed: () => void): () => void;
}
