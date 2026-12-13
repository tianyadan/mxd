import { actionDelay, agilityScale, maxStamina, rating } from './combat';
import { equippedTraits, ornament, accessories, type Pack, type PackAction, newPack, packBonus, validatePack, editPack, awardFragments, victoryDrop } from './pack';
import { dungeons, type Difficulty, type Fighter } from './arena';
import {
  type Gender, isGender, type Look, type LookPart, type LookSlot, applyPreset, missingPieces, ownedPieces, pieces, presetLook, starterLook,
  sameLook, setPrice, wearsPreset,
} from './look';
import {
  type Attributes, type Currency, type ItemKind, type Wallet, catalog, currencies, limits,
  offhands, outfits, pets, rewards, weapons,
} from './progression-data';

export { catalog, currencies, extensions, limits, offhands, outfits, pets, weapons } from './progression-data';
export type { Currency, ItemKind, Wallet } from './progression-data';

export interface GearState {
  // 唯一键由类别、模板和原纹/异纹构成。图鉴只激活一次。
  alternate?: boolean;
  spare?: {level:number;tier:number};
  level: number;
  active: boolean;
}

export interface WeaponState extends GearState {
  tier: number;
}

export interface PetState {
  level: number;
  xp: number;
  stars: number;
  active: number;
}

type Clear = { stars: number; bestRounds: number; ticket?: boolean };
type Clears = Record<string, Clear>;

export interface Profile extends Wallet {
  version: number;
  pack: Pack;
  gender: Gender | null;
  name: string;
  level: number;
  xp: number;
  weapon: string;
  offhand: string;
  outfit: string;
  pet: string;
  weapons: Record<string, WeaponState>;
  offhands: Record<string, GearState>;
  outfits: string[];
  pets: Record<string, PetState>;
  shards: Record<string, number>;
  cleared: Clears;
  records: { normal: Clears; hard: Clears };
  wardrobe: string[];
  look: Look;
  looks: [Look, Look | null, Look | null];
  activeLook: LookSlot;
}

export type ProfileAction = PackAction
  | { type: 'chooseGender'; gender: Gender }
  | { type: 'buyPart'; part: LookPart; id: string }
  | { type: 'saveLook'; slot: LookSlot; look: Look }
  | { type: 'buy'; kind: ItemKind; id: string; activate?: boolean }
  | { type: 'activate' | 'equip'; kind: ItemKind; id: string }
  | { type: 'duplicate'|'swapGear'; kind:'weapon'|'offhand'; id:string }
  | { type: 'enhance'; kind?: 'weapon' | 'offhand'; id: string }
  | { type: 'advance' | 'star'; id: string };

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function integer(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
}

function item<T extends { id: string }>(items: T[], id: string): T {
  const entry = items.find(candidate => candidate.id === id);
  check(entry, '物品编号无效');
  return entry;
}

export function xpNeeded(level: number): number {
  return level >= limits.level ? 0 : 100 + 20 * (level - 1);
}

export function weaponForm(weapon: Pick<WeaponState, 'level' | 'tier'>): number {
  if (weapon.level === limits.enhance) return 3 + weapon.tier;
  if (weapon.level >= 9) return 2;
  return weapon.level >= 5 ? 1 : 0;
}

export function weaponDamage(id: string, level: number): number {
  return item(weapons, id).damage + level * 2;
}

export function offhandUses(level: number): number {
  return 1 + Math.floor(level / 5);
}

export function enhanceCost(level: number, kind: 'weapon' | 'offhand' = 'weapon') {
  const cap = kind === 'weapon' ? limits.enhance : limits.offhand;
  if (level >= cap) return { gold: 0, sand: 0 };
  return { gold: 100 * (level + 1), sand: 2 + level };
}

export function advanceCost(tier: number): number {
  return tier < limits.tier ? 10 * (tier + 1) : 0;
}

export function starCost(stars: number) {
  if (stars >= limits.stars) return { gold: 0, shards: 0 };
  return { gold: 100 * stars, shards: 5 * stars };
}

function starterWeapon(): WeaponState {
  return { level: 0, tier: 0, active: false };
}

function starterPet(): PetState {
  return { level: 1, xp: 0, stars: 1, active: 0 };
}

const profileVersion = 6;
const currencyIds = Object.keys(currencies) as Currency[];
const openingWallet = Object.fromEntries(currencyIds.map(key => [key, currencies[key].initial])) as Wallet;

