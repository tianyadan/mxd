import { validVip, vipInfo, vipThresholds, maxVipLevel, type VipState } from './vip';
import { suits, visibleLook, type Suit } from './suits';
import type { PetAction } from './pets';
import { petClothes, petGear, petXpNeeded, validPetBase, type PetBase, type PetGear } from './pet-growth';
import { cardStats, cardUnlock, equippedCards, validateCards, type Cards, type CardAction } from './cards';
import { armorGear, armorId, fashionGlow, fashionStats, isArmorPart, type ArmorGear, type ArmorPart,
  smithStats, smithGilded, smithPowers, validateSmith, type Smith, type SmithAction } from './smith';
import { trainingBonus, trainingLevels, trainingStats, validateTraining, type Training, type TrainingAction } from './training';
import { firstBoard, orbStats, orbReward, validateOrbs, orbUnlock, equippedOrbs, type OrbBoard, type OrbAction } from './orbs';
import { newTrade, validateSupplies, validTune, type Tune, type WeaponTemplate, type MarketAction, type TradeState } from './market';
import { normalizeCraterStars } from './duel-shapes';
import { awardXp, xpNeeded, clearXp, rescaleXp } from './experience';
import { enhanceCost, enhancePlan, rollAdvance, setInvestment, validInvestment, type Investment } from './weapon-growth';
import { dungeonModes, isTactic, requiredLevel, skillLoadout, type Tactic } from './arena-data';
import { tacticInfo, tacticMaxLevel, type TacticId, type TacticLevels } from './tactics';
export { xpNeeded } from './experience';
import { actionDelay, agilityScale, maxStamina, rating } from './combat';
import { equippedTraits, ornament, accessories, type Pack, type PackAction, newPack, packBonus, validatePack, editPack } from './pack';
import { dungeons, type Difficulty, type Fighter } from './arena';
import { isMapleSet, isDeerRaiment } from './fashion';
import { isOutfitOnlyPart,
  type Gender, isGender, canWearLook, compatibleLook, type Look, type LookPart, type LookSlot, applyPreset, missingPieces, ownedPieces, pieces, presetLook, starterLook, defaultLook,
  setPrice, wearsPreset,
} from './look';
import {
  type Attributes, type Currency, type ItemKind, type Wallet, catalog, currencies, limits,
  offhands, outfits, pets, weapons,
} from './progression-data';

export { catalog, currencies, extensions, limits, offhands, outfits, pets, weapons } from './progression-data';
export type { Currency, ItemKind, Wallet } from './progression-data';

export interface GearState extends Investment {
  // 唯一键由类别、模板和原纹/异纹构成。图鉴只激活一次。
  bound?:boolean;
  custom?:Tune;
  alternate?: boolean;
  spare?: Investment & {level:number;tier:number;bound?:boolean;custom?:Tune};
  level: number;
  active: boolean;
}

export interface WeaponState extends GearState {
  tier: number;
}

export interface PetState {
  clothes?:string; // Single-item legacy saves.
  gear?:PetGear;
  base?:PetBase;
  pendingBase?:PetBase;
  level: number;
  xp: number;
  stars: number;
  active: number;
}

type Clear = { stars: number; bestRounds: number; ticket?: boolean };
type Clears = Record<string, Clear>;

export { maxVipLevel };
export interface Profile extends Wallet {
  skills?:Tactic[];
  tacticLevels?:TacticLevels;
  vip?: VipState;
  vipLevel?: number; // Legacy manual ranks are imported without granting active time.
  suit?: Suit;
  version: number;
  pack: Pack;
  trade: TradeState;
  orbs?: OrbBoard;
  training?: Training;
  cards?: Cards;
  smith?: Smith;
  armorGear?: Partial<Record<ArmorPart,ArmorGear>>;
  // Filled by the store from the current, versioned template catalog. Never persisted.
  tuning?:Record<string,WeaponTemplate>;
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
  petClothes?:string[];
  shards: Record<string, number>;
  cleared: Clears;
  records: { normal: Clears; hard: Clears };
  wardrobe: string[];
  look: Look;
  looks: [Look, Look | null, Look | null];
  activeLook: LookSlot;
  savedSuits?: Partial<Record<LookSlot,Suit>>;
}

