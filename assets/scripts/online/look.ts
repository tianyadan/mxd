import { outfits } from './progression-data';
import { daisyId, designs, fashion, sorbetId, starIds, summerIds } from './fashion';

// A saved Look still contains all of its rendering layers. The wardrobe,
// backpack and shop expose just these categories, in this order.
export const wardrobeCategories = {
  hat:'帽子', hair:'发型', faceType:'眼睛', face:'脸饰',
  clothes:'衣服', suits:'套装', back:'背饰', glasses:'眼镜',
} as const;
export type WardrobePart = keyof typeof wardrobeCategories;
export const lookLabels = {
  frontHair: '前发', backHair: '后发', hairColor: '发色', faceType: wardrobeCategories.faceType,
  skin: '肤色', hat: wardrobeCategories.hat, glasses: wardrobeCategories.glasses, face: wardrobeCategories.face,
  top: '上衣', bottom: '下装', dress: '连衣裙', coat: '外套', shoes: '鞋子', back: wardrobeCategories.back,
} as const;
export type LookPart = keyof typeof lookLabels;
export type Look = Record<LookPart, string> & { hideHat: boolean; hideBack: boolean; hideGlasses?: boolean };
export type LookSlot = 0 | 1 | 2;
export const lookParts = Object.keys(lookLabels) as LookPart[];
export const hairSlots = ['frontHair', 'backHair'] as const;
export const wardrobeSlots = {
  hat:['hat'], hair:[...hairSlots,'hairColor'], faceType:['faceType'], face:['face'],
  clothes:['top','bottom','dress','coat','shoes'], back:['back'], glasses:['glasses'],
} as const satisfies Record<Exclude<WardrobePart,'suits'>, readonly LookPart[]>;

// Keep the ownership keys for old looks, discounted purchases and mail.
export function isOutfitOnlyPart(part: LookPart): part is Exclude<LookPart,WardrobePart> {
  return !Object.prototype.hasOwnProperty.call(wardrobeSlots,part);
}
// A dress covers the saved separates. Only visible layers belong to the
// clothing card. Saving still validates the complete Look with missingPieces.
function clothingSlots(look: Look) {
  return look.dress ? ['dress','coat','shoes'] as const : wardrobeSlots.clothes;
}
export function wearClothes(look: Look, clothes: Look): Look {
  const next = { ...look };
  for (const slot of clothingSlots(clothes)) next[slot]=clothes[slot];
  return next;
}
export function wearingClothes(look: Look, clothes: Look): boolean {
  return clothingSlots(clothes).every(slot=>look[slot]===clothes[slot]);
}
export function ownsClothes(owned: string[], look: Look): boolean {
  return clothingSlots(look).every(slot=>!look[slot] || look[slot]==='00' || isDefaultId(look[slot]) ||
    owned.includes(slot+':'+look[slot]));
}

export const pairedHairIds: readonly string[] = [
  starIds.prince, starIds.singer, summerIds.berry, summerIds.spring,
  daisyId, sorbetId, summerIds.dragon, summerIds.kitty,
];
export const pairedHairPartKeys = (look: Look) => hairSlots.map(part => part + ':' + look[part]);
export const removable: LookPart[] = ['hat', 'glasses', 'face', 'dress', 'coat', 'back'];
// Base layers are intrinsic to the avatar. They are never purchased, recorded
// as collectibles, or counted toward the price of a set.
export const baseParts: readonly LookPart[] = ['frontHair', 'backHair', 'top', 'bottom', 'shoes'];
export const starterSets = {
  male: { label: '男', name: '青林探险家' },
  female: { label: '女', name: '橘花旅人' },
} as const;
export type Gender = keyof typeof starterSets;
export const isGender = (value: unknown): value is Gender => value === 'male' || value === 'female';

const dressSets = ['02', '04', '05', '06'];
const setGenders = new Map<string, Gender>([
  ['01','male'], ['03','male'],
  ...dressSets.map(id => [id,'female'] as const),
  ...fashion.map(set => [set.id,set.gender] as const),
]);

export function genderForSet(id: string): Gender | undefined {
  return setGenders.get(id);
}

// Render-only identifiers. Never feed these through outfits, pieces, trade or the guide.
export const defaultIds = {male:'90', female:'91'} as const;
export const isDefaultId = (id:string) => id===defaultIds.male || id===defaultIds.female;
const intrinsicSlots:readonly LookPart[]=[...baseParts,'faceType'];