export function walletSnapshot(profile: Profile): Wallet {
  return Object.fromEntries(currencyIds.map(key => [key, profile[key]])) as Wallet;
}

function wardrobeState(id: string | null, sets: string[], gender: Gender | null = null): Pick<Profile, 'look' | 'looks' | 'activeLook' | 'wardrobe' | 'records'> {
  const look = id === null ? starterLook(gender) : presetLook(id);
  return { look, looks: [{ ...look }, null, null], activeLook: 0, wardrobe: ownedPieces(sets), records: { normal: {}, hard: {} } };
}

export function newProfile(name: string, gender: Gender | null = null): Profile {
  check(gender === null || isGender(gender), '角色性别无效');
  check(typeof name === 'string' && name.trim() && [...name.trim()].length <= 12, '昵称需要 1–12 个字符');
  const sets = outfits.filter(entry => !entry.price).map(entry => entry.id);
  // 试玩初始物资足够体验一把主手从原形到进阶三。读档不会再发放。
  return {
    version: profileVersion, pack: newPack(), gender, name: name.trim(), level: 1, xp: 0,
    ...openingWallet,
    weapon: '01', offhand: '', outfit: '01', pet: '',
    weapons: Object.fromEntries(weapons.filter(entry => !entry.price).map(entry => [entry.id, starterWeapon()])),
    offhands: {}, outfits: sets, ...wardrobeState(null, sets, gender),
    pets: {}, shards: Object.fromEntries(pets.map(entry => [entry.id, 10])), cleared: {},
  };
}

function hasItem(profile: Profile, kind: ItemKind, id: string): boolean {
  switch (kind) {
    case 'weapon': return !!profile.weapons[id];
    case 'offhand': return !!profile.offhands[id];
    case 'pet': return !!profile.pets[id];
    case 'outfit': return profile.outfits.includes(id);
  }
}

function validateProgress(profile: Profile): void {
  const error = '玩家存档数据损坏';
  validatePack(profile.pack);
  check(profile.gender === null || isGender(profile.gender), error);
  check(integer(profile.level, 1, limits.level) && integer(profile.xp, 0, Math.max(0, xpNeeded(profile.level) - 1)), error);
  check(currencyIds.every(key => integer(profile[key])), error);
  check(record(profile.weapons) && record(profile.pets) && record(profile.offhands)
    && record(profile.shards) && record(profile.cleared), error);
  for (const [id, gear] of Object.entries(profile.weapons)) {
    item(weapons, id);
    check(record(gear) && integer(gear.level, 0, limits.enhance) && typeof gear.active === 'boolean', error);
    check(integer(gear.tier, 0, limits.tier) && (!gear.tier || gear.level === limits.enhance), error);
  }
  for (const [id, gear] of Object.entries(profile.offhands)) {
    item(offhands, id);
    check(record(gear) && integer(gear.level, 0, limits.offhand) && typeof gear.active === 'boolean', error);
  }
  for(const kind of ['weapon','offhand'] as const) {
    for(const gear of Object.values(kind==='weapon'?profile.weapons:profile.offhands)) {
      if(gear.spare===undefined) check(gear.alternate===undefined,error);
      else {
        const extra=gear.spare;
        check(typeof gear.alternate==='boolean' && record(extra) &&
          integer(extra.level,0,kind==='weapon'?limits.enhance:limits.offhand) &&
          integer(extra.tier,0,kind==='weapon'?limits.tier:0) && (!extra.tier || extra.level===limits.enhance),error);
      }
    }
  }
  for (const [id, pet] of Object.entries(profile.pets)) {
    item(pets, id);
    check(record(pet) && integer(pet.level, 1, limits.petLevel)
      && integer(pet.xp, 0, pet.level === limits.petLevel ? 0 : limits.petXp - 1)
      && integer(pet.stars, 1, limits.stars) && integer(pet.active, 0, pet.stars), error);
  }
  for (const [id, count] of Object.entries(profile.shards)) {
    item(pets, id);
    check(integer(count), error);
  }
  check(Array.isArray(profile.outfits) && new Set(profile.outfits).size === profile.outfits.length, error);
  for (const id of profile.outfits) item(outfits, id);
  for (const kind of ['weapon', 'offhand', 'pet', 'outfit'] as const) {
    const id = profile[kind];
    if (id === '' && (kind === 'offhand' || kind === 'pet')) continue;
    item(catalog[kind], id);
    check(hasItem(profile, kind, id), '存档中的出战物品未持有');
  }
  check(Array.isArray(profile.wardrobe) && new Set(profile.wardrobe).size === profile.wardrobe.length &&
    profile.wardrobe.every(key => pieces.some(piece => piece.key === key)) &&
    ownedPieces(profile.outfits).every(key => profile.wardrobe.includes(key)), error);
  check(outfits.every(set => profile.outfits.includes(set.id) === (setPrice(profile.wardrobe, set.id) === 0)), error);
  check(Array.isArray(profile.looks) && profile.looks.length === 3 && profile.looks[0] &&
    integer(profile.activeLook, 0, 2), error);
  for (const look of profile.looks) {
    if (look !== null) check(!missingPieces(look, profile.wardrobe).length, error);
  }
  const current = profile.looks[profile.activeLook];
  check(current && !missingPieces(profile.look, profile.wardrobe).length && sameLook(current, profile.look), error);
  check(record(profile.records) && record(profile.records.normal) && record(profile.records.hard), error);
  for (const table of [profile.cleared, profile.records.normal, profile.records.hard]) {
    for (const [id, clear] of Object.entries(table)) {
      check(record(clear) && integer(clear.stars, 1, 3) && integer(clear.bestRounds, 1), error);
      check(clear.ticket === undefined || (table === profile.records.hard && id === 'mushroom-crossing' && clear.ticket === true), error);
      if (table !== profile.cleared) check(profile.cleared[id], error);
      if (table === profile.records.hard) check(profile.records.normal[id], error);
    }
  }
}

