import { Actor } from '../../assets/scripts/types/GameTypes';
import {
  Character,
  CharacterRenderData,
  CharacterRenderer,
  ResourceLoader,
  AssetDefinition,
} from '../../assets/scripts/character';
import { drawChibi } from '../../assets/scripts/ui/ChibiArt';
import { CanvasRenderer } from '../CanvasRenderer';
export interface CanvasAsset {
  asset: AssetDefinition;
  image?: CanvasImageSource;
}
export class CanvasCharacterResourceLoader implements ResourceLoader<CanvasAsset> {
  async load(asset: AssetDefinition): Promise<CanvasAsset> {
    if (asset.kind === 'legacy') return { asset };
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error(`人物图片加载失败：${asset.path}`));
      image.src = `/${asset.path}`;
    });
    return { asset, image };
  }
  release(value: CanvasAsset): void {
    if (typeof HTMLImageElement !== 'undefined' && value.image instanceof HTMLImageElement)
      value.image.src = '';
  }
}
export interface CharacterView {
  x: number;
  y: number;
  height: number;
}
export class CanvasCharacterRenderer implements CharacterRenderer {
  private initialized = false;
  private primitives: CanvasRenderer;
  view: CharacterView = { x: 320, y: 500, height: 320 };
  actor?: Actor;
  active = false;
  constructor(
    private readonly context: CanvasRenderingContext2D,
    private character: Character,
  ) {
    this.primitives = new CanvasRenderer(context);
  }
  async initialize(): Promise<void> {
    this.initialized = true;
  }
  setCharacter(character: Character): void {
    this.character = character;
  }
  render(data: CharacterRenderData): void {
    if (!this.initialized) throw new Error('人物渲染器尚未初始化');
    const context = this.context,
      scale = this.view.height / data.body.designHeight;
    context.save();
    try {
      context.translate(this.view.x, this.view.y);
      context.scale(scale, scale);
      for (const layer of data.layers) {
        if (!layer.visible || layer.opacity <= 0) continue;
        const resource = this.character.resourceValues.get(layer.resource) as
          | CanvasAsset
          | undefined;
        if (!resource) continue;
        context.save();
        try {
          context.transform(...layer.matrix);
          context.globalAlpha *= layer.opacity;
          if (resource.asset.kind === 'legacy' && data.legacyAppearance) {
            const appearance = {
              ...data.legacyAppearance,
              weapon: this.actor?.appearance?.weapon ?? data.legacyAppearance.weapon,
            };
            context.scale(data.body.legacyScale, data.body.legacyScale);
            const head = data.bones.find((bone) => bone.id === 'head');
            const root = data.bones.find((bone) => bone.id === 'root');
            const angle =
              head && root
                ? Math.atan2(head.matrix[1], head.matrix[0]) -
                  Math.atan2(root.matrix[1], root.matrix[0])
                : 0;
            const actor: Actor = {
              id: 'compatibility',
              name: '兼容人物',
              kind: 'player',
              team: 'player',
              x: 0,
              y: -28,
              radius: 28,
              hp: this.actor?.hp ?? 1,
              maxHp: this.actor?.maxHp ?? 1,
              damage: 0,
              color: '#b9ea8b',
              boss: false,
              statuses: this.actor?.statuses ?? [],
              appearance,
              aimAngle: this.actor?.aimAngle,
              characterPose: {
                headRotation: angle,
                eyeOpen: data.expression.eyeOpen,
                eyebrow: data.expression.eyebrow,
                mouth: data.expression.mouth,
                blush: data.expression.blush,
              },
            };
            drawChibi(this.primitives, actor, 0, this.active, true);
          } else if (resource.image) {
            const asset = resource.asset,
              frame = asset.frame;
            const x = -layer.anchorX * asset.width,
              y = -layer.anchorY * asset.height;
            if (frame)
              context.drawImage(
                resource.image,
                frame.x,
                frame.y,
                frame.width,
                frame.height,
                x,
                y,
                asset.width,
                asset.height,
              );
            else context.drawImage(resource.image, x, y, asset.width, asset.height);
          }
        } finally {
          context.restore();
        }
      }
    } finally {
      context.restore();
    }
  }
  dispose(): void {
    this.initialized = false;
  }
}
