import { BattleArt, type ArtCue } from './battle-art';
import type { drawAvatar, AvatarOptions } from './avatar';
import { windows } from './avatar-art';
import { proneAnchor } from './prone';
import { presetLook } from '../assets/scripts/online/look';
import type { Direction, Player } from '../assets/scripts/online/arena';

type Ctx = CanvasRenderingContext2D;
const width = 154 * .8;
const [frameWidth, frameHeight] = windows.prone;
const scale = width / frameWidth;
const offset = (proneAnchor - frameWidth / 2) * scale;

// Distances from the player's world position. Neither facing nor equipment
// changes the scale or the origin used by aiming and collision detection.
export function playerLayout(x: number, dir: Direction, worldWidth = 1280) {
  return {
    center: -dir * offset,
    equipment: Math.max(36, Math.min(worldWidth-36, x - dir * 42.4)) - x,
  };
}

function contact(c: Ctx, active: boolean) {
  c.save();
  c.scale(.8, .104);
  const shade = c.createRadialGradient(0, 0, 0, 0, 0, 59);
  shade.addColorStop(0, '#190a1bbb');
  shade.addColorStop(.6, '#270d1d8c');
  shade.addColorStop(1, '#3c142000');
  c.fillStyle = shade;
  c.fillRect(-59, -59, 118, 118);
  c.restore();
  if (!active) return;
  c.lineCap = 'round';
  c.lineWidth = 1.6;
  const light = c.createLinearGradient(-53, 0, 53, 0);
  light.addColorStop(0, '#83fff800');
  light.addColorStop(.3, '#4fe8eecc');
  light.addColorStop(.5, '#dcffff');
  light.addColorStop(.7, '#4fe8eecc');
  light.addColorStop(1, '#83fff800');
  c.strokeStyle = light;
  c.beginPath();
  c.ellipse(0, -2, 43, 6, 0, 0, Math.PI);
  c.stroke();
}

type Resources = {
  image:(name:string)=>HTMLImageElement|undefined;
  surface:(w:number,h:number)=>HTMLCanvasElement|undefined;
  avatar:typeof drawAvatar;
  density:()=>number;
};

// One reusable surface per fighter. Compositing the entire costume before
// fading prevents hair and equipment showing through the face. Old runtimes
// without offscreen canvas can draw directly into the world instead.
export class BattlePlayer {
  private layers=new Map<string,PlayerLayer>();
  constructor(private resources:Resources){}
  clear(){this.layers.clear();}
  draw(...args:Parameters<PlayerLayer['draw']>){
    const id=args[1].id;
    let layer=this.layers.get(id);
    if(!layer)this.layers.set(id,layer=new PlayerLayer(this.resources,args[0]));
    layer.draw(...args);
  }
}

class PlayerLayer {
  private stamp='';
  private updated=-Infinity;
  private prepared=false;
  private layer?:HTMLCanvasElement;
  private c:Ctx;
  private art:BattleArt;
  constructor(private resources:Resources,scene:Ctx){
    this.layer=resources.surface(300,210);
    this.c=this.layer?.getContext('2d')??scene;
    if(this.c===scene)this.layer=undefined;
    this.art=new BattleArt(this.c,resources.image,resources.surface);
  }

  draw(scene: Ctx, p: Player, x: number, y: number, dir: Direction, active: boolean,
    weapon: ArtCue, motion: Omit<AvatarOptions, 'x' | 'y' | 'height'>, now: number, reduced: boolean, worldWidth = 1280) {
    const {center, equipment} = playerLayout(x, dir, worldWidth);
    const c = this.c;
    const pixels = scene.getTransform?.().d??1;
    const density = this.resources.density();
    // Idle breathing can reuse the previous composite. The position,
    // contact shadow and all active poses still follow every drawn frame.
    const stamp = [density, dir, equipment, weapon.angle, motion.guard, motion.victory, active].join('/');
    const dynamic = weapon.kind !== 'idle' || motion.walk!==undefined || motion.fire || motion.charge || motion.hurt;
    scene.save();
    scene.translate(x+center,y);
    contact(scene,active);
    scene.restore();
    if (!this.layer || dynamic || this.stamp !== stamp || now - this.updated >= 40) {
      this.updated = now;
      this.stamp = dynamic ? '' : stamp;
      if(!this.layer){
        c.save();c.translate(x,y);
      }else if (this.layer.width !== 300 * density || !this.prepared) {
        this.prepared=true;
        this.layer.width = 300 * density;
        this.layer.height = 210 * density;
        c.setTransform(density, 0, 0, density, 150 * density, 160 * density);
        c.imageSmoothingQuality = 'medium';
      } else {
        c.clearRect(-150, -160, 300, 210);
      }
      const lift = (42.4 - Math.abs(equipment)) * .55 + (motion.fire ?? 0) * 4 - (motion.charge ?? 0) * 2;
      this.art.weapon(p, equipment, -39 - lift, -dir as Direction, 59.2, weapon, now, reduced);
      this.resources.avatar(c, p.look ?? presetLook(p.outfit), {
        ...motion, x: center, y: 1, width, height: frameHeight*scale,
        right: dir === 1, pose: 'prone',
      });
    }
    if(this.layer){
      scene.save();
      scene.shadowColor = p.rage >= 100 ? '#fff892' : '#270e24d9';
      scene.shadowBlur = (p.rage >= 100 ? 8 : 2) * pixels;
      scene.shadowOffsetY = pixels;
      scene.drawImage(this.layer, x-150, y-160, 300, 210);
      scene.restore();
    }else c.restore();
  }
}
