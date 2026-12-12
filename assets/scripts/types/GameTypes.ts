export interface Point { x: number; y: number }
export interface Rect extends Point { width: number; height: number }
export type Team = 'player' | 'monster';
export type Phase = 'aiming' | 'projectile' | 'settling' | 'enemyThinking' | 'victory' | 'defeat';
export type Screen = 'menu' | 'wardrobe' | 'dungeons' | 'battle' | 'result';
export type OutfitSlot = 'hair' | 'hat' | 'clothes';
export interface Loadout { hair: string; hat: string; clothes: string; weapon: string }
export interface OutfitConfig {
  id: string; name: string; slot: OutfitSlot; style: string; color: string; light: string; trim: string;
}
export type WeaponEffect = 'leaf' | 'fire' | 'crystal';
export interface WeaponConfig {
  id: string; name: string; description: string; damage: number; blastBonus: number;
  projectileRadius: number; color: string; effect: WeaponEffect;
}
export interface Appearance {
  hair: OutfitConfig; hat: OutfitConfig; clothes: OutfitConfig; weapon: WeaponConfig;
}
export type StatusKind = 'burn' | 'shield';

export interface Status { kind: StatusKind; turns: number; value: number }
export interface Actor extends Point {
  characterAppearance?: import('../character/types/CharacterTypes').CharacterAppearance;
  characterPose?: {headRotation:number;eyeOpen:number;eyebrow:number;mouth:'neutral'|'smile'|'sad'|'open';blush:number};
  id: string;
  name: string;
  kind: string;
  team: Team;
  hp: number;
  maxHp: number;
  radius: number;
  color: string;
  damage: number;
  boss: boolean;
  statuses: Status[];
  appearance?: Appearance;
  aimAngle?: number;
}
export interface MonsterConfig {
  id: string; name: string; hp: number; damage: number; radius: number;
  color: string; aimError: number; boss: boolean;
}
export interface SkillConfig {
  id: string; name: string; description: string;
  type: 'projectile' | 'heal' | 'shield';
  damage: number; cost: number; cooldown: number;
  blastRadius: number; color: string;
  status?: Status;
}
export interface Reward { pollen: number; stars: number }
export interface DungeonConfig {
  id: string; name: string; description: string;
  mapResource: string; prerequisites: string[]; boss: boolean; tutorial: boolean;
  playerPosition: Point;
  monsters: { type: string; position: Point }[];
  victory: { type: 'defeatAll' | 'defeatBoss'; maxRounds: number };
  wind?: number;
  reward: Reward;
}
export interface MapConfig {
  id: string; name: string; sky: string; far: string; near: string;
  ground: string; accent: string; groundY: number; obstacles: Rect[];
  theme?: 'forest' | 'mushroom' | 'castle' | 'desert' | 'snow' | 'sky';
}
export interface GameContent {
  player: { name: string; hp: number; mana: number; color: string; skills: string[] };
  monsters: MonsterConfig[]; skills: SkillConfig[]; dungeons: DungeonConfig[];
  maps: Record<string, MapConfig>;
  outfits: OutfitConfig[]; weapons: WeaponConfig[]; defaultLoadout: Loadout;
}
export interface Projectile extends Point {
  vx: number; vy: number; radius: number; age: number;
  ownerId: string; team: Team; skillId: string; damage: number; color: string;
  wind?: number; effect?: WeaponEffect; blastRadius?: number;
}
export type GameEvent =
  | { type: 'damage'; actorId: string; value: number; position: Point }
  | { type: 'heal'; actorId: string; value: number; position: Point }
  | { type: 'impact'; position: Point; color: string; effect?: WeaponEffect }
  | { type: 'turn'; actorId: string; round: number }
  | { type: 'finished'; victory: boolean }
  | { type: 'message'; text: string };
export interface Progress {
  characterAppearance?: import('../character/types/CharacterTypes').CharacterAppearance;
  version: 1;
  pollen: number;
  cleared: Record<string, { stars: number; bestRounds: number }>;
  settings: { reducedMotion: boolean; sound: boolean };
  loadout?: Loadout;
}
export interface StoragePort { getItem(key: string): string | null; setItem(key: string, value: string): void }
