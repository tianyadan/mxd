import { ground } from '../assets/scripts/online/arena-aim';
import type { Arena, Direction, Player, Point, Target } from '../assets/scripts/online/arena';

export type ArtCue = {
  kind: 'idle' | 'charge' | 'attack' | 'hit' | 'dead' | 'warn' | 'cast' | 'interrupt' | 'move' | 'phase' | 'summon' | 'heal';
  t: number;
  to?: Point;
  angle?: number;
  bloom?: boolean;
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
const forms = ['01', '02', '03', '04', '05', '05', '06'];
const key = (p: Player) => p.weapon + '-' + (forms[p.form] ?? '01');
const elements: Record<string, string> = {
  '01': '#a4fc3c', '02': '#ff9829', '03': '#72efff', '04': '#ff9ddd', '05': '#ff4078', '06': '#77baff',
};
const enemyColors: Record<string, string> = {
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
    case 'boss/02-night': return [
      ['M58 0H100V62H75L64 48L71 39L70 34L61.8 28L59.8 24L58 20Z', 71, 52, arm],
      ['M27 82Q27 65 39 63Q52 63 53 82L44 83L48 100H33L36 83Z', 40, 74, .09 * beat + .2 * swing],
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
  constructor(private c: CanvasRenderingContext2D, private image: (name: string) => HTMLImageElement) {}

  private sprite(id: string, x: number, y: number, size: number, joints?: Joint[]) {
    const c = this.c, img = this.image(id);
    if (!img.naturalWidth || !img.naturalHeight || size <= 0) return;
    const k = size / Math.max(img.naturalHeight, img.naturalWidth);
    const w = img.naturalWidth * k, h = img.naturalHeight * k;
    if (!joints?.length) {
      c.drawImage(img, x - w / 2, y - h / 2, w, h);
      return;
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
    const boss = t.kind === 'boss', king = t.name.includes('拦路菇王');
    const family = t.name.includes('芽灵') ? '01' : art;
    const id = king ? 'boss/02-night' : cart ? 'boss/02' : (boss ? 'boss/' : 'mob/') + family;
    const size = cart ? 146 : boss ? (t.stance === undefined ? 280 : 188) : 103;
    const color = enemyColors[family] ?? '#ffd84f';
    const time = unit(cue.t), action = cue.kind;
    const attack = action === 'attack' || action === 'cast';
    const hit = action === 'hit' || action === 'interrupt';
    const warn = action === 'warn', dying = action === 'dead';
    if (t.maxHp && t.hp <= 0 && !dying && !hit) return;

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
    const airborne = boss ? family === '06' || family === '08' : ['03', '04', '06', '08'].includes(family);
    const focus = cue.to ?? a.players.find(p => p.id === a.active);
    const mirror = !!focus && focus.x > t.x && !cart;
    const sign = mirror ? -1 : 1;
    const jump = attack ? pulse(time, .28, .51, .83) : 0;
    const step = !boss && !cart && (family === '05' || family === '07');
    const fall = dying ? rise(time, .12, 1) : 0;
    const up = airborne ? 14 + beat * 4 : 0;
    const leap = reduced ? 0 : (step ? 38 : boss ? 6 : 13) * jump + 6 * Math.abs(stride)
      + (a.lastShot && a.players.find(p => p.id === a.lastShot?.playerId)?.weapon === '01' ? 19 : 8) * recoil
      + sin(PI * enter) * (boss ? 12 : 19) + sin(PI * fall) * 15;
    const dx = sign * (windup * 6 - (step ? 80 : boss ? 23 : 16) * swing + 13 * recoil + 37 * (1 - enter));
    const img = this.image(id);
    const height = size * img.naturalHeight / Math.max(1, img.naturalWidth, img.naturalHeight);
    const x = t.x + (reduced ? 0 : dx), y = ground - up - leap;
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
    if (!reduced) {
      c.rotate(.055 * windup - .085 * swing + .08 * recoil + .023 * stride + fall * (boss ? .25 : .88));
      if (enter < 1) c.scale(1, .65 + .35 * rise(enter, 0, .6));
    }
    const joints = reduced ? undefined : pose(id, beat, flap, windup, swing - recoil * .56, stride);
    this.sprite(id, 0, -height / 2, size, joints);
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
    // Emission follows the heart, hourglass, bridge bell or hands, not the nametag.
    const sourceX = king ? -.09 : boss && family === '01' ? -.14 : 0;
    const sourceY = king ? .255 : boss && family === '03' ? .42 : boss && family === '08' ? .55 : .57;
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
      if (t.behavior === 'melee') {
        const v = pulse(time,.28,.58,.94);
        c.save();
        c.globalAlpha=v;
        c.strokeStyle='#ffe789'; c.lineWidth=8;
        c.beginPath(); c.arc(cue.to.x,cue.to.y,24+v*18,-2.5,.6); c.stroke();
        this.spark(cue.to.x,cue.to.y,v*36,'#fff4cd');
        c.restore();
      } else this.hostile(family, { x: x + sign * sourceX * size, y: y - height * sourceY }, cue.to, time, color, boss, reduced);
    }
    c.restore();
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
    if (id === '01') this.leaf(x, y, r, rotation);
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
    const c = this.c, leaf = p.pet === '01', art = 'pet/' + p.pet;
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
    this.sprite(art, 0, 0, size, reduced ? undefined : pose(art, beat, flap, 0, spell - leap * .65, leap));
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
    const c = this.c, id = p.weapon, color = elements[id] ?? '#fff793';
    const charge = cue.kind === 'charge' ? unit(cue.t) : 0;
    const release = cue.kind === 'attack' && !reduced ? pulse(cue.t, 0, .06, .29) : 0;
    const phase = reduced ? .25 : now / 500;
    const art = p.trial ? 'relic/' + p.trial : 'weapon/' + key(p);
    const spread = size * (.93 - charge * .43);
    c.save();
    c.translate(x - dir * release * size * .19, y);
    c.scale(dir, 1);
    if (cue.angle !== undefined) c.rotate((43 - cue.angle) * PI / 180);
    c.rotate(-release * .33);
    if (charge > 0) this.glow(0, 0, size * (.54 + charge * .37), color);
    if (p.trial === '02' && charge > 0) {
      this.sprite(art, 0, 0, size, [
        ['M0 0H57L46 44L0 63Z', 40, 30, -.36 * charge],
        ['M100 14L71 36L57 68L100 82Z', 76, 44, .28 * charge],
      ]);
    } else this.sprite(art, 0, 0, size);

    if (charge || release) {
      const n = 3 + p.form, turn = phase * .97;
      for (let i = 0; i < n; i++) {
        const angle = turn + tau * i / n;
        const px = cos(angle) * spread, py = sin(angle) * spread;
        if (id === '01') this.leaf(px, py, size * .15, angle - PI / 2);
        else if (id === '02') this.spark(px, py, size * (.15 + .05 * sin(phase * 13)), '#ffe639', angle);
        else if (id === '03') {
          c.beginPath();
          c.arc(0, 0, spread, angle, angle + 2.7 / n);
          c.strokeStyle = '#bbffff'; c.lineWidth = 2; c.stroke();
        } else this.spark(px, py, size * .14, i % 2 ? color : '#fff8c9', angle);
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

  projectile(p: Player, path: Point[], progress: number, afterMs: number, hit: boolean, reduced: boolean, minor = false) {
    const end = path[path.length - 1];
    if (!end || afterMs >= 650) return;
    const c = this.c, color = elements[p.weapon] ?? '#ffe77d';
    c.save();
    if (afterMs < 0) {
      this.flight(p, path, unit(progress), color, reduced, minor);
    } else if (!hit || minor) {
      // Dust stays at the actual terrain/edge, never snaps to a nearby target.
      const time = unit(afterMs / (minor ? 180 : 310));
      if (time < 1) {
        c.translate(end.x, end.y);
        if (end.x < 1 || end.x >= 1279) c.rotate(end.x < 1 ? PI / 2 : -PI / 2);
        c.globalAlpha *= 1 - rise(time, .38, 1);
        const u = reduced ? .4 : time;
        if (hit) {
          this.glow(0, 0, 38, color);
          this.spark(0, 0, 26, '#fff6c2', PI / 4);
          this.oval(0, 0, 13 + 20 * u, 13 + 20 * u, color, 2);
        } else {
          this.oval(0, 0, 16 + 25 * u, 5 + 7 * u, '#ffe4bb', 2);
          for (let j = -2; j <= 2; j++) {
            this.oval(17 * j * u, -sin(PI * u) * (25 - j * j * 3), 4, 5, '#ffe1aa');
          }
        }
      }
    } else {
      this.finish(p, end, afterMs, color, reduced);
    }
    c.restore();
  }

  private flight(p: Player, path: Point[], progress: number, color: string, reduced: boolean, minor: boolean) {
    const c = this.c, id = p.weapon;
    const cursor = progress * (path.length - 1), last = Math.floor(cursor);
    const a = path[last]!, b = path[last + 1] ?? a;
    const x = a.x + (b.x - a.x) * (cursor - last), y = a.y + (b.y - a.y) * (cursor - last);
    const r = (minor ? 8 : 12) + p.form * .8;
    const spin = progress * tau;
    if (!reduced && last) {
      const count = minor ? 3 : 4 + p.form;
      const start = Math.max(last - count, 0), head = path[start]!;
      const trail = c.createLinearGradient(head.x, head.y, x, y);
      trail.addColorStop(0, color + '00'); trail.addColorStop(.82, color + 'bb'); trail.addColorStop(1, '#fffdd3');
      c.lineJoin = c.lineCap = 'round';
      c.beginPath(); c.moveTo(head.x, head.y);
      for (let i = start + 1; i <= last; i++) c.lineTo(path[i]!.x, path[i]!.y);
      c.lineTo(x, y);
      c.strokeStyle = trail; c.lineWidth = r * .74; c.stroke();
      c.strokeStyle = '#ffffe693'; c.lineWidth = 1.7; c.stroke();
      for (let i = start; i < last; i += minor ? 3 : 2) {
        const q = path[i]!, extent = r * (1 - (last - i) / (count + 1));
        const offset = sin(i * 2.3 + spin) * 9;
        if (p.trial === '03') this.spark(q.x, q.y, 7, '#ffed9a');
        else if (id === '01') this.leaf(q.x, q.y, extent * .83, offset * .18);
        else if (id === '03') this.oval(q.x, q.y + offset, extent * .27, extent * .81, '#afffff', 0, offset);
        else if (id === '04') this.oval(q.x, q.y + offset, extent * .52, extent * .5, '#fff3ffce');
        else if (id === '05') this.leaf(q.x, q.y + offset, extent * .68, offset, '#ff558b');
        else if (id === '06') this.note(q.x, q.y + offset, extent * .75, .33);
        else this.spark(q.x, q.y + offset, extent, '#ffde67', offset);
      }
    }
    c.translate(x, y);
    this.glow(0, 0, r * (id === '02' && !reduced ? 2.6 + .43 * sin(spin * 6) : 2.55), color);
    this.oval(0, 0, r, r, color);
    this.oval(0, 0, r, r, '#fffac4', 1.6);
    if (p.trial === '01') this.bell(0, 0, r, .3);
    else if (id === '01') {
      this.oval(0, 0, r * .64, r * .78, '#c77f26', 0, -.6);
      this.leaf(0, -r * .45, r * .78, .8);
    } else if (id === '02') this.spark(0, 0, r * 1.4, '#fffeb1', reduced ? 0 : spin);
    else if (id === '03') {
      this.oval(0, 0, r * .7, r * .7, '#e8ffff');
      this.oval(r * .24, -r * .24, r * .61, r * .62, '#5f8ed6');
    } else if (id === '04') {
      for (let i = -1; i <= 1; i++) this.oval(i * r * .56, i ? 2 : -1, r * .48, r * .52, '#fffcff');
    } else if (id === '05') {
      for (let i = 0; i < 5; i++) {
        const a = tau * i / 5 + (reduced ? 0 : spin);
        this.oval(cos(a) * r * .47, sin(a) * r * .47, r * .49, r * .35, '#fff1c3', 0, a);
      }
      this.oval(0, 0, r * .29, r * .29, '#f53376');
    } else this.note(0, 0, r, .2);
  }

  private finish(p: Player, end: Point, ms: number, color: string, reduced: boolean) {
    const c = this.c, id = p.weapon, tier = p.form, finale = tier === 6;
    const t = reduced ? .53 : ms / 650;
    const radius = (58 + tier * 12) * (reduced ? .75 : 1);
    const grow = rise(t, id === '03' ? .17 : .04, .52);
    const open = rise(t, .15, .68);
    const spread = .21 + grow * .79;
    c.translate(end.x, end.y);
    c.globalAlpha *= 1 - rise(ms / 650, .72, 1);
    this.glow(0, 0, radius * (.56 + .6 * grow), color);
    this.spark(0, 0, radius * (1 - rise(t, .14, .38)), '#fffddd', PI / 5);

    if (id === '01') {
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

    // Four growth upgrades unlock longer trails and orbiting marks. The second
    // ascension shares its sprite with the first, but echoes precisely 100ms later.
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
    const lift = id === '01' || id === '02' ? open * (.53 + (finale ? .48 : 0)) : .23 * grow;
    c.translate(0, -radius * lift);
    if (id === '05') c.rotate((1 - open) * .8);
    const emblem = radius * spread * (1.42 + (finale ? .38 : 0));
    this.sprite('vfx/' + key(p), 0, 0, emblem);
    c.restore();
    if (!reduced) {
      const n = 4 + tier * 2;
      for (let i = 0; i < n; i++) {
        const angle = i * tau / n + open * .75;
        const r = radius * (.66 + .22 * (i % 3)) * spread;
        const x = cos(angle) * r, y = sin(angle) * r - radius * .25;
        const fade = rise(t, .55, 1);
        if (id === '05') this.leaf(x, y + fade * 66, 8 + i % 5, angle + fade * 4, '#ff6888');
        else if (id === '04' && finale && i % 2) this.bell(x, y + fade * 77, 10, sin(angle) * .55);
        else if (id === '06' && i % 3 === 0) this.note(x, y, 9, .17);
        else if (id === '03' && i % 2) this.oval(x, y + fade * 57, 3, 9, '#e2ffff', 0, angle);
        else this.spark(x, y, i % 2 ? 10 : 6, i % 3 ? '#ffffe3' : color, angle);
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
