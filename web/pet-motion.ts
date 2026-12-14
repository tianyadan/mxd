import { FrameGate, qualityScale } from './preferences';

const actions = ['待机', '奔跑', '撒娇', '睡觉', '进食'] as const;
const duration = 3600;
const side = 320;
const sides = [-1, 1] as const;
const tau = Math.PI * 2;
const { sin, cos, abs, max, min } = Math;
type Paint = string | CanvasGradient;
type Context = CanvasRenderingContext2D;

export function petMotion(id: string, eating=false): string {
  const star = id === '02';
  return `<moss-pet class="inv-pet-art" data-eating="${eating}" data-id="${star ? '02' : '01'}" data-action="待机" role="img" aria-label="${star ? '星萤' : '苔团'}"></moss-pet>`;
}

function ease(n: number) {
  n = min(1, max(0, n));
  return n * n * (3 - 2 * n);
}

// Blend every action back through the same breathing pose, including the loop seam.
export function petPose(ms: number) {
  const elapsed = ms % (duration * actions.length);
  const i = Math.floor(elapsed / duration);
  const u = (elapsed % duration) / duration;
  const weight = ease(min(u, 1 - u) * 8);
  const run = i === 1 ? weight : 0;
  const play = i === 2 ? weight : 0;
  const sleep = i === 3 ? weight : 0;
  const eat = i === 4 ? weight : 0;
  const beat = u * tau;
  const step = beat * 7;
  const sway = sin(beat * 2);
  const lift = cos(step) ** 2 * run;
  const cuddle = sin(beat * 3) * play;
  const bite = ease((.4 - cos(beat * 4)) * .85) * eat;
  const blink = ease((.036 - abs(u - .43)) * 46);
  const breath = sin(elapsed * tau / 2250);
  return { action: actions[i]!, u, beat, run, play, sleep, eat, step, lift, sway, cuddle, bite, blink, breath };
}
type Pose = ReturnType<typeof petPose>;

/** All coordinates are local to a 320 × 320 portrait. Each preview owns its
 * static layers, so removing the element also releases the artwork. */
export class PetPainter {
  private parts = new Map<string, HTMLCanvasElement>();
  constructor(private c: Context, private id: string) {}

