import { throwArm, type ThrowFrame } from './throw-motion';
import { footLight, giltLight, glowKey } from './gild';
import { drawRage } from './rage-aura';
import { qualityScale } from './preferences';
import { BattleArt, type ArtCue } from './battle-art';
import { drawAvatar, hasMapleBattleArt, type AvatarOptions } from './avatar';
import { windows } from './avatar-art';
import { mapleHeldPoint } from './maple-visual';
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

// One small surface per fighter. Compositing the entire costume
// before fading prevents the back hair and equipment showing through the face.
export class BattlePlayer {
  private layers = new Map<string, PlayerLayer>();
  constructor(private image: (name: string) => HTMLImageElement) {}
  clear() { this.layers.clear(); }
  draw(...args: Parameters<PlayerLayer['draw']>) {
    const id = args[1].id;
    let layer = this.layers.get(id);
    if (!layer) this.layers.set(id, layer = new PlayerLayer(this.image));
    layer.draw(...args);
  }
}

class PlayerLayer {
  private stamp = '';
  private updated = -Infinity;
  private layer = document.createElement('canvas');
  private c: Ctx;
  private art: BattleArt;
  constructor(private image: (name: string) => HTMLImageElement) {
    this.c = this.layer.getContext('2d')!;
    this.art = new BattleArt(this.c, image);
  }

  draw(scene: Ctx, p: Player, x: number, y: number, dir: Direction, active: boolean,
    weapon: ArtCue, motion: Omit<AvatarOptions, 'x' | 'y' | 'height'>, now: number, reduced: boolean, worldWidth = 1280, cast?:ThrowFrame) {
    const {center, equipment} = playerLayout(x, dir, worldWidth);
    const c = this.c;
    const pixels = scene.getTransform().d;
    const density = qualityScale();
    // Idle breathing can reuse the previous composite. The position,
    // contact shadow and all active poses still follow every drawn frame.
    const stamp = [p.id, density, dir, equipment, weapon.angle, motion.guard, motion.victory, active].join('/');
    const dynamic = cast || weapon.kind !== 'idle' || motion.walk!==undefined || motion.fire || motion.charge || motion.hurt;
    if (dynamic || this.stamp !== stamp || now - this.updated >= 40) {
      this.updated = now;
      this.stamp = dynamic ? '' : stamp;
      if (this.layer.width !== 300 * density) {
        this.layer.width = 300 * density;
        this.layer.height = 210 * density;
        c.setTransform(density, 0, 0, density, 150 * density, 160 * density);
        c.imageSmoothingQuality = 'medium';
      } else {
        c.clearRect(-150, -160, 300, 210);
      }
      const lift = (42.4 - Math.abs(equipment)) * .55 + (motion.fire ?? 0) * 4 - (motion.charge ?? 0) * 2
        + (cast ? 10*cast.coil+5*cast.extend : 0);
      const carry=equipment+(cast ? dir*(5*cast.extend-6*cast.coil) : 0);
      // Keep only the held torch visible during its handoff.
      const torchInHand=cast && (p.effect??p.weapon)==='11';
      c.save();
      if(torchInHand) c.globalAlpha*=1-cast.show;
      this.art.weapon(p, carry, -39 - lift, -dir as Direction, 59.2, weapon, now, reduced);
      c.restore();
      const look=p.look ?? presetLook(p.outfit);
      drawAvatar(c, look, {
        ...motion, cast, x: center, y: 1, width, height: frameHeight*scale,
        right: dir === 1, pose: 'prone',
      });
      if(cast) {
        const maple=hasMapleBattleArt(look);
        if(!maple) {
          c.save();
          c.scale(dir,1);
          throwArm(c,look,cast);
          c.restore();
        }
        if((cast.skill!=='pet' || cast.nuke) && cast.t<0 && cast.size>0) {
          const {bullet,ball,size,skill,split}=cast;
          const angle=(dir===1?0:Math.PI)-dir*(bullet.angle*Math.PI/180+cast.coil*1.3);
          c.save();
          const held=maple ? mapleHeldPoint(cast.t,ball,scale) : ball;
          c.translate(dir*held.x,held.y);
          this.art.heldProjectile(p,split,angle,size,skill,cast.nuke);
          c.restore();
        }
      }
      if(p.gilded) {
        const time=reduced?0:now, {weapon:gold,hat}=p.gilded;
        if(gold&&!p.trial&&!torchInHand) giltLight(c,'weapon',carry,-9-lift,59,59,time);
        if(hat) giltLight(c,'hat',0,0,73,frameHeight*scale,time);
      }
    }
    scene.save();
    scene.translate(x + center, y);
    contact(scene, active && !p.fashionGlow);
    if(p.fashionGlow) footLight(scene,glowKey(p.fashionGlow),0,-2,width*.84,reduced?0:now);
    const fury=p.rage>=100 && p.hp>0, ms=reduced?0:now, force=reduced?0:motion.charge??0;
    if(fury) drawRage(scene,ms,dir,force,false);
    scene.shadowColor = fury ? '#fff994' : '#270e24d9';
    scene.shadowBlur = (fury ? 5+Math.sin(ms*.007)*1.5 : 2) * pixels;
    scene.shadowOffsetY = pixels;
    scene.drawImage(this.layer, -150 - center, -160, 300, 210);
    if(fury) {
      scene.shadowColor='transparent';
      drawRage(scene,ms,dir,force,true);
    }
    scene.restore();
  }
}
