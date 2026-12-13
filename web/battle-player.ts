import { BattleArt, type ArtCue } from './battle-art';
import { drawAvatar, type AvatarOptions } from './avatar';
import { windows } from './avatar-art';
import { proneAnchor } from './prone';
import { presetLook } from '../assets/scripts/online/look';
import type { Direction, Player } from '../assets/scripts/online/arena';

type Ctx = CanvasRenderingContext2D;
const width = 154;
const [frameWidth, frameHeight] = windows.prone;
const scale = width / frameWidth;
const offset = (proneAnchor - frameWidth / 2) * scale;

// Distances from the player's world position. Neither facing nor equipment
// changes the scale or the origin used by aiming and collision detection.
export function playerLayout(x: number, dir: Direction) {
  return {
    center: -dir * offset,
    equipment: Math.max(36, Math.min(1244, x - dir * 53)) - x,
  };
}

function contact(c: Ctx, active: boolean) {
  c.save();
  c.scale(1, .13);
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
  c.ellipse(0, -2, 53, 8, 0, 0, Math.PI);
  c.stroke();
}

// Reuse a supersampled surface across the team. Compositing the entire costume
// before fading prevents the back hair and equipment showing through the face.
export class BattlePlayer {
  private layer = document.createElement('canvas');
  private c: Ctx;
  private art: BattleArt;
  constructor(image: (name: string) => HTMLImageElement) {
    this.c = this.layer.getContext('2d')!;
    this.art = new BattleArt(this.c, image);
  }

  draw(scene: Ctx, p: Player, x: number, y: number, dir: Direction, active: boolean,
    weapon: ArtCue, motion: Omit<AvatarOptions, 'x' | 'y' | 'height'>, now: number, reduced: boolean) {
    const {center, equipment} = playerLayout(x, dir);
    const c = this.c;
    const pixels = scene.getTransform().d;
    const density = Math.max(2, Math.min(4, Math.ceil(pixels)));
    if (this.layer.width !== 300 * density) {
      this.layer.width = 300 * density;
      this.layer.height = 210 * density;
      c.setTransform(density, 0, 0, density, 150 * density, 160 * density);
      c.imageSmoothingQuality = 'medium';
    } else {
      c.clearRect(-150, -160, 300, 210);
    }
    const lift = (53 - Math.abs(equipment)) * .55 + (motion.fire ?? 0) * 4 - (motion.charge ?? 0) * 2;
    this.art.weapon(p, equipment, -49 - lift, -dir as Direction, 74, weapon, now, reduced);
    drawAvatar(c, p.look ?? presetLook(p.outfit), {
      ...motion, x: center, y: 1, width, height: frameHeight * scale, right: dir === 1, pose: 'prone',
    });
    scene.save();
    scene.translate(x + center, y);
    contact(scene, active);
    scene.shadowColor = '#270e24d9';
    scene.shadowBlur = 2 * pixels;
    scene.shadowOffsetY = pixels;
    scene.drawImage(this.layer, -150 - center, -160, 300, 210);
    scene.restore();
  }
}