// 仅给旧格式补上后续新增字段。已有的余额、强化和图鉴标记必须通过同一套校验。
function upgradeItems<T extends object>(value: unknown, defaults: T): Record<string, T> {
  check(record(value), '玩家物品存档损坏');
  const entries = Object.entries(value).map(([id, saved]) => {
    check(record(saved), '玩家物品存档损坏');
    return [id, { ...defaults, ...saved }] as const;
  });
  return Object.fromEntries(entries);
}

// v3 only charged for eye shapes. Preserve their ownership, prices and ordering.
// All three slots and the current outfit must use the same conversion.
function mergeFace(value: unknown): Look {
  check(record(value), '旧搭配数据损坏');
  const { eyes, eyeColor, brows, mouth, ...rest } = value;
  check(!('faceType' in rest) && typeof eyes === 'string' &&
    typeof eyeColor === 'string' && /^0[1-6]$/.test(eyeColor) &&
    typeof brows === 'string' && /^0[1-3]$/.test(brows) &&
    typeof mouth === 'string' && /^0[1-3]$/.test(mouth), '旧脸型数据损坏');
  return { ...rest, faceType: eyes } as Look;
}

function upgradeWardrobe(value: unknown): string[] {
  check(Array.isArray(value) && value.every(k => typeof k === 'string') &&
    new Set(value).size === value.length, '旧衣橱数据损坏');
  return value.filter(key => !/^(eyeColor:0[1-6]|(?:brows|mouth):0[1-3])$/.test(key))
    .map(key => key.replace(/^eyes:/, 'faceType:'));
}