  private at(x: number, y: number, angle: number, paint: () => void, sx = 1, sy = sx) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(sx, sy);
    paint();
    c.restore();
  }

  // Rasterize detailed joints once at the selected display quality.
  private layer(key: string, x: number, y: number, w: number, h: number, paint: () => void) {
    const c = this.c;
    if (!c.canvas.ownerDocument) return paint();
    let layer = this.parts.get(key);
    if (!layer) {
      layer = c.canvas.ownerDocument.createElement('canvas');
      const scale = c.canvas.width / side;
      layer.width = Math.ceil(w * scale);
      layer.height = Math.ceil(h * scale);
      const ctx = layer.getContext('2d')!;
      ctx.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
      ctx.lineJoin = ctx.lineCap = 'round';
      this.c = ctx;
      paint();
      this.c = c;
      this.parts.set(key, layer);
    }
    c.drawImage(layer, x, y, w, h);
  }

  private linear(y1: number, y2: number, ...colors: string[]) {
    const g = this.c.createLinearGradient(0, y1, 0, y2);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }

  private radial(x: number, y: number, r: number, ...colors: string[]) {
    const g = this.c.createRadialGradient(x, y, 0, x, y, r);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }

  private shape(d: string | Path2D, fill?: Paint, stroke?: Paint, width = 2) {
    const p = typeof d === 'string' ? new Path2D(d) : d;
    if (fill) { this.c.fillStyle = fill; this.c.fill(p); }
    if (stroke) { this.c.strokeStyle = stroke; this.c.lineWidth = width; this.c.stroke(p); }
  }

  private line(d: string | Path2D, stroke: Paint, width = 2) {
    this.shape(d, undefined, stroke, width);
  }

  private oval(x: number, y: number, rx: number, ry: number, fill: Paint, stroke?: Paint, width = 2, angle = 0) {
    const p = new Path2D();
    p.ellipse(x, y, rx, ry, angle, 0, tau);
    this.shape(p, fill, stroke, width);
  }

  private shine(x: number, y: number, r: number, color = '#fff') {
    this.at(x, y, 0, () => this.shape('M0 -1Q.1 -.12 .85 0Q.1 .08 0 1Q-.1 .1 -.85 0Q-.1 -.12 0 -1', color), r);
  }

  private eye() {
    this.layer('eye', -16, -18, 32, 36, () => {
      this.oval(0, 0, 12.1, 15.1, this.linear(-15, 15, '#46222a', '#2c1120', '#722d1d', '#ffbd54'), '#401c11', 2.2);
      this.oval(0, -2, 9.6, 11.4, this.linear(-10, 10, '#251421', '#29141b', '#643020'));
      this.shape('M-8 7Q-2 11 8 4Q6 12 0 13Q-6 12 -8 7', '#ffad5280');
      this.oval(-3.6, -7, 4.4, 4.8, '#fff');
      this.oval(4.3, -3, 1.8, 1.9, '#fffede');
      this.shine(6, 7, 3.5, '#fffdb5');
    });
  }

  private face(p: Pose) {
    const { blink, play, cuddle, sleep, beat, bite, eat, breath, run } = p;
    for (const s of sides) {
      const cheek = 1 + play * .2;
      this.at(49 * s, 11, 0, () => {
        this.oval(0, 0, 20, 20, this.radial(0, 0, 20, '#ff7888', '#ff8a7ab8', '#ff6e7b00'));
        this.line('M-6 2l2 -4M-1 2l2 -4M4 2l2 -4', '#fd62698a', 1.6);
        this.oval(-5, -5, 2.2, 1.4, '#fff3d9cc');
        this.oval(1, -6, 1, 1, '#fff');
      }, s * cheek, .79 * cheek);
      const closed = max(blink, sleep, play * ease(.4 - 2.5 * s * cuddle), bite * .86);
      this.at(30 * s, -5 + 2 * sleep, s * (.08 - .18 * run), () => {
        if (closed < .6) this.at(0, 0, 0, () => this.eye(), 1 + play * .06, 1 - closed);
        else {
          const arc = sleep > .5 || (!play && !eat) ? 1 : -1;
          this.at(0, 0, 0, () => {
            this.line('M-10 0Q0 10 11 -2', '#56251a', 3.8);
            this.line('M7 1l5 1', '#56251a', 2.4);
          }, s, arc);
        }
      });
    }
    if (sleep > .5) {
      this.oval(0, 8, 3.5 + breath, 2.5 + breath, '#8f3830', '#60261b', 1.6);
    } else if (eat > .45 && bite < .55) {
      this.line('M-10 6Q-5 13 0 7Q6 13 10 6', '#732c23', 2.8);
    } else {
      this.at(0, 1, 0, () => {
        this.shape('M-10 3Q-5 5 0 1Q5 5 10 3C11 25 -11 25 -10 3Z', this.linear(1, 18, '#63101e', '#e42e4f'), '#6a1a15', 2.2);
        this.shape('M-8 12Q-1 6 7 13Q-1 23 -8 12', '#ff8694');
        this.line('M-12 1Q-7 6 0 1Q7 6 12 1', '#521716', 2.2);
      }, 1 + .14 * play + .25 * bite, 1 + .08 * sin(beat * 2) + .25 * play + .3 * bite);
    }
  }

  private fruit(p: Pose) {
    const size = p.eat * (1 - .32 * p.u);
    if (size <= 0) return;
    this.at(0, 42 - p.bite * 15, .15 * sin(p.beat * 4), () => {
      this.layer('berry', -34, -42, 68, 74, () => {
        this.shape('M0 -15Q1 -29 11 -34L15 -30Q6 -24 5 -14', '#965528', '#713419');
        this.shape('M2 -23Q-20 -20 -25 -38Q-3 -42 2 -23Z', this.linear(-38, -22, '#fafd53', '#7cc72e', '#358238'), '#34621d');
        this.line('M-18 -34L-2 -26', '#d2ff4f', 1.7);
        this.shape('M0 -20C-29 -33 -39 2 -16 23Q-9 29 0 25Q9 29 16 23C39 2 29 -33 0 -20Z',
          this.radial(-9, -15, 43, '#ffae69', '#ff5a44', '#f51d32', '#b71842'), '#841c2a', 2.5);
        this.shape('M-24 -1Q-8 9 13 2Q28 1 26 -6Q27 11 12 22Q6 26 0 23Q-12 28 -21 11Z', '#ff495649');
        this.line('M-23 -6Q-19 -21 -6 -18', '#fff0b1', 3.2);
        this.oval(-15, -11, 5.6, 2.8, '#fff', undefined, 0, -.59);
        this.oval(-6, -13, 2, 1.8, '#fff');
        this.shine(16, 9, 5, '#ffd597');
      });
    }, size);
    const u = (p.u * 4 + .56) % 1;
    for (const s of sides) {
      const r = sin(u * Math.PI) * 3.5 * p.eat;
      this.oval(s * (15 + u * 18), 13 - 15 * sin(u * Math.PI) + u * 12, r, r * .84, '#ffcb51', '#cb551e', r * .4);
    }
  }

  private daisy() {
    this.oval(0, 4, 19, 16, '#2e470e64');
    this.shape('M-8 -8C-8 -23 9 -20 8 -8C20 -13 23 4 11 5C20 17 2 22 0 12C-4 23 -19 15 -11 5C-24 2 -18 -13 -8 -8Z',
      this.radial(-2, -8, 25, '#fff', '#fffef4', '#ffc5ad'), '#723b24', 1.7);
    this.line('M-9 -8L-3 -3M9 -9L3 -3M10 5L4 3M0 12L0 5M-10 5L-4 2', '#db9c825c', 1.7);
    this.oval(0, 0, 5.8, 5.8, this.radial(-2, -3, 8, '#fff9a2', '#ffd21e', '#ff8614'), '#e48119', 1.4);
    this.oval(-1.5, -2.3, 2.1, 1.3, '#fff');
  }

  private mossBody() {
    this.layer('moss', -124, -100, 248, 188, () => {
      const edge = '#294616';
      this.shape('M0 -80Q36 -84 57 -68Q65 -72 75 -60Q90 -55 88 -44Q103 -39 104 -26L99 -24Q119 -13 112 -1L107 0Q126 21 113 28L111 27Q108 52 93 49Q84 69 73 63Q59 77 52 72Q37 83 26 77Q10 85 0 80Q-18 87 -30 78Q-44 82 -49 75Q-64 78 -76 64Q-92 67 -99 47Q-111 51 -115 27Q-125 17 -113 -2Q-123 0 -111 -16Q-111 -23 -100 -30Q-103 -39 -86 -46Q-85 -58 -71 -60Q-63 -73 -51 -68Q-29 -81 0 -80Z',
        this.radial(-17, -53, 145, '#eff451', '#c8e241', '#6fa71e', '#23753b'), edge, 2.9);
      // Leaf-like scallops along the shaggy coat, in three rows of increasing light.
      this.shape('M-109 13Q-94 28 -97 19Q-85 40 -76 34Q-61 54 -57 45Q-33 62 -34 54Q-10 68 -5 58Q12 66 19 54Q44 62 48 44Q65 52 68 33Q91 36 92 18Q104 22 107 9C100 49 64 73 0 76Q-95 73 -109 13Z',
        this.linear(16, 73, '#87b116', '#bcd727', '#609c1c'));
      this.shape('M-95 -7Q-92 24 -77 19Q-66 40 -59 32Q-42 51 -33 41Q-22 55 -4 49Q8 61 15 45Q35 52 41 36Q54 44 64 22Q79 27 83 8Q89 12 93 -9Q111 58 55 62Q14 74 -33 64Q-92 60 -95 -7',
        this.radial(-10, 0, 93, '#e7f55a', '#c9e445', '#97bd20', '#82b51833'));
      for (const s of sides) {
        this.at(0, 0, 0, () => {
          this.shape('M68 -53Q90 -52 102 -28Q80 -29 68 -53M89 -25Q102 -24 112 -5Q93 -9 89 -25',
            this.linear(-57, 0, '#dfff3b', '#91bf13'), '#5d850a', 1);
          this.shape('M88 24Q90 42 80 56Q77 41 88 24M100 7Q116 31 99 42Q93 31 100 7M64 48Q68 61 59 68Q51 60 64 48',
            this.linear(15, 60, '#d4e636', '#77ae26', '#a2df7375'));
          this.line('M105 24Q107 32 102 35M91 38Q91 42 87 46', '#d3f09699', 2.4);
          this.oval(78, 26, 16, 10, '#37501335');
        }, s, 1);
      }
      this.shape('M-74 -10C-73 -73 58 -92 74 -14Q83 3 70 17Q66 16 65 13Q62 33 53 25Q51 42 36 34Q31 47 22 38Q16 53 0 41Q-17 52 -21 37Q-32 47 -37 32Q-54 40 -56 21Q-67 27 -67 13Q-78 17 -74 -10',
        this.radial(-9, -37, 91, '#ffffe3', '#fffdbf', '#fff3a0'));
      this.shape('M-74 -8C-69 -86 63 -84 74 -10Q49 -54 27 -49Q10 -44 5 -54Q-9 -40 -22 -48Q-37 -49 -45 -41Q-60 -37 -74 -8', '#ecc64e47');
      // Crown and trailing leaves under the daisies.
      for (const s of sides) {
        this.at(0, 0, 0, () => {
          this.shape('M0 -71Q15 -92 30 -86Q30 -81 25 -79Q51 -88 61 -73Q84 -79 89 -58Q84 -54 79 -55Q99 -43 90 -35Q80 -34 71 -46Q61 -38 51 -54Q43 -46 31 -61Q11 -54 0 -71',
            this.linear(-85, -38, '#d9f333', '#92c611', '#427c10'), edge, 2.2);
          this.line('M38 -73Q46 -80 58 -72M73 -63Q85 -62 84 -59', '#f8ff96', 1.7);
          this.shape('M1 -76Q25 -82 36 -63Q32 -56 24 -61Q30 -44 12 -49Q3 -51 0 -59',
            this.radial(15, -73, 28, '#eeff53', '#b7e316', '#6eaa08'), '#5d8709', 1.4);
          this.oval(15, -67, 5, 2.2, '#ffffbb', undefined, 0, .52);
        }, s, 1);
      }
      this.at(-61, -62, -.43, () => this.daisy(), 1.1);
      this.at(61, -64, .42, () => this.daisy(), .91);
      this.oval(-40, -68, 3.1, 2.2, '#f2ff9c');
      this.oval(36, -64, 2.3, 2.3, '#f8ff8e');
    });
  }

  private sprout() {
    this.layer('leaf', -4, -42, 108, 76, () => {
      this.shape('M0 4C5 -34 51 -51 76 -25C87 -17 92 -6 97 4Q98 20 84 24C46 41 33 -3 0 4Z',
        this.radial(52, -35, 68, '#f5ff50', '#ade514', '#62ac05', '#357005'), '#274815', 2.7);
      this.shape('M2 2C24 -27 86 -26 96 4Q92 31 63 24Q43 20 29 8Q19 1 2 2Z',
        this.linear(-17, 32, '#8cc600', '#dcf322', '#a7d322'));
      this.line('M4 0C31 -25 77 -20 90 -5M36 -14Q49 -10 56 8M54 -16Q65 -14 73 0M18 -10Q22 -23 33 -29', '#4d900a8c', 1.65);
      this.line('M28 -12C42 -19 67 -16 79 -10', '#f4ff949e', 1.3);
      this.line('M7 -6Q24 -35 50 -32Q70 -32 80 -17M59 21Q85 30 93 8', '#ffffc4', 2.2);
      this.oval(31, -21, 5, 2.6, '#ffffe4', undefined, 0, -.5);
      this.oval(40, -23, 2.1, 1.7, '#fff');
      this.shine(44, 1, 6, '#fffec5');
      this.oval(67, -6, 13, 10, '#30590771');
      this.oval(67, -10, 11, 10, this.linear(-20, -1, '#fff', '#98d93998', '#eaffbb'), '#467417', 1.4);
      this.line('M59 -7Q60 0 70 -2Q77 -4 76 -10', '#fff', 1.7);
      this.oval(63.5, -14, 4.3, 2.8, '#fff', undefined, 0, -.55);
      this.oval(70, -15, 1.6, 1.6, '#fff');
    });
  }

  private paw(foot: boolean) {
    this.layer(foot ? 'boot' : 'hand', -28, -26, 56, 52, () => {
      if (foot) {
        this.oval(0, 0, 21, 23, this.radial(-6, -14, 35, '#ffed6c', '#ffab29', '#f47708', '#b5370a'), '#683111', 2.7);
        this.oval(0, 5, 17, 16, this.linear(-14, 23, '#ffb033', '#ff7825', '#f14a14'));
        this.line('M-16 -9Q-13 -18 -3 -19', '#fff187', 2);
        this.line('M5 20Q17 17 18 5', '#ffa83e', 1.5);
      } else {
        this.oval(0, 0, 24, 17, this.radial(-6, -14, 34, '#f9ff77', '#d3ed3a', '#97bf16', '#65a31c'), '#36520d', 2.5);
        this.line('M-16 -10Q-7 -16 7 -14', '#ffff9e', 2);
        this.shape('M-16 6Q-7 10 -5 6Q1 12 9 7Q13 9 19 5Q7 23 -16 6', '#73951169');
      }
      this.oval(-8, -9, 4.5, 2.6, '#ffffc2', undefined, 0, -.33);
      this.oval(-1, -11, 1.8, 1.8, '#fff');
    });
  }

  private moss(p: Pose) {
    const { run, play, sleep, eat, bite, sway, step, lift, cuddle, breath } = p;
    const left = cos(step - .24) * run;
    const x = 160 + 15 * sway * run + 9 * cuddle;
    const y = 192 - breath * 2 + 3 * run - 22 * lift - 11 * abs(cuddle) + 28 * sleep + 3 * bite;
    const turn = -.082 + .045 * sway + .19 * run + .17 * cuddle - .12 * sleep;
    const faceX = 3 * sway + 17 * run;
    const faceY = -10 + 3 * breath + 6 * sleep + 4 * bite;
    this.at(x, y, turn, () => {
      this.mossBody();
      const bend = -.08 + .12 * sway - .63 * run - .16 * cos(step) * run + .26 * cuddle - .79 * sleep;
      this.at(0, -69, bend, () => {
        this.shape('M-6 3Q-5 -27 -28 -36L-20 -43Q-5 -39 -1 -26Q-1 -41 17 -47L24 -40Q2 -30 6 2',
          this.linear(-42, 4, '#4a900e', '#83d509', '#b0e416'), '#35500c', 2.4);
        this.line('M-2 -15Q0 -11 1 -4', '#dff245', 2);
        for (const s of sides) {
          const tilt = -.13 + .13 * s + .09 * breath - .16 * cos(step - .7) * run + .27 * sleep;
          this.at(18 * s, -40 - 3 * s, tilt * s, () => this.sprout(), .94 * s, 1);
        }
      }, 1 - .21 * run, 1 - .29 * run - .14 * play);
      this.at(faceX, faceY, .055 * sway, () => {
        this.face(p);
        this.fruit(p);
      });
      for (const s of sides) {
        const grip = 1 - play - eat - sleep;
        const handX = s * (83 * grip + 60 * play + 35 * eat + 43 * sleep) - 24 * left + eat * faceX;
        const handY = 13 + (5 * breath + 6 * s * sway) * grip + 11 * s * left - 7 * play + 6 * s * cuddle + (22 - bite * 8) * eat + 34 * sleep;
        this.at(handX, handY, s * (.35 + .22 * breath + .48 * play - .8 * eat - .6 * sleep) - .42 * left, () => this.paw(false));
      }
    }, 1 + .055 * sleep - .02 * lift, 1 - .21 * sleep + .015 * breath + .06 * lift - .045 * run);
    // Pass the legs in depth. A sole stays on the floor as the other recovers.
    for (const s of sides) {
      const stride = cos(step) * run * s;
      const fold = max(0, s * sin(step)) * run;
      const footX = x + s * (46 + 24 * sleep - 24 * run) + 48 * stride;
      const footY = 262 - 17 * lift - 24 * fold - 14 * abs(cuddle) + 5 * sleep;
      this.at(footX, footY, s * (.32 + sleep * .7) - .78 * stride, () => this.paw(true), 1 - .14 * sleep + .06 * s * run);
    }
  }

  private wing() {
    this.layer('wing', -4, -76, 120, 88, () => {
      this.shape('M0 1C3 -32 61 -83 96 -70C134 -57 89 21 0 1Z',
        this.linear(-68, 4, '#258dcd', '#3ad2eb', '#73f4d7', '#9be9b5'), '#1c6272', 2.7);
      this.shape('M5 -2Q55 -11 98 -60Q84 -30 58 -8Q30 7 5 -2',
        this.linear(-54, 8, '#7ce9ff80', '#caffac88'));
      this.shape('M5 -1C7 -26 66 -80 94 -67Q106 -64 104 -48C94 -22 51 10 5 -1',
        this.radial(28, -9, 70, '#ffff9044', '#9deed75e', '#0098d536'));
      this.line('M2 0C39 -14 91 -32 98 -65M35 -14Q30 -32 48 -50L55 -54M47 -47Q66 -47 66 -34M63 -29Q66 -59 88 -65M63 -30Q87 -29 89 -24M33 -14Q49 -17 61 -5',
        '#f4ffd3e6', 1.65);
      this.line('M11 -19C41 -58 104 -88 103 -50Q98 -17 53 -4', '#dcffff', 2.5);
      this.line('M8 0Q24 4 41 1M69 -59Q79 -65 88 -65', '#fffcc5', 2.2);
      this.oval(84, -53, 8, 4, '#ffffffbd', undefined, 0, -.65);
      this.oval(91, -45, 2.6, 2.7, '#fff');
      this.shine(55, -33, 6, '#fffee7');
      this.shine(76, -22, 4.5);
      this.oval(63, -40, 1.7, 1.7, '#fff');
      this.oval(49, -22, 1.9, 1.9, '#f9fff2');
    });
  }

  private wings(p: Pose) {
    const flutter = sin(p.beat * 9) * (1 - p.sleep) + .44 * p.run * cos(p.step * 2);
    for (const s of sides) {
      this.at(39 * s, -4, 0, () => {
        this.c.globalAlpha = .91;
        const fold = p.sleep * .51;
        const sweep = (s === 1 ? .37 : .04) * p.run;
        this.at(-1, 15, 1.53 + .14 * flutter - fold, () => this.wing(), .84 - sweep - fold * .5, .79);
        this.at(1, 6, .88 + .12 * flutter + .1 * fold, () => this.wing(), .85 - sweep - fold * .45, .9);
        this.at(1, -2, -.13 + .16 * flutter + .77 * fold, () => this.wing(), .93 - sweep - fold * .36, 1 - .19 * flutter);
      }, s, 1);
    }
  }

  private antenna() {
    this.layer('antenna', -10, -70, 72, 82, () => {
      const d = 'M0 0C-2 -28 13 -62 37 -57C53 -54 55 -32 42 -32C33 -32 32 -43 39 -43';
      this.line(d, '#984415', 9.3);
      this.line(d, this.linear(-60, 0, '#ffed58', '#ffad00', '#ffca31'), 5.3);
      this.line('M5 -31Q12 -57 33 -58Q42 -58 45 -52', '#fffed0', 2);
      this.oval(40, -39, 6.4, 6.4, this.radial(38, -41, 9, '#fff', '#ffec24', '#ff8f00'));
      this.oval(37, -42, 2.5, 2.5, '#fff');
    });
  }

  private tail(p: Pose) {
    const { run, sleep, play, sway, step, breath } = p;
    const x = 71 - run * 181 + sleep * 7 + 10 * sway + play * 9;
    const y = 129 - 39 * run - 42 * sleep + 8 * breath + 5 * sin(step) * run;
    const path = new Path2D();
    path.moveTo(3, 44);
    path.bezierCurveTo(8, 87 - run * 18, -65, 68 - sleep * 6, -47 - run * 22, y - 19 + 12 * run);
    path.bezierCurveTo(-25 - run * 85, y + 61 - 52 * sleep - 45 * run, x - 15 + 35 * run, y - 71 + 69 * sleep, x, y);
    this.line(path, '#8e4012', 14);
    this.line(path, this.linear(40, 144, '#ffc900', '#ff9621', '#ffde23'), 9.4);
    this.line(path, '#fffca8', 3.1);
    const glow = .88 + .13 * sin(p.beat * 4);
    this.at(x, y, .25 * sway - .6 * run, () => {
      this.oval(0, 0, 45, 45, this.radial(0, 0, 45, '#fffe7c', '#ffca3866', '#ffb70000'));
      this.shape('M-9 -9Q0 -38 9 -9Q41 -9 14 5Q24 35 0 17Q-24 35 -14 5Q-41 -9 -9 -9Z',
        this.radial(0, -3, 24, '#fff', '#ffe632', '#ffa51a'), '#9a4c12', 2.6);
      this.line('M-20 -4L-7 -7L0 -19L7 -7L20 -4', '#fff9bd', 1.9);
      this.shape('M0 -14L4 -4L15 -3L6 3L8 14L0 8L-9 14L-6 3L-15 -3L-4 -4Z', '#fff');
      this.shine(9, -9, 6.3);
    }, glow);
  }

  private starBody(p: Pose) {
    const { run, play, sleep, eat, breath, step, cuddle } = p;
    const feet = (s: number) => ({
      x: s * (62 + 7 * sleep + 10 * run * cos(step)),
      y: 79 + run * (4 + 13 * s * sin(step)) - 9 * sleep - 4 * s * cuddle
    });
    const left = feet(-1), right = feet(1);
    const armY = (s: number) => -19 + breath * 4 - play * 14 + 14 * sleep + 20 * eat + 11 * s * run * cos(step);
    const armX = 99 - 21 * (eat + play) - 5 * sleep;
    const curve = new Path2D();
    curve.moveTo(-33, -40);
    curve.bezierCurveTo(-13, -93, 13, -93, 33, -40);
    curve.bezierCurveTo(58, -40, armX, armY(1) - 14, armX, armY(1));
    curve.quadraticCurveTo(armX, armY(1) + 17, 57, 20);
    curve.bezierCurveTo(62, 40, right.x + 10, right.y - 2, right.x - 9, right.y);
    curve.quadraticCurveTo(40, right.y + 3, 0, 56);
    curve.quadraticCurveTo(-40, left.y + 3, left.x + 9, left.y);
    curve.bezierCurveTo(left.x - 10, left.y - 2, -62, 40, -57, 20);
    curve.quadraticCurveTo(-armX, armY(-1) + 17, -armX, armY(-1));
    curve.bezierCurveTo(-armX, armY(-1) - 14, -58, -40, -33, -40);
    curve.closePath();
    this.shape(curve, this.radial(-4, -18, 106, '#ffffed', '#fffca6', '#ffdf32', '#ffae00', '#ee6506'), '#9a400b', 3.2);
    this.at(0, 0, 0, () => this.line(curve, this.linear(-82, 72, '#fffba9', '#fffdbe', '#ffe26e'), 2.8), .957, .946);
    this.at(0, -2, 0, () => this.shape(curve, this.radial(-5, -19, 92, '#fffde6', '#fff89c', '#ffe634', '#ffc000')), .92, .909);
    this.shape('M-41 7Q-22 -5 0 0Q41 10 52 7Q59 29 23 45Q-31 67 -41 7', this.radial(0, 16, 46, '#fffad06b', '#fff8af00'));
    this.line('M-29 -42Q-17 -76 1 -74', '#fff', 2.4);
    this.oval(-16, -54, 5.8, 9.7, '#fff', undefined, 0, .61);
    this.shine(20, -44, 4.2, '#fff');
    this.oval(-6, -53, 2.4, 2.4, '#fff');
    for (const s of sides) {
      const f = feet(s);
      this.at(0, 0, 0, () => {
        this.oval(armX - 23, armY(s) - 2 + play * 4, 8, 3.3, '#ffffcc', undefined, 0, .25);
        this.oval(armX - 34, armY(s) - 4 + play * 4, 2.1, 2.1, '#ffffce');
        this.shine(armX - 13, armY(s) + 2, 4);
        this.oval(42, 39, 3, 5, '#fff8a9', undefined, 0, -.58);
        this.shine(38, 35, 6);
        this.oval(46, 46, 1.9, 1.9, '#fffac4');
        this.line(`M12 57Q${s * f.x - 3} ${f.y + 8} ${s * f.x - 3} ${f.y - 13}`, '#ffe46c', 2.5);
      }, s, 1);
    }
    this.at(12 * run, 0, 0, () => {
      this.face(p);
      this.fruit(p);
    }, .92);
    // The two lateral points fold forward to hug the cheeks or grasp the berry.
    const reach = play + eat;
    if (reach > 0) for (const s of sides) {
      this.at(s * 69, 17, s * (-.16 - .29 * eat), () => {
        this.shape('M-3 -15C-18 -22 -51 -20 -47 -5Q-35 24 -2 13Q13 1 -3 -15Z',
          this.linear(-19, 17, '#fff492', '#ffdd1e', '#ffab12'), '#cf6811', 2.1);
        this.oval(-33, -11, 6, 2.5, '#fff');
      }, s * reach, reach);
    }
  }

  private star(p: Pose) {
    const { run, sleep, cuddle, lift, beat, breath, sway, bite, step } = p;
    const x = 160 + 7 * cuddle + 9 * run * sway;
    const y = 143 + 5 * breath - 10 * abs(cuddle) + 44 * run - 18 * lift + 68 * sleep + 7 * bite;
    const turn = -.13 + .04 * sway + .24 * run + .17 * cuddle - .07 * sleep;
    this.at(x, y, turn, () => {
      this.tail(p);
      this.wings(p);
      this.starBody(p);
      for (const s of sides) {
        const curl = .095 * cos(beat * 2 + s) - .48 * run + .12 * run * sin(step) + s * (.9 * sleep + .17 * abs(cuddle));
        this.at(s * 12, -61, curl, () => this.antenna(), s, 1);
      }
    }, 1 - .05 * run - .054 * p.play, 1 - .15 * sleep - .068 * p.play);
  }

  private accents(p: Pose) {
    const { run, play, sleep, eat, beat, u } = p;
    if (run) {
      // A puff lifts off the sole at each contact and drifts against the stride.
      for (let i = 0; i < 4; i++) {
        const t = (u * 7 + i * .25) % 1;
        const size = (1 - t) * run;
        const x = 103 - 77 * t;
        const y = 279 - 36 * t - (i % 2) * 10;
        this.at(x, y, -.6 * t, () => {
          this.shape('M-15 9Q-26 0 -14 -5C-12 -19 6 -20 10 -7Q26 2 15 10Z',
            this.linear(-16, 10, '#fff', '#fff9cf', '#ffda86'), '#d79138', 1.8);
          this.oval(-18, -13, 4, 4, '#fff6cb', '#e3a957', 1.4);
        }, size);
        this.at(30 - 20 * t, 110 + i * 32, -.09, () => {
          this.line('M0 0L46 0', '#d5861d', 5);
          this.line('M-3 -1L47 -1', '#fffbd0', 3.6);
        }, run * (.4 + .6 * (1 - t)), run);
      }
    }
    if (play) for (let i = 0; i < 4; i++) {
      const s = i % 2 ? 1 : -1;
      const t = (u * 2 + i * .25) % 1;
      const size = play * sin(t * Math.PI) * (i < 2 ? .82 : 1.16);
      this.at(160 + s * (90 + 35 * t), 177 - 147 * t, .26 * s, () => {
        this.shape('M0 -6C8 -23 32 -9 0 14C-32 -9 -8 -23 0 -6Z',
          this.linear(-14, 14, '#ffb796', '#ff4875', '#e41445'), '#b52b43', 2.1);
        this.line('M-10 -2Q-10 -9 -5 -8', '#fffadf', 2.7);
        this.shine(11, -8, 4.5);
      }, size);
    }
    if (sleep) for (let i = 0; i < 3; i++) {
      const t = (u * 1.5 + i / 3) % 1;
      this.at(216 + t * 52 + 11 * sin(t * tau), 149 - t * 103, -.31 + t * .35, () => {
        const z = 'M-7 -8H7L-7 8H8';
        this.line(z, '#fff9df', 8);
        this.line(z, '#475790', 5);
      }, sleep * sin(t * Math.PI) * (1.1 + .6 * t));
    }
    if (!run && !sleep) for (let i = 0; i < 4; i++) {
      const x = [37, 279, 48, 252][i]!;
      const y = [98, 194, 240, 54][i]! + sin(beat + i * 2) * 7;
      const scale = (1 - play) * (.5 + .5 * sin(beat * 3 + i * 1.7)) * (9 + eat * 6);
      this.shine(x, y, scale * 1.45, '#f4970b');
      this.shine(x, y, scale, '#fffce8');
    }
  }

  draw(ms: number) {
    const p = petPose(ms);
    const c = this.c;
    const scale = c.canvas.width / side;
    c.save();
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, side, side);
    c.lineCap = c.lineJoin = 'round';
    this.at(160, 285, 0, () => {
      this.oval(0, 0, 118, 118, this.radial(0, 0, 118, '#83430b8a', '#9d510b45', '#c0751600'));
    }, 1 - .17 * p.lift, .14);
    if (!p.play) this.accents(p);
    if (this.id === '02') this.star(p);
    else this.moss(p);
    if (p.play) this.accents(p);
    c.restore();
    return p.action;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('moss-pet')) {
  customElements.define('moss-pet', class extends HTMLElement {
    private frame = 0;

    connectedCallback() {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = side * qualityScale();
      this.replaceChildren(canvas);
      const painter = new PetPainter(canvas.getContext('2d')!, this.dataset.id!);
      const gate = new FrameGate();
      const start = performance.now() - (this.dataset.eating==='true'?duration*4:0);
      const tick = (now: number) => {
        if (!this.isConnected || canvas.parentNode !== this) return;
        this.frame = requestAnimationFrame(tick);
        if (!gate.due(now)) return;
        const action = painter.draw(max(0, now - start));
        if (this.dataset.action !== action) this.dataset.action = action;
      };
      tick(performance.now());
    }

    disconnectedCallback() {
      cancelAnimationFrame(this.frame);
    }
  });
}
