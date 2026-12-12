import { Actor, Loadout } from '../../types/GameTypes';
import { Character, CharacterFactory } from '../core/Character';
import { fromLegacyLoadout } from '../config/CharacterConfigRegistry';
interface Entry {
  character?: Character;
  signature: string;
  time: number;
  frame: number;
  dead: boolean;
  error?: string;
}
/** 游戏原页面只提交 Actor，角色内部资源、动画和图层细节封装在此兼容层。 */
export class CharacterActorBridge {
  private entries = new Map<string, Entry>();
  private frame = 0;
  constructor(readonly factory: CharacterFactory) {}
  beginFrame(): void {
    this.frame++;
  }
  get(actor: Actor, time: number, reducedMotion: boolean): Character | undefined {
    if (!actor.appearance) return undefined;
    const loadout: Loadout = {
      hair: actor.appearance.hair.id,
      hat: actor.appearance.hat.id,
      clothes: actor.appearance.clothes.id,
      weapon: actor.appearance.weapon.id,
    };
    const appearance = fromLegacyLoadout(
      this.factory.context.config,
      loadout,
      actor.characterAppearance,
    );
    const signature = JSON.stringify(appearance);
    let entry = this.entries.get(actor.id);
    if (!entry) {
      entry = { signature, time, frame: this.frame, dead: false };
      this.entries.set(actor.id, entry);
      const captured = entry;
      void this.factory
        .create({ appearance })
        .then((character) => {
          if (captured.dead) character.dispose();
          else captured.character = character;
        })
        .catch((error) => {
          captured.error = String(error);
        });
    } else if (signature !== entry.signature && entry.character) {
      entry.signature = signature;
      void entry.character.setAppearance(appearance).catch((error) => {
        entry!.error = String(error);
      });
    }
    entry.frame = this.frame;
    if (entry.character) {
      entry.character.animation.paused = reducedMotion;
      entry.character.update(Math.max(0, Math.min(0.1, time - entry.time)));
    }
    entry.time = time;
    return entry.character;
  }
  endFrame(): void {
    for (const [id, entry] of this.entries)
      if (this.frame - entry.frame > 30) {
        entry.dead = true;
        entry.character?.dispose();
        this.entries.delete(id);
      }
  }
  dispose(): void {
    for (const entry of this.entries.values()) {
      entry.dead = true;
      entry.character?.dispose();
    }
    this.entries.clear();
  }
}
