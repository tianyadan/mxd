import { arenaPacks } from './arena-data';
import type { Arena, ArenaAction } from './arena';
import type { Profile, ProfileAction } from './progression';

// Bump when the wire format, live rules or reward interpretation changes.
export const CONTENT_VERSION = arenaPacks.map((pack) => pack.id + '-' + pack.version).join('+');
export const tactics = { fire: '星火果', heal: '回春芽', shield: '叶片盾', dew: '露滴' };
export type Tactic = keyof typeof tactics;
export interface Selection {
  dungeon: string;
  practice: boolean;
  stage: 1 | 2;
}
export interface Listing extends Selection {
  code: string;
  host: string;
  count: number;
  locked: boolean;
}
export interface Seat {
  id: string;
  name: string;
  outfit: string;
  weapon: string;
  form: number;
  pet: string;
  level: number;
  skills: Tactic[];
  ready: boolean;
  online: boolean;
  eligible: boolean;
  loaded: boolean;
}
export interface Result {
  won: boolean;
  stars: number;
  rounds: number;
  reward: string;
}
export interface Room extends Selection {
  code: string;
  solo: boolean;
  locked: boolean;
  owner: string;
  seats: Seat[];
  revision: number;
  phase: 'lobby' | 'loading' | 'battle' | 'transition' | 'result';
  match: string;
  arena?: Arena;
  result?: Result;
  token: string;
  chargingId: string;
  remainingMs: number;
  notice: string;
}
export interface Snapshot {
  version: string;
  self: string;
  profile: Profile;
  profileKey: string;
  room: Room | null;
  rooms: Listing[];
}
export type Input = ArenaAction | { type: 'charge' } | { type: 'cancel' };
export type Command =
  | ({ type: 'create'; password: string; solo: boolean } & Selection)
  | ({ type: 'map' } & Selection)
  | { type: 'join'; code: string; password: string }
  | { type: 'password'; password: string }
  | { type: 'kick' | 'transfer'; id: string }
  | { type: 'ready'; ready: boolean }
  | { type: 'skills'; skills: Tactic[] }
  | { type: 'start' | 'leave' | 'return' }
  | { type: 'loaded'; token: string }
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
  status(): Promise<{ urls: string[]; authenticated: boolean }>;
  enter(type: 'register' | 'login', name: string, password: string): Promise<Snapshot>;
  resume(): Promise<Snapshot>;
  logout(): Promise<{ ok: boolean }>;
  state(): Promise<Snapshot>;
  command(envelope: Envelope): Promise<Snapshot>;
  subscribe(changed: () => void): () => void;
}