/** 仅升级服务端读取的 JSON。旧单机档的附加字段留存，禁止把读取失败当作新建角色。 */
export function upgradeProfile(value: unknown): Profile {
  check(record(value), '玩家存档无法读取');
  check(value.version === undefined || integer(value.version, 1, profileVersion), '不支持的玩家存档版本');
  const legacy = value.version === 1 && value.name === undefined;
  if (legacy) check(integer(value.pollen) && record(value.cleared), '旧存档缺少进度');
  const name = legacy ? '苔苔' : value.name;
  check(typeof name === 'string', '玩家存档缺少昵称');
  const defaults = newProfile(name);
  if (typeof value.version === 'number' && value.version >= 2) {
    const added = Object.keys(wardrobeState('01', ['01']));
    check(Object.keys(defaults).every(key => value[key] !== undefined ||
      (Number(value.version) < 5 && key === 'pack') ||
      ((value.version === 2 || value.version === 3) && key === 'gender') || (value.version === 2 && added.includes(key))), '玩家存档不完整，请恢复备份');
  }
  const profile = { ...defaults, ...value, name: defaults.name, version: profileVersion } as Profile;
  if (value.version === undefined || value.version === 1) {
    profile.weapons = upgradeItems(profile.weapons, starterWeapon());
    profile.offhands = upgradeItems(profile.offhands, { level: 0, active: false });
    profile.pets = upgradeItems(profile.pets, starterPet());
  }
  if (legacy && record(value.loadout)) {
    const old = value.loadout;
    if (old.weapon === 'sun-bomber') profile.weapon = '02';
    if (old.weapon === 'moon-launcher') profile.weapon = '03';
    if (old.clothes === 'moon-mage') profile.outfit = '02';
    if (old.clothes === 'sky-captain') profile.outfit = '03';
    profile.outfits = ['01', '02', '03'];
  }
  if (value.version === 3) {
    check(Array.isArray(value.looks) && value.looks.length === 3, '旧搭配方案损坏');
    profile.wardrobe = upgradeWardrobe(value.wardrobe);
    profile.look = mergeFace(value.look);
    profile.looks = value.looks.map(look => look === null ? null : mergeFace(look)) as Profile['looks'];
  } else if (value.version === undefined || value.version === 1 || value.version === 2) {
    check(Array.isArray(profile.outfits), '玩家衣橱存档损坏，请恢复备份');
    Object.assign(profile, wardrobeState(profile.outfit, profile.outfits));
  }
  if (value.version !== profileVersion) {
    const b=profile.pack;
    check(b && Array.isArray(b.owned) && b.owned.every(id=>accessories.some(a=>a.id===id)), '旧背包数据无效');
    profile.pack={ ...b, instances:Object.fromEntries(b.owned.map(id=>[id,ornament(id)])) };
  }
  validateProgress(profile);
  return profile;
}

function addAttributes(total: Attributes, bonus: Partial<Attributes>, scale = 1): void {
  for (const key of Object.keys(bonus) as (keyof Attributes)[]) {
    total[key] += bonus[key]! * scale;
  }
}

export function petStats(id: string, pet: Pick<PetState, 'level' | 'stars'>) {
  const species = item(pets, id);
  const total = { ...species.base };
  for (const key of Object.keys(total) as (keyof typeof total)[]) {
    total[key] += Math.floor((pet.level - 1) * species.growth[key] * (9 + pet.stars) / 10);
  }
  return total;
}

export function stats(profile: Profile) {
  const levels = profile.level - 1;
  const attributes: Attributes = {
    hp: 160 + levels * 8, attack: 2 * levels, defense: levels, agility: 0, luck: 0,
    damage: weaponDamage(profile.weapon, profile.weapons[profile.weapon]!.level),
  };
  addAttributes(attributes, packBonus(profile.pack));
  for (const weapon of weapons) {
    if (profile.weapons[weapon.id]?.active) addAttributes(attributes, weapon.attributes);
  }
  for (const offhand of offhands) {
    if (profile.offhands[offhand.id]?.active) addAttributes(attributes, offhand.attributes);
  }
  for (const species of pets) {
    const pet = profile.pets[species.id];
    if (!pet) continue;
    addAttributes(attributes, species.attributes, pet.active);
    if (species.id !== profile.pet) continue;
    const total = petStats(species.id, pet);
    for (const key of Object.keys(total) as (keyof typeof total)[]) {
      attributes[key] += Math.floor(total[key] / 5);
    }
  }
  const {damage,attack}=attributes;
  const uses=profile.offhand ? offhandUses(profile.offhands[profile.offhand]!.level) : 0;
  const sheet={...attributes,agility:attributes.agility*agilityScale,...equippedTraits(profile),uses,
    shot:Math.round(damage*(100+attack)/100)};
  return {...sheet,maxStamina:maxStamina(sheet.agility),delay:actionDelay(sheet),power:rating(sheet)};
}

export function fighter(profile: Profile, id: string): Fighter {
  const { name, weapon, pet, outfit, offhand } = profile;
  const { shot, power, delay, ...sheet } = stats(profile);
  const equipped = profile.weapons[weapon]!;
  return {
    display: {
      level: profile.level, xp: profile.xp, power, petLevel: profile.pets[pet]?.level ?? 0,
      studies: { ...profile.pack.studies },
      worn: Object.fromEntries(Object.entries(profile.pack.worn).map(([slot,uid]) =>
        [slot,profile.pack.instances[uid]!.template])),
    },
    id, name, weapon, pet, outfit, look: { ...profile.look }, offhand, ...sheet, damage: shot,
    form: weaponForm(equipped), weaponLevel: equipped.level,
    petStars: profile.pets[pet]?.stars ?? 0,
  };
}

