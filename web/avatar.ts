import { designs } from '../assets/scripts/online/fashion';
import { qualityScale, FrameGate } from './preferences';
import { lookParts, wearsPreset, type Look } from '../assets/scripts/online/look';
import { artwork, blinkFrame, textureURL, windows, type Pose } from './avatar-art';
import { drawProneArm, drawProneBody, pronePose } from './prone';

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

const pinned = new Map<string,number>();
const party = new Set<string>();

// Pin only live DOM previews and the active team. Drop both sides of the cache,
// including resolved promises, so the next visit can actually decode again.
function trim(keep = 24) {
  for (const key of textures.keys()) {
    if (textures.size <= keep) break;
    if (pinned.has(key) || party.has(key)) continue;
    requests.delete(key);
    textures.delete(key);
  }
}
export function releaseParty() {
  party.clear();
  trim(0);
}
function load(key: string) {
  let job = requests.get(key);
  if (!job) {
    const img = new Image();
    img.src = textureURL(key);
    job = img.decode().then(() => { textures.set(key, img); trim(); }).catch(error => {
      requests.delete(key);
      throw error;
    });
    requests.set(key, job);
  }
  return job;
}

type Layers = ReturnType<typeof artwork>;
function keysFor(parts: Layers) { return new Set(Object.values(parts).filter(Boolean)); }
function prepareParty(parts: Layers) {
  const keys = keysFor(parts);
  for (const key of keys) party.add(key);
  return Promise.all(Array.from(keys,load));
}
export async function preloadAvatar(look: Look): Promise<void> {
  await prepareParty(artwork(look,'prone'));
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
function cachedSprite(c: Ctx, key: string, x: number, y: number, w: number, h?: number) {
  const img = textures.get(key);
  if (img) c.drawImage(img,x,y,w,h ?? w*img.height/img.width);
}

// Cut an articulated region from a painting in its own pose coordinates.
// Adjacent regions overlap a little at the wrist, belt and sock line.
type Sprite = typeof cachedSprite;
function cut(sprite: Sprite, c: Ctx, key: string, width: number, height: number, points: number[]) {
  c.save();
  c.beginPath();
  for (let i=0;i<points.length;i+=2) c.lineTo(points[i]!,points[i+1]!);
  c.closePath();
  c.clip();
  sprite(c,key,0,0,width,height);
  c.restore();
}

// The old body sheets include an ankle on the shoe side of the cut. Line up
// its centre with each new stocking separately, including the mirrored pose 06.
const ankles = [[86,127],[84,130],[86,125],[84,126],[88,126],[84,124],[65,114]] as const;
function standing(sprite: Sprite, c: Ctx, o: Look, layers: Layers, opts: Motion, breath: number, phase: number) {
  const {top,bottom,feet,coat} = layers;
  const win = unit(opts.victory);
  const greeting = opts.action === 'wave' && phase % 5500 > 3990;
  const swing = Math.sin(phase/360);
  c.save();
  c.translate(122,298);
  c.scale(.78,.80);
  // Local coordinates are a 200 x 300 portrait. Pin the soles to the floor.
  const oldShoes = ankles[+o.shoes];
  if (layers.legs && oldShoes) {
    cut(sprite,c,layers.legs,200,300,[0,0,200,0,200,223,0,223]);
    const split = (oldShoes[0]+oldShoes[1])/2;
    c.save();
    c.translate(75-oldShoes[0],0);
    cut(sprite,c,feet,200,300,[0,222,split,222,split,300,0,300]);
    c.translate(50+oldShoes[0]-oldShoes[1],0);
    cut(sprite,c,feet,200,300,[split,222,200,222,200,300,split,300]);
    c.restore();
  } else {
    if (layers.legs) sprite(c,layers.legs,0,0,200,300);
    if (oldShoes) cut(sprite,c,feet,200,300,[0,218,200,218,200,300,0,300]);
    else sprite(c,feet,(o.dress || o.bottom)==='06' ? -10 : 0,0,200,300);
  }
  c.translate(0,-breath);
  if (layers.legs) sprite(c,bottom,0,0,200,300);
  else cut(sprite,c,bottom,200,300,[65,90,135,90,183,166,200,166,200,224,0,224,0,166,17,166]);
  if (layers.sleeve) sprite(c,top,0,0,200,300);
  else cut(sprite,c,top,200,300,[0,0,200,0,200,60,146,62,128,94,67,94,54,62,0,60]);
  // New sleeves and hands pivot together. Existing suits retain the original painted limbs.
  const arm = (right: boolean) => {
    if (layers.sleeve) {
      if (right) { c.translate(200,0); c.scale(-1,1); }
      sprite(c,layers.hand,0,0,80,170);
      sprite(c,layers.sleeve,0,0,80,170);
    } else cut(sprite,c,top,200,300,right ? [145,54,200,52,200,167,183,167,134,90]
                                         : [0,52,55,54,66,90,17,167,0,167]);
  };
  joint(c,55,60,.026*swing,()=>arm(false));
  if (greeting || win>.25) {
    joint(c,148,61,.14*Math.sin(phase/108),()=>sprite(c,layers.wave,132,10,91,98));
  } else joint(c,146,60,-.03*swing,()=>arm(true));
  if (coat) sprite(c,coat,23,0,154,79);
  c.restore();
}

// Build the shop thumbnails with the same coordinates used by live previews.
export function paintAvatar(c: Ctx, o: Look, a: Layers, opts: Motion, sprite: Sprite = cachedSprite) {
  const pose = opts.pose ?? 'stand';
  const fullHat = !!designs[o.hat] && !o.hideHat;
  const [w,h] = windows[pose];
  const time = opts.time ?? 0;
  const phase = time ? time + Number(o.frontHair)*137 + Number(o.backHair)*79 : 0;
  const sway = Math.sin(phase/435);
  const breath = 2.1*Math.sin(phase/390);
  const pull = unit(opts.charge), hurt = unit(opts.hurt), kick = unit(opts.fire), win = unit(opts.victory);
  const low = pose === 'prone'
    ? pronePose(phase, unit(opts.walk), pull, kick, hurt, unit(opts.aim), unit(opts.guard))
    : undefined;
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
    if (low) joint(c,252,281,low.tail,()=>sprite(c,a.back,60,88,312,214));
    else joint(c,200,362,.025*Math.sin(phase/360),()=>sprite(c,a.back,18,228,364,256));
  }
  // Neck joint, with a separate delayed motion for the rear hair.
  const neck = () => {
    c.save();
    if (low) {
      c.translate(low.chinX, low.chinY);
      c.rotate(low.tilt);
      c.scale(-1, 1);
    } else {
      c.translate(w/2, (pose==='face' ? 334 : 314) - breath + pull*6 - kick*7);
      c.rotate(.019*sway+.045*pull-.11*kick-.1*hurt-.058*unit(opts.aim));
    }
    if (pose === 'face') {
      const scale = fullHat ? .94 : 1.06;
      c.scale(scale,scale);
    }
    c.translate(0,-126);
  };
  neck();
  const tail = ['02','04','06'].includes(o.backHair);
  const rearWidth = [326,324,296,331,430,324,348][+o.backHair]!;
  joint(c,0,-60,.021*Math.sin((phase-130)/435),()=>{
    if (low && tail) {
      joint(c,0,-85,-.65 + low.tail,()=>sprite(c,a.rear,-rearWidth/2,-144,rearWidth,297));
    } else sprite(c,a.rear,-rearWidth/2,-148,rearWidth,tail ? 439 : 283);
  });
  c.restore();
  if (pose === 'stand') standing(sprite,c,o,a,opts,breath,phase);
  if (low) {
    drawProneBody(c,o,a,low,sprite);
    drawProneArm(c,o,low,false);
  }
  neck();
  const blink = opts.action === 'blink' && !time ? 2 : blinkFrame(phase, opts.action === 'blink');
  const closed = blink === 2 || hurt > .32 || kick > .65 || win > .5;
  const portrait = closed ? a.closed : (blink || pull > (low ? .8 : .35)) ? a.focus : a.base;
  c.save();
  if (low) c.translate(-10,0);
  sprite(c,portrait,-131,-118,262,245);
  if (a.mark) sprite(c,a.mark,62,77,25,24);
  if (a.glasses) sprite(c,a.glasses,-114,-2,228,104);
  c.restore();
  const fw = [338,286,283,297,275,280,286][+o.frontHair]!;
  sprite(c,a.fringe,-fw/2,-149,fw,o.frontHair==='00' ? 295 : 226);
  if (a.hat) {
    const [x,y,bw,bh]=[[],[-146,-183,292,159],[-171,-185,342,177],[-157,-178,314,198],
      [-119,-182,238,128],[-159,-186,318,217],[-146,-182,292,162]][+o.hat] ?? [-194,-178,388,236];
    sprite(c,a.hat,x!,y!-kick*5,bw!,bh!);
  }
  c.restore();
  if (low) drawProneArm(c,o,low,true,a.sleeve ? () => sprite(c,a.sleeve,-124,-65,50,50) : undefined);
  c.restore();
}

