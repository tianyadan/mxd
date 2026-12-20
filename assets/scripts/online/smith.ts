import { defaultCatalog, owned, stock } from './market';
import { recipes, slots } from './pack';
import { type Profile, weaponDamage } from './progression';
import { limits, weapons, type Attributes } from './progression-data';
import { baseParts, genderForPart, isDefaultId, wardrobeCategories, type LookPart, type WardrobePart } from './look';
import type { Investment } from './weapon-growth';

// Slots are account-bound. Selling or sending a weapon never transfers its
// owner's workshop progress, and an empty slot contributes nothing.
export const sigils={
  bird:{name:'朱雀',stat:'attack',label:'攻击',unit:3},
  shell:{name:'玄武',stat:'defense',label:'防御',unit:3},
  dragon:{name:'青龙',stat:'agility',label:'敏捷',unit:30},
  tiger:{name:'白虎',stat:'luck',label:'幸运',unit:3},
} as const;
export const spiritParts={weapon:'武器',body:'衣服',hat:'帽子'} as const;
export const jewelParts={
  ring1:slots.ring1,ring2:slots.ring2,bracelet1:slots.bracelet1,bracelet2:slots.bracelet2,wedding:slots.wedding,
} as const;
export const oreCosts={bird:5,shell:5,dragon:5,tiger:5,blessing:14,soul:9,spirit:11} as const;
const keys=<T extends object>(o:T)=>Object.keys(o) as (keyof T)[];
export type Sigil=keyof typeof sigils;
export type SpiritPart=keyof typeof spiritParts;
export type ArmorPart=Exclude<SpiritPart,'weapon'>;
export type ArmorGear=Investment & {level:number;tier:number};
export type FashionGlow=Partial<Record<ArmorPart,{tier:number;gilded:boolean}>>;
export type JewelPart=keyof typeof jewelParts;
export type SmithUpgrade={op:'inlay';target:Sigil} | {op:'gild'|'awaken';target:SpiritPart} | {op:'enchant';target:JewelPart};
export type SmithAction={type:'smith'} & (SmithUpgrade
  | {op:'smelt';target:keyof typeof oreCosts}
  | {op:'salvage';key:string;slot:number|null});
export type Mark={level:number;misses:number};
export type Smith=Partial<Record<`${SmithUpgrade['op']}.${string}`,Mark>>;

const inlayChance=[80,50,30,10,5];
const inlayLimit=[2,4,7,12,20];
const awakenChance=[100,90,80,70,60,50,40,30,20,10];
const plans={
  inlay:{slots:sigils,level:1,max:5},
  gild:{slots:spiritParts,level:30,max:1},
  enchant:{slots:jewelParts,level:40,max:5},
  awaken:{slots:spiritParts,level:50,max:10},
};
function check(ok:unknown,message:string):asserts ok {
  if(!ok) throw Error(message);
}
const has=(obj:object,key:unknown)=>typeof key==='string' && Object.prototype.hasOwnProperty.call(obj,key);
const uint=(n:number)=>Number.isSafeInteger(n) && n>=0;
const isUpgrade=(op:string,target:string):op is SmithUpgrade['op']=>
  has(plans,op) && has(plans[op as SmithUpgrade['op']].slots,target);
const keyOf=(a:SmithUpgrade)=>`${a.op}.${a.target}` as const;
export function smithMark(p:Profile,a:SmithUpgrade):Mark {
  return p.smith?.[keyOf(a)]??{level:0,misses:0};
}
function odds(op:SmithUpgrade['op'],level:number) {
  switch(op) {
    case 'inlay':return {rate:inlayChance[level]!,limit:inlayLimit[level]!};
    case 'gild':return {rate:20,limit:5};
    case 'enchant':return {rate:100,limit:1};
    case 'awaken':return {rate:awakenChance[level]!,limit:level+1};
  }
}

export function validateSmith(s:Smith) {
  const error='铁匠铺存档无效';
  check(s && typeof s==='object' && !Array.isArray(s),error);
  for(const [id,mark] of Object.entries(s)) {
    const [op='',target='']=id.split('.');
    check(isUpgrade(op,target) && id===op+'.'+target && mark && typeof mark==='object' && !Array.isArray(mark)
      && Object.keys(mark).length===2 && uint(mark.level) && uint(mark.misses),error);
    const max=plans[op].max;
    check(mark.level<=max && (mark.level===max ? !mark.misses : mark.misses<odds(op,mark.level).limit),error);
  }
}

export function smithEquipped(p:Profile,part:SpiritPart|JewelPart) {
  switch(part) {
    case 'weapon':return !!p.weapons[p.weapon];
    case 'body':return !!(p.look.top||p.look.dress);
    case 'hat':return !!p.look.hat && p.look.hat!=='00';
    default:return !!p.pack.worn[part];
  }
}