function pay(profile: Profile, currency: Currency, amount: number): void {
  check(currencyIds.includes(currency) && integer(amount), '商品价格配置无效');
  check(profile[currency] >= amount, currencies[currency].name + '不足');
  profile[currency] -= amount;
}

function purchase(profile: Profile, kind: ItemKind, id: string, activate: boolean): void {
  const product = item(catalog[kind], id);
  check(!hasItem(profile, kind, id), '已经拥有该物品');
  check(!activate || kind !== 'outfit', '装扮无需激活');
  const fee = activate && kind !== 'outfit' ? item(catalog[kind], id).activation : 0;
  check(integer(product.price) && integer(fee), '商品价格配置无效');
  const price = kind === 'outfit' ? setPrice(profile.wardrobe, id) : product.price;
  pay(profile, product.currency, price + fee);
  if (kind === 'outfit') {
    profile.outfits.push(id);
    profile.wardrobe = [...new Set([...profile.wardrobe, ...ownedPieces([id])])];
  }
  if (kind === 'weapon') profile.weapons[id] = { ...starterWeapon(), active: activate };
  if (kind === 'offhand') profile.offhands[id] = { level: 0, active: activate };
  if (kind === 'pet') profile.pets[id] = { ...starterPet(), active: activate ? 1 : 0 };
}

function activateEntry(profile: Profile, kind: ItemKind, id: string): void {
  check(kind !== 'outfit', '装扮无需激活');
  check(hasItem(profile, kind, id), '请先获取该物品');
  const { currency, activation } = item(catalog[kind], id);
  if (kind === 'pet') {
    const pet = profile.pets[id]!;
    check(pet.active < pet.stars, '当前星级已激活');
    pay(profile, currency, activation);
    pet.active = pet.stars;
  } else {
    const gear = kind === 'weapon' ? profile.weapons[id]! : profile.offhands[id]!;
    check(!gear.active, '图鉴已激活');
    pay(profile, currency, activation);
    gear.active = true;
  }
}

