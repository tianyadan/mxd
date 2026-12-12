import { EventBus } from '../../core/EventBus';
import {
  AnimationDriver,
  CharacterAppearance,
  CharacterContext,
  CharacterRenderData,
  ResourceLease,
  clone,
} from '../types/CharacterTypes';
import { CharacterResourceManager } from '../resource/CharacterResourceManager';
import { Skeleton } from '../skeleton/Skeleton';
import { WardrobeManager, OutfitResolution, resolveOutfit } from '../wardrobe/OutfitResolver';
import { normalizeAppearance, validateCharacterConfig } from '../config/CharacterConfigRegistry';
import { ExpressionController } from '../expression/ExpressionController';
import { AnimationController } from '../animation/AnimationController';
import { buildRenderData } from '../render/CharacterRenderPipeline';
import { mixPoses } from '../animation/AnimationMixer';

export class Character {
  readonly events = new EventBus<{ type: 'appearance' | 'disposed' }>();
  readonly expression: ExpressionController;
  readonly animation: AnimationDriver;
  readonly wardrobe: WardrobeManager;
  private appearance: CharacterAppearance;
  private desired: CharacterAppearance;
  private resolved: OutfitResolution;
  private skeleton: Skeleton;
  private lease?: ResourceLease;
  private generation = 0;
  private dead = false;
  private facing: 'left' | 'right' = 'right';
  constructor(
    readonly context: CharacterContext,
    readonly resources: CharacterResourceManager,
    initial?: Partial<CharacterAppearance>,
  ) {
    this.appearance = normalizeAppearance(context.config, initial);
    this.desired = clone(this.appearance);
    this.skeleton = this.createSkeleton(this.appearance);
    this.resolved = resolveOutfit(context.config, this.appearance);
    this.wardrobe = new WardrobeManager(context.config);
    this.expression = new ExpressionController(context.config.expressions);
    this.animation =
      context.createAnimationDriver?.(context.config.animations) ??
      new AnimationController(context.config.animations);
    this.animation.events.subscribe(() => {
      if (this.animation.state === 'DISPLAY') this.animation.play('IDLE');
    });
  }
  get disposed(): boolean {
    return this.dead;
  }
  get loading(): boolean {
    return this.pending > 0;
  }
  private pending = 0;
  private localAnimations = new Map<string, AnimationDriver>();
  get resourceValues(): ReadonlyMap<string, unknown> {
    return this.lease?.values ?? new Map();
  }
  getAppearance(): CharacterAppearance {
    return clone(this.appearance);
  }
  getOutfitResolution(): OutfitResolution {
    return clone(this.resolved);
  }
  private createSkeleton(appearance: CharacterAppearance): Skeleton {
    const body = this.context.config.bodies.find((body) => body.id === appearance.bodyId)!;
    return new Skeleton(
      this.context.config.skeletons.find((skeleton) => skeleton.id === body.skeletonId)!,
    );
  }
  private async replace(next: CharacterAppearance): Promise<boolean> {
    if (this.dead) throw new Error('人物已经销毁');
    this.desired = clone(next);
    const generation = ++this.generation;
    const resolved = resolveOutfit(this.context.config, next);
    const skeleton = this.createSkeleton(next);
    const resourceIds = new Set(
      resolved.layers.filter((layer) => layer.visible).map((layer) => layer.resource),
    );
    // 表情图层是角色当前可播放的小集合，按角色预取；不加载整个时装目录。
    for (const expression of this.context.config.expressions)
      for (const layer of expression.layers ?? []) resourceIds.add(layer.resource);
    this.pending++;
    let lease: ResourceLease | undefined;
    try {
      lease = await this.resources.acquire([...resourceIds]);
      if (this.dead || generation !== this.generation) {
        lease.release();
        return false;
      }
      const previous = this.lease;
      // 所有新资源都准备好后一次提交。失败或过期结果不能覆盖仍在显示的旧外观。
      this.appearance = clone(next);
      this.skeleton = skeleton;
      this.resolved = resolved;
      this.lease = lease;
      const motionIds = new Set(
        resolved.visibleItems.flatMap(
          (id) => this.context.config.outfits.find((item) => item.id === id)?.animations ?? [],
        ),
      );
      for (const [id, controller] of this.localAnimations)
        if (!motionIds.has(id)) {
          controller.dispose();
          this.localAnimations.delete(id);
        }
      for (const id of motionIds)
        if (!this.localAnimations.has(id)) {
          const clips = [this.context.config.animations.find((clip) => clip.id === id)!];
          this.localAnimations.set(
            id,
            this.context.createAnimationDriver?.(clips) ?? new AnimationController(clips),
          );
        }
      if (this.animation.state === 'IDLE') {
        const set = this.context.config.sets.find(
          (set) => resolved.completeSets.includes(set.id) && set.id === next.activeSetId,
        );
        this.animation.play(
          set?.animations?.idle ??
            this.context.config.animations.find((clip) => clip.state === 'IDLE')!.id,
        );
      }
      previous?.release();
      this.events.emit({ type: 'appearance' });
      return true;
    } catch (error) {
      lease?.release();
      if (generation === this.generation) this.desired = clone(this.appearance);
      throw error;
    } finally {
      this.pending--;
    }
  }
  initialize(): Promise<boolean> {
    return this.replace(this.appearance);
  }
  async equip(id: string): Promise<boolean> {
    return this.replace(this.wardrobe.equip(this.desired, id));
  }
  async unequip(slotOrId: string): Promise<boolean> {
    return this.replace(this.wardrobe.unequip(this.desired, slotOrId));
  }
  async equipSet(id: string): Promise<boolean> {
    return this.replace(this.wardrobe.equipSet(this.desired, id));
  }
  async unequipSet(): Promise<boolean> {
    return this.replace(this.wardrobe.unequipSet(this.desired));
  }
  setBody(id: string): Promise<boolean> {
    if (!this.context.config.bodies.some((body) => body.id === id))
      return Promise.reject(new Error(`素体不存在：${id}`));
    return this.replace({ ...this.desired, bodyId: id });
  }
  unequipCategory(category: string): Promise<boolean> {
    const next = clone(this.desired);
    next.equipped = next.equipped.filter(
      (id) => this.context.config.outfits.find((item) => item.id === id)?.category !== category,
    );
    return this.replace(next);
  }
  setAppearance(value: CharacterAppearance): Promise<boolean> {
    if (value?.version !== 1 || !Array.isArray(value.equipped))
      return Promise.reject(new Error('人物存档格式无效'));
    return this.replace(normalizeAppearance(this.context.config, value));
  }
  setOverride(id: string, value: CharacterAppearance['overrides'][string]): Promise<boolean> {
    const next = clone(this.desired);
    next.overrides[id] = value;
    return this.replace(normalizeAppearance(this.context.config, next));
  }
  setFacing(facing: 'left' | 'right'): void {
    this.facing = facing;
  }
  playSetDisplay(): boolean {
    const set = this.context.config.sets.find((set) => this.resolved.completeSets.includes(set.id));
    return this.animation.play(set?.animations?.display ?? 'DISPLAY');
  }
  update(dt: number): void {
    if (this.dead || !Number.isFinite(dt) || dt <= 0 || this.animation.paused) return;
    this.animation.update(dt);
    this.expression.update(dt);
    for (const controller of this.localAnimations.values()) controller.update(dt);
  }
  getRenderData(): CharacterRenderData {
    if (this.dead) throw new Error('人物已经销毁');
    return buildRenderData(
      this.context,
      this.appearance,
      this.skeleton,
      this.resolved,
      mixPoses([
        this.animation.sample(),
        ...[...this.localAnimations.values()].map((controller) => controller.sample()),
      ]),
      this.expression.current,
      this.animation.state,
      this.facing,
    );
  }
  dispose(): void {
    if (this.dead) return;
    this.dead = true;
    this.generation++;
    this.lease?.release();
    this.lease = undefined;
    this.animation.dispose();
    for (const controller of this.localAnimations.values()) controller.dispose();
    this.localAnimations.clear();
    this.events.emit({ type: 'disposed' });
    this.events.clear();
  }
}
export class CharacterFactory {
  constructor(
    readonly context: CharacterContext,
    readonly resources: CharacterResourceManager,
  ) {
    validateCharacterConfig(context.config);
  }
  async create(
    options: { bodyId?: string; appearance?: Partial<CharacterAppearance> } = {},
  ): Promise<Character> {
    const character = new Character(this.context, this.resources, {
      ...options.appearance,
      bodyId: options.bodyId ?? options.appearance?.bodyId,
    });
    try {
      await character.initialize();
      return character;
    } catch (error) {
      character.dispose();
      throw error;
    }
  }
}
