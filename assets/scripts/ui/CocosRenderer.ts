import { Color, Graphics, instantiate, Label, Layers, Node, Prefab, UITransform } from 'cc';
import { Actor, Point, Rect } from '../types/GameTypes';
import { Renderer } from './Renderer';
import { ActorView } from './ActorView';
import { drawPath, fillCircle, fillRect } from './CocosPrimitives';
import { CharacterActorBridge } from '../character/integration/CharacterActorBridge';
import { CharacterFactory } from '../character/core/Character';

/** 复用 Graphics/Label/Prefab 节点，避免回合动画中不断分配、销毁引擎对象。 */
export class CocosRenderer implements Renderer {
  private readonly shapes: Graphics[] = [];
  private readonly labels: Label[] = [];
  private readonly actors = new Map<string, ActorView>();
  private usedActors = new Set<string>();
  private shapeCursor = 0;
  private labelCursor = 0;
  private siblingCursor = 0;
  private batch: Graphics | null = null;
  private readonly characterBridge?:CharacterActorBridge;
  constructor(private readonly root: Node, private readonly playerPrefab: Prefab, private readonly monsterPrefab: Prefab, factory?:CharacterFactory) {if(factory)this.characterBridge=new CharacterActorBridge(factory);}
  begin(): void { this.shapeCursor = 0; this.labelCursor = 0; this.siblingCursor = 0; this.batch = null; this.usedActors.clear();this.characterBridge?.beginFrame(); }
  end(): void {
    this.characterBridge?.endFrame();
    for (let index = this.shapeCursor; index < this.shapes.length; index++) this.shapes[index]!.node.active = false;
    for (let index = this.labelCursor; index < this.labels.length; index++) this.labels[index]!.node.active = false;
    for (const [id, view] of this.actors) {view.node.active = this.usedActors.has(id);if(!view.node.active)view.releaseCharacter();}
  }
  private layer(name: string): Node {
    const node = new Node(name);
    node.layer = Layers.Enum.UI_2D;
    this.root.addChild(node);
    node.addComponent(UITransform).setContentSize(1280, 720);
    return node;
  }
  private graphics(): Graphics {
    if (this.batch) return this.batch;
    let graphics = this.shapes[this.shapeCursor++];
    if (!graphics) { graphics = this.layer('VectorBatch').addComponent(Graphics); this.shapes.push(graphics); }
    graphics.node.active = true;
    graphics.node.setSiblingIndex(this.siblingCursor++);
    graphics.clear();
    this.batch = graphics;
    return graphics;
  }
  rect(rect: Rect, color: string, radius = 0): void { fillRect(this.graphics(), rect, color, radius); }
  circle(x: number, y: number, radius: number, color: string): void { fillCircle(this.graphics(), x, y, radius, color); }
  ellipse(x: number, y: number, rx: number, ry: number, color: string, light?: string): void {
    const graphics = this.graphics();
    graphics.fillColor = new Color().fromHEX(color); graphics.ellipse(x - 640, 360 - y, rx, ry); graphics.fill();
    if (light) { graphics.fillColor = new Color().fromHEX(`${light}55`); graphics.ellipse(x - 640 - rx * 0.15, 360 - y + ry * 0.18, rx * 0.75, ry * 0.7); graphics.fill(); }
  }
  gradient(rect: Rect, top: string, bottom: string, radius = 0): void { this.rect(rect, bottom, radius); this.rect({ ...rect, height: rect.height * 0.45 }, top, radius); }
  line(points: Point[], color: string, width = 1): void { drawPath(this.graphics(), points, color, width, false); }
  polygon(points: Point[], color: string): void { drawPath(this.graphics(), points, color, 1, true); }
  text(text: string, x: number, y: number, size: number, color: string, align: 'left' | 'center' | 'right' = 'left', bold = false): void {
    this.batch = null;
    let label = this.labels[this.labelCursor++];
    if (!label) { label = this.layer('Text').addComponent(Label); label.useSystemFont = true; this.labels.push(label); }
    const transform = label.node.getComponent(UITransform)!;
    transform.setAnchorPoint(align === 'left' ? 0 : align === 'right' ? 1 : 0.5, 0);
    transform.setContentSize(1280, size * 1.5);
    label.node.setPosition(x - 640, 360 - y - size * 0.2);
    label.node.active = true;
    label.node.setSiblingIndex(this.siblingCursor++);
    label.string = text; label.fontSize = size; label.lineHeight = Math.ceil(size * 1.3);
    label.horizontalAlign = align === 'left' ? Label.HorizontalAlign.LEFT : align === 'right' ? Label.HorizontalAlign.RIGHT : Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.BOTTOM;
    label.overflow = Label.Overflow.CLAMP;
    label.enableWrapText = false;
    label.isBold = bold;
    label.color = new Color().fromHEX(color);
  }
  actor(actor: Actor, time: number, active: boolean, reducedMotion: boolean): void {
    this.batch = null;
    let actorView = this.actors.get(actor.id);
    if (!actorView) {
      const node = instantiate(actor.team === 'player' ? this.playerPrefab : this.monsterPrefab);
      this.root.addChild(node); node.layer = Layers.Enum.UI_2D;
      actorView = node.getComponent(ActorView) ?? node.addComponent(ActorView);
      this.actors.set(actor.id, actorView);
    }
    this.usedActors.add(actor.id);
    actorView.node.active = true;
    actorView.node.setSiblingIndex(this.siblingCursor++);
    actorView.render(actor, time, active, reducedMotion,this.characterBridge?.get(actor,time,reducedMotion));
  }
  dispose():void{this.characterBridge?.dispose();}
}