/** 每个动作先校验全部条件，再同步修改余额、所有权与实例。价格只读服务端目录。 */
export function editProfile(profile: Profile, action: ProfileAction): void {
  check(record(action), '物品操作无效');
  if (action.type === 'chooseGender') {
    check(profile.gender === null, '已设置角色性别');
    check(Object.keys(action).length === 2 && isGender(action.gender), '角色性别无效');
    profile.gender = action.gender;
    return;
  }
  if (action.type === 'saveLook') {
    check(Object.keys(action).every(key => ['type', 'slot', 'look'].includes(key)) &&
      integer(action.slot, 0, 2), '搭配方案无效');
    check(!missingPieces(action.look, profile.wardrobe).length, '请先购买未拥有的部件');
    profile.look = { ...action.look };
    profile.looks[action.slot] = { ...action.look };
    profile.activeLook = action.slot;
    // 旧版界面仍可用完整套装作为头像回退，散件不伪造整套所有权。
    const matching = profile.outfits.find(id => wearsPreset(action.look, id));
    if (matching) profile.outfit = matching;
    return;
  }
  check(typeof action.id === 'string', '物品操作无效');
  if (action.type === 'wear' || action.type === 'bubble' || action.type === 'study' ||
    action.type === 'temper' || action.type === 'craft' || action.type === 'use') return editPack(profile, action);
  if (action.type === 'buyPart') {
    check(Object.keys(action).every(key => ['type', 'part', 'id'].includes(key)), '单件购买参数无效');
    const piece = pieces.find(entry => entry.part === action.part && entry.id === action.id);
    check(piece, '部件不存在');
    check(!profile.wardrobe.includes(piece.key), '已经拥有该部件');
    pay(profile, 'pollen', piece.price);
    profile.wardrobe.push(piece.key);
    if (!setPrice(profile.wardrobe, piece.id)) profile.outfits.push(piece.id);
    return;
  }
  const keys = ['type', 'id'];
  if (action.type === 'buy') keys.push('activate');
  if (action.type !== 'star' && action.type !== 'advance') keys.push('kind');
  check(Object.keys(action).every(key => keys.includes(key)), '物品操作参数无效');
  const { id } = action;
  switch (action.type) {
    case 'equip':
    case 'buy':
    case 'activate': {
      const { kind } = action;
      check(typeof kind === 'string' && Object.prototype.hasOwnProperty.call(catalog, kind), '无效物品分类');
      if (action.type === 'equip' && id === '' && (kind === 'pet' || kind === 'offhand')) {
        profile[kind] = '';
        return;
      }
      item(catalog[kind], id);
      if (action.type === 'buy') {
        check(action.activate === undefined || typeof action.activate === 'boolean', '购买选项无效');
        return purchase(profile, kind, id, action.activate === true);
      }
      if (action.type === 'activate') return activateEntry(profile, kind, id);
      check(hasItem(profile, kind, id), '请先获取该物品');
      profile[kind] = id;
      if (kind === 'outfit') {
        profile.look = applyPreset(profile.look, id, new Set());
        profile.looks[profile.activeLook] = { ...profile.look };
      }
      return;
    }
    case 'duplicate':
    case 'swapGear': {
      const kind=action.kind;
      check(kind==='weapon'||kind==='offhand','装备类型无效');
      item(catalog[kind],id);
      const state=kind==='weapon'?profile.weapons[id]:profile.offhands[id];
      check(state,'未获得该装备');
      if(action.type==='duplicate') {
        check(!state.spare && profile.pack.fragments.metal>=10,'已合成或武器碎片不足');
        profile.pack.fragments.metal-=10;
        state.spare={level:0,tier:0};
        state.alternate=false;
        return;
      }
      const spare=state.spare;
      check(spare,'尚未获得第二件装备');
      state.spare={level:state.level,tier:kind==='weapon'?profile.weapons[id]!.tier:0};
      state.alternate=!state.alternate;
      state.level=spare.level;
      if(kind==='weapon') profile.weapons[id]!.tier=spare.tier;
      profile[kind]=id;
      return;
    }
    case 'enhance': {
      const kind = action.kind === undefined ? 'weapon' : action.kind;
      check(kind === 'weapon' || kind === 'offhand', '该类型不可强化');
      item(catalog[kind], id);
      const gear = kind === 'weapon' ? profile.weapons[id] : profile.offhands[id];
      check(gear, '请先获取该装备');
      const cost = enhanceCost(gear.level, kind);
      check(cost.gold > 0, '强化已满级');
      check(profile.gold >= cost.gold, '金币不足');
      check(profile.sand >= cost.sand, '强化石不足');
      profile.gold -= cost.gold;
      profile.sand -= cost.sand;
      gear.level++;
      return;
    }
    case 'advance': {
      item(weapons, id);
      const weapon = profile.weapons[id];
      check(weapon && weapon.level === limits.enhance, '主武器需先强化至 +12');
      const cost = advanceCost(weapon.tier);
      check(cost > 0, '已满阶');
      check(profile.stones >= cost, '进阶石还差 ' + (cost - profile.stones) + ' 颗');
      profile.stones -= cost;
      weapon.tier++;
      return;
    }
    case 'star': {
      item(pets, id);
      const pet = profile.pets[id];
      check(pet, '请先获得该伙伴');
      const cost = starCost(pet.stars);
      check(cost.gold > 0, '已达到最高星级');
      check(profile.gold >= cost.gold, '金币不足');
      const held = profile.shards[id] ?? 0;
      check(held >= cost.shards, '伙伴碎片不足');
      profile.gold -= cost.gold;
      profile.shards[id] = held - cost.shards;
      pet.stars++;
      return;
    }
    default: throw new Error('不支持的角色操作');
  }
}

export function clearRecord(profile: Profile, dungeonId: string, difficulty: Difficulty = 'easy'): Clear | undefined {
  return (difficulty === 'easy' ? profile.cleared : profile.records[difficulty])[dungeonId];
}

export function canEnter(profile: Profile, dungeonId: string, difficulty: Difficulty = 'easy'): boolean {
  const dungeon = dungeons.find(entry => entry.id === dungeonId);
  if (!dungeon) return false;
  if (difficulty === 'normal') return !!profile.cleared[dungeonId];
  if (difficulty === 'hard') return !!profile.records.normal[dungeonId];
  return difficulty === 'easy' && dungeon.requires.every(id => !!profile.cleared[id]);
}

