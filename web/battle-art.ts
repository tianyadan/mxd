import { petStage } from '../assets/scripts/online/pet-growth';
import { petPose } from './pet-motion';
import { monkeyKing } from './monkey-king';
import { petArt } from './pet-art';
import { classicFury } from './classic-fury';
import { branchFrame } from './flight-fx';
import { nukeVolley, warhead } from './nuke-fx';
import { broomWake } from './broom-fx';
import { festival, festivalMote, festivalFlight, festivalImpact, festivalRelease } from './festival-fx';
import { litTorch, torchVolley } from './torch-fx';
import { twilightCast } from './twilight-fx';
import { hasBossFrames, bossSpell, bossPose } from './boss-fx';
import { mushroomKing } from './mushroom-king';
import { guardArt, guards } from '../assets/scripts/online/meadow';
import { qualityColors, weapons } from '../assets/scripts/online/progression-data';
import { prefs, effectScale } from './preferences';
import { ground } from '../assets/scripts/online/arena-aim';
import { weaponTraits } from '../assets/scripts/online/arena-data';
import { artKey, RibbonPool, flightRibbon, impactMs, palette, projectileStyle, relicMotifs,
  type ProjectileStyle, type RelicMotif } from './projectile';
import type { Arena, Bullet, Direction, Player, Point, Target, ShotSkill } from '../assets/scripts/online/arena';

type Shooter=Pick<Player,'weapon'|'form'|'weaponLevel'|'effect'|'trial'>;

export type ArtCue = {
  kind: 'idle' | 'charge' | 'attack' | 'hit' | 'dead' | 'warn' | 'cast' | 'interrupt' | 'move' | 'phase' | 'summon' | 'heal';
  t: number;
  to?: Point;
  angle?: number;
  bloom?: boolean;
  proximity?: boolean;
  spell?: string;
  party?: boolean;
  walkBy?: number;
  recoil?: number;
};

const tau = Math.PI * 2;
const { sin, cos, PI } = Math;
const unit = (n: number) => Math.min(1, Math.max(0, n));
function rise(t: number, start: number, end: number) {
  const x = unit((t - start) / (end - start));
  return x * x * (3 - 2 * x);
}
function pulse(t: number, start: number, peak: number, end: number) {
  return rise(t, start, peak) * (1 - rise(t, peak, end));
}
const enemyColors: Record<string, string> = {
  '03-owl':'#8decff', '03-dragon':'#ff7b29',
  '01': '#b6ff50', '02': '#ffc549', '03': '#ff9634', '04': '#ffd061',
  '05': '#73ecff', '06': '#c184ff', '07': '#67ffe0', '08': '#ffe675',
};
const rainbow = ['#ff6387', '#ffbb31', '#fff67c', '#91eeaf', '#60caff', '#da91fe'];

// Coordinates are percentages of each trimmed sprite. A joint separates along an
// existing seam (collar, socket, feather edge) rather than stretching the drawing.
type Joint = [outline: string, x: number, y: number, angle: number, reach?: number, lift?: number];
const masks = new Map<string, Path2D>();
function mask(outline: string) {
  let path = masks.get(outline);
  if (!path) {
    path = new Path2D(outline);
    masks.set(outline, path);
  }
  return path;
}

function pose(id: string, beat: number, flap: number, windup: number, swing: number, stride: number): Joint[] {
  const nod = .035 * beat + .086 * windup - .15 * swing;
  const arm = .065 * beat + .32 * windup - .59 * swing;
  const wings = .16 * flap + .23 * windup - .22 * swing;
  switch (id) {
    case 'boss/01': return [
      ['M0 0H100V46H74L69 40H29L19 42H0Z', 40, 47, nod],
      ['M0 100V80L26 78L37 82L31 100Z', 29, 78, stride * .44 + swing * .5],
    ];
    case 'boss/02': return [
      ['M0 0H100V40H79Q55 57 28 43H0Z', 51, 44, nod * .65],
    ];
    case 'boss/03': return [
      ['M0 50H12Q17 56 24 59L29 66L25 73L28 78L17 94H0Z', 19, 58, arm * .55, 1 + .13 * swing],
      ['M100 49H82Q64 55 66 69L64 75Q65 84 78 94L81 92H100Z', 78, 58, -.41 * arm, 1 + .11 * swing],
    ];
    case 'boss/04': return [
      ['M0 0H63V24L57 41L42 42L32 45L7 47H0Z', 32, 47, nod * .6],
      ['M0 100V80L21 79L31 83L34 100Z', 23, 79, .5 * stride + .72 * windup],
    ];
    case 'boss/05': return [
      ['M0 11H26L27 35L24 50Q17 63 21 76L15 99H0Z', 21, 42, wings],
      ['M100 11H76L74 36L68 48Q81 61 79 77Q87 82 92 93H100Z', 76, 43, -wings],
    ];
    case 'boss/06': return [
      ['M0 0H26L22 36L19 45L27 57L34 66L35 72L28 80H0Z', 24, 46, wings, 1, .97 + .09 * flap],
      ['M100 0H65L63 33L67 46L60 52Q74 53 71 79H100Z', 64, 44, -wings, 1, .97 + .09 * flap],
      ['M29 78L53 72L67 68L65 100H18Z', 58, 77, .22 * beat - .3 * swing],
    ];
    case 'boss/07': return [
      ['M100 19H75L72 41L61 52L55 71L68 82L65 100H100Z', 66, 67, .05 * beat + .1 * swing],
      ['M0 0H75V20L62 37L59 43L45 49L30 46L8 50H0Z', 36, 44, nod * .62],
    ];
    case 'boss/08': return [
      ['M43 71H51L56 82L55 100H36L36 84Z', 47, 76, (.55 * beat) * (1 - windup) - .71 * swing],
      ['M0 39H24L21 56L18 66L12 68H0Z', 16, 48, arm * .8, 1 + .48 * swing],
      ['M100 39H78L77 60L84 69L88 71H100Z', 84, 48, -.66 * arm],
    ];
    case 'mob/01': return [['M0 0H100V40L42 41L0 40Z', 42, 44, nod * 1.9]];
    case 'mob/02': return [['M0 0H100V75L77 72Q51 28 20 70L0 74Z', 50, 53, nod * .54]];
    case 'mob/03': return [
      ['M0 23H14L21 53L14 73H0Z', 16, 57, wings],
      ['M100 23H79L65 57L73 74H100Z', 69, 59, -wings],
      ['M25 81H50V100H25Z', 40, 84, beat * .4],
    ];
    case 'mob/04': return [
      ['M0 24H23L26 73H0Z', 23, 58, wings],
      ['M100 24H75L70 73H100Z', 77, 58, -wings],
    ];
    case 'mob/05': return [
      ['M0 40L11 56L22 85H0Z', 13, 61, wings],
      ['M100 37L82 49L69 86H100Z', 83, 60, -wings],
    ];
    case 'mob/06': return [
      ['M33 0H100V21L55 17L33 17Z', 68, 10, beat * .08, .21 + .79 * Math.abs(flap)],
      ['M0 54L25 59L24 74L14 100H0Z', 21, 64, arm],
      ['M36 100L38 68L57 61L62 84L55 100Z', 51, 73, -arm],
    ];
    case 'mob/07': return [
      ['M0 0H54L39 36L18 44H0Z', 30, 43, -.22 * beat - .4 * windup],
      ['M100 0H56L49 44L100 47Z', 45, 42, .18 * beat + .31 * windup],
    ];
    case 'mob/08': return [
      ['M0 14H32L34 58L0 61Z', 29, 55, wings],
      ['M100 28L69 37L44 64L47 91H100Z', 48, 69, -wings],
    ];
    case 'pet/01': return [
      ['M0 0H100V25L40 34L0 32Z', 45, 31, beat * .18 + swing * .43],
      ['M0 80L33 81L40 100H0Z', 31, 88, stride * .37],
    ];
    case 'pet/02': return [
      ['M0 9L25 30L36 37L24 50L39 62L0 94Z', 29, 45, wings, .86 + .14 * flap],
      ['M100 9L75 27L82 38L76 61L100 77Z', 79, 46, -wings, .9 + .19 * flap],
      ['M24 80L43 72L100 74V100H24Z', 48, 78, .22 * beat],
    ];
    default: return [];
  }
}