const battleParts = new WeakMap<Look, Partial<Record<Pose, Layers>>>();
export function drawAvatar(c: Ctx, look: Look, opts: AvatarOptions): boolean {
  const pose = opts.pose ?? 'stand';
  let parts = battleParts.get(look);
  if (!parts) battleParts.set(look,parts={});
  if (!parts[pose]) {
    parts[pose] = artwork(look,pose);
    void prepareParty(parts[pose]).catch(console.error);
    if (opts.spirit) {
      party.add('back-05');
      void load('back-05').catch(console.error);
    }
  }
  const layers = parts[pose];
  if (!textures.has(layers.base)) return false;
  paintAvatar(c,look,layers,opts);
  return pose !== 'face' || Object.values(layers).every(k => !k || textures.has(k));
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
    private keys = new Set<string>();
    disconnectedCallback() {
      cancelAnimationFrame(this.frame);
      for (const k of this.keys) {
        const n = pinned.get(k) ?? 0;
        if (n <= 1) pinned.delete(k); else pinned.set(k,n-1);
      }
      trim();
    }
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
      const small = !!this.closest('.inv-grid,.inv-outfit,.inv-preset-preview,.inv-square,.pack-slot');
      const still = small || matchMedia('(prefers-reduced-motion: reduce)').matches;
      const canvas = document.createElement('canvas');
      const [w,h] = windows[pose];
      const scale = small ? .5 : Math.min(1.5, qualityScale());
      canvas.width = w*scale;
      canvas.height = h*scale;
      const c = canvas.getContext('2d')!;
      c.scale(scale,scale);
      this.replaceChildren(canvas);
      const gate = new FrameGate();
      const start = performance.now();
      const render = (now: number) => {
        if (!this.isConnected || canvas.parentNode!==this) return;
        if (!still) this.frame = requestAnimationFrame(render);
        if (!gate.due(now)) return;
        c.clearRect(0,0,w,h);
        const elapsed = now-start;
        const pulse = still ? 1 : .5-.5*Math.cos(elapsed/290);
        paintAvatar(c,look,layers,{ x:w/2,y:h,height:h,pose,action,time:still ? 0 : elapsed+1,
          charge:action==='charge' ? pulse : 0, hurt:action==='hurt' ? pulse : 0,
          victory:action==='victory' ? 1 : 0 });
      };
      const loadLayers = () => {
        if (!this.isConnected || canvas.parentNode!==this) return;
        this.keys = keysFor(layers);
        for (const k of this.keys) pinned.set(k,(pinned.get(k) ?? 0)+1);
        Promise.all(Array.from(this.keys,load)).then(()=>render(performance.now())).catch(console.error);
      };
      // Avoid pinning hundreds of individual bitmaps just to show the suit grid.
      // Edited outfits and the animated mirror still use the individual layers.
      if (small && pose==='stand' && action==='idle' && designs[look.hat] && wearsPreset(look,look.hat)) {
        this.keys.clear();
        const sample = new Image();
        sample.src = '/game-art/costume/'+look.hat+'.webp';
        sample.decode().then(()=>c.drawImage(sample,0,0,w,h),loadLayers);
      } else loadLayers();
    }
  });
}