// Use the wardrobe's eight wearable cards, not individual drawing layers.
// Hiding a piece only changes its rendering. A suit supplies one card and
// must never count the illustrated (and possibly unowned) pieces it depicts.
export const fashionBonus=5;
export const armorBase=50;
export const armorParts=['body','hat'] as const;
export const isArmorPart=(part:unknown):part is ArmorPart=>part==='body'||part==='hat';
export function fashionEquipped(p:Profile,part:WardrobePart) {
  if(!p.gender) return false;
  if(part==='suits') return !!p.suit;
  const worn=(slot:LookPart)=>{
    const id=p.look[slot];
    if(!id || isDefaultId(id) || genderForPart(slot,id)!==p.gender) return false;
    return id==='00'?baseParts.includes(slot):p.wardrobe.includes(slot+':'+id);
  };
  if(part==='hair') return worn('frontHair')||worn('backHair');
  if(part==='clothes') return worn(p.look.dress?'dress':'top');
  return worn(part);
}
export function armorId(p:Profile,part:ArmorPart) {
  if(!fashionEquipped(p,part==='body'?'clothes':'hat')) return '';
  return part==='body'?p.look.dress||p.look.top:p.look.hat;
}
export function armorGear(p:Profile,part:ArmorPart):ArmorGear {
  return p.armorGear?.[part]??{level:0,tier:0};
}
// Each enhancement, advancement and gild multiplies the unrounded value.
export function armorValue({level,tier}:ArmorGear,gilded=false) {
  return Math.round(armorBase*1.1**(level+tier+Number(gilded)));
}
export function fashionStats(p:Profile) {
  const count=keys(wardrobeCategories).filter(part=>fashionEquipped(p,part)).length;
  const bonus=count*fashionBonus, gilt=smithGilded(p);
  const armor=armorParts.reduce((sum,part)=>sum+(armorId(p,part)?armorValue(armorGear(p,part),gilt[part]):0),0);
  return {attack:bonus,defense:bonus,agility:bonus,luck:bonus,armor};
}
// The ring carries only the two active colors. Never send progress counters.
export function fashionGlow(p:Profile):FashionGlow|undefined {
  const glow:FashionGlow={};
  for(const part of armorParts) {
    const gear=p.armorGear?.[part];
    if(gear?.level===limits.enhance && armorId(p,part))
      glow[part]={tier:gear.tier,gilded:smithGilded(p)[part]};
  }
  return glow.body||glow.hat?glow:undefined;
}

export function smithPlan(p:Profile,a:SmithUpgrade) {
  const rule=plans[a.op], {level,misses}=smithMark(p,a);
  const max=rule.max, full=level===max;
  const {rate,limit}=full ? {rate:0,limit:0} : odds(a.op,level);
  const remaining=limit-misses;
  const price=a.op==='enchant'?level+1:1;
  const id=a.op==='inlay'?a.target:a.op==='enchant'?'soul':a.op==='gild'?'blessing':'spirit';
  const material='smith:'+id;
  const blocked=p.level<rule.level ? '角色 '+rule.level+' 级开放'
    : full ? (a.op==='gild'?'已永久镀金':'已达满级')
    : a.op!=='inlay' && !smithEquipped(p,a.target) ? '请先穿戴该部位'
    : a.op==='gild' && a.target==='weapon' && p.weapons[p.weapon]!.level<limits.enhance ? '武器需强化至 +12'
    : a.op==='gild' && isArmorPart(a.target) && !armorId(p,a.target) ? '请先穿戴该部位'
    : a.op==='gild' && isArmorPart(a.target) && armorGear(p,a.target).level<limits.enhance ? spiritParts[a.target]+'需强化至 +12'
    : '';
  return {level,misses,max,rate:remaining===1?100:rate,remaining,blocked,material,price};
}

export function smithGilded(p:Profile) {
  const active=(target:SpiritPart)=>p.level>=plans.gild.level && smithEquipped(p,target) &&
    smithMark(p,{op:'gild',target}).level>0;
  // Legacy accounts could gild the intrinsic body before clothes had
  // enhancement levels. Keep that paid bonus until the slot is used.
  return {weapon:active('weapon') && p.weapons[p.weapon]!.level===limits.enhance,
    body:active('body') && (!p.armorGear?.body || !!armorId(p,'body')),
    hat:active('hat') && !!armorId(p,'hat')};
}
export function smithStats(p:Profile):Partial<Attributes> {
  if(!p.smith) return {};
  const total:Partial<Attributes>={};
  for(const target of keys(sigils)) {
    const {stat,unit}=sigils[target];
    total[stat]=smithMark(p,{op:'inlay',target}).level*unit;
  }
  for(const target of keys(jewelParts)) {
    if(p.level<plans.enchant.level || !smithEquipped(p,target)) continue;
    const rank=smithMark(p,{op:'enchant',target}).level;
    const stat=target==='wedding'?'hp':target.startsWith('ring')?'attack':'defense';
    total[stat]=(total[stat]??0)+rank*(stat==='hp'?12:2);
  }
  const gilt=smithGilded(p);
  if(gilt.weapon) {
    const w=p.weapons[p.weapon]!;
    total.damage=Math.round(weaponDamage(p.weapon,w.level,w.tier,w.custom??p.tuning?.[p.weapon])/10);
  }
  if(gilt.body) { total.hp=(total.hp??0)+60;total.defense=(total.defense??0)+6; }
  if(gilt.hat) { total.luck=(total.luck??0)+6;total.agility=(total.agility??0)+90; }
  return total;
}
export function smithPowers(p:Profile) {
  const rank=(target:SpiritPart)=>p.level>=plans.awaken.level && smithEquipped(p,target)
    ? smithMark(p,{op:'awaken',target}).level : 0;
  return {weapon:rank('weapon'),body:rank('body'),hat:rank('hat')};
}