export type ProfileAction = PetAction | PackAction | MarketAction | OrbAction | TrainingAction | CardAction | SmithAction
  | { type: 'vipActivate'; key?:string } | { type: 'vipClaim' }
  | { type: 'equipTactics'; skills:Tactic[] }
  | { type: 'upgradeTactic'; id:TacticId }
  | { type: 'drinkXp'; bound?:boolean }
  | { type: 'chooseGender'; gender: Gender }
  | { type: 'buyPart'; part: LookPart; id: string }
  | ({ type: 'suit' } & Suit)
  | { type: 'wearLook'; look: Look }
  | { type: 'switchLook'; slot: LookSlot }
  | { type: 'saveLook'; slot: LookSlot; look: Look }
  | { type: 'buy'; kind: ItemKind; id: string; activate?: boolean }
  | { type: 'activate' | 'equip'; kind: ItemKind; id: string }
  | { type: 'duplicate'|'swapGear'; kind:'weapon'|'offhand'; id:string }
  | { type: 'enhance'; kind?: 'weapon' | 'offhand' | ArmorPart; id: string; count?: number }
  | { type: 'advance'; kind?: ArmorPart; id: string; count?: number }
  | { type: 'star'; id: string };

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function integer(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
}

function item<T extends { id: string }[]>(items: T, id: string): T[number] {
  const entry = items.find(candidate => candidate.id === id);
  check(entry, '物品编号无效');
  return entry;
}

export function weaponForm(weapon: Pick<WeaponState, 'level' | 'tier'>): number {
  if (weapon.level === limits.enhance) return 3 + weapon.tier;
  if (weapon.level >= 9) return 2;
  return weapon.level >= 5 ? 1 : 0;
}

// Apply the same compound curve to every quality. Round once at the end.
export function weaponDamage(id: string, level: number, tier = 0, tune?:Tune): number {
  return Math.round((tune?.damage ?? item(weapons, id).damage) * 3.14 ** (level / limits.enhance) * (1 + .06 * tier));
}
export function weaponStats(id: string, level: number, tier = 0, tune?:Tune) {
  const [attack, defense, agility, luck] = (tune?.base ?? item(weapons,id).base).map(
    value => Math.round(value * (1 + level * .045 + tier * .12))) as [number,number,number,number];
  return { attack, defense, agility, luck, damage:weaponDamage(id, level, tier, tune) };
}

export function offhandUses(level: number): number {
  return 1 + Math.floor(level / 5);
}

export { enhanceCost };
export { advanceCost } from './weapon-growth';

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

const profileVersion = 9;
const currencyIds = Object.keys(currencies) as Currency[];
const openingWallet = Object.fromEntries(currencyIds.map(key => [key, currencies[key].initial])) as Wallet;

export function walletSnapshot(profile: Profile): Wallet {
  return Object.fromEntries(currencyIds.map(key => [key, profile[key]])) as Wallet;
}

function wardrobeState(id: string | null, sets: string[], gender: Gender | null = null): Pick<Profile, 'look' | 'looks' | 'activeLook' | 'wardrobe' | 'records'> {
  const look = id !== null ? presetLook(id) : gender ? defaultLook(gender) : starterLook();
  return { look, looks: [{ ...look }, null, null], activeLook: 0, wardrobe: ownedPieces(sets), records: { normal: {}, hard: {} } };
}

// Public role names are independent of private login accounts.
export function nicknameOf(raw:unknown):string {
  const name=typeof raw==='string' ? raw.trim().normalize('NFKC') : '';
  if(!/^[\p{Script=Han}A-Za-z0-9_-]{1,12}$/u.test(name)) throw Error('昵称需为 1–12 个汉字、英文字母、数字、下划线或短横线');
  return name;
}

export function newProfile(name: string, gender: Gender | null = null): Profile {
  const p = baseProfile(name,gender);
  p.weapon = '16';
  p.weapons[p.weapon] = { ...starterWeapon(), bound:true };
  return p;
}

