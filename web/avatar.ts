import { lookParts, type Look } from '../assets/scripts/online/look';
import { artwork, blinkFrame, textureURL, windows, type Pose } from './avatar-art';

export type AvatarExpression = 'idle' | 'blink' | 'charge' | 'hurt' | 'wave' | 'victory';
export interface AvatarOptions {
  x: number;
  y: number;
  height: number;
  width?: number;
  pose?: Pose;
  right?: boolean;
  time?: number;
  charge?: number;
  fire?: number;
  hurt?: number;
  walk?: number;
  spirit?: boolean;
  guard?: number;
  victory?: number;
  aim?: number;
}

const textures = new Map<string, HTMLImageElement>();
const requests = new Map<string, Promise<void>>();

function load(key: string) {
  let job = requests.get(key);
  if (!job) {
    const img = new Image();
    img.src = textureURL(key);
    job = img.decode().then(() => { textures.set(key, img); }).catch(error => {
      requests.delete(key);
      throw error;
    });
    requests.set(key, job);
  }
  return job;
}

type Layers = ReturnType<typeof artwork>;
function prepare(parts: Layers) {
  const keys = new Set(Object.values(parts).flat().filter(Boolean));
  return Promise.all(Array.from(keys, load));
}
export async function preloadAvatar(look: Look): Promise<void> {
  await Promise.all([load('back-05'), ...(['prone','face','stand'] as const).map(pose => prepare(artwork(look, pose)))]);
}

const unit = (n = 0) => Math.min(1, Math.max(0, n));
type Motion = AvatarOptions & { action?: AvatarExpression };
type Ctx = CanvasRenderingContext2D;
function joint(c: Ctx, x: number, y: number, turn: number, draw: () => void) {
  c.save();
  c.translate(x,y);
  c.rotate(turn);
  c.translate(-x,-y);
  draw();
  c.restore();
}
function sprite(c: Ctx, key: string, x: number, y: number, w: number, h?: number) {
  const img = textures.get(key);
  if (img) c.drawImage(img,x,y,w,h ?? w*img.height/img.width);
}

// Cut an articulated region from a painting in its own pose coordinates.
// Adjacent regions overlap a little at the wrist, belt and sock line.
function cut(c: Ctx, key: string, width: number, height: number, points: number[]) {
  c.save();
  c.beginPath();
  for (let i=0;i<points.length;i+=2) c.lineTo(points[i]!,points[i+1]!);
  c.closePath();
  c.clip();
  sprite(c,key,0,0,width,height);
  c.restore();
}

function standing(c: Ctx, layers: Layers, opts: Motion, breath: number, phase: number) {
  const {top,bottom,feet,coat} = layers;
  const win = unit(opts.victory);
  const greeting = opts.action === 'wave' && phase % 5500 > 3990;
  const swing = Math.sin(phase/360);
  c.save();
  c.translate(122,298);
  c.scale(.78,.80);
  // Local coordinates are a 200 x 300 portrait. Pin the soles to the floor.
  cut(c,feet,200,300,[0,218,200,218,200,300,0,300]);
  c.translate(0,-breath);
  const split = 90;
  cut(c,bottom,200,300,[65,split,135,split,183,166,200,166,200,224,0,224,0,166,17,166]);
  cut(c,top,200,300,[0,0,200,0,200,60,146,62,128,94,67,94,54,62,0,60]);
  const armL = [0,52,55,54,66,90,17,167,0,167];
  const armR = [145,54,200,52,200,167,183,167,134,90];
  joint(c,55,60,.026*swing,()=>cut(c,top,200,300,armL));
  if (greeting || win>.25) {
    joint(c,148,61,.14*Math.sin(phase/108),()=>sprite(c,layers.wave,132,10,91,98));
  } else {
    joint(c,146,60,-.03*swing,()=>cut(c,top,200,300,armR));
  }
  if (coat) sprite(c,coat,23,0,154,79);
  c.restore();
}

