import {imageURL} from './resources';
import { designs } from '../assets/scripts/online/fashion';
import { type Look, type LookPart } from '../assets/scripts/online/look';

export type Pose = 'stand' | 'face' | 'prone';
export const windows: Record<Pose, [number, number]> = {
  stand: [400, 546], face: [358, 358], prone: [598, 378],
};

export const textureURL = (key: string) =>
  imageURL('doll/'+key);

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
    case 'hat': return 'hats-' + id;
    case 'shoes': return 'boots-' + id;
    default: return part + '-' + id;
  }
}

export function pieceIcon(part: LookPart, look: Look): string {
  const img = (key: string, cls = '') =>
    `<img class="${cls}" draggable="false" alt="" src="${textureURL(key)}">`;
  if ((part==='top' || part==='bottom' || part==='shoes') && (look[part]==='00' || look[part]==='01')) {
    const base = look[part]==='00' ? 'female' : 'male';
    return `<span class="doll-piece">${img('starter-2d-'+base+'-'+part)}</span>`;
  }
  if (part==='top' || part==='bottom' || part==='dress' || part==='shoes' || part==='hat') {
    const name=part==='hat'?'hats':part==='shoes'?'boots':part;
    return `<span class="doll-piece piece-tailored">${img(name+'-'+look[part])}</span>`;
  }
  const key = pieceTexture(part, look);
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
// in the player's inventory. Body selections never affect combat attributes.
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
    glasses: o.glasses && pieceTexture('glasses', o),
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
