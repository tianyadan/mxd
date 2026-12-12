import { EventBus } from '../../core/EventBus';
import { AnimationClip, AnimationState, Transform } from '../types/CharacterTypes';
type Pose = Record<string, Partial<Transform>>;
export class AnimationController {
  readonly events = new EventBus<{ type: 'complete'; id: string }>();
  private clip: AnimationClip;
  private elapsed = 0;
  private priority = 0;
  private completed = false;
  private transition = 0;
  private transitionTime = 0;
  private previous: Pose = {};
  speed = 1;
  paused = false;
  constructor(private readonly clips: readonly AnimationClip[]) {
    this.clip = clips.find((clip) => clip.state === 'IDLE') ?? clips[0]!;
  }
  get state(): AnimationState {
    return this.clip.state;
  }
  get clipId(): string {
    return this.clip.id;
  }
  play(
    idOrState: string,
    options: { priority?: number; transition?: number; restart?: boolean } = {},
  ): boolean {
    const next = this.clips.find(
      (clip) => clip.id === idOrState || clip.state === idOrState.toUpperCase(),
    );
    if (!next || (!this.completed && (options.priority ?? 0) < this.priority)) return false;
    if (next === this.clip && options.restart !== true) return true;
    this.previous = this.sample();
    this.transition = Math.max(0, options.transition ?? 0.15);
    this.transitionTime = 0;
    this.clip = next;
    this.elapsed = 0;
    this.completed = false;
    this.priority = options.priority ?? 0;
    return true;
  }
  update(dt: number): void {
    if (
      this.paused ||
      !Number.isFinite(dt) ||
      dt <= 0 ||
      !Number.isFinite(this.speed) ||
      this.speed < 0
    )
      return;
    this.transitionTime += dt;
    this.elapsed += dt * this.speed;
    if (!this.clip.loop && this.elapsed >= this.clip.duration && !this.completed) {
      this.elapsed = this.clip.duration;
      this.completed = true;
      this.priority = 0;
      this.events.emit({ type: 'complete', id: this.clip.id });
    }
  }
  sample(): Pose {
    const pose: Pose = {};
    const time = this.clip.loop
      ? this.elapsed % this.clip.duration
      : Math.min(this.elapsed, this.clip.duration);
    for (const track of this.clip.tracks) {
      const nextIndex = track.keys.findIndex((key) => key.time >= time);
      const after = track.keys[nextIndex < 0 ? track.keys.length - 1 : nextIndex]!;
      const before =
        track.keys[Math.max(0, nextIndex < 0 ? track.keys.length - 1 : nextIndex - 1)]!;
      const fraction =
        after.time === before.time ? 0 : (time - before.time) / (after.time - before.time);
      const value = before.value + (after.value - before.value) * fraction;
      (pose[track.bone] ??= {})[track.property] = value;
    }
    if (this.transitionTime < this.transition) {
      const alpha = this.transitionTime / this.transition;
      for (const bone of new Set([...Object.keys(this.previous), ...Object.keys(pose)])) {
        for (const key of ['x', 'y', 'rotation', 'scaleX', 'scaleY'] as const) {
          const base = key.startsWith('scale') ? 1 : 0;
          const previous = this.previous[bone]?.[key] ?? base,
            next = pose[bone]?.[key] ?? base;
          (pose[bone] ??= {})[key] = previous + (next - previous) * alpha;
        }
      }
    }
    return pose;
  }
  dispose(): void {
    this.events.clear();
  }
}
