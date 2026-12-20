import { daisyId, designs, sorbetId } from '../assets/scripts/online/fashion';
import { type Look, type LookPart } from '../assets/scripts/online/look';
import { layeredHair } from './salon';

export type Pose = 'stand' | 'face' | 'prone';
export const windows: Record<Pose, [number, number]> = {
  stand: [400, 546], face: [358, 358], prone: [598, 378],
};

export const textureURL = (key: string) =>
  '/game-art/doll/' + key + '.webp';

export function pieceTexture(part: LookPart, o: Look): string {
  const id = o[part];
  switch (part) {
    case 'frontHair':
    case 'backHair': {
      // The original paired hairstyle has a softer gold than salon dye 03.
      const mixed = designs[id]?.salon && designs[id]?.hair[2]==='03' && o.frontHair!==o.backHair && o.hairColor==='03';
      return (part==='frontHair' ? 'bangs-' : 'rear-') + id + '-' + (mixed ? '03-mix' : o.hairColor);
    }
    case 'hairColor': return 'bangs-00-' + id;
    case 'faceType': return 'portraits-' + id + '-' + o.skin;
    case 'skin': return 'portraits-' + o.faceType + '-' + id;
    case 'top':
    case 'dress': return 'clothing-' + id;
    case 'hat': return 'hats-' + id;
    case 'shoes': return 'boots-' + id;
    default: return part + '-' + id;
  }
}


type HairPart = 'frontHair' | 'backHair';
type HairBox = [x: number, y: number, w: number, h: number];

const shortWidths:Record<string,[front:number,rear:number]>={
  '00':[338,326], '01':[286,324], '03':[297,331], '05':[280,324],
};
export function hairIconBox(part: HairPart, id: string): HairBox {
  const layered = layeredHair[id];
  if (layered) return part === 'frontHair' ? layered.fringe : layered.rear;
  if (part === 'frontHair') {
    const w = shortWidths[id]?.[0] ?? 319;
    if (id === sorbetId) return [-176,-287,361,327];
    if (id === daisyId) return [-w / 2,-292,w,318];
    return [-w / 2,-275,w,id === '00' ? 295 : 226];
  }
  const w = shortWidths[id]?.[1] ?? 205;
  if (id === sorbetId) return [-149,-274,322,374];
  if (id === daisyId) return [8,-332,w,337];
  return [-w / 2,-274,w,283];
}

// Same neutral display head for every hair thumbnail, regardless of wearer or dye.
const hairMannequinBox: HairBox = [-108,-267,243,281];
const [headX, headY, headW, headH] = hairMannequinBox;
const hairMannequinArt = `<svg xmlns="http://www.w3.org/2000/svg" width="${headW}" height="${headH}" viewBox="${headX} ${headY} ${headW} ${headH}">
  <defs><linearGradient id="skin" x1="0" x2="0" y1="0" y2="1">
    <stop offset="0.42" stop-color="#e8bdab"/><stop offset="0.69" stop-color="#f8dfc9"/>
    <stop offset="1" stop-color="#fff0df"/>
  </linearGradient></defs>
  <path fill="url(#skin)" d="M-107 -178 C-109 -228 -61 -262 7 -263 C76 -263 120 -232 118 -178 L113 -131 C114 -106 112 -82 103 -61 C91 -36 72 -24 45 -16 C18 -8 -13 -10 -42 -22 C-72 -34 -94 -54 -101 -81 C-106 -101 -108 -119 -107 -178Z"/>
</svg>`;
// Embedded as its own image so the gradient ID never collides between thumbnails.
const hairMannequin = `<image data-hair-mannequin="" href="data:image/svg+xml,${encodeURIComponent(hairMannequinArt)}"
  x="${headX}" y="${headY}" width="${headW}" height="${headH}"/>`;

export function hairIcon(look: Look, parts: readonly HairPart[] = ['frontHair','backHair']): string {
  const rear = parts.includes('backHair') ? hairIconBox('backHair', look.backHair) : undefined;
  const front = parts.includes('frontHair') ? hairIconBox('frontHair', look.frontHair) : undefined;
  const bounds = [hairMannequinBox, ...(rear ? [rear] : []), ...(front ? [front] : [])];
  const x = Math.min(...bounds.map(box => box[0])) - 5;
  const y = Math.min(...bounds.map(box => box[1])) - 5;
  const w = Math.max(...bounds.map(box => box[0] + box[2])) + 5 - x;
  const h = Math.max(...bounds.map(box => box[1] + box[3])) + 5 - y;
  const layer = (part: HairPart, box?: HairBox) => box
    ? `<image href="${textureURL(pieceTexture(part, look))}" x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" preserveAspectRatio="none"/>`
    : '';
  return `<span class="doll-piece"><svg aria-hidden="true" width="100%" height="100%" viewBox="${x} ${y} ${w} ${h}">${layer('backHair', rear)}${hairMannequin}${layer('frontHair', front)}</svg></span>`;
}