function prone(c: Ctx, layers: Layers, opts: Motion, breath: number, phase: number) {
  const {top,bottom,feet,coat} = layers;
  const crawl = Math.sin(unit(opts.walk)*Math.PI*2);
  const pull = unit(opts.charge), kick = unit(opts.fire);
  c.save();
  c.translate(9,188);
  c.scale(1.40,1.24);
  // Foot, hip and shoulder seams are specific to the prone painting.
  joint(c,100,100,.035*Math.sin(phase/390)+.09*crawl-.08*kick,()=>
    cut(c,feet,400,150,[0,0,110,0,101,51,74,100,62,150,0,150]));
  cut(c,bottom,400,150,[103,0,244,0,213,102,234,150,57,150,68,97,96,48]);
  c.translate(-pull*3-kick*5, -breath + pull*3);
  cut(c,top,400,150,[238,0,400,0,400,150,228,150,207,102]);
  if (coat) joint(c,263,50,-.24,()=>sprite(c,coat,191,29,121,62));
  if (unit(opts.guard)>.2) sprite(c,layers.reach,277,73,95,76);
  c.restore();
}

function paint(c: Ctx, o: Look, a: Layers, opts: Motion) {
  const pose = opts.pose ?? 'stand';
  const [w,h] = windows[pose];
  const time = opts.time ?? 0;
  const phase = time ? time + Number(o.frontHair)*137 + Number(o.backHair)*79 : 0;
  const sway = Math.sin(phase/435);
  const breath = 2.1*Math.sin(phase/390);
  const pull = unit(opts.charge), hurt = unit(opts.hurt), kick = unit(opts.fire), win = unit(opts.victory);
  const low = pose === 'prone';
  const factor = Math.min(opts.height/h,(opts.width ?? Infinity)/w);
  c.save();
  c.translate(opts.x,opts.y);
  c.scale(opts.right === false ? -factor : factor, factor);
  c.translate(-w/2, -h);
  if (opts.spirit) {
    c.globalAlpha *= .82;
    sprite(c,'back-05',-53,212,506,252);
  }
  if (a.back) {
    if (low) joint(c,310,280,.04*Math.sin(phase/305),()=>sprite(c,a.back,119,97,336,212));
    else joint(c,200,362,.025*Math.sin(phase/360),()=>sprite(c,a.back,18,228,364,256));
  }
  // Neck joint, with a separate delayed motion for the rear hair.
  const neck = () => {
    c.save();
    c.translate(low ? 414-8*pull-10*kick : w/2, (low ? 319 : pose==='face' ? 334 : 314) - breath + pull*6 - kick*7);
    c.rotate(.019*sway+.045*pull-.11*kick-.1*hurt-.058*unit(opts.aim));
    if (low) c.scale(-1,1);
    if (pose === 'face') c.scale(1.06,1.06);
    c.translate(0,-126);
  };
  neck();
  const tail = ['02','04','06'].includes(o.backHair);
  const rearWidth = [326,324,296,331,430,324,348][+o.backHair]!;
  joint(c,0,-60,.021*Math.sin((phase-130)/435),()=>{
    if (low && tail) {
      joint(c,0,-88,-.48,()=>sprite(c,a.rear,-rearWidth/2,-144,rearWidth,332));
    } else sprite(c,a.rear,-rearWidth/2,-148,rearWidth,tail ? 439 : 283);
  });
  c.restore();
  if (pose === 'stand') standing(c,a,opts,breath,phase);
  if (low) prone(c,a,opts,breath,phase);
  neck();
  sprite(c,a.base,-131,-118,262,245);
  const blink = opts.action==='blink' && !time ? 4 : blinkFrame(phase,opts.action==='blink');
  const frame = hurt>.32 ? 6 : win>.5 ? 5 : Math.max(blink, Math.round(pull*2));
  const eyes = frame ? a.eyelids[frame-1]! : a.eyes;
  const eyeW = 177;
  const eyeH = frame ? [0,54,47,33,26,33,36][frame]! : [0,64,50,48,65,51,45][+o.eyes]!;
  const gaze = (low ? -10 : -6) + 2*sway;
  sprite(c,pull>.4 ? a.determined : a.brow,gaze-79, -12+pull*7,158,17);
  sprite(c,eyes,gaze-eyeW/2,44-eyeH/2+Math.min(4,frame)*2,eyeW,eyeH);
  const open = hurt>.32 || kick>.35;
  const mouth = open ? '02' : o.mouth;
  const mw = mouth==='01'?36:mouth==='02'?20:44;
  sprite(c,open ? a.startled : a.mouth,gaze-mw/2, mouth==='01'?87:79,mw);
  if (a.mark) sprite(c,a.mark,64,73,25,24);
  if (a.glasses) sprite(c,a.glasses,gaze-114,-2,228,104);
  const fw = [338,286,283,297,275,280,286][+o.frontHair]!;
  sprite(c,a.fringe,-fw/2,-149,fw,o.frontHair==='00' ? 295 : 226);
  if (a.hat) {
    const [x,y,bw,bh]=[[],[-146,-183,292,159],[-171,-185,342,177],[-157,-178,314,198],
      [-119,-182,238,128],[-159,-186,318,217],[-146,-182,292,162]][+o.hat]!;
    sprite(c,a.hat,x!,y!-kick*5,bw!,bh!);
  }
  c.restore();
  c.restore();
}

