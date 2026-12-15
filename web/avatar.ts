import {imageURL} from './resources';
import {fitting,additionalTextures,garmentImage,type ImageLookup} from './wardrobe-art';
import {loadRig,findRig} from './starter-fit';
import type {StarterRig} from './starter-2d';
import {qualityScale,FrameGate} from './preferences';
import {lookParts,wearsPreset,type Look} from '../assets/scripts/online/look';
import {artwork,textureURL,windows,type Pose} from './avatar-art';
import {keysFor,renderAvatar,type AvatarExpression,type AvatarOptions,type Motion,type Sprite} from './avatar-render';
export type {AvatarOptions,AvatarExpression} from './avatar-render';
type Ctx = CanvasRenderingContext2D;
type Layers = ReturnType<typeof artwork>;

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
    img.crossOrigin='anonymous';
    img.src = textureURL(key);
    job = Promise.all([img.decode(), loadRig(key)]).then(() => { textures.set(key, img); trim(); }).catch(error => {
      requests.delete(key);
      throw error;
    });
    requests.set(key, job);
  }
  return job;
}

function prepareParty(parts:Layers, look:Look, pose:Pose) {
  const keys = keysFor(parts,look,pose);
  for (const key of keys) party.add(key);
  return Promise.all(Array.from(keys,load));
}
export async function preloadAvatar(look: Look): Promise<void> {
  await Promise.all((['prone','stand'] as const).map(pose=>prepareParty(artwork(look,pose),look,pose)));
}

function cachedSprite(c: Ctx, key: string, x: number, y: number, w: number, h?: number) {
  const img = textures.get(key);
  if (img) c.drawImage(img,x,y,w,h ?? w*img.height/img.width);
}

export function paintAvatar(c:Ctx,o:Look,a:Layers,opts:Motion,sprite:Sprite=cachedSprite,
  source?:{rig:StarterRig; image:ImageLookup}) {
  const fit=fitting(o,opts.pose??'stand');
  renderAvatar(c,o,a,opts,sprite,source??{
    rig:fit && findRig(fit.key),
    image:key=>garmentImage(textures.get(key),key,o.skin,()=>document.createElement('canvas')),
  });
}

const battleParts = new WeakMap<Look, Partial<Record<Pose, Layers>>>();
export function drawAvatar(c: Ctx, look: Look, opts: AvatarOptions): boolean {
  const pose = opts.pose ?? 'stand';
  let parts = battleParts.get(look);
  if (!parts) battleParts.set(look,parts={});
  if (!parts[pose]) {
    parts[pose] = artwork(look,pose);
    void prepareParty(parts[pose],look,pose).catch(console.error);
    if (opts.spirit) {
      party.add('back-05');
      void load('back-05').catch(console.error);
    }
  }
  const layers = parts[pose];
  const fit=fitting(look,pose);
  if (fit && (!textures.has(fit.key) || additionalTextures(fit,pose).some(k=>!textures.has(k)))) return false;
  if (!fit?.head && !textures.has(layers.base)) return false;
  paintAvatar(c,look,layers,opts);
  return pose !== 'face' || [...keysFor(layers,look,pose)].every(k=>textures.has(k));
}

// A single canvas renderer for the mirror, town, party and battle. DOM previews
// stop immediately when a page is replaced. Thumbnails need just one frame.
export function avatarHtml(look: Look, pose: Pose = 'stand', cls = '', action: AvatarExpression = 'idle'): string {
  const data = [...lookParts.map(key=>look[key]),+look.hideHat,+look.hideBack].join('.');
  return `<moss-avatar class="${cls}" data-look="${data}" data-pose="${pose}" data-action="${action}" role="img" aria-label="冒险家"></moss-avatar>`;
}

if (typeof customElements !== 'undefined' && !customElements.get('moss-avatar')) {
  customElements.define('moss-avatar', class extends HTMLElement {
    ready:Promise<unknown>=Promise.resolve();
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
      const fit = fitting(look,pose);
      if (fit) {
        this.dataset.rig=fit.suit;
        if (fit.head && !fit.blouse && !fit.skirt && !fit.footwear && !fit.portrait) this.dataset.starter = fit.suit;
      }
      const small = !!this.closest('.inv-grid,.inv-outfit,.inv-preset-preview,.inv-square,.pack-slot');
      const still = small || matchMedia('(prefers-reduced-motion: reduce)').matches;
      const canvas = document.createElement('canvas');
      const [w,h] = windows[pose];
      const pixels = Math.min(qualityScale(), devicePixelRatio || 1);
      const scale = !fit ? (small ? .5 : Math.min(1.5,qualityScale())) :
        small ? .24 : this.closest('.your-hero') ? .95 : this.closest('.newcomer,.party,.town .face') ? .34*pixels :
        this.closest('.guide,.inv-fitting') ? .95*pixels : .65*pixels;
      canvas.width = Math.round(w*scale);
      canvas.height = Math.round(h*scale);
      const c = canvas.getContext('2d')!;
      c.scale(canvas.width/w,canvas.height/h);
      if (fit) c.imageSmoothingQuality = 'high';
      this.replaceChildren(canvas);
      const gate = new FrameGate();
      const mirror = !!this.closest('.inv-fitting,.guide,.your-hero');
      const town = !!this.closest('.your-hero');
      const start = performance.now();
      const render = (now: number) => {
        if (!this.isConnected || canvas.parentNode!==this) return;
        if (!still) this.frame = requestAnimationFrame(render);
        if (fit && town && !still && document.querySelector('#panel:not([hidden]),#dialog:not([hidden])')) return;
        if (!gate.due(now,fit?30:undefined)) return;
        c.clearRect(0,0,w,h);
        const elapsed = now-start;
        const pulse = still ? 1 : .5-.5*Math.cos(elapsed/290);
        let time = still ? 0 : elapsed+1;
        if (mirror && action==='wave') {
          time = fit?.top ? 4800+(still?820:elapsed%2200) : 4050+(still?700:elapsed%1400);
        }
        const walk=this.dataset.stride;
        paintAvatar(c,look,layers,{ x:w/2,y:h,height:h,pose,action:walk?'idle':action,time,
          walk:walk?Number(walk):undefined,
          charge:action==='charge' ? pulse : 0, hurt:action==='hurt' ? pulse : 0,
          victory:action==='victory' ? 1 : 0 });
      };
      const loadLayers = () => {
        if (!this.isConnected || canvas.parentNode!==this) return;
        this.keys = keysFor(layers,look,pose);
        for (const k of this.keys) pinned.set(k,(pinned.get(k) ?? 0)+1);
        this.ready=Promise.all(Array.from(this.keys,load)).then(()=>render(performance.now()));
        void this.ready.catch(console.error);
      };
      // Avoid pinning hundreds of individual bitmaps just to show the suit grid.
      // Edited outfits and the animated mirror still use the individual layers.
      if (small && pose==='stand' && action==='idle' && look.hat && wearsPreset(look,look.hat)) {
        this.keys.clear();
        const sample = new Image();
        sample.crossOrigin='anonymous';
        sample.src = imageURL('costume/'+look.hat);
        sample.decode().then(()=>c.drawImage(sample,0,0,w,h),loadLayers);
      } else loadLayers();
    }
  });
}