export function genderForPart(part: LookPart, id: string): Gender | undefined {
  if (isDefaultId(id) && intrinsicSlots.includes(part)) return id===defaultIds.male?'male':'female';
  if (part === 'skin' || part === 'hairColor') return undefined;
  if (id === '00' && baseParts.includes(part)) return 'female';
  // The first two portraits predate the set ids and have the opposite numbering.
  if (part === 'faceType' && (id === '01' || id === '02')) return id === '01' ? 'female' : 'male';
  return genderForSet(id);
}

export function starterLook(gender: Gender | null = null): Look {
  const male = gender === 'male';
  const style = male ? '01' : '00';
  return {
    frontHair: style, backHair: style, hairColor: '01', faceType: male ? '02' : '01',
    skin: '01', hat: '', glasses: '', face: '',
    top: style, bottom: style, dress: '', coat: '', shoes: style, back: '',
    hideHat: false, hideBack: false,
  };
}

// Unlike a starter outfit these layers do not need ownership or a stock slot.
export function defaultLook(gender: Gender): Look {
  const id=defaultIds[gender];
  return {...starterLook(gender), frontHair:id, backHair:id, faceType:id, top:id, bottom:id, shoes:id};
}

export function unequipStyle(look:Look, gender:Gender, part:Exclude<WardrobePart,'suits'>): Look {
  const next={...look}, base=defaultLook(gender);
  for(const key of wardrobeSlots[part]) next[key]=base[key];
  if(part==='hat') next.hideHat=false;
  if(part==='back') next.hideBack=false;
  if(part==='glasses') delete next.hideGlasses;
  return next;
}

// Accounts predating character selection keep the gender of their visible garment.
function lookGender(look: Look, gender: Gender | null) {
  return gender ?? genderForPart('dress', look.dress) ?? genderForPart('top', look.top);
}

/** Check all slots, including hidden accessories and both layers beneath a dress. */
export function canWearLook(look: Look, gender: Gender | null): boolean {
  const wearer = lookGender(look, gender);
  return lookParts.every(part => {
    const required = genderForPart(part, look[part]);
    return !required || required === wearer;
  });
}

/** Repair old mixed outfits without changing ownership or unrelated settings. */
export function compatibleLook(look: Look, gender: Gender | null): Look {
  const wearer = lookGender(look, gender);
  const starter = starterLook(wearer);
  const next = { ...look };
  for (const part of lookParts) {
    const required = genderForPart(part, look[part]);
    if (!required || required === wearer) continue;
    next[part] = wearer && isDefaultId(look[part]) ? defaultIds[wearer] : starter[part];
    if (part === 'hat') next.hideHat = false;
    if (part === 'back') next.hideBack = false;
    if (part === 'glasses') delete next.hideGlasses;
  }
  return next;
}

const free: LookPart[] = ['hairColor', 'skin'];
const starters: LookPart[] = ['frontHair', 'backHair', 'faceType', 'top', 'bottom'];

const labels: Partial<Record<LookPart, string[]>> = {
  frontHair: ['碎刘海', '侧卷发', '斜刘海', '齐刘海', '空气刘海', '星弧刘海'],
  backHair: ['短发', '长卷发', '蓬松短发', '双马尾', '短卷发', '波浪长发'],
  hairColor: ['栗棕', '丁香紫', '蜂蜜金', '银白', '冰蓝', '深紫'],
  faceType: ['星眸', '朝阳', '凛风', '青柠', '猫咪', '晴空'],
  skin: ['乳白', '蜜桃', '浅杏', '小麦', '焦糖', '可可'],
  glasses: ['圆框', '半月', '护目镜', '心形', '雪镜', '星形'],
  face: ['小叶', '弯月', '闪电', '樱花', '雪花', '星星'],
  back: ['绿叶', '月轮', '羽翼', '蝴蝶结', '冰晶', '星环'],
};

export interface Piece {
  part: LookPart;
  id: string;
  key: string;
  name: string;
  price: number;
}

