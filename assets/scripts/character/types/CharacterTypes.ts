import type { Appearance, GameContent } from '../../types/GameTypes';

export type Matrix = readonly [number, number, number, number, number, number];
export interface Transform {
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  visible: boolean;
}
export interface BoneDefinition extends Partial<Transform> {
  id: string;
  parentId?: string;
}
export interface SkeletonDefinition {
  id: string;
  bones: BoneDefinition[];
  attachments: { id: string; bone: string; x: number; y: number }[];
}
export interface BodyDefinition {
  id: string;
  name: string;
  bodyType: string;
  skeletonId: string;
  designWidth: number;
  designHeight: number;
  groundX: number;
  groundY: number;
  headRatio: number;
  legacyScale: number;
  defaultAppearance: string[];
}
export interface CharacterAppearance {
  version: 1;
  bodyId: string;
  equipped: string[];
  activeSetId?: string;
  setRestore?: { setId: string; added: string[] };
  overrides: Record<string, Partial<Transform> & { opacity?: number; hidden?: boolean }>;
}
export interface AssetDefinition {
  id: string;
  kind: 'image' | 'atlas' | 'legacy';
  path?: string;
  fallback?: string;
  frame?: { x: number; y: number; width: number; height: number };
  width: number;
  height: number;
}
export interface LayerDefinition {
  id: string;
  slot: string;
  resource: string;
  bone: string;
  zIndex: number;
  offsetX?: number;
  offsetY?: number;
  rotation?: number;
  scaleX?: number;
  scaleY?: number;
  opacity?: number;
  anchorX?: number;
  anchorY?: number;
  variants?: Record<string, Partial<Omit<LayerDefinition, 'variants'>>>;
}
export interface OutfitDefinition {
  id: string;
  name: string;
  category: string;
  compatibleBodies: string[];
  occupySlots: string[];
  hideSlots: string[];
  tags: string[];
  layers: LayerDefinition[];
  bodyLayers?: Record<string, LayerDefinition[]>;
  priority?: number;
  legacy?: { slot: 'hair' | 'hat' | 'clothes'; id: string };
  animations?: string[];
}
export interface CompatibilityRule {
  id: string;
  when: { equippedTags: string[] };
  actions: (
    | { type: 'hideSlot'; slot: string }
    | { type: 'useVariant'; slot: string; variant: string }
  )[];
}
export interface OutfitSet {
  id: string;
  name: string;
  items: string[];
  animations?: Record<string, string>;
  effects?: string[];
}
export type ExpressionName =
  | 'neutral'
  | 'smile'
  | 'happy'
  | 'angry'
  | 'sad'
  | 'cry'
  | 'hurt'
  | 'surprise'
  | 'wink'
  | 'sleepy'
  | 'victory'
  | 'defeat';
export interface ExpressionDefinition {
  id: string;
  eyeOpen: number;
  eyebrow: number;
  mouth: 'neutral' | 'smile' | 'sad' | 'open';
  blush: number;
  layers?: LayerDefinition[];
}
export type AnimationState =
  | 'IDLE'
  | 'WALK'
  | 'JUMP'
  | 'FALL'
  | 'HURT'
  | 'VICTORY'
  | 'DEFEAT'
  | 'DISPLAY'
  | 'EMOTE';
export interface AnimationKeyframe {
  time: number;
  value: number;
}
export interface AnimationTrack {
  bone: string;
  property: 'x' | 'y' | 'rotation' | 'scaleX' | 'scaleY';
  keys: AnimationKeyframe[];
}
export interface AnimationClip {
  id: string;
  state: AnimationState;
  duration: number;
  loop: boolean;
  tracks: AnimationTrack[];
}
export interface CharacterConfig {
  version: 1;
  bodies: BodyDefinition[];
  skeletons: SkeletonDefinition[];
  slots: { id: string; zIndex: number }[];
  assets: AssetDefinition[];
  layers: LayerDefinition[];
  outfits: OutfitDefinition[];
  sets: OutfitSet[];
  expressions: ExpressionDefinition[];
  animations: AnimationClip[];
  compatibility: CompatibilityRule[];
}
export interface ResolvedLayer extends LayerDefinition {
  itemId: string;
  visible: boolean;
  reason?: string;
}
export interface RenderLayer {
  id: string;
  itemId: string;
  slot: string;
  bone: string;
  resource: string;
  matrix: Matrix;
  opacity: number;
  zIndex: number;
  visible: boolean;
  reason?: string;
  anchorX: number;
  anchorY: number;
}
export interface CharacterRenderData {
  body: BodyDefinition;
  layers: RenderLayer[];
  bones: { id: string; parentId?: string; matrix: Matrix; visible: boolean }[];
  attachments: { id: string; bone: string; matrix: Matrix }[];
  animation: AnimationState;
  expression: ExpressionDefinition;
  facing: 'left' | 'right';
  legacyAppearance?: Appearance;
}
export interface ResourceLease<T = unknown> {
  values: ReadonlyMap<string, T>;
  release(): void;
}
export interface ResourceLoader<T = unknown> {
  load(asset: AssetDefinition): Promise<T>;
  release(value: T, asset: AssetDefinition): void;
}
export interface CharacterRenderer {
  initialize(): Promise<void>;
  render(data: CharacterRenderData): void;
  dispose(): void;
}
export interface AnimationDriver {
  readonly state: AnimationState;
  readonly clipId: string;
  speed: number;
  paused: boolean;
  readonly events: {
    subscribe(listener: (event: { type: 'complete'; id: string }) => void): () => void;
  };
  play(
    id: string,
    options?: { priority?: number; transition?: number; restart?: boolean },
  ): boolean;
  update(dt: number): void;
  sample(): Record<string, Partial<Transform>>;
  dispose(): void;
}
export interface CharacterContext {
  config: CharacterConfig;
  legacyContent?: GameContent;
  createAnimationDriver?: (clips: readonly AnimationClip[]) => AnimationDriver;
}
export const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