// Existing archives predate the fan. Reading or migrating one must never
// grant registration rewards or change the weapon that was equipped.
function baseProfile(name: string, gender: Gender | null): Profile {
  check(gender === null || isGender(gender), '角色性别无效');
  check(typeof name === 'string' && name.trim() && [...name.trim()].length <= 12, '昵称需要 1–12 个字符');
  const sets = outfits.filter(entry => !entry.price).map(entry => entry.id);
  return {
    version: profileVersion, pack:{...newPack(),gift:0}, trade:newTrade(), gender, name: name.trim(), level: 1, xp: 0,
    ...openingWallet,
    weapon: '01', offhand: '', outfit: '01', pet: '',
    weapons:{'01':{...starterWeapon(),bound:true}},
    offhands: {}, outfits: sets, ...wardrobeState(null, sets, gender),
    pets: {}, shards:{}, cleared: {},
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

function validSuit(s:unknown):s is Suit {
  return record(s) && Object.keys(s).every(k=>['id','hidden','hideHat','hideGlasses'].includes(k)) &&
    typeof s.hidden==='boolean' && (!('hideHat' in s) || typeof s.hideHat==='boolean') &&
    (!('hideGlasses' in s) || typeof s.hideGlasses==='boolean') && suits.some(item=>item.id===s.id);
}

function validateProgress(profile: Profile): void {
  const error = '玩家存档数据损坏';
  if(profile.skills!==undefined) profile.skills=skillLoadout(profile.skills);
  if(profile.tacticLevels!==undefined) check(record(profile.tacticLevels) &&
    Object.entries(profile.tacticLevels).every(([id,level])=>isTactic(id) && integer(level,1,tacticMaxLevel)),error);
  if(profile.suit!==undefined) check(profile.gender && validSuit(profile.suit),error);
  if(profile.vipLevel!==undefined) {
    check(integer(profile.vipLevel,0,99),error);
    if(profile.vipLevel && !profile.vip) profile.vip={
      until:0,xp:vipThresholds[Math.min(profile.vipLevel,maxVipLevel)-1]!,day:0,pvp:0,pve:0,bossPasses:0,draws:0,
    };
    delete profile.vipLevel;
  }
  if(profile.vip!==undefined) check(validVip(profile.vip),error);
  validatePack(profile.pack);
  if (profile.training!==undefined) validateTraining(profile.training,profile.level);
  if (profile.orbs!==undefined) validateOrbs(profile.orbs);
  if (profile.cards!==undefined) {
    check(profile.level>=cardUnlock,'未到卡牌开放等级');
    validateCards(profile.cards);
  }
  if (profile.smith!==undefined) validateSmith(profile.smith);
  if (profile.armorGear!==undefined) {
    check(record(profile.armorGear),error);
    for(const [part,gear] of Object.entries(profile.armorGear)) {
      check(isArmorPart(part) && record(gear) && Object.keys(gear).every(k=>['level','tier','invested'].includes(k))
        && integer(gear.level,0,limits.enhance) && integer(gear.tier,0,limits.tier)
        && (!gear.tier || gear.level===limits.enhance) && validInvestment(gear,true),error);
    }
  }
  const trade=profile.trade;
  check(record(trade) && integer(trade.jewels) && (trade.trainingPotions===undefined || integer(trade.trainingPotions)) &&
    (trade.genderCards===undefined || integer(trade.genderCards)) && record(trade.bound) && Object.values(trade.bound).every(n=>integer(n)) &&
    Array.isArray(trade.potions) && trade.potions.length===5 && trade.potions.every(n=>integer(n)) &&
    Array.isArray(trade.reserve) && trade.reserve.every(a=>record(a)&&typeof a.key==='string'&&
      a.count===1 && typeof a.bound==='boolean' && (a.custom===undefined||validTune(a.custom as Tune)) &&
      (a.level===undefined||integer(a.level,0,12)) && (a.tier===undefined||integer(a.tier,0,3)) &&
      validInvestment(a,a.key.startsWith('weapon:'))),error);
  check((trade.renameCards===undefined || integer(trade.renameCards)) &&
    (trade.bound.renameCard??0)<=(trade.renameCards??0),error);
  check((trade.vipCards===undefined || integer(trade.vipCards)) &&
    (trade.bound.vipCard??0)<=(trade.vipCards??0),error);
  validateSupplies(trade);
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
      for(const copy of [gear,gear.spare]) if(copy) check((copy.bound===undefined||typeof copy.bound==='boolean') &&
        (copy.custom===undefined||(kind==='weapon' && validTune(copy.custom))) && validInvestment(copy,kind==='weapon'),error);
      if(gear.spare===undefined) check(gear.alternate===undefined,error);
      else {
        const extra=gear.spare;
        check(typeof gear.alternate==='boolean' && record(extra) &&
          integer(extra.level,0,kind==='weapon'?limits.enhance:limits.offhand) &&
          integer(extra.tier,0,kind==='weapon'?limits.tier:0) && (!extra.tier || extra.level===limits.enhance),error);
      }
    }
  }
  for(const [key,count] of Object.entries(trade.bound)) {
    if(key.startsWith('egg:')) check(count<=(profile.pack.eggs[key.slice(4)]??0),error);
    if(key.startsWith('shard:')) check(count<=(profile.shards[key.slice(6)]??0),error);
  }
  const clothes=profile.petClothes;
  check(clothes===undefined || (Array.isArray(clothes) && new Set(clothes).size===clothes.length &&
    clothes.every(id=>petClothes.some(c=>c.id===id))),error);
  for (const [id, pet] of Object.entries(profile.pets)) {
    item(pets, id);
    check(record(pet) && integer(pet.level, 1, limits.petLevel)
      && integer(pet.xp, 0, Math.max(0,petXpNeeded(pet.level)-1))
      && (pet.base===undefined || validPetBase(id,pet.base))
      && (pet.pendingBase===undefined || validPetBase(id,pet.pendingBase))
      && (pet.clothes===undefined || (pet.gear===undefined && clothes?.includes(pet.clothes)))
      && (pet.gear===undefined || (record(pet.gear) && Object.entries(pet.gear).every(([slot,key])=>
        clothes?.includes(key) && petClothes.some(c=>c.slot===slot && c.id===key))))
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
    integer(profile.activeLook, 0, 2) && (profile.gender || profile.looks[profile.activeLook]), error);
  for (const look of profile.looks) {
    if (look !== null) check(!missingPieces(look, profile.wardrobe).length && canWearLook(look,profile.gender), error);
  }
  // Equipping changes the live outfit. Only an explicit save overwrites a preset.
  check(!missingPieces(profile.look,profile.wardrobe).length && canWearLook(profile.look,profile.gender),error);
  if(profile.savedSuits!==undefined) {
    check(profile.gender && record(profile.savedSuits) && Object.entries(profile.savedSuits).every(
      ([slot,suit])=>/^[012]$/.test(slot) && profile.looks[Number(slot)] && validSuit(suit)),error);
  }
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
  const defaults = baseProfile(name,null);
  if (typeof value.version === 'number' && value.version >= 2) {
    const added = Object.keys(wardrobeState('01', ['01']));
    check(Object.keys(defaults).every(key => value[key] !== undefined ||
      (Number(value.version)<8 && (key==='trade'||key==='diamonds')) ||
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
    for(const id of ['02','03']) profile.weapons[id]??=starterWeapon();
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
  if (value.version === undefined || Number(value.version) < 6) {
    if(value.pack===undefined) profile.pack=newPack();
    const b=profile.pack;
    check(b && Array.isArray(b.owned) && b.owned.every(id=>accessories.some(a=>a.id===id)), '旧背包数据无效');
    profile.pack={ ...b, instances:Object.fromEntries(b.owned.map(id=>[id,ornament(id)])) };
  }
  if (value.version===undefined || Number(value.version)<7) {
    // Preserve item instances (including duplicate rolls) and the fraction of the old XP bar.
    if (profile.pack) profile.pack = { ...profile.pack, xpPotions:0 };
    check(integer(profile.level,1,10) && integer(profile.xp,0,profile.level === 10 ? 0 : 99+20*(profile.level-1)), '旧角色经验无效');
    profile.xp = Math.floor(profile.xp * xpNeeded(profile.level) / (100 + 20*(profile.level-1)));
  }
  if (value.version===undefined || Number(value.version)<8) {
    // v7 introduced the long level curve. Do not convert its XP a second time.
    profile.trade=newTrade();
    profile.diamonds=0;
  }
  if(!value.version || Number(value.version)<profileVersion) {
    if(Number(value.version)>=7) rescaleXp(profile);
    profile.pet='';
    profile.pets={};
    migrateLooks(profile);
    for(const kind of ['weapon','offhand'] as const) {
      const id=profile[kind], equipped=(kind==='weapon'?profile.weapons:profile.offhands)[id];
      if(equipped) equipped.bound=true;
    }
    for(const uid of Object.values(profile.pack.worn)) {
      const gear=profile.pack.instances[uid];
      if(gear) gear.bound=true;
    }
    bindLook(profile);
  }
  // ID 03 used to have a custom skill loadout. Keep progression and gear
  // while dropping the obsolete optional keys, including an empty loadout.
  const monkey=profile.pets?.['03'];
  if(record(monkey) && 'slots' in monkey) {
    const {slots,...pet}=monkey;
    profile.pets={...profile.pets,'03':pet};
  }
  validateProgress(profile);
  if(profile.level>=orbUnlock) profile.orbs??=firstBoard();
  return profile;
}

function migrateLooks(p:Profile) {
  check(Array.isArray(p.looks) && p.looks.length===3 &&
    p.look && !missingPieces(p.look,p.wardrobe).length, '旧搭配方案损坏');
  p.looks=p.looks.map(look=>{
    if(!look) return null;
    check(!missingPieces(look,p.wardrobe).length,'旧搭配缺少部件');
    return compatibleLook(look,p.gender);
  }) as Profile['looks'];
  p.look=compatibleLook(p.look,p.gender);
  if(!canWearLook(presetLook(p.outfit),p.gender)) p.outfit='01';
}
export function updateCharacterGender(profile:Profile,gender:Gender) {
  profile.gender=gender;
  migrateLooks(profile);
  bindLook(profile);
}

function bindLook(p:Profile) {
  for(const part of pieces) if(part.price && p.look[part.part]===part.id)
    p.trade.bound['piece:'+part.key]=1;
}

function addAttributes(total: Attributes, bonus: Partial<Attributes>, scale = 1): void {
  for (const key of Object.keys(bonus) as (keyof Attributes)[]) {
    total[key] += bonus[key]! * scale;
  }
}

export function petStats(id: string, pet: Pick<PetState, 'level' | 'stars' | 'base'>) {
  const species = item(pets, id);
  const total = { ...(pet.base??species.base) };
  for (const key of Object.keys(total) as (keyof typeof total)[]) {
    total[key] += Math.floor((pet.level - 1) * species.growth[key] * (9 + pet.stars) / 10);
  }
  return total;
}

export function stats(profile: Profile) {
  const levels = profile.level - 1;
  const attributes: Attributes = {
    hp: 160 + levels * 8, attack: 2 * levels, defense: levels, agility: 0, luck: 0,
    damage: 0,
  };
  const equipped = profile.weapons[profile.weapon]!;
  addAttributes(attributes, weaponStats(profile.weapon,equipped.level,equipped.tier,equipped.custom??profile.tuning?.[profile.weapon]));
  addAttributes(attributes, packBonus(profile.pack, profile.level>=orbUnlock));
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
    const gear=petGear(pet);
    for(const piece of petClothes) if(gear[piece.slot]===piece.id) addAttributes(attributes,piece.stats);
    const total = petStats(species.id, pet);
    for (const key of Object.keys(total) as (keyof typeof total)[]) {
      attributes[key] += Math.floor(total[key] / 5);
    }
  }
  const {armor,shred,agility,...flat}=orbStats(profile);
  addAttributes(attributes,flat);
  const training=trainingLevels(profile);
  let trainedAgility=0;
  if(training) for(const stat of trainingStats) {
    const value=trainingBonus(stat,training[stat]);
    if(stat==='agility') trainedAgility=value;
    else attributes[stat]+=value;
  }
  // New systems express agility in final rating points, as do orbs and training.
  const {agility:cardAgility=0,...cards}=cardStats(profile);
  const {agility:smithAgility=0,...smith}=smithStats(profile);
  const {agility:fashionAgility,armor:fashionArmor,...fashion}=fashionStats(profile);
  addAttributes(attributes,cards);
  addAttributes(attributes,smith);
  addAttributes(attributes,fashion);
  const traits=equippedTraits(profile);
  if(armor||fashionArmor) traits.armor=(traits.armor??0)+armor+fashionArmor;
  if(shred) traits.shred=(traits.shred??0)+shred;
  const {damage,attack}=attributes;
  const uses=profile.offhand ? offhandUses(profile.offhands[profile.offhand]!.level) : 0;
  const sheet={...attributes,agility:attributes.agility*agilityScale+agility+trainedAgility+cardAgility+smithAgility+fashionAgility,...traits,uses,
    shot:Math.round(damage*(100+attack)/100)};
  return {...sheet,maxStamina:maxStamina(sheet.agility),delay:actionDelay(sheet),power:rating(sheet)};
}

export function fighter(profile: Profile, id: string, now=Date.now()): Fighter {
  const { name, weapon, pet, outfit, offhand } = profile;
  const { shot, power, delay, ...sheet } = stats(profile);
  const training=trainingLevels(profile);
  const cards=equippedCards(profile);
  const awakened=smithPowers(profile);
  const gilded=smithGilded(profile);
  const glow=fashionGlow(profile);
  const equipped = profile.weapons[weapon]!;
  const vip=vipInfo(profile,now);
  return {
    ...(vip.active?{vipLevel:vip.level}:{}),
    display: {
      level: profile.level, xp: profile.xp, power, baseDamage:sheet.damage, petLevel: profile.pets[pet]?.level ?? 0,
      ...(offhand ? {offhandLevel:profile.offhands[offhand]!.level} : {}),
      studies: { ...profile.pack.studies },
      ...(cards.length ? {cards} : {}),
      ...(training && Object.values(training).some(Boolean) ? {training} : {}),
      worn: Object.fromEntries(Object.entries(profile.pack.worn).map(([slot,uid]) =>
        [slot,profile.pack.instances[uid]!.template])),
    },
    ...(Object.values(gilded).some(Boolean) ? {gilded} : {}),
    ...(glow ? {fashionGlow:glow} : {}),
    ...(Object.values(awakened).some(Boolean) ? {awakened} : {}),
    orbs: equippedOrbs(profile),
    effect: (equipped.custom??profile.tuning?.[weapon])?.effect,
    craterStars: normalizeCraterStars(profile.tuning?.[weapon]?.craterStars),
    id, name, weapon, pet, outfit, look: { ...visibleLook(profile) }, offhand, ...sheet, damage: shot,
    ...(profile.skills ? {skills:[...profile.skills]} : {}),
    ...(profile.tacticLevels ? {tacticLevels:{...profile.tacticLevels}} : {}),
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
  check(kind!=='pet','宠物暂不支持直接购买');
  check(kind!=='weapon'||item(weapons,id).quality!=='传说','传说武器不可购买');
  check(!('dropOnly' in product && product.dropOnly), '副本限定装备只能翻卡获得');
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
export function editProfile(profile: Profile, action: ProfileAction, randomInt?: (size: number) => number): void {
  check(record(action), '物品操作无效');
  if(action.type==='equipTactics') {
    check(Object.keys(action).length===2,'道具配置无效');
    profile.skills=skillLoadout(action.skills);
    return;
  }
  if(action.type==='upgradeTactic') {
    check(Object.keys(action).length===2 && isTactic(action.id),'战斗道具无效');
    const level=profile.tacticLevels?.[action.id]??1;
    const {upgradeCost}=tacticInfo(action.id,level);
    check(upgradeCost>0,'战斗道具已满级');
    pay(profile,'gold',upgradeCost);
    (profile.tacticLevels??={})[action.id]=level+1;
    return;
  }
  if (action.type==='vipActivate'||action.type==='vipClaim') throw Error('VIP 操作须经服务端确认');
  if (action.type==='petCare'||action.type==='cards'||action.type==='smith'||action.type==='training'||action.type==='orbs'||action.type==='organize'||action.type==='sellMany'||action.type==='checkout'||action.type==='sell'||action.type==='potion'||action.type==='orb'||action.type==='rename'||action.type==='changeGender'||action.type==='selectCopy')
    throw Error('该操作须经商城结算');
  if (action.type === 'drinkXp') {
    check(Object.keys(action).length===1 && profile.pack.xpPotions > 0, '未持有星露经验剂');
    check(profile.level < limits.level,'已达到等级上限');
    awardXp(profile,Math.ceil(xpNeeded(profile.level)/5));
    profile.pack.xpPotions--;
    return;
  }
  if (action.type === 'chooseGender') {
    check(profile.gender === null, '已设置角色性别');
    check(Object.keys(action).length === 2 && isGender(action.gender), '角色性别无效');
    updateCharacterGender(profile,action.gender);
    return;
  }
  if (action.type==='suit') {
    const {type,...suit}=action;
    check(profile.gender && (suit.id==='' ? suit.hidden===false && Object.keys(suit).length===2 : validSuit(suit)),'套装设置无效');
    if(suit.id) profile.suit=suit;
    else delete profile.suit;
    return;
  }
  if (action.type==='wearLook' || action.type==='saveLook' || action.type==='switchLook') {
    const fields = action.type==='wearLook' ? ['type','look'] : action.type==='switchLook' ? ['type','slot'] : ['type','look','slot'];
    check(Object.keys(action).every(key=>fields.includes(key)) &&
      (action.type==='wearLook' || integer(action.slot,0,2)), '搭配方案无效');
    check(profile.gender,'请先选择角色性别');
    const look=action.type==='switchLook' ? profile.looks[action.slot] ?? defaultLook(profile.gender) : action.look;
    check(!missingPieces(look,profile.wardrobe).length, '请先购买未拥有的部件');
    check(canWearLook(look,profile.gender),'该时装与角色性别不符');
    profile.look={...look};
    bindLook(profile);
    if(action.type==='saveLook') {
      profile.looks[action.slot]={...look};
      if(profile.suit) (profile.savedSuits??={})[action.slot]={...profile.suit};
      else if(profile.savedSuits) delete profile.savedSuits[action.slot];
    } else if(action.type==='switchLook') {
      const suit=profile.savedSuits?.[action.slot];
      if(suit) profile.suit={...suit};
      else delete profile.suit;
    }
    if(action.type!=='wearLook') profile.activeLook=action.slot;
    // 旧版界面仍可用完整搭配作为头像回退，散件不伪造整套所有权。
    const matching = profile.outfits.find(id => wearsPreset(look, id));
    if (matching) profile.outfit = matching;
    return;
  }
  check(typeof action.id === 'string', '物品操作无效');
  if (action.type === 'wear' || action.type === 'bubble' || action.type === 'study' ||
    action.type === 'temper' || action.type === 'craft' || action.type === 'use') return editPack(profile, action);
  if (action.type === 'buyPart') {
    check(Object.keys(action).every(key => ['type', 'part', 'id'].includes(key)), '单件购买参数无效');
    const piece = pieces.find(entry => entry.part === action.part && entry.id === action.id);
    check(piece && !isDeerRaiment(piece.id) && !isMapleSet(piece.id) && !isOutfitOnlyPart(piece.part), '散件已下架或部件不存在');
    check(!profile.wardrobe.includes(piece.key), '已经拥有该部件');
    pay(profile, 'pollen', piece.price);
    profile.wardrobe.push(piece.key);
    if (!setPrice(profile.wardrobe, piece.id)) profile.outfits.push(piece.id);
    return;
  }
  const keys = ['type', 'id'];
  if (action.type === 'advance' || (action.type === 'enhance' && action.kind !== 'offhand')) keys.push('count');
  if (action.type === 'buy') keys.push('activate');
  if (action.type !== 'star' && (action.type !== 'advance' || isArmorPart(action.kind))) keys.push('kind');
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
      if (kind === 'weapon') profile.weapons[id]!.bound=true;
      if (kind === 'offhand') profile.offhands[id]!.bound=true;
      if (kind === 'outfit') {
        const look=applyPreset(profile.look, id, new Set());
        check(profile.gender && canWearLook(look,profile.gender),'该时装与角色性别不符');
        profile.look=look;
        bindLook(profile);
        profile.looks[profile.activeLook] = { ...profile.look };
      }
      profile[kind] = id;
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
        check(kind !== 'weapon' || !item(weapons,id).dropOnly,'副本限定武器无法合成');
        check(!state.spare && profile.pack.fragments.metal>=10,'已合成或武器碎片不足');
        profile.pack.fragments.metal-=10;
        state.spare={level:0,tier:0};
        state.alternate=false;
        return;
      }
      const spare=state.spare;
      check(spare,'尚未获得第二件装备');
      state.spare={level:state.level,tier:kind==='weapon'?profile.weapons[id]!.tier:0,
        ...(state.bound!==undefined?{bound:state.bound}:{}), ...(state.custom?{custom:state.custom}:{})};
      setInvestment(state.spare,state.invested);
      setInvestment(state,spare.invested);
      state.bound=true;
      if(spare.custom) state.custom=spare.custom; else delete state.custom;
      state.alternate=!state.alternate;
      state.level=spare.level;
      if(kind==='weapon') profile.weapons[id]!.tier=spare.tier;
      profile[kind]=id;
      return;
    }
    case 'enhance': {
      const kind = action.kind === undefined ? 'weapon' : action.kind;
      let gear:GearState|ArmorGear|undefined;
      if(isArmorPart(kind)) {
        check(id && armorId(profile,kind)===id,'请先穿戴对应的衣服或帽子');
        gear=armorGear(profile,kind);
      } else {
        check(kind === 'weapon' || kind === 'offhand', '该类型不可强化');
        item(catalog[kind], id);
        gear=kind==='weapon'?profile.weapons[id]:profile.offhands[id];
      }
      check(gear, '请先获取该装备');
      const plan = kind === 'offhand' ? undefined : enhancePlan(gear, action.count);
      const cost = plan ?? enhanceCost(gear.level, 'offhand');
      check(cost.gold > 0, '强化已满级');
      check(profile.gold >= cost.gold, '金币不足');
      check(profile.sand >= cost.sand, '强化石不足');
      profile.gold -= cost.gold;
      profile.sand -= cost.sand;
      if (plan && plan.sand < plan.remaining) setInvestment(gear, plan.invested + plan.sand);
      else {
        setInvestment(gear);
        gear.level++;
      }
      if(isArmorPart(kind)) (profile.armorGear??={})[kind]=gear as ArmorGear;
      return;
    }
    case 'advance': {
      const part=action.kind;
      if(isArmorPart(part)) check(id && armorId(profile,part)===id,'请先穿戴对应的衣服或帽子');
      else item(weapons,id);
      const gear=part?armorGear(profile,part):profile.weapons[id];
      check(gear && gear.level===limits.enhance, (part?'衣帽':'武器')+'需先强化至 +12');
      check(gear.tier < limits.tier, '已满阶');
      const count = action.count === undefined ? 1 : action.count;
      check(integer(count, 1), '进阶石数量无效');
      check(profile.stones >= count, '进阶石还差 ' + (count - profile.stones) + ' 颗');
      check(randomInt, '进阶须经服务端结算');
      const { used, success } = rollAdvance(gear, count, randomInt);
      profile.stones -= used;
      setInvestment(gear, success ? 0 : (gear.invested ?? 0) + used);
      if (success) gear.tier++;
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
  return !!dungeon && dungeonModes(dungeon).includes(difficulty) && unlocked(profile,dungeonId,difficulty);
}

// A retired difficulty may still have an active battle or an unclaimed deck.
function unlocked(profile:Profile,dungeonId:string,difficulty:Difficulty) {
  const dungeon=dungeons.find(entry=>entry.id===dungeonId);
  if (!dungeon || profile.level < requiredLevel(dungeon,difficulty)) return false;
  if (difficulty === 'normal') return !!profile.cleared[dungeonId];
  if (difficulty === 'hard') return !!profile.records.normal[dungeonId];
  return difficulty === 'easy' && dungeon.requires.every(id => !!profile.cleared[id]);
}

/** 每次调用对应一次已核实的整本胜利。战局去重与个人回执由服务端事务负责。 */
export function grantVictory(profile: Profile, dungeonId: string, rounds: number, stars: number,
  difficulty: Difficulty = 'easy', ticket = false): string {
  const dungeon = dungeons.find(entry => entry.id === dungeonId);
  check(dungeon, '副本编号无效');
  check(unlocked(profile, dungeonId, difficulty), '等级不足、前置副本或上一难度尚未通关');
  check(integer(rounds, 1) && integer(stars, 1, 3), '结算成绩无效');
  const previous = clearRecord(profile, dungeonId, difficulty);
  const first = !previous;
  const gold = clearGold(dungeon.level, difficulty, first);
  const score: Clear = {
    stars: Math.max(stars, previous?.stars ?? 0),
    bestRounds: Math.min(rounds, previous?.bestRounds ?? rounds),
  };
  if (difficulty === 'hard' && dungeonId === 'mushroom-crossing' && (previous?.ticket || ticket)) score.ticket = true;
  const next = { ...profile, gold:profile.gold + gold };
  const gained = awardXp(next,clearXp(dungeon.level,difficulty));
  if (difficulty === 'easy') next.cleared = { ...profile.cleared, [dungeonId]: score };
  else next.records = { ...profile.records, [difficulty]: { ...profile.records[difficulty], [dungeonId]: score } };
  const summary = [first ? '首通' : '再胜', gained ? '经验 +'+gained : '已满级', '金币 +'+gold];
  if (next.level > profile.level) summary.push('升至 ' + next.level + ' 级');
  if (first && difficulty !== 'easy') summary.push(difficulty === 'normal' ? '银章' : '金章');
  if (score.ticket && !previous?.ticket) summary.push('夜班车票章');
  if(next.level>=orbUnlock) {
    if(profile.orbs) next.orbs=structuredClone(profile.orbs);
    summary.push(orbReward(next,difficulty));
  }
  validateProgress(next);
  Object.assign(profile,next);
  return summary.join(' · ');
}

export function clearGold(level:number, difficulty:Difficulty, first:boolean) {
  return Math.round((60 + (level - 1)*5) * ({ easy:1, normal:1.25, hard:1.5 })[difficulty]) * (first ? 2 : 1);
}