// 每个部件只登记一次。新手款和基础色免费，其余均分原搭配价格，余数按槽位顺序分配。
export const pieces: Piece[] = outfits.flatMap((set, index) => {
  const design = designs[set.id];
  const garments: LookPart[] = ['hat', 'top', 'bottom', 'shoes'];
  const available: LookPart[] = design ? [...garments] : lookParts.filter(part =>
    (part !== 'dress' || dressSets.includes(set.id)) && (!labels[part] || labels[part]![index]));
  if (design?.salon) available.unshift('frontHair','backHair','faceType');
  const paid = available.filter(part => !free.includes(part) && !(set.id === '02' && starters.includes(part)));
  return available.map(part => {
    const rank = paid.indexOf(part);
    const price = rank < 0 ? 0 : Math.floor(set.price / paid.length) + Number(rank < set.price % paid.length);
    const salonName = part==='frontHair' || part==='backHair' || part==='faceType' ? design?.salon?.[part] : undefined;
    const name = salonName ?? design?.names[garments.indexOf(part)] ?? labels[part]?.[index] ?? set.name.slice(0, 2) + lookLabels[part];
    return { part, id: set.id, key: part + ':' + set.id, name, price };
  });
});

export function ownedPieces(sets: string[]): string[] {
  return pieces.filter(piece => !piece.price || sets.includes(piece.id)).map(piece => piece.key);
}

export function setPrice(owned: string[], id: string): number {
  return pieces.reduce((price, piece) =>
    price + (piece.id === id && !owned.includes(piece.key) ? piece.price : 0), 0);
}

export function presetLook(id: string): Look {
  const gender = genderForSet(id);
  if (!gender) throw new Error('搭配编号无效');
  const starter = starterLook(gender);
  const design = designs[id];
  if (design) {
    const [frontHair, backHair, hairColor] = design.hair;
    return { ...starter, frontHair, backHair, hairColor, faceType:design.salon ? id : starter.faceType, hat:id, top:id, bottom:id, shoes:id };
  }
  const dress = dressSets.includes(id) ? id : '';
  return {
    ...starter, frontHair: id, backHair: id, hairColor: id,
    faceType: genderForPart('faceType',id) === gender ? id : starter.faceType,
    hat: id, top: dress ? starter.top : id, bottom: dress ? starter.bottom : id, dress, coat: id, shoes: id,
  };
}

export function changePart(look: Look, part: LookPart, id: string): Look {
  const next = { ...look, [part]: id };
  if (part === 'top' || part === 'bottom') next.dress = '';
  if (part === 'hat') next.hideHat = false;
  if (part === 'back') next.hideBack = false;
  if (part === 'glasses') delete next.hideGlasses;
  return next;
}

export function applyPreset(look: Look, id: string, locked: ReadonlySet<LookPart>): Look {
  const next = presetLook(id);
  if (!next.dress && !locked.size) return next;
  const current = compatibleLook(look, genderForSet(id)!);
  for (const part of locked) next[part] = current[part];
  // 连衣裙只遮挡分装，脱下后应恢复试穿前的上下装。
  if (next.dress) {
    next.top = current.top;
    next.bottom = current.bottom;
  }
  if (locked.has('hat')) next.hideHat = current.hideHat;
  if (locked.has('back')) next.hideBack = current.hideBack;
  if (locked.has('glasses') && current.hideGlasses) next.hideGlasses = true;
  return next;
}

export function sameLook(a: Look, b: Look): boolean {
  return a.hideHat === b.hideHat && a.hideBack === b.hideBack && !!a.hideGlasses === !!b.hideGlasses && lookParts.every(part => a[part] === b[part]);
}

/** 搭配标签只比对可见的衣装，另存的上下装继续按完整搭配校验。 */
export function wearsPreset(look: Look, id: string): boolean {
  return sameLook(look, applyPreset(look, id, new Set()));
}

/** 即使某件被连衣裙遮住或被手动隐藏，服务器也要校验所有权。 */
export function missingPieces(look: Look, owned: string[]): Piece[] {
  if (!look || typeof look !== 'object' || Array.isArray(look) ||
    Object.keys(look).length !== lookParts.length + 2 + Number('hideGlasses' in look) ||
    ('hideGlasses' in look && typeof look.hideGlasses !== 'boolean') || (look.hideGlasses && !look.glasses) ||
    typeof look.hideHat !== 'boolean' || typeof look.hideBack !== 'boolean' ||
    (look.hideHat && !look.hat) || (look.hideBack && !look.back)) throw new Error('搭配或显隐设置无效');
  const missing: Piece[] = [];
  for (const part of lookParts) {
    const id = look[part];
    if (id === '' && removable.includes(part)) continue;
    if (id === '00' && baseParts.includes(part)) continue;
    if (isDefaultId(id) && intrinsicSlots.includes(part)) continue;
    const item = pieces.find(piece => piece.part === part && piece.id === id);
    if (!item) throw new Error(lookLabels[part] + '款式无效');
    if (!owned.includes(item.key)) missing.push(item);
  }
  return missing;
}
