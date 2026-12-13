import { type Look, type LookPart } from '../assets/scripts/online/look';

export type Pose = 'stand' | 'face' | 'prone';
export const windows: Record<Pose, [number, number]> = {
  stand: [400, 546], face: [358, 358], prone: [598, 378],
};

export const textureURL = (key: string) =>
  '/game-art/doll/' + key + '.webp';

export function pieceTexture(part: LookPart, o: Look): string {
  const id = o[part];
  switch (part) {
    case 'frontHair': return 'bangs-' + id + '-' + o.hairColor;
    case 'backHair': return 'rear-' + id + '-' + o.hairColor;
    case 'hairColor': return 'bangs-00-' + id;
    case 'eyes': return 'eyes-' + id + '-' + o.eyeColor;
    case 'eyeColor': return 'eyes-01-' + id;
    case 'skin': return 'base-' + id;
    case 'brows': return 'brow-' + id;
    case 'hat': return 'hats-' + id;
    case 'shoes': return 'boots-' + id;
    case 'dress': case 'top': case 'bottom': return 'clothing-' + id;
    default: return part + '-' + id;
  }
}

export function pieceIcon(part: LookPart, look: Look): string {
  const img = (key: string, cls = '') =>
    `<img class="${cls}" draggable="false" alt="" src="${textureURL(key)}">`;
  const key = pieceTexture(part, look);
  // Give facial parts a common scale and placement in the inventory grid.
  if (['eyes','brows','mouth','eyeColor','face'].includes(part)) {
    return `<span class="doll-piece"><span class="doll-head">
      ${img(pieceTexture('skin', look))}
      ${img(part === 'brows' ? key : 'brow-01', 'brow')}
      ${img(part === 'eyes' || part === 'eyeColor' ? key : 'eyes-01-' + look.eyeColor, 'eyes')}
      ${img(part === 'mouth' ? key : 'mouth-01', 'mouth')}
      ${part === 'face' ? img(key,'mark') : ''}
    </span></span>`;
  }
  return `<span class="doll-piece piece-${part}">${img(key)}</span>`;
}

// Every visible layer has its own file. Intrinsic '00' parts don't need an item
// in the player's inventory. Body selections never affect combat attributes.
export function artwork(o: Look, pose: Pose) {
  const body = (id: string) => (pose === 'prone' ? 'low-' : 'stand-') + id + '-' + o.skin;
  return {
    rear: pieceTexture('backHair', o), fringe: pieceTexture('frontHair', o),
    base: pieceTexture('skin', o), eyes: pieceTexture('eyes', o),
    brow: pieceTexture('brows', o), mouth: pieceTexture('mouth', o),
    startled: 'mouth-02', determined: 'brow-03',
    eyelids: ['01','02','03'].map(n => 'blink-' + n + '-' + o.eyeColor)
      .concat(['blink-04','blink-05','blink-06']),
    glasses: o.glasses && pieceTexture('glasses', o),
    mark: o.face && pieceTexture('face', o),
    hat: !o.hideHat && o.hat ? pieceTexture('hat', o) : '',
    coat: pose !== 'face' && o.coat ? pieceTexture('coat', o) : '',
    back: pose !== 'face' && !o.hideBack && o.back ? pieceTexture('back', o) : '',
    top: pose === 'face' ? '' : body(o.dress || o.top),
    bottom: pose === 'face' ? '' : body(o.dress || o.bottom),
    feet: pose === 'face' ? '' : body(o.shoes),
    wave: pose === 'stand' ? 'wave-' + o.skin : '',
    reach: pose === 'prone' ? 'reach-' + o.skin : '',
  };
}

// Closing and opening use the same hand-painted intermediate frames.
export function blinkFrame(ms: number, preview = false): number {
  const t = ms % (preview ? 1550 : 3820);
  const distance = Math.abs(t - (preview ? 720 : 3320));
  const speed = preview ? 3 : 1;
  return distance < 30*speed ? 4 : distance < 54*speed ? 3 :
    distance < 78*speed ? 2 : distance < 106*speed ? 1 : 0;
}
