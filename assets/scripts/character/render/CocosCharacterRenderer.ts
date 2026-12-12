import {
  Color,
  Graphics,
  Layers,
  Node,
  Rect,
  resources,
  Sprite,
  SpriteFrame,
  UITransform,
  UIOpacity,
} from 'cc';
import { Character } from '../core/Character';
import {
  AssetDefinition,
  CharacterRenderData,
  CharacterRenderer,
  ResourceLoader,
} from '../types/CharacterTypes';
import { decomposeAffine } from '../skeleton/Matrix';
import { drawChibi } from '../../ui/ChibiArt';
import { drawPath, fillCircle, fillRect } from '../../ui/CocosPrimitives';
import { Actor } from '../../types/GameTypes';
export interface CocosCharacterAsset {
  asset: AssetDefinition;
  frame?: SpriteFrame;
  source?: SpriteFrame;
}
export class CocosCharacterResourceLoader implements ResourceLoader<CocosCharacterAsset> {
  async load(asset: AssetDefinition): Promise<CocosCharacterAsset> {
    if (asset.kind === 'legacy') return { asset };
    const source = await new Promise<SpriteFrame>((resolve, reject) =>
      resources.load(
        asset.path!.replace(/\.[^/.]+$/, '') + '/spriteFrame',
        SpriteFrame,
        (error, value) => (error ? reject(error) : resolve(value)),
      ),
    );
    source.addRef();
    if (!asset.frame) return { asset, frame: source, source };
    const frame = new SpriteFrame();
    frame.texture = source.texture;
    frame.rect = new Rect(asset.frame.x, asset.frame.y, asset.frame.width, asset.frame.height);
    return { asset, frame, source };
  }
  release(value: CocosCharacterAsset): void {
    if (value.frame && value.frame !== value.source) value.frame.destroy();
    value.source?.decRef();
  }
}
interface LayerNodes {
  outer: Node;
  inner: Node;
  content: Node;
  opacity: UIOpacity;
  sprite?: Sprite;
  graphics?: Graphics;
}
/** 节点按稳定图层 ID 复用。仿射矩阵使用双旋转分解，保留非均匀缩放带来的剪切。 */
export class CocosCharacterRenderer implements CharacterRenderer {
  private nodes = new Map<string, LayerNodes>();
  private initialized = false;
  actor?: Actor;
  active = false;
  height = 199;
  x = 0;
  y = 0;
  constructor(
    private readonly root: Node,
    private character: Character,
  ) {}
  async initialize(): Promise<void> {
    this.initialized = true;
  }
  setCharacter(character: Character): void {
    this.character = character;
  }
  private node(name: string, parent: Node): Node {
    const node = new Node(name);
    node.layer = Layers.Enum.UI_2D;
    parent.addChild(node);
    node.addComponent(UITransform);
    return node;
  }
  render(data: CharacterRenderData): void {
    if (!this.initialized) throw new Error('人物渲染器尚未初始化');
    const used = new Set<string>(),
      scale = this.height / data.body.designHeight;
    let index = 0;
    for (const layer of data.layers) {
      if (!layer.visible || layer.opacity <= 0) continue;
      const asset = this.character.resourceValues.get(layer.resource) as
        | CocosCharacterAsset
        | undefined;
      if (!asset) continue;
      let entry = this.nodes.get(layer.id);
      if (!entry) {
        const outer = this.node(layer.id, this.root),
          inner = this.node('rotation', outer),
          content = this.node('attachment', inner);
        entry = { outer, inner, content, opacity: outer.addComponent(UIOpacity) };
        this.nodes.set(layer.id, entry);
      }
      used.add(layer.id);
      entry.outer.active = true;
      entry.outer.setSiblingIndex(index++);
      entry.opacity.opacity = Math.round(layer.opacity * 255);
      const [a, b, c, d, tx, ty] = layer.matrix;
      const decomposition = decomposeAffine([a, -b, -c, d, tx, -ty]);
      entry.outer.setPosition(this.x + tx * scale, -this.y - ty * scale);
      entry.outer.setRotationFromEuler(0, 0, decomposition.outerRotation);
      entry.outer.setScale(decomposition.scaleX * scale, decomposition.scaleY * scale, 1);
      entry.inner.setRotationFromEuler(0, 0, decomposition.innerRotation);
      if (asset.frame) {
        if (entry.graphics) entry.graphics.enabled = false;
        const sprite = (entry.sprite ??= entry.content.addComponent(Sprite));
        sprite.enabled = true;
        sprite.spriteFrame = asset.frame;
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        const transform = entry.content.getComponent(UITransform)!;
        transform.setAnchorPoint(layer.anchorX, 1 - layer.anchorY);
        transform.setContentSize(asset.asset.width, asset.asset.height);
        entry.content.setScale(1, 1, 1);
      } else if (data.legacyAppearance) {
        if (entry.sprite) entry.sprite.enabled = false;
        const graphics = (entry.graphics ??= entry.content.addComponent(Graphics));
        graphics.enabled = true;
        graphics.clear();
        entry.content.setScale(data.body.legacyScale, data.body.legacyScale, 1);
        const head = data.bones.find((bone) => bone.id === 'head')!,
          root = data.bones.find((bone) => bone.id === 'root')!;
        const actor: Actor = {
          id: 'legacy',
          kind: 'player',
          name: '兼容人物',
          team: 'player',
          x: 0,
          y: -28,
          radius: 28,
          hp: this.actor?.hp ?? 1,
          maxHp: 1,
          damage: 0,
          color: '#b9ea8b',
          boss: false,
          statuses: this.actor?.statuses ?? [],
          appearance: {
            ...data.legacyAppearance,
            weapon: this.actor?.appearance?.weapon ?? data.legacyAppearance.weapon,
          },
          aimAngle: this.actor?.aimAngle,
          characterPose: {
            headRotation:
              Math.atan2(head.matrix[1], head.matrix[0]) -
              Math.atan2(root.matrix[1], root.matrix[0]),
            eyeOpen: data.expression.eyeOpen,
            eyebrow: data.expression.eyebrow,
            mouth: data.expression.mouth,
            blush: data.expression.blush,
          },
        };
        drawChibi(
          {
            rect: (rect, color, radius) => fillRect(graphics, rect, color, radius, 0, 0),
            circle: (x, y, radius, color) => fillCircle(graphics, x, y, radius, color, 0, 0),
            ellipse: (x, y, rx, ry, color, light) => {
              graphics.fillColor = new Color().fromHEX(color);
              graphics.ellipse(x, -y, rx, ry);
              graphics.fill();
              if (light) {
                graphics.fillColor = new Color().fromHEX(`${light}55`);
                graphics.ellipse(x - rx * 0.12, -y + ry * 0.15, rx * 0.75, ry * 0.7);
                graphics.fill();
              }
            },
            line: (points, color, width = 1) =>
              drawPath(graphics, points, color, width, false, 0, 0),
            polygon: (points, color) => drawPath(graphics, points, color, 1, true, 0, 0),
          },
          actor,
          0,
          this.active,
          true,
        );
      }
    }
    for (const [id, entry] of this.nodes)
      if (!used.has(id)) {
        entry.outer.active = false;
        if (entry.sprite) entry.sprite.spriteFrame = null;
        if (this.nodes.size > 64) {
          entry.outer.destroy();
          this.nodes.delete(id);
        }
      }
  }
  dispose(): void {
    for (const entry of this.nodes.values()) entry.outer.destroy();
    this.nodes.clear();
    this.initialized = false;
  }
}
