import { _decorator, Color, Component, Graphics } from 'cc';
import { Actor } from '../types/GameTypes';
import { drawCreature } from './Renderer';
import { drawPath, fillCircle, fillRect } from './CocosPrimitives';
import { Character } from '../character/core/Character';
import { CocosCharacterRenderer } from '../character/render/CocosCharacterRenderer';
const { ccclass } = _decorator;

/** Player / Monster Prefab 共用的原创占位表现，可替换为动画骨骼而不改战斗逻辑。 */
@ccclass('ActorView')
export class ActorView extends Component {
  private graphics: Graphics | null = null;
  private characterRenderer?:CocosCharacterRenderer;
  render(actor: Actor, time: number, active: boolean, reducedMotion: boolean, character?:Character): void {
    if(character){
      const renderer=this.characterRenderer??=new CocosCharacterRenderer(this.node,character);void renderer.initialize();renderer.setCharacter(character);renderer.actor=actor;renderer.y=actor.radius;renderer.active=active;
      const data=character.getRenderData();renderer.height=data.body.designHeight/data.body.legacyScale*actor.radius/28;
      this.node.setPosition(actor.x-640,360-actor.y);if(this.graphics)this.graphics.enabled=false;renderer.render(data);return;
    }
    this.characterRenderer?.dispose();this.characterRenderer=undefined;
    const graphics = this.graphics ??= this.getComponent(Graphics) ?? this.addComponent(Graphics);
    if (!graphics) throw new Error('ActorView 无法创建 Graphics 组件');
    graphics.enabled=true;
    graphics.clear();
    this.node.setPosition(actor.x - 640, 360 - actor.y);
    drawCreature({
      rect: (rect, color, radius) => fillRect(graphics, rect, color, radius, 0, 0),
      circle: (x, y, radius, color) => fillCircle(graphics, x, y, radius, color, 0, 0),
      ellipse: (x, y, rx, ry, color, light) => {
        graphics.fillColor = new Color().fromHEX(color); graphics.ellipse(x, -y, rx, ry); graphics.fill();
        if (light) { graphics.fillColor = new Color().fromHEX(`${light}66`); graphics.ellipse(x - rx * 0.12, -y + ry * 0.2, rx * 0.75, ry * 0.65); graphics.fill(); }
      },
      polygon: (points, color) => drawPath(graphics, points, color, 1, true, 0, 0),
      line: (points, color, width = 1) => drawPath(graphics, points, color, width, false, 0, 0)
    }, { ...actor, x: 0, y: 0 }, time, active, reducedMotion);
  }
  onDestroy():void{this.characterRenderer?.dispose();}
  releaseCharacter():void{this.characterRenderer?.dispose();this.characterRenderer=undefined;}
}
