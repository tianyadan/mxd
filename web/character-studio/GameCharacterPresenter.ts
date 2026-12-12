import { Actor } from '../../assets/scripts/types/GameTypes';
import { CharacterFactory } from '../../assets/scripts/character';
import { CharacterActorBridge } from '../../assets/scripts/character/integration/CharacterActorBridge';
import { CanvasCharacterRenderer } from './CanvasCharacterRenderer';
export class GameCharacterPresenter {
  private readonly bridge: CharacterActorBridge;
  private renderers = new Map<string, CanvasCharacterRenderer>();
  private used = new Set<string>();
  constructor(
    private readonly context: CanvasRenderingContext2D,
    factory: CharacterFactory,
  ) {
    this.bridge = new CharacterActorBridge(factory);
  }
  beginFrame(): void {
    this.bridge.beginFrame();
    this.used.clear();
  }
  paint(actor: Actor, time: number, reducedMotion: boolean, active = false): boolean {
    const character = this.bridge.get(actor, time, reducedMotion);
    if (!character) return false;
    let renderer = this.renderers.get(actor.id);
    if (!renderer) {
      renderer = new CanvasCharacterRenderer(this.context, character);
      void renderer.initialize();
      this.renderers.set(actor.id, renderer);
    }
    renderer.setCharacter(character);
    renderer.actor = actor;
    renderer.active = active;
    const body = character.getRenderData().body;
    renderer.view = {
      x: actor.x,
      y: actor.y + actor.radius,
      height: ((body.designHeight / body.legacyScale) * actor.radius) / 28,
    };
    renderer.render(character.getRenderData());
    this.used.add(actor.id);
    return true;
  }
  endFrame(): void {
    this.bridge.endFrame();
    for (const [id, renderer] of this.renderers)
      if (!this.used.has(id)) {
        renderer.dispose();
        this.renderers.delete(id);
      }
  }
  dispose(): void {
    this.bridge.dispose();
    for (const renderer of this.renderers.values()) renderer.dispose();
    this.renderers.clear();
  }
}