const battleParts = new WeakMap<Look, Partial<Record<Pose, Layers>>>();
export function drawAvatar(c: Ctx, look: Look, opts: AvatarOptions): void {
  const pose = opts.pose ?? 'stand';
  let parts = battleParts.get(look);
  if (!parts) battleParts.set(look,parts={});
  if (!parts[pose]) {
    parts[pose] = artwork(look,pose);
    void prepare(parts[pose]).catch(console.error);
  }
  const layers = parts[pose];
  if (!textures.has(layers.base)) return;
  paint(c,look,layers,opts);
}

// A single canvas renderer for the mirror, town, party and battle. DOM previews
// stop immediately when a page is replaced. Thumbnails need just one frame.
export function avatarHtml(look: Look, pose: Pose = 'stand', cls = '', action: AvatarExpression = 'idle'): string {
  const data = [...lookParts.map(key=>look[key]),+look.hideHat,+look.hideBack].join('.');
  return `<moss-avatar class="${cls}" data-look="${data}" data-pose="${pose}" data-action="${action}" role="img" aria-label="冒险家"></moss-avatar>`;
}

if (typeof customElements !== 'undefined' && !customElements.get('moss-avatar')) {
  customElements.define('moss-avatar', class extends HTMLElement {
    private frame = 0;
    disconnectedCallback() { cancelAnimationFrame(this.frame); }
    connectedCallback() {
      const values = this.dataset.look!.split('.');
      const look: Look = {
        ...Object.fromEntries(lookParts.map((k,i)=>[k,values[i]!])) as Record<typeof lookParts[number],string>,
        hideHat: values[lookParts.length] === '1',
        hideBack: values[lookParts.length + 1] === '1',
      };
      const pose = this.dataset.pose as Pose;
      const action = this.dataset.action as AvatarExpression;
      const layers = artwork(look,pose);
      const small = !!this.closest('.inv-grid,.inv-outfit,.inv-preset-preview');
      const still = small || matchMedia('(prefers-reduced-motion: reduce)').matches;
      const canvas = document.createElement('canvas');
      const [w,h] = windows[pose];
      const scale = small ? .5 : 1.5;
      canvas.width = w*scale;
      canvas.height = h*scale;
      const c = canvas.getContext('2d')!;
      c.scale(scale,scale);
      this.replaceChildren(canvas);
      let last = -100;
      const start = performance.now();
      const render = (now: number) => {
        if (!this.isConnected || canvas.parentNode!==this) return;
        if (!still) this.frame = requestAnimationFrame(render);
        if (now-last < 32) return;
        last = now;
        c.clearRect(0,0,w,h);
        const elapsed = now-start;
        const pulse = still ? 1 : .5-.5*Math.cos(elapsed/290);
        paint(c,look,layers,{ x:w/2,y:h,height:h,pose,action,time:still ? 0 : elapsed+1,
          charge:action==='charge' ? pulse : 0, hurt:action==='hurt' ? pulse : 0,
          victory:action==='victory' ? 1 : 0 });
      };
      prepare(layers).then(()=>render(performance.now())).catch(console.error);
    }
  });
}