export class BattleArt {
  private readonly pool = new RibbonPool();
  private readonly particles = new Map<number, {x:number;y:number}[]>();

  private rays(count: number) {
    let rays = this.particles.get(count);
    if (!rays) {
      rays = Array.from({length:count},(_,i) => ({x:cos(i*tau/count), y:sin(i*tau/count)}));
      this.particles.set(count,rays);
    }
    return rays;
  }
  constructor(private c: CanvasRenderingContext2D, private image: (name: string) => HTMLImageElement) {}

  // Each equipped art asset is outlined once. Weak keys release the raster with
  // the encounter's image cache, including on a map change.
  private readonly edges = new WeakMap<HTMLImageElement,HTMLCanvasElement>();
  private edged(img: HTMLImageElement, id:string) {
    const cached=this.edges.get(img);
    if(cached) return cached;
    const weapon=weapons.find(w=>w.id===id.slice(7,9));
    if(!weapon || typeof document==='undefined') return img;
    const edge=document.createElement('canvas');
    const scale=Math.min(1,320/Math.max(img.naturalWidth,img.naturalHeight));
    const w=Math.round(img.naturalWidth*scale), h=Math.round(img.naturalHeight*scale);
    edge.width=w+16; edge.height=h+16;
    const ctx=edge.getContext('2d')!;
    for(const v of this.rays(12)) ctx.drawImage(img,8+6*v.x,8+6*v.y,w,h);
    ctx.globalCompositeOperation='source-in';
    ctx.fillStyle=qualityColors[weapon.quality];
    ctx.fillRect(0,0,edge.width,edge.height);
    ctx.globalCompositeOperation='source-over';
    ctx.drawImage(img,8,8,w,h);
    this.edges.set(img,edge);
    return edge;
  }
  private sprite(id: string, x: number, y: number, size: number, joints?: Joint[]) {
    const c = this.c, img = this.image(id);
    if (!img.naturalWidth || !img.naturalHeight || size <= 0) return false;
    const k = size / Math.max(img.naturalHeight, img.naturalWidth);
    const w = img.naturalWidth * k, h = img.naturalHeight * k;
    if (!joints?.length) {
      c.drawImage(id.startsWith('weapon/') ? this.edged(img,id) : img, x - w / 2, y - h / 2, w, h);
      return true;
    }
    c.save();
    c.translate(x - w / 2, y - h / 2);
    c.scale(w / 100, h / 100);
    c.save();
    const body = mask('M-1 -1H101V101H-1Z' + joints.map(j => j[0]).join(''));
    c.clip(body, 'evenodd');
    c.drawImage(img, 0, 0, 100, 100);
    c.restore();
    for (const [outline, ax, ay, angle, reach = 1, lift = 1] of joints) {
      c.save();
      // Behind each pivot keep the original shoulder/socket as the limb rotates.
      c.beginPath();
      c.ellipse(ax, ay, 13, 10, 0, 0, tau);
      c.clip();
      c.drawImage(img, 0, 0, 100, 100);
      c.restore();
      c.save();
      c.translate(ax, ay);
      c.rotate(angle);
      c.scale(reach, lift);
      c.translate(-ax, -ay);
      c.clip(mask(outline));
      c.drawImage(img, 0, 0, 100, 100);
      c.restore();
    }
    c.restore();
    return true;
  }

  private oval(x: number, y: number, width: number, height: number, color: string | CanvasGradient, line = 0, angle = 0) {
    const c = this.c;
    c.beginPath();
    c.ellipse(x, y, Math.max(.01, width), Math.max(.01, height), angle, 0, tau);
    if (line) { c.lineWidth = line; c.strokeStyle = color; c.stroke(); }
    else { c.fillStyle = color; c.fill(); }
  }