// Yield, cost. Neither a dismantled stack nor any recycled stone can
// produce more ore than it cost to smelt. Outputs always go to bound stock.
const recoveries:Record<string,readonly [number,number]>={
  'fragment:metal':[1,3],'fragment:gem':[1,3],'fragment:dust':[1,4],'fragment:spirit':[1,3],
  'smith:bird':[2,1],'smith:shell':[2,1],'smith:dragon':[2,1],'smith:tiger':[2,1],
};
export interface Salvage {key:string;slot:number|null;cost:number;yield:number;bound?:boolean}
export function salvageOptions(p:Profile) {
  const all:Salvage[]=[];
  for(const [key,[yieldCount,cost]] of Object.entries(recoveries))
    if(owned(p,key)) all.push({key,slot:null,cost,yield:yieldCount});
  const catalog=defaultCatalog().items.filter(i=>['weapon','offhand','accessory'].includes(i.kind));
  for(const row of stock(p,catalog)) {
    if(row.lock||row.custom||row.level||row.tier||row.invested||row.count!==1||row.slot===-1) continue;
    const [kind,id]=row.key.split(':');
    if(kind!=='weapon' && kind!=='offhand' && kind!=='accessory') continue;
    // A reserved copy must be removed first. Never silently promote it or
    // disturb any variant, starter, limited or upgraded item.
    if(row.slot===undefined && p.trade.reserve.some(x=>x.key===row.key)) continue;
    if(row.slot===undefined && kind==='accessory' && !recipes.some(r=>r.kind==='accessory'&&r.output===id)) continue;
    const w=kind==='weapon'?weapons.find(w=>w.id===id):undefined;
    if(kind==='weapon' && (!w || w.dropOnly || !w.price || w.id==='16')) continue;
    all.push({key:row.key,slot:row.slot??null,cost:1,yield:w?Math.floor(w.price/100):2,bound:row.bound});
  }
  return all;
}

function dismantle(p:Profile,key:string,slot:number|null) {
  const entry=salvageOptions(p).find(e=>e.key===key&&e.slot===slot);
  check(entry && owned(p,key)>=entry.cost,'该物品不可分解或数量不足');
  const delta:Record<string,number>={'smith:ore':entry.yield};
  if(slot!==null) p.trade.reserve.splice(slot,1);
  else if(has(recoveries,key)) delta[key]=-entry.cost;
  else {
    const [kind,id='']=key.split(':');
    if(kind==='weapon') delete p.weapons[id];
    else if(kind==='offhand') delete p.offhands[id];
    else {
      p.pack.owned=p.pack.owned.filter(uid=>uid!==id);
      delete p.pack.instances[id];
    }
  }
  return delta;
}

// Inventory deltas are applied in the same server transaction as the mark,
// with bound inputs spent first. Percent rolls are server-only.
export function editSmith(p:Profile,a:SmithAction,randomInt:(n:number)=>number):Record<string,number> {
  const error='铁匠铺操作无效';
  check(a && a.type==='smith' && !Array.isArray(a) && typeof a.op==='string',error);
  if(a.op==='salvage') {
    check(Object.keys(a).length===4 && typeof a.key==='string' && (a.slot===null||uint(a.slot)),error);
    return dismantle(p,a.key,a.slot);
  }
  check(Object.keys(a).length===3 && typeof a.target==='string',error);
  if(a.op==='smelt') {
    check(has(oreCosts,a.target),error);
    const price=oreCosts[a.target];
    check(owned(p,'smith:ore')>=price,'星辉矿砂不足');
    return {'smith:ore':-price,['smith:'+a.target]:1};
  }
  check(isUpgrade(a.op,a.target),error);
  const plan=smithPlan(p,a);
  check(!plan.blocked,plan.blocked);
  check(owned(p,plan.material)>=plan.price,'材料不足');
  const roll=plan.rate===100?0:randomInt(100);
  check(uint(roll) && roll<100,'铁匠铺随机数无效');
  const success=roll<plan.rate;
  const mark=success ? {level:plan.level+1,misses:0} : {level:plan.level,misses:plan.misses+1};
  p.smith={...p.smith,[keyOf(a)]:mark};
  return {[plan.material]:-plan.price};
}