/** 每次调用对应一次已核实的整本胜利。战局去重与个人回执由服务端事务负责。 */
export function grantVictory(profile: Profile, dungeonId: string, rounds: number, stars: number,
  difficulty: Difficulty = 'easy', ticket = false): string {
  const dungeon = dungeons.find(entry => entry.id === dungeonId);
  check(dungeon, '副本编号无效');
  check(canEnter(profile, dungeonId, difficulty), '前置副本或上一难度尚未通关');
  check(integer(rounds, 1) && integer(stars, 1, 3), '结算成绩无效');
  const previous = clearRecord(profile, dungeonId, difficulty);
  const first = !previous;
  // 普通、困难首通以该档成绩点亮纪念章，资源只给常规重玩份额。
  const opening = first && difficulty === 'easy';
  const gold = opening ? 120 : 60;
  const sand = opening ? 2 : 1;
  const xp = opening ? 100 : 40;
  const pollen = opening ? dungeon.pollen : 0;
  const extra = rewards[dungeon.id];
  const score: Clear = {
    stars: Math.max(stars, previous?.stars ?? 0),
    bestRounds: Math.min(rounds, previous?.bestRounds ?? rounds),
  };
  if (difficulty === 'hard' && dungeonId === 'mushroom-crossing' && (previous?.ticket || ticket)) score.ticket = true;
  const next: Profile = {
    ...profile, pack: { ...profile.pack, fragments: { ...profile.pack.fragments } },
    gold: profile.gold + gold, sand: profile.sand + sand, xp: profile.xp + xp,
    pollen: profile.pollen + pollen, stones: profile.stones + (extra?.stones ?? 0),
    shards: { ...profile.shards }, pets: { ...profile.pets }, offhands: { ...profile.offhands },
  };
  if (difficulty === 'easy') next.cleared = { ...profile.cleared, [dungeonId]: score };
  else next.records = { ...profile.records, [difficulty]: { ...profile.records[difficulty], [dungeonId]: score } };
  awardFragments(next.pack, victoryDrop);
  const summary = [first ? '首通' : '再胜', '金币 +' + gold, '强化石 +' + sand, '武器碎片 +2、项链碎片 +1、强化石碎片 +2、星辉碎片 +1'];
  if (first && difficulty !== 'easy') summary.push(dungeon.name + (difficulty === 'normal' ? '银章' : '金章'));
  if (score.ticket && !previous?.ticket) summary.push('夜班车票章');
  if (pollen) summary.push('花粉 +' + pollen);
  if (extra?.stones) summary.push('进阶石 +' + extra.stones);
  while (next.level < limits.level && next.xp >= xpNeeded(next.level)) {
    next.xp -= xpNeeded(next.level);
    next.level++;
  }
  if (next.level === limits.level) next.xp = 0;
  if (profile.level < limits.level) summary.push('经验 +' + xp);
  if (next.level > profile.level) summary.push('升至 ' + next.level + ' 级');

  const companion = profile.pets[profile.pet];
  if (companion && companion.level < limits.petLevel) {
    const xpTotal = companion.xp + 25;
    const level = companion.level + Math.floor(xpTotal / limits.petXp);
    next.pets[profile.pet] = { ...companion, level, xp: level === limits.petLevel ? 0 : xpTotal % limits.petXp };
    summary.push('伙伴经验 +25');
  }
  const fragments = { ...extra?.shards };
  if (opening && extra?.pet) {
    const id = extra.pet;
    if (next.pets[id]) fragments[id] = (fragments[id] ?? 0) + 10;
    else {
      next.pets[id] = starterPet();
      summary.push('获得' + item(pets, id).name);
    }
  }
  for (const [id, amount] of Object.entries(fragments)) {
    next.shards[id] = (next.shards[id] ?? 0) + amount;
    summary.push(item(pets, id).name + '碎片 +' + amount);
  }
  if (opening && extra?.offhand && !next.offhands[extra.offhand]) {
    next.offhands[extra.offhand] = { level: 0, active: false };
    summary.push('获得' + item(offhands, extra.offhand).name);
  }
  validateProgress(next);
  Object.assign(profile, next);
  return summary.join(' · ');
}