  private glow(x: number, y: number, r: number, color: string) {
    if (r < .5) return;
    const g = this.c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, '#fffcd2ee');
    g.addColorStop(.28, color + 'c5');
    g.addColorStop(1, color + '00');
    this.oval(x, y, r, r, g);
  }

  private spark(x: number, y: number, r: number, color: string, angle = 0) {
    const c = this.c;
    c.save();
    c.translate(x, y); c.rotate(angle);
    c.scale(r, r);
    c.fillStyle = color;
    c.fill(mask('M0 -1Q.09 -.1 .76 0Q.09 .1 0 1Q-.09 .1 -.76 0Q-.09 -.1 0 -1Z'));
    c.restore();
  }

  private leaf(x: number, y: number, r: number, angle: number, color = '#8cde26') {
    const c = this.c;
    c.save(); c.translate(x, y); c.rotate(angle); c.scale(r, r);
    c.fillStyle = color;
    c.fill(mask('M0 0Q-1 -.77 .16 -1.6Q.93 -.44 0 0'));
    c.fillStyle = '#fffbb8ac';
    c.fill(mask('M0 0Q-.18 -.87 .16 -1.6Q.01 -.42 0 0'));
    c.restore();
  }

  private bell(x: number, y: number, size: number, angle: number) {
    const c = this.c;
    c.save(); c.translate(x, y); c.rotate(angle); c.scale(size, size);
    this.oval(0, .55, .23, .3, '#ff8c20');
    const cone = mask('M-.7 .5Q-.47 .25 -.46 -.3C-.46 -1 .46 -1 .46 -.3Q.47 .25 .7 .5Z');
    c.fillStyle = '#ffcd34'; c.fill(cone);
    c.lineWidth = .1; c.strokeStyle = '#bd5913'; c.stroke(cone);
    this.oval(-.2, -.26, .1, .2, '#ffffde');
    this.oval(0, .44, .6, .08, '#ffffa9');
    c.restore();
  }

  private entrances = new Map<string, number>();
  private lastRooted = new Map<string, number>();
  private stage = '';

  enemy(a: Arena, t: Target, art: string, cue: ArtCue, now: number, reduced: boolean) {
    const c = this.c, cart = t.name.includes('蒸汽车长');
    const boss = t.kind === 'boss';
    const family = t.name.includes('芽灵') ? '01' : art;
    const striking=cue.kind==='attack' || cue.kind==='cast';
    const id = t.guard ? guardArt(t.guard,striking && cue.t>.2 && cue.t<.86) : cart ? 'boss/02' : (boss ? 'boss/' : 'mob/') + family;
    const size = t.guard ? (t.guard==='sun'?116:107) : cart ? 146 : boss ? (t.stance === undefined ? 280 : 188) : 103;
    const color = t.guard ? guards[t.guard].color : enemyColors[family] ?? '#ffd84f';
    const time = unit(cue.t), action = cue.kind;
    const attack = striking;
    const hit = action === 'hit' || action === 'interrupt';
    const warn = action === 'warn', dying = action === 'dead';
    if (t.maxHp && t.hp <= 0 && !dying && !hit) return;
    if (boss && family === '02') return mushroomKing(c,this.image('boss/02-night'),a,t,cue,now,reduced);

    // An id is stable through server snapshots, object identity is not.
    const stage = a.dungeonId + '/' + a.stage;
    if (this.stage !== stage) { this.entrances.clear(); this.lastRooted.clear(); this.stage = stage; }
    if (!this.entrances.has(t.id)) this.entrances.set(t.id, now);
    const entering = action === 'summon' && !boss ? time : unit((now - this.entrances.get(t.id)!) / (boss ? 470 : 320));
    const enter = reduced || attack || hit || dying ? 1 : entering;
    const phase = action === 'phase' || (boss && action === 'summon') ? sin(time * PI) : 0;
    const clock = reduced ? 0 : now / 1000 + t.x / 77;
    const beat = reduced ? 0 : sin(clock * (boss ? 3.1 : 4.5));
    const flap = reduced ? 0 : sin(clock * (id === 'mob/06' ? 49 : boss ? 5 : 15));
    const windup = attack ? pulse(time, 0, .27, .45) : warn ? .56 + .16 * beat : phase;
    const swing = attack ? pulse(time, .26, .53, 1) : 0;
    const recoil = hit ? pulse(time, 0, .18, 1) : 0;
    const stride = action === 'move' ? sin(time * tau * 2) : 0;
    const airborne = boss ? ['03-owl','06','08','09','21','23','27'].includes(family) : ['03','04','06','08','09','13','15','21','22','23','27'].includes(family);
    const focus = cue.to ?? a.players.find(p => p.id === a.active);
    const mirror = !!focus && focus.x > t.x && !cart;
    const sign = mirror ? -1 : 1;
    const jump = attack ? pulse(time, .28, .51, .83) : 0;
    const step = !boss && !cart && (family === '05' || family === '07');
    const fall = dying ? rise(time, .12, 1) : 0;
    const up = t.guard && !reduced ? 2+2*beat : airborne ? 14 + beat * 4 : 0;
    const leap = reduced ? 0 : (step ? 38 : boss ? 6 : 13) * jump + 6 * Math.abs(stride)
      + (a.lastShot && a.players.find(p => p.id === a.lastShot?.playerId)?.weapon === '01' ? 19 : 8) * recoil
      + sin(PI * enter) * (boss ? 12 : 19) + sin(PI * fall) * 15;
    const dx = sign * (windup * 6 - (step ? 80 : boss ? 23 : 16) * swing + 13 * recoil + 37 * (1 - enter));
    const custom=boss && hasBossFrames(family);
    const motion=custom && attack && !reduced?bossPose(family,time):undefined;
    const state=hit ? 'hit' : attack && (time>=.28 && time<=.86 || reduced) || phase>.5 ? 'attack'
      : action==='move' || enter<.87 || attack ? 'move' : '';
    const frame=custom && state ? 'boss/'+family+'-'+state : id;
    const sheet=this.image(frame);
    const useFrame=frame!==id && sheet.naturalWidth>0;
    const img = useFrame || frame===id ? sheet : this.image(id);
    const height = size * img.naturalHeight / Math.max(1, img.naturalWidth, img.naturalHeight);
    const x = t.x + (reduced ? 0 : dx) - sign*(motion?.stride??0);
    const y = ground - up - leap - (motion?.height??0);
    const center = y - height / 2;
    c.save();
    c.globalAlpha *= 1 - fall;
    this.oval(t.x, ground, size * (.39 - .09 * unit((leap + up) / 40)), size * .046, '#34140d58');
    if (phase || enter < 1 || dying) {
      const bloom = phase || (dying ? 1 - time : sin(PI * enter));
      this.glow(x, center, size * .76 * bloom, color);
      this.oval(x, ground - 3, size * (.35 + bloom * .28), size * .073, color, 3);
      if (!reduced) for (let i = 0; i < 9; i++) {
        const u = dying ? time : phase || enter;
        const r = size * (.22 + .35 * u);
        this.motif(family, x + r * cos(tau * i / 9), center + r * sin(tau * i / 9), 12 * bloom, u + i, color);
      }
    }
    if (windup && !cart) {
      this.oval(x, ground - 3, size * .48, size * .06, color + 'bb', 2);
      if (boss && family === '03') this.vines(x, ground, 99, windup, '#c17521');
      if (boss && family === '04') for (let i = 0; i < 3; i++) {
        this.oval(x, y - 5 - i * 15, 50 + i * 21, 6, '#ffce71aa', 2, .08 * beat);
      }
    }

    c.save();
    c.translate(x, y);
    c.scale(sign, 1);
    const lean = reduced ? 0 : .055 * windup - .085 * swing + .08 * recoil + .023 * stride + fall * (boss ? .25 : .88);
    const stretch = enter < 1 ? .65 + .35 * rise(enter, 0, .6) : 1;
    if (!reduced) {
      c.rotate(lean);
      if (enter < 1) c.scale(1, stretch);
    }
    const joints = reduced || useFrame ? undefined : pose(id, beat, flap, windup, swing - recoil * .56, stride);
    this.sprite(useFrame?frame:id, 0, -height / 2, size, joints);
    if (cart && !reduced) {
      // Crank pins travel with the actual wheel displacement as the trolley moves.
      for (const offset of [.01, .35]) {
        const wheelX = offset * size, wheelY = -height * .13;
        const rot = t.x / 14;
        this.oval(wheelX + 9 * cos(rot), wheelY + 9 * sin(rot), 2.4, 2.4, '#fff3a0');
      }
      const puff = clock % 1;
      this.oval(-size * .327 - puff * 21, -height * .43 - puff * 23, 3 + puff * 6, 2 + puff * 5, '#fdf1ff96');
    }
    // Emission follows the heart, hourglass or hands.
    const sourceX = t.guard ? -.37 : boss && family === '01' ? -.14 : 0;
    const sourceY = boss && family === '03' ? .42 : boss && family === '08' ? .55 : .57;
    const strength = windup || swing || phase || (a.phase >= 3 && boss ? .4 : 0);
    if (strength) {
      this.glow(sourceX * size, -height * sourceY, size * (.06 + .12 * strength), color);
      if (boss && family === '08') {
        c.save(); c.translate(0, -height * .55); c.rotate(phase * PI + swing * PI / 3);
        this.oval(0, -height * .11, 1.5, height * .12, '#ffed99');
        c.restore();
      }
      if (boss && family === '05') {
        for (const d of [-1, 1]) this.spark(d * size * .39, -height * .51, 23 * strength, '#e7ffff');
      }
    }
    if (hit || t.stance === 0) {
      this.glow(0, -height / 2, size * .56 * recoil, '#ffac59');
      if (action === 'interrupt' || t.stance === 0) {
        for (let i = 0; i < 3; i++) {
          const angle = (reduced ? 0 : action === 'interrupt' ? time * tau : clock * 3) + i * tau / 3;
          this.spark(size * .32 * cos(angle), -height * .91 + 12 * sin(angle), 19, '#ffe859', angle);
        }
      }
    }
    c.restore();
    if (attack && cue.to && !cart) {
      if (boss && (custom || cue.proximity)) {
        const destinations=cue.proximity ? [{x:t.x,y:ground-44}] : cue.party ?
          a.players.filter(p=>p.hp).map(p=>({x:p.x,y:ground-48})) : [cue.to];
        if(!reduced && !cue.proximity && (family==='03-owl'||family==='03-dragon')) {
          const from={x:x-sign*size*(family==='03-owl' ? .11 : .31),y:y-height*.53};
          for(const at of destinations) twilightCast(c,family,from,at,time,cue.spell);
        }
        for(const at of destinations) bossSpell(c,family,at,time,reduced,cue.proximity,cue.spell);
      } else if (t.behavior === 'melee') {
        const v = pulse(time,.28,.58,.94);
        c.save();
        c.globalAlpha=v;
        c.strokeStyle='#ffe789'; c.lineWidth=8;
        c.beginPath(); c.arc(cue.to.x,cue.to.y,24+v*18,-2.5,.6); c.stroke();
        this.spark(cue.to.x,cue.to.y,v*36,'#fff4cd');
        c.restore();
      } else if(t.guard==='sun') {
        for(const p of a.players) if(p.hp) this.hostile('sun',{x:x+sign*sourceX*size,y:y-height*sourceY},{x:p.x,y:ground-48},time,color,false,reduced);
      } else this.hostile(t.guard??family, { x: x + sign * sourceX * size, y: y - height * sourceY }, cue.to, time, color, boss, reduced);
    }
    c.restore();
    // Return the very same image-space anchor used by this pose, including
    // patrol, recoil, leaps and changing aspect ratios of the animation frames.
    if (!dying && height > 0) return {
      x:x + sign * sin(lean) * height * stretch,
      y:y - cos(lean) * height * stretch,
    };
  }

  private hostile(id: string, from: Point, to: Point, time: number, color: string, boss: boolean, reduced: boolean) {
    if (time < .3) return;
    const c = this.c, flight = unit((time - .3) / .57);
    const size = boss ? 24 : 17;
    const arc = id === '08' || id === '06' ? 0 : id === '03' ? 135 : 75;
    c.save();
    if (flight < 1 && !reduced) {
      for (let i = 7; i >= 0; i--) {
        const u = Math.max(0, flight - i * .023);
        const x = from.x + (to.x - from.x) * u;
        const y = from.y + (to.y - from.y) * u - arc * 4 * u * (1 - u);
        if (i) {
          const r = size * (1 - i / 8);
          if (id === '08') this.oval(x, y, r * .39, r * 1.5, color + 'bd', 2);
          else if (id === '06') this.spark(x, y + 13 * sin(u * 55), r, '#dcafff');
          else this.oval(x, y, r, r * .5, color + '98');
        } else {
          this.glow(x, y, size * 2, color);
          this.motif(id, x, y, size, tau * u, color);
        }
      }
    } else {
      const end = reduced ? .5 : rise(time, .87, 1);
      this.glow(to.x, to.y, size * 3.3, color);
      this.oval(to.x, to.y, 15 + 42 * end, 8 + 18 * end, color, 3);
    }
    c.restore();
  }

  private motif(id: string, x: number, y: number, r: number, rotation: number, color: string) {
    if(id==='berry') {
      this.oval(x,y,.87*r,.87*r,'#921432');
      this.oval(x,y,.77*r,.77*r,'#ff3164');
      this.oval(x-.27*r,y-.22*r,.21*r,.16*r,'#ffe5cb');
      this.leaf(x,y-.62*r,r*.56,rotation*.1,'#84dd42');
    } else if(id==='dew') {
      this.oval(x,y,.7*r,.94*r,'#187eb6');
      this.oval(x,y,.60*r,.84*r,'#42d9fc');
      this.spark(x-.18*r,y-.22*r,r*.65,'#f9feff');
    } else if(id==='sun') {
      this.oval(x,y,r,r,color,3);
      this.spark(x,y,r*.9,'#ffffbb',rotation);
    } else if (id === '01') this.leaf(x, y, r, rotation);
    else if (id === '02') this.bell(x, y, r, sin(rotation) * .5);
    else if (id === '03') this.leaf(x, y, r * 1.3, rotation, color);
    else if (id === '04') for (let i = 0; i < 3; i++) {
      this.oval(x, y + (1 - i) * r * .46, r * (.48 + i * .33), r * .25, color, 2, .19 * sin(rotation));
    }
    else if (id === '05' || id === '07') {
      for (let i = 0; i < (id === '05' ? 3 : 1); i++) {
        this.oval(x, y, r * .27, r, color, 0, rotation + i * PI / 3);
      }
      this.spark(x, y, r, '#ffffff', rotation);
    } else if (id === '06') {
      const c = this.c;
      c.save(); c.translate(x, y); c.scale(r, r);
      c.fillStyle = '#fff267';
      c.fill(mask('M.35 -1L-.8 .1H-.15L-.38 1L.8 -.19H.14Z'));
      c.restore();
    } else this.note(x, y, r, rotation * .1);
  }

  private note(x: number, y: number, r: number, angle: number) {
    const c = this.c;
    c.save(); c.translate(x, y); c.rotate(angle); c.scale(r, r);
    c.fillStyle = '#ffe875'; c.fill(mask('M.14 .55V-1Q.2 -.6 .82 -.42L.8 -.09Q.57 -.1 .28 -.33V.55Z'));
    this.oval(-.18, .56, .47, .32, '#ffe875', 0, -.42);
    c.restore();
  }

  private vines(x: number, y: number, size: number, progress: number, color: string) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    for (const dir of [-1, 1]) {
      const h = progress * size;
      const dx = dir * h * (.8 - progress * .38);
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(dir * h, -h * .16, dir * h * .2, -h * .8, dx, -h);
      c.lineCap = 'round';
      c.lineWidth = size * .064; c.strokeStyle = color; c.stroke();
      c.lineWidth = size * .018; c.strokeStyle = '#ffffa2'; c.stroke();
      this.leaf(dx, -h, size * .14, dir * .83, color);
      this.leaf(dx, -h, size * .16, -dir * .41, color);
    }
    c.restore();
  }

  pet(p: Player, x: number, y: number, dir: Direction, size: number, cue: ArtCue, now: number, reduced: boolean) {
    if (!p.pet) return;
    const c = this.c, leaf = p.pet === '01', art = petArt(p);
    const alive = p.hp > 0;
    const casting = alive && cue.kind === 'cast', moving = alive && cue.kind === 'move';
    const root = alive && p.rooted > 0;
    const t = unit(cue.t), stamp = (now + p.x * 3) / 1000;
    const beat = reduced || !alive ? 0 : sin(stamp * 5 - .7);
    const flap = reduced || !alive ? 0 : sin(stamp * 31);
    const leap = reduced || !alive || root || casting ? 0 : moving ? Math.abs(sin(t * tau)) : pulse(stamp % 2, .02, .22, .47);
    const land = !reduced && alive && !root && leaf ? moving ? sin(t * 4 * PI) * .03 : pulse(stamp % 2, .39, .48, .61) * .1 : 0;
    const spell = casting && !reduced ? pulse(t, 0, .31, .67) : 0;
    const cx = x + dir * leap * size * .08;
    const cy = y + (leaf ? size * (-.34 * leap + land / 2 + spell * .1) : beat * 3 - size * spell * .16);
    const to = cue.to ?? { x: p.x, y: ground - 35 };
    c.save();
    if (!alive) c.globalAlpha *= .72;
    if (!leaf && !reduced && alive) {
      for (let i = 0; i < 4; i++) {
        const age = (stamp * 1.55 + i / 4) % 1;
        this.spark(cx - dir * size * (.25 + age * (moving ? 1 : .4)), cy + size * (.12 + age * .35) + 3 * sin(i * 2),
          5 * (1 - age), '#fff483', age);
      }
    }
    if (root || casting) {
      this.glow(cx, cy, size * (.6 + .35 * spell), leaf ? '#bcf451' : '#68e7ff');
    }
    c.save();
    c.translate(cx, cy); c.scale(dir * (1 + land), 1 - land);
    c.rotate(-spell * (leaf ? .12 : .49));
    if(p.pet==='03' && alive && !reduced && typeof Path2D!=='undefined') {
      c.lineJoin=c.lineCap='round';
      c.scale(size/270,size/270);c.translate(-153,-156);
      monkeyKing(c,petStage(p.display?.petLevel??1),petPose(moving ? 3600+t*3500 : (now+p.x*3)%3600));
    } else this.sprite(art, 0, 0, size, reduced ? undefined : pose(art, beat, flap, 0, spell - leap * .65, leap));
    c.restore();
    if (leaf && root) this.lastRooted.set(p.id, now);
    const retract = alive && !reduced ? 1 - rise(now - (this.lastRooted.get(p.id) ?? -Infinity), 0, 260) : 0;
    if (leaf && (casting || root || retract)) {
      const grow = casting ? (reduced ? 1 : rise(t, .18, .79)) : root ? 1 : retract;
      const shield = root && (cue.kind === 'hit' || cue.bloom) ? (reduced ? 1 : sin(PI * t)) : 0;
      this.oval(p.x, ground - 4, grow * 65, grow * 12, '#c4ff54d1', 3);
      this.vines(p.x, ground - 1, 94, .58 * grow, '#76cf29');
      for (const d of [-1, 1]) {
        this.leaf(p.x + d * 43, ground - 4, 14 * grow + shield * 16, d * .94);
        if (shield > 0) this.glow(p.x + d * 49, ground - 28, 48 * shield, '#afff55');
      }
    }
    if (leaf && alive && cue.kind === 'heal' && cue.bloom) {
      const growth = reduced ? 1 : rise(t, 0, .5);
      this.glow(p.x, ground - 62, 28, '#b7ff47');
      for (const d of [-1, 1]) this.leaf(p.x, ground - 62, growth * 17, d * .71);
    }
    if (!leaf && casting) {
      const out = rise(t, .2, .68), back = rise(t, .68, 1), amount = out - back;
      const tx = cx + (to.x - cx) * amount;
      const ty = cy + (to.y - cy) * amount - 36 * sin(amount * PI) * (back > 0 ? -.43 : 1);
      if (!reduced) {
        this.glow(tx, ty, back ? 16 : 26, back ? '#ffce43' : '#9effbc');
        this.spark(tx, ty, back ? 12 : 18, '#fffde3', t * PI);
      }
      if (out >= .9 || reduced) this.glow(to.x, to.y, 53, '#88ffaa');
    }
    c.restore();
  }

  weapon(p: Player, x: number, y: number, dir: Direction, size: number, cue: ArtCue, now: number, reduced: boolean) {
    const c = this.c, id = p.weapon, color = palette(id,p.form)[0];
    const charge = cue.kind === 'charge' ? unit(cue.t) : 0;
    const release = cue.kind === 'attack' && !reduced ? pulse(cue.t, 0, .06, .29) : 0;
    const phase = reduced ? .25 : now / 500;
    const art = p.trial ? 'relic/' + p.trial : 'weapon/' + artKey(p);
    const spread = size * (.93 - charge * .43);
    c.save();
    c.translate(x - dir * release * size * .19, y);
    c.scale(dir, 1);
    if (cue.angle !== undefined) c.rotate((43 - cue.angle) * PI / 180);
    c.rotate(-release * .33);
    if (charge > 0) this.glow(0, 0, size * (.54 + charge * .37), color);
    if (id==='11' && !p.trial) {
      litTorch(c,this.image('vfx/'+artKey(p)),size,now,charge,reduced);
      c.restore();
      return;
    }
    if (p.trial === '02' && charge > 0) {
      this.sprite(art, 0, 0, size, [
        ['M0 0H57L46 44L0 63Z', 40, 30, -.36 * charge],
        ['M100 14L71 36L57 68L100 82Z', 76, 44, .28 * charge],
      ]);
    } else this.sprite(art, 0, 0, size);

    if (charge || release) {
      const n = 3 + p.form, turn = phase * .97, motif = relicMotifs[id];
      for (let i = 0; i < n; i++) {
        const angle = turn + tau * i / n;
        const px = cos(angle) * spread, py = sin(angle) * spread;
        if (id === '01') this.leaf(px, py, size * .15, angle - PI / 2);
        else if (id === '02') this.spark(px, py, size * (.15 + .05 * sin(phase * 13)), '#ffe639', angle);
        else if (id === '03') {
          c.beginPath();
          c.arc(0, 0, spread, angle, angle + 2.7 / n);
          c.strokeStyle = '#bbffff'; c.lineWidth = 2; c.stroke();
        } else if (motif) this.relicMote(motif, px, py, size * .12, angle, i, color);
        else this.spark(px, py, size * .14, i % 2 ? color : '#fff8c9', angle);
      }
      if (id === '04' || p.trial === '01') this.bell(0, size * .43, size * .17, sin(phase * 9) * .64);
      if (id === '05') {
        c.save();
        c.scale(size, size);
        c.translate(0, .26);
        c.scale(cos(phase * 8), 1);
        c.fillStyle = '#fff5c7e0'; c.fill(mask('M0 0Q.17 -.13 .36 -.09V-.47Q.15 -.5 0 -.34Z'));
        c.restore();
      }
      if (id === '06') {
        for (let j = -1; j <= 1; j++) {
          const dx = size * j * .1;
          c.beginPath(); c.moveTo(dx, -size * .19);
          c.quadraticCurveTo(dx + 4 * sin(phase * 28 + j * 2), 0, dx, size * .22);
          c.strokeStyle = '#fffea0'; c.lineWidth = 1.35; c.stroke();
        }
        this.note(size * .43, -size * .4, size * .19, .16);
      }
      this.glow(size * .3, -size * .35, size * (.15 + charge * .25 + release * .6), color);
    }
    c.restore();
  }

  /** Each branch plays its own flight. Only actual landings have an impact. */
  // A small, unlit model fits the palm. Spin, satellites, trails and flashes
  // are reserved for the flight renderer after the fingers open.
  heldProjectile(p:Shooter, split:boolean, angle:number, scale:number, skill:ShotSkill, nuke=false) {
    if(nuke) return warhead(this.c,angle,split,scale);
    const fx=projectileStyle(p,split), r=fx.radius*scale;
    const torch=fx.motif==='torch';
    const long=fx.motif==='scalpel' || fx.motif==='comet';
    const size=torch ? (fx.radius*(skill==='ultimate'?2.72:2.45)+23)*scale : r*(long?3.95:2.6);
    this.glow(0,0,r*1.32,fx.light);
    if(torch || long) this.c.rotate(angle+(torch?PI/2:0));
    if(!this.sprite(fx.image,0,0,size)) this.spark(0,0,r,fx.accent);
  }

  volley(p: Shooter, bullets: Bullet[], elapsed: number, flightMs: number, reduced: boolean, skill: ShotSkill = 'basic', nuke=false) {
    if (!bullets.length) return;
    const lastBeat = bullets[bullets.length - 1]!.delay;
    const split = bullets.length > 1 && bullets[0]!.delay === bullets[1]!.delay;
    if(nuke) return nukeVolley(this.c,this.pool,bullets,elapsed,flightMs,reduced,split);
    const style = projectileStyle(p, split);
    const id = p.effect ?? p.weapon;
    if (skill==='ultimate' && Number(id)>=1 && Number(id)<=10) {
      classicFury(this.c,id,this.image,this.pool,style,bullets,elapsed,flightMs,reduced);
      return;
    }
    if (style.motif==='torch') {
      torchVolley(this.c,this.image,this.pool,style,bullets,elapsed,flightMs,reduced,skill);
      return;
    }
    const c = this.c;
    for (let i = 0; i < bullets.length; i++) {
      const frame=branchFrame(bullets[i]!,elapsed,flightMs,lastBeat,style);
      if(!frame) continue;
      const {delay, path} = bullets[i]!;
      const {age, after, end, duration, progress}=frame;
      const repeated = delay < lastBeat;
      c.save();
      if (festival(style.motif)) {
        const motif=style.motif, branch=split?i%3:0;
        if (after<0) {
          if (!branch && !reduced && age<240 && path.length>1) {
            const from=path[0]!, to=path[1]!;
            c.save();c.translate(from.x,from.y);c.rotate(Math.atan2(to.y-from.y,to.x-from.x));
            festivalRelease(c,motif,style,style.radius,age/240,skill==='ultimate');
            c.restore();
          }
          const points=flightRibbon(path,progress,prefs.trails && !reduced ? style.length : 0,this.pool);
          festivalFlight(c,motif,points,style,age,branch,skill==='ultimate',reduced,this.image(style.image),
            bullets[i]!.offMap ? Infinity : -after);
        } else {
          if (motif==='comet' && prefs.trails && !reduced && after<140) {
            const points=flightRibbon(path,1,style.length*(1-after/140),this.pool);
            broomWake(c,points,style,age,branch,skill==='ultimate',1-after/140);
          }
          c.translate(end.x,end.y);
          festivalImpact(c,motif,style,after/duration,branch,skill==='ultimate',reduced);
        }
      } else if (after < 0) {
        if (age < 175 && delay !== bullets[i - 1]?.delay && !reduced && path.length > 1) {
          this.launch(path[0]!, path[1]!, age / 175, style);
        }
        this.flight(p, path, progress, style, reduced);
      } else {
        // Shorten the older bursts while consecutive waves overlap.
        if (repeated) c.globalAlpha *= 1 - rise(after, 120, 300);
        this.finish(p, end, after, style, reduced);
      }
      c.restore();
    }
  }

  private launch(from: Point, to: Point, t: number, fx: ProjectileStyle) {
    const c = this.c, r = 24 + 1.1 * fx.radius;
    c.save();
    c.translate(from.x, from.y);
    c.rotate(Math.atan2(to.y - from.y, to.x - from.x));
    c.translate(11 + t * 18, 0);
    c.globalAlpha *= 1 - rise(t, .21, 1);
    this.glow(0, 0, r * 1.43, fx.light);
    this.spark(0, 0, r * (1 - t), '#ffffec', PI * .25);
    this.oval(0, 0, r * (.15 + t * .27), r * (.28 + t * .77), fx.light, 4);
    this.oval(0, 0, r * (.15 + t * .27), r * (.28 + t * .77), '#fffde2', 1.5);
    for (let j = -3; j <= 3; j++) {
      c.save();
      c.rotate(j * .39);
      const size = r * (.77 + .43 * (j % 2 === 0 ? 1 : 0));
      c.translate(size * (.36 + t), 0);
      c.scale(size * (1 - t), 4);
      c.fillStyle = j % 2 ? fx.accent : '#ffffd5';
      c.fill(mask('M-1 0L.08 -1L1 0L.08 1Z'));
      c.restore();
    }
    c.restore();
  }

  private relicMote(motif: RelicMotif, x: number, y: number, r: number, angle: number, i: number, color = '#fff296') {
    const c = this.c;
    if (festival(motif)) return festivalMote(c,motif,x,y,r,angle,i,color);
    c.save();
    c.translate(x,y);
    c.scale(r,r);
    c.rotate(angle);
    if (motif === 'starplume') {
      const star = mask('M0 -1.2L.31 -.31L1 0L.31 .31L0 1.2L-.31 .31L-1 0L-.31 -.31Z');
      c.fillStyle = color; c.fill(star);
      c.strokeStyle = '#fffce0'; c.lineWidth = .13; c.stroke(star);
      this.spark(0,0,.75,'#fff');
    } else if (motif === 'bamboo') {
      this.leaf(0,.87,1.22,i % 2 ? .18 : -.18,color);
      this.oval(0,.88,.18,.18,'#ffffa1');
    } else if (motif === 'lunacrest') {
      const crystal = mask('M0 -1.2L.77 0L0 1.2L-.77 0Z');
      c.fillStyle = color; c.fill(crystal);
      c.fillStyle = '#ffffffb8';
      c.fill(mask('M0 -1.2L-.77 0L.14 .16Z M0 1.2L.77 0L.14 .16Z'));
      c.strokeStyle = '#fff'; c.lineWidth = .12; c.stroke(crystal);
    } else {
      const egg = mask('M0 -1C-.76 -1 -1.2 1 0 1C1.2 1 .76 -1 0 -1Z');
      c.fillStyle = color; c.fill(egg);
      c.strokeStyle = '#fff5e3'; c.lineWidth = .19; c.stroke(egg);
      c.stroke(mask('M-.62 .15L-.32 -.1L0 .19L.31 -.07L.62 .15'));
      this.oval(-.19,-.55,.13,.21,'#fff',0,.49);
    }
    c.restore();
  }

  private trail(p: Shooter, points: ReturnType<typeof flightRibbon>, fx: ProjectileStyle, spin: number) {
    const c = this.c, {light, shade, accent, radius: r, tier} = fx;
    const head = points[0]!, tail = points[points.length - 1]!;
    const band = (width: number, offset: number, base: string, tip: string) => {
      const g = c.createLinearGradient(tail.x, tail.y, head.x, head.y);
      g.addColorStop(0, base + '00');
      g.addColorStop(.36, base + 'b0');
      g.addColorStop(1, tip);
      c.beginPath();
      for (const side of [-1, 1]) {
        for (let i = 0; i < points.length; i++) {
          const q = points[side < 0 ? i : points.length - 1 - i]!;
          const wave = offset * (.76 + .35 * sin(q.weight * 9 - spin * 1.6));
          const d = r * (side * width * q.weight + wave);
          c.lineTo(q.x + q.nx * d, q.y + q.ny * d);
        }
      }
      c.closePath();
      c.fillStyle = g;
      c.fill();
    };
    band(1.10, 0, shade, light + 'aa');
    band(.70, 0, accent, light);
    band(.29, 0, light, '#fffde4');
    if (tier >= 1) band(.12, -.76, light, '#ffffff');
    if (tier >= 2) band(.16, .74, accent, '#ffffd6');
    if (tier >= 4) {
      band(.088, -1.27, accent, '#ffeba1');
      band(.088, 1.27, light, '#fff6bc');
    }
    // Evenly spaced motes irrespective of how many trajectory samples are visible.
    const gap = (.22 - tier * .017) / effectScale();
    let next = .93;
    for (const q of points) {
      if (q.weight > next) continue;
      next -= gap;
      const d = r * 1.38 * sin(q.weight * 20 + spin);
      const x = q.x + q.nx * d, y = q.y + q.ny * d;
      const size = r * (.22 + .28 * q.weight);
      if (p.trial === '03') this.spark(x, y, size, '#ffed9a');
      else if (p.weapon === '01') this.leaf(x, y, size, d * .23);
      else if (p.weapon === '03') this.spark(x, y, size * 1.3, '#afffff', .51);
      else if (p.weapon === '04') this.oval(x, y, size * .58, size * .58, '#fff3ffce');
      else if (p.weapon === '05') this.leaf(x, y, size, d, '#ff558b');
      else if (p.weapon === '06') this.note(x, y, size, .33);
      else if (fx.motif) this.relicMote(fx.motif,x,y,size,spin + d * .14,Math.round(q.weight * 12),fx.accent);
      else this.spark(x, y, size * 1.35, '#ffde67', d);
    }
  }

  private flight(p: Shooter, path: Point[], progress: number, fx: ProjectileStyle, reduced: boolean) {
    const c = this.c, {light, shade, accent, radius: r, tier} = fx;
    const points = flightRibbon(path, progress, prefs.trails && !reduced ? fx.length : 0, this.pool);
    const {x, y, nx, ny} = points[0]!;
    const spin = reduced ? 0 : progress * tau;
    if (points.length > 1 && !reduced) this.trail(p, points, fx, spin);
    c.translate(x, y);
    this.glow(0, 0, r * 2.52, light);
    if (tier >= 3) {
      // Fins follow the tangent. The emblem stays upright on the return arc.
      c.save();
      c.rotate(Math.atan2(-nx, ny));
      c.scale(r, r);
      for (const side of [-1, 1]) {
        c.save();
        c.scale(1, side);
        const count = tier === 6 ? 3 : 1;
        for (let i = 0; i < count; i++) {
          c.rotate(.21);
          c.fillStyle = i % 2 ? light : '#fff4ad';
          c.fill(mask('M-.18 -.7Q-1.26 -1.55 -2.1 -1.07Q-1.59 -1.04 -.72 -.32Z'));
          c.fillStyle = accent;
          c.fill(mask('M-.35 -.72Q-1.14 -1.23 -1.78 -1.1Q-1.35 -1 -.67 -.5Z'));
        }
        c.restore();
      }
      c.restore();
    }
    const orb = c.createRadialGradient(0, 0, 0, 0, 0, r);
    orb.addColorStop(0, shade);
    orb.addColorStop(.65, shade + 'f9');
    orb.addColorStop(.87, light);
    orb.addColorStop(1, '#fffddb');
    c.fillStyle = orb;
    c.beginPath(); c.arc(0, 0, r, 0, tau); c.fill();
    this.oval(0, 0, r, r, shade, 1.4);
    if (tier >= 1) {
      const angle = spin * 1.8;
      this.spark(cos(angle) * r, sin(angle) * r, r * .6, '#fffacf', angle);
    }
    if (tier >= 4) {
      for (let j = 0; j < (tier === 4 ? 1 : 2); j++) {
        const angle = (j ? 1 : -1) * (.52 + .22 * sin(spin));
        this.oval(0, 0, r * 1.63, r * .62, j ? light : '#ffdf64', 2.2, angle);
        const a = spin * 1.7 + j * PI;
        this.spark(cos(a) * r * 1.54, sin(a) * r, r * .55, '#ffffdb', angle);
      }
    }
    if (p.trial === '01') this.bell(0, 0, r, .3);
    else if (fx.motif) {
      // Winged eggs, spinning stars and orbiting leaves stay local to the
      // shot's real center, even for a split volley with trails disabled.
      c.save();
      if (fx.motif === 'starplume') c.rotate(spin * 2);
      if (fx.motif === 'lunacrest') c.rotate(-spin);
      if (fx.motif === 'bamboo') {
        for (let i = 0; i < 3; i++) {
          const a = spin * 2 + i * tau / 3;
          this.relicMote('bamboo', cos(a) * r * 1.37, sin(a) * r * 1.37, r * .48, a, i, i % 2 ? light : accent);
        }
      }
      // The painted egg has its own wings. Tip it gently with the breeze.
      if (fx.motif === 'chick') c.rotate(.14 * sin(spin * 4));
      if (!this.sprite(fx.image,0,0,r * 2.94)) this.relicMote(fx.motif,0,0,r * .88,spin,0,fx.accent);
      c.restore();
    } else if (!this.sprite(fx.image, 0, 0, r * (tier >= 2 ? 2.48 : 2.06))) {
      this.spark(0, 0, r, '#ffffc8', spin);
    }
    this.oval(-r * .48, -r * .66, r * .25, r * .077, '#ffffffee', 0, -.61);
  }

  private relicImpact(motif: RelicMotif, r: number, t: number, tier: number, accent: string) {
    const c = this.c;
    c.save();
    c.scale(r,r);
    if (motif === 'starplume') {
      const open = rise(t,.06,.57);
      const ring = mask('M0 -1Q.17 -.17 1 0Q.17 .17 0 1Q-.17 .17 -1 0Q-.17 -.17 0 -1Z');
      for (let i = 0; i < (tier >= 4 ? 3 : 2); i++) {
        const scale = .21 + rise(t,.12*i,.55+.14*i) * (1.09-.08*i);
        c.save(); c.translate(0,-.31*open); c.scale(scale,scale);
        c.rotate(i * PI / 4 + (1-open) * (i % 2 ? -.78 : .78));
        c.strokeStyle = i % 2 ? '#fff' : accent; c.lineWidth = .067; c.stroke(ring);
        c.strokeStyle = '#fffbcd'; c.lineWidth = .021; c.stroke(ring);
        c.restore();
      }
    } else if (motif === 'bamboo') {
      // A fan of bamboo unfurls from the point of contact.
      const count = tier >= 4 ? 3 : 2;
      for (let i = -count; i <= count; i++) {
        const k = Math.abs(i) / count;
        const growth = rise(t,.04 + .1*k,.5 + .1*k);
        if (!growth) continue;
        c.save(); c.rotate(i * 1.08/count); c.scale(1,growth * (1.28 - .25*k));
        c.fillStyle = tier === 6 ? '#db7309' : '#0dbd78'; c.fillRect(-.055,-1,.11,1);
        c.fillStyle = tier === 6 ? '#ffe16a' : '#c3ff42'; c.fillRect(-.046,-1,.033,1);
        c.fillStyle = '#fffba7';
        for (let j = 1; j <= 3; j++) c.fillRect(-.071,-.33*j,.142,.023);
        this.leaf(0,-.97,.19, .65,accent);
        this.leaf(0,-.96,.15,-.83,tier === 6 ? '#fff59d' : '#39ffa8');
        c.restore();
      }
    } else if (motif === 'lunacrest') {
      // A pair of crescents opens around the gem. The smaller inner arc
      // appears with the two-sided artwork at +12.
      const moon = mask('M0 -1C-1.38 -.88 -1.38 .88 0 1C-.88 .66 -.88 -.66 0 -1Z');
      const open = rise(t,.02,.62);
      const arcs = tier>=3 ? 2 : 1;
      for (let i=0; i<arcs; i++) {
        const scale = (.3 + open) * (1 - .25*i);
        for (let side=0; side<2; side++) {
          c.save();
          c.rotate(side*PI - .62 + (i ? -1 : 1)*(1-open)*PI);
          c.scale(scale,scale);
          c.fillStyle = accent + (i ? '6b' : 'b3'); c.fill(moon);
          c.strokeStyle = '#fffce5'; c.lineWidth = .023; c.stroke(moon);
          c.restore();
        }
      }
    } else {
      // Painted eggs arc up, crack apart and scatter small confetti stars.
      const n = Math.ceil((5+tier) * effectScale());
      for (let i=0; i<n; i++) {
        const u = rise(t, i % 3 * .04, .8);
        const a = (i+.5)*PI/n, crack = rise(u,.56,.89);
        const x = cos(a)*u*1.48, y = -sin(a)*u*1.89 + u*u*.5;
        const color = i%2 ? '#fff1af' : accent;
        if (u>0 && crack<1) this.relicMote('chick',x,y,.18*rise(u,0,.38)*(1-crack),a + u*4,i,accent);
        if (crack>0) {
          this.spark(x,y,.21*crack,'#fffbbf',a+crack);
          for (const side of [-1,1]) this.oval(x + side*.13*crack,y + .11*crack,.04,.10,color,0,side*crack);
        }
      }
    }
    c.restore();
  }

  private finish(p: Shooter, end: Point, ms: number, fx: ProjectileStyle, reduced: boolean) {
    const c = this.c, id = p.effect ?? p.weapon, {light: color, tier} = fx, finale = tier === 6;
    const t = reduced ? .53 : ms / impactMs;
    const radius = fx.bloom * (reduced ? .75 : 1);
    const grow = rise(t, id === '03' ? .17 : .04, .52);
    const open = rise(t, .15, .68);
    const spread = .21 + grow * .79;
    // Only the direction of the surface spray depends on the contact point.
    // A miss and a zero-damage mechanism trigger the same weapon bloom.
    const floor = end.y >= ground - weaponTraits(p.weapon).radius - .01;
    c.translate(end.x, end.y);
    c.globalAlpha *= 1 - rise(ms / impactMs, .68, 1);
    c.save();
    const ring = radius * (.18 + .93 * rise(t, 0, .66));
    const squash = floor ? .21 : .84;
    this.oval(0, 0, ring, ring * squash, fx.accent + 'ad', 4);
    this.oval(0, 0, ring * .96, ring * squash, '#ffffdbda', 1.8);
    if (!reduced) {
      const count = Math.ceil((7 + tier) * effectScale());
      const arc = floor ? PI : tau;
      const extent = radius * (.25 + rise(t, 0, .44));
      for (let i = 0; i < count; i++) {
        const a = (i + .5) * arc / count;
        const distance = extent * (.70 + .14 * (i % 3));
        const x = cos(a) * distance, y = -sin(a) * distance + (floor ? radius * .65 * t * t : 0);
        const size = radius * (.22 - .18 * rise(t, .1, .54));
        this.oval(x, y, size, size * .13, i % 2 ? '#fffadd' : color, 0, -a);
      }
    }
    c.restore();
    this.glow(0, 0, radius * (.56 + .6 * grow), color);
    if (!reduced && t < .32) {
      const flash = radius * (1 - rise(t, .04, .32));
      this.spark(0, 0, flash * .72, fx.accent + 'cb', PI / 5);
      this.spark(0, 0, flash * .49, '#fffde6ef', -.42);
    }

    if (fx.motif) {
      this.relicImpact(fx.motif,radius,t,tier,fx.accent);
    } else if (id === '01') {
      this.vines(0, 12, radius, rise(t, .01, .56), '#8bdb2f');
    } else if (id === '02') {
      const r = radius * (.14 + .7 * (1 - rise(t, 0, .19)) + rise(t, .18, .65));
      this.oval(0, 0, r, r, '#fff58e', 3);
      for (let i = 0; i < 6 + tier; i++) {
        const a = tau * i / (6 + tier) + open * .4;
        this.leaf(cos(a) * r * .8, sin(a) * r * .8, r * .19, a + PI / 2, '#ff9c26');
      }
    } else if (id === '03') {
      for (let i = -2; i <= 2; i++) {
        const v = rise(t, .14 + Math.abs(i) * .09, .48 + Math.abs(i) * .08);
        c.save(); c.rotate(i * (.1 + open * .38));
        c.scale(radius * .13, radius * v);
        c.fillStyle = '#65caff'; c.fill(mask('M0 0L-1 -.62L0 -1.21L1 -.62Z'));
        c.fillStyle = '#d6ffff'; c.fill(mask('M0 0L0 -1.21L1 -.62Z'));
        c.restore();
      }
    } else if (id === '04') {
      const spring = pulse(t, 0, .14, .39);
      for (let i = -2; i <= 2; i++) {
        const r = radius * (.25 + (2 - Math.abs(i)) * .05);
        this.oval(i * radius * .33 * spread, -Math.abs(i) * radius * .09,
          r * (1 + spring * .41), r * (1 - spring * .6), '#fff2f4e5');
      }
      if (finale) for (let i = 0; i < 5; i++) {
        c.beginPath(); c.arc(0, 0, radius * (.87 + .044 * i) * spread, PI, tau);
        c.strokeStyle = rainbow[i]!; c.lineWidth = 6; c.stroke();
      }
    } else if (id === '05') {
      this.vines(0, radius * .23, radius * 1.27, rise(t, .1, .68), '#cc3374');
      for (let i = 0; i < 5 + tier; i++) {
        const a = i * tau / (5 + tier) + open * 1.28;
        this.oval(cos(a) * radius * .46 * spread, sin(a) * radius * .46 * spread,
          radius * .49 * spread, radius * .23 * spread, '#ffb4ce', 2, a);
      }
    } else {
      for (let i = 0; i < 3; i++) {
        const ring = rise(t, .09 * i, .56 + .1 * i);
        this.oval(0, 0, radius * ring * 1.12, radius * ring * .51, i === 1 ? '#fff4a1' : '#a4fcff', 2, (i - 1) * (1.5 - open * .51));
      }
    }

    // The second ascension shares art with the first and adds a delayed echo.
    if (tier >= 2) {
      this.oval(0, 0, radius * spread, radius * spread * .39, color + 'ba', 2.5, -.23);
      if (tier >= 3) this.oval(0, 0, radius * spread, radius * spread * .49, '#fff0a4c8', 2, .37);
    }
    if (tier >= 5 && ms >= 100) {
      const u = reduced ? .63 : rise(ms, 100, 582);
      this.oval(0, 0, radius * u * 1.24, radius * u * 1.24, color + 'd8', 4);
      this.oval(0, 0, radius * u * 1.19, radius * u * 1.19, '#fffabf', 1.6);
    }
    c.save();
    const lift = id === '01' || id === '02' ? open * (.53 + (finale ? .36 : 0)) : .23 * grow;
    // Keep the flare at the endpoint but let the ornament open into view.
    const riseBy = floor ? Math.max(lift, .49 * open) : lift;
    c.translate(0, end.y < 0 ? radius * .64 * open : -radius * riseBy);
    if (id === '05') c.rotate((1 - open) * .8);
    if (!reduced && fx.motif === 'starplume') c.rotate((1 - open) * tau);
    if (!reduced && fx.motif === 'chick') c.translate(0,-radius * .36 * pulse(t,.11,.48,.82));
    const emblem = radius * spread * (1.42 + (finale ? .38 : 0));
    this.sprite(fx.image, 0, 0, emblem);
    c.restore();
    if (!reduced) {
      const n = Math.ceil((4 + tier * 2) * effectScale());
      const rays = this.rays(n), a = cos(open*.75), b = sin(open*.75);
      for (let i = 0; i < n; i++) {
        const angle = i * tau / n + open * .75;
        const r = radius * (.66 + .22 * (i % 3)) * spread;
        const ray = rays[i]!;
        const x = (ray.x*a - ray.y*b)*r, y = (ray.x*b + ray.y*a)*r - radius * .25;
        const fade = rise(t, .55, 1);
        if (id === '05') this.leaf(x, y + fade * 66, 8 + i % 5, angle + fade * 4, '#ff6888');
        else if (id === '04' && finale && i % 2) this.bell(x, y + fade * 77, 10, sin(angle) * .55);
        else if (id === '06' && i % 3 === 0) this.note(x, y, 9, .17);
        else if (id === '03' && i % 2) this.oval(x, y + fade * 57, 3, 9, '#e2ffff', 0, angle);
        else if (fx.motif && i % 3 !== 2) {
          const dy = fx.motif === 'starplume' ? -fade*79 : fade*61;
          const size = (8+i%5) * rise(t,.04+.02*(i%3),.34);
          if (size > .5) this.relicMote(fx.motif,x,y+dy,size,angle+fade*4,i,fx.accent);
        } else this.spark(x, y, i % 2 ? 10 : 6, i % 3 ? '#ffffe3' : color, angle);
      }
      if (finale && id === '06') this.oval(0, 0, radius * 1.54, 3, '#fff3a2', 0, -.11);
    }
    if (p.trial) this.trialFinish(p.trial, radius, open);
  }

  private trialFinish(id: string, r: number, progress: number) {
    const c = this.c;
    if (id === '01') {
      for (let i = 0; i < 7; i++) {
        const a = i * tau / 7 + progress;
        this.bell(cos(a) * r * progress, sin(a) * r * progress, 13, .6 * sin(a));
      }
    } else if (id === '02') {
      c.save();
      c.scale(r, r);
      c.translate(0, -progress);
      c.strokeStyle = '#784925'; c.lineWidth = .064;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, progress); c.stroke();
      for (let i = -3; i <= 3; i++) this.leaf(0, 0, .37, PI + i * .46 * progress, i % 2 ? '#87cc18' : '#4fad35');
      c.restore();
    } else {
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = 2.51 * i;
        const x = r * cos(a) * progress, y = r * sin(a) * progress;
        c.lineTo(x, y);
        this.spark(x, y, 16, '#ffefa0');
      }
      c.strokeStyle = '#fffcb7'; c.lineWidth = 2; c.stroke();
    }
  }
}