// The free separates share layer ids with 林间游侠 and 月光法师,
// but their visible clothes differ. Never derive the icon from the head.
export function clothingTexture(look: Look): string {
  if (!look.dress) {
    if (look.top==='00') return 'starter-2d-female-clothes';
    if (look.top==='01' && look.coat!=='01') return 'starter-2d-male-clothes';
    if (look.top==='02' && !look.coat) return 'clothing-02-light';
  }
  return 'clothing-'+(look.dress || look.top);
}

export function pieceIcon(part: LookPart|'clothes', look: Look): string {
  if (part === 'frontHair' || part === 'backHair') return hairIcon(look, [part]);
  const img = (key: string, cls = '') =>
    `<img class="${cls}" draggable="false" alt="" src="${textureURL(key)}">`;
  if (part==='clothes') return `<span class="doll-piece piece-tailored">${img(clothingTexture(look))}</span>`;
  if ((part==='top' || part==='bottom' || part==='shoes') && (look[part]==='00' || look[part]==='01')) {
    const base = look[part]==='00' ? 'female' : 'male';
    return `<span class="doll-piece">${img('starter-2d-'+base+'-'+part)}</span>`;
  }
  if (part==='top' || part==='bottom' || part==='dress' || part==='shoes' || part==='hat') {
    return `<span class="doll-piece piece-tailored">${img(pieceTexture(part,look))}</span>`;
  }
  const key = pieceTexture(part, look);
  if (part === 'faceType') {
    // The salon portraits are turned slightly left. Frame the eyes and brows
    // in the existing open-eye texture, without displaying an unstyled head.
    return `<span class="doll-piece"><svg aria-hidden="true" style="width:100%;height:auto;border-radius:28% / 43%;overflow:hidden"
      viewBox="0 37 87 48">
      <image width="100" height="100" preserveAspectRatio="none" href="${textureURL(key)}"/>
    </svg></span>`;
  }
  if (part === 'face') {
    return `<span class="doll-piece"><span class="doll-head">
      ${img(pieceTexture('faceType', look))}${img(key,'mark')}
    </span></span>`;
  }
  // Separate garment icons already fit the square, without the legacy half-body crop.
  const cls = designs[look[part]] ? 'tailored' : part;
  return `<span class="doll-piece piece-${cls}">${img(key)}</span>`;
}

// Every visible layer has its own file. Intrinsic '00' parts don't need an item
// in the player's inventory. Attribute bonuses are calculated by wardrobe slot.
export function artwork(o: Look, pose: Pose) {
  const body = (part: 'top' | 'bottom' | 'shoes', id: string) => {
    if (pose === 'face') return '';
    const prefix = pose === 'prone' ? 'low-' : 'stand-';
    return prefix + (designs[id] ? part + '-' + id : id + '-' + o.skin);
  };
  const top = o.dress || o.top, bottom = o.dress || o.bottom;
  const tailoredSleeve = pose === 'stand' && designs[top];
  return {
    rear: pieceTexture('backHair', o), fringe: pieceTexture('frontHair', o),
    base: pieceTexture('faceType', o),
    focus: 'portraits-aim-' + o.faceType + '-' + o.skin,
    closed: 'portraits-blink-' + o.faceType + '-' + o.skin,
    glasses: !o.hideGlasses && o.glasses ? pieceTexture('glasses', o) : '',
    mark: o.face && pieceTexture('face', o),
    hat: !o.hideHat && o.hat ? pieceTexture('hat', o) : '',
    coat: pose !== 'face' && o.coat ? pieceTexture('coat', o) : '',
    back: pose !== 'face' && !o.hideBack && o.back ? pieceTexture('back', o) : '',
    top: body('top', top), bottom: body('bottom', bottom), feet: body('shoes', o.shoes),
    sleeve: tailoredSleeve ? 'sleeve-' + top : pose === 'prone' && designs[top] ? 'cuff-' + top : '',
    hand: tailoredSleeve ? 'hand-' + o.skin : '',
    legs: pose === 'stand' && designs[bottom] ? 'legs-' + o.skin : '',
    wave: pose === 'stand' ? 'wave-' + o.skin : '',
  };
}

// Closing and opening use the same hand-painted intermediate frames.
export function blinkFrame(ms: number, preview = false): number {
  const t = ms % (preview ? 1550 : 3820);
  const distance = Math.abs(t - (preview ? 720 : 3320));
  const speed = preview ? 3 : 1;
  return distance < 36*speed ? 2 : distance < 88*speed ? 1 : 0;
}
