import { rubyEssence,orbUnlock } from './orbs';
import { trainingUnlock, trainingXp } from './training';
import { vipTrialCards } from './vip';
import { cardDecks, cardDungeonPack, cardOddsText, cardPackIds, cardPacks, cardUnlock, openingSouls } from './cards';
import type { Difficulty } from './arena';
import { craterShape, normalizeCraterStars } from './duel-shapes';
import { designs, fashion, isMapleSet, isDeerRaiment } from './fashion';
import { pieces, genderForPart, genderForSet, isOutfitOnlyPart, pairedHairIds, pairedHairPartKeys, presetLook, type Gender } from './look';
import { accessories, fragments, type Fragment } from './pack';
import { currencies, offhands, outfits, pets, weapons, qualityColors, type Quality } from './progression-data';
import type { Profile } from './progression';
import { setInvestment, type Investment } from './weapon-growth';

export type Money = 'gold' | 'pollen' | 'diamonds';
export type Tune = { damage:number; base:[number,number,number,number]; effect:string };
// Depth belongs to the shared template. A custom roll can only change Tune.
export type WeaponTemplate = Tune & { craterStars?:number };
export type Goods = {
  key:string; name:string; description:string; art:string; kind:string; quality:Quality;
  category:string; currency:Money; price:number; originalPrice?:number; listed:boolean; sell:number;
  stack:boolean; shop:boolean; retired?:true; hairBundle?:boolean; weapon?:WeaponTemplate; gender?:Gender;
  craterShape?:ReturnType<typeof craterShape>;
};
export interface CatalogData {
  revision:number; items:Goods[];
  discount?:{name:string;percent:number;endsAt:number};
}
export interface Attachment extends Investment {
  key:string; count:number; bound:boolean;
  level?:number; tier?:number; custom?:Tune;
}
export interface Letter {
  id:string; sender:string; senderId:string; subject:string; body:string;
  time:number; expires?:number; read:boolean; claimed:boolean; attachments:Attachment[];
}
export interface TradeState {
  /** Only the bound part of each stack is tracked. The original count remains authoritative. */
  bound:Record<string,number>;
  potions:number[];
  jewels:number;
  genderCards?:number; // Omitted in pre-card inventories.
  renameCards?:number;
  vipCards?:number;
  trainingPotions?:number;
  /** Stack totals keyed by catalog code. No individual card is a tradable item. */
  supplies?:Record<string,number>;
  reserve:Attachment[];
}
export const newTrade = ():TradeState => ({bound:{},potions:[0,0,0,0,0],jewels:0,genderCards:0,renameCards:0,vipCards:0,trainingPotions:0,reserve:[]});
export type LineItem = {key:string;count:number};
export type MarketAction =
  | {type:'organize';bind:boolean}
  | {type:'sellMany';revision:number;lines:(LineItem & {bound:boolean;slot?:number})[]}
  | {type:'checkout';lines:LineItem[];revision:number;hairStyle?:string}
  | {type:'sell';key:string;count:number;bound:boolean;slot?:number;revision:number}
  | {type:'potion';id:number;count:number;bound?:boolean}
  | {type:'orb';refine:true;bound:boolean;count:number}
  | {type:'rename';nickname:string;purchase?:{revision:number;price:number}}
  | {type:'changeGender';target:Gender;bound:boolean}
  | {type:'selectCopy';slot:number};
export const dailyVouchers=20;
export const doses = [100,500,1000,10000,100000] as const;
export const qualities = Object.keys(qualityColors) as Quality[];
const pieceImage:Record<string,string> = {frontHair:'bangs',backHair:'rear',faceType:'portraits',
  hat:'hats',shoes:'boots',top:'clothing',dress:'clothing'};

const smithMaterials=[
  {id:'bird',name:'朱雀石',description:'在铁匠铺合成，提升攻击。',quality:'精良',price:30,source:'boss'},
  {id:'shell',name:'玄武石',description:'在铁匠铺合成，提升防御。',quality:'精良',price:30,source:'boss'},
  {id:'dragon',name:'青龙石',description:'在铁匠铺合成，提升敏捷。',quality:'精良',price:30,source:'boss'},
  {id:'tiger',name:'白虎石',description:'在铁匠铺合成，提升幸运。',quality:'精良',price:30,source:'boss'},
  {id:'blessing',name:'祝福宝珠',description:'30 级后可在铁匠铺为强化至 +12 的武器、衣服或帽子永久镀金。',quality:'卓越',price:80,source:'advanced'},
  {id:'soul',name:'灵魂石',description:'40 级后可在铁匠铺为戒指、手镯或婚戒附魔。',quality:'史诗',price:50,source:'advanced'},
  {id:'spirit',name:'启灵珠',description:'50 级后可在铁匠铺的奇灵页提升装备部位的启灵等级。',quality:'卓越',price:60,source:'advanced'},
  {id:'ore',name:'星辉矿砂',description:'铁匠铺分解所得，可合成四象石、祝福宝珠、灵魂石或启灵珠。',quality:'优秀',price:0,source:'salvage'},
] as const;
const supplyKeys=new Set([
  'petPill', ...vipTrialCards.filter(card=>card.key!=='vipCard').map(card=>card.key),
  ...cardPackIds.map(id=>'cardPack:'+id), ...smithMaterials.map(it=>'smith:'+it.id),
]);
export function validateSupplies(trade:TradeState) {
  const {supplies,bound}=trade;
  if(supplies!==undefined && (!supplies || typeof supplies!=='object' || Array.isArray(supplies)
    || Object.entries(supplies).some(([key,n])=>!supplyKeys.has(key) || !Number.isSafeInteger(n) || n<0))) {
    throw Error('卡盒、铁匠铺材料、体验卡或洗髓丹存档无效');
  }
  for(const [key,n] of Object.entries(bound)) if(key==='petPill' || /^(cardPack|smith|vipCard):/.test(key)) {
    if(!supplyKeys.has(key) || !Number.isSafeInteger(n) || n<0 || n>(supplies?.[key]??0))
      throw Error('卡盒、铁匠铺材料、体验卡或洗髓丹绑定数量无效');
  }
}

const stones=smithMaterials.filter(it=>it.source==='boss').map(it=>'smith:'+it.id);
const advanced=smithMaterials.filter(it=>it.source==='advanced').map(it=>'smith:'+it.id);
/** Independent of the flip deck. One item type is awarded per eligible pool. */
export function bossSupplyPools(dungeon:string,difficulty:Difficulty) {
  const pack=cardDungeonPack(dungeon);
  const count={easy:1,normal:2,hard:3}[difficulty];
  const pools=[{keys:['cardPack:'+pack],level:cardUnlock,count}];
  if(pack!=='any') pools.push({keys:stones,level:1,count});
  pools.push({keys:advanced,level:30,count});
  return pools;
}
export function bossSupplies(dungeon:string,difficulty:Difficulty,level:number,randomInt:(size:number)=>number) {
  const loot:Record<string,number>={};
  for(const pool of bossSupplyPools(dungeon,difficulty)) if(level>=pool.level) {
    const {keys,count}=pool;
    loot[keys[keys.length===1?0:randomInt(keys.length)]!]=count;
  }
  return loot;
}

export function defaultCatalog():CatalogData {
  const items:Goods[]=[];
  function add(key:string,name:string,art:string,description:string,quality:Quality,
    category:string,price:number,currency:Money,sell:number,extra:Partial<Goods>={}) {
    items.push({key,kind:key.split(':')[0]!,name,art,description,quality,category,price,currency,
      sell,listed:price>0,shop:price>0,stack:false,...extra});
  }
  for (const set of [...outfits.slice(6),...outfits.slice(0,6)]) {
    const {id,name,description,price}=set;
    const style=fashion.find(f=>f.id===id);
    const q=style?.quality ?? qualities[Math.min(5,+id-1)]!;
    const currency=style?.quality==='传说' ? 'diamonds' : 'pollen';
    const gender=genderForSet(id);
    add('outfit:'+id,name,(style?'costume/':'hero/')+id,description,q,'服饰',price,currency,isDeerRaiment(id)?0:price*2,{gender,...(isDeerRaiment(id)?{shop:false,listed:false}:{})});
    for (const piece of pieces.filter(x=>x.id===id && x.price>0)) {
      const part=piece.part;
      const dye=designs[id]?.hair[2]??'01';
      const suffix=part==='frontHair'||part==='backHair' ? '-'+dye : part==='faceType'?'-01':'';
      const art='doll/'+(pieceImage[part]??part)+'-'+id+suffix;
      const retired=isDeerRaiment(id) || isMapleSet(id) || isOutfitOnlyPart(part);
      add('piece:'+piece.key,piece.name,art,name+' · 同款式散件，可与同性别服饰搭配',q,'服饰',piece.price,currency,retired?0:piece.price*2,{
        gender:genderForPart(part,id),
        ...(retired ? {retired:true, shop:false, listed:false, hairBundle:pairedHairIds.includes(id) &&
          !isMapleSet(id) && pairedHairPartKeys(presetLook(id)).includes(piece.key)} as const : {}),
      });
    }
  }
  add('renameCard','改名卡','market/rename-card','消耗一张，修改角色昵称。登录账号、好友和冒险进度保持不变。','史诗','道具',98,'diamonds',0,{stack:true});
  add('genderCard','变性卡','market/gender-card','改变角色性别，保留已购时装。使用后将自动下线，需重新输入密码登录。','史诗','道具',198,'diamonds',0,{stack:true});
  for(const {key,level,days,art} of vipTrialCards) add(key,`VIP 体验卡 · V${level}（${days}天）`,art,
    `体验 VIP ${level} 特权 ${days} 天。真实成长值保留，体验期内不增长。VIP 生效期间不可使用。`,
    '史诗','道具',0,'diamonds',0,{stack:true});
  doses.forEach((xp,i)=>add('potion:'+(i+1),(i+1)+'级经验药水','market/xp'+(i+1),
    '使用后增加 '+xp.toLocaleString('en-US')+' 点角色经验。',qualities[i]!,'道具',
    [50,200,350,18,12][i]!,i<3?'gold':i===3?'pollen':'diamonds',[5,20,35,90,250][i]!,{stack:true}));
  add('orb','赤焰宝珠','pack/ruby',`角色 ${orbUnlock} 级后，每颗可提炼 ${rubyEssence} 点珠尘，用于升级宝珠。`,'史诗','道具',0,'gold',50,{stack:true,shop:true});
  add('legacy','星露经验剂','pack/xp','旧版药剂，每瓶增加本级升级门槛的 20%。','史诗','道具',0,'gold',50,{stack:true});
  add('material:sand','强化石','market/sand',currencies.sand.description,'卓越','道具',60,'gold',6,{stack:true});
  add('material:stones','进阶石','market/stones',currencies.stones.description,'史诗','道具',20,'pollen',15,{stack:true});
  add('trainingPotion','修炼药水','market/training-potion',
    `角色 ${trainingUnlock} 级后可在背包的修炼页使用，每瓶为所选属性增加 ${trainingXp} 点修炼经验。`,
    '普通','道具',50,'pollen',0,{stack:true});
  add('petPill','洗髓丹','market/pet-pill','在宠物页消耗一颗，重新随机五项基础属性。查看结果后可保留原属性或替换。农场也可用 8 份玉米兑换。','精良','道具',250,'gold',0,{stack:true});
  for(const id of cardPackIds) {
    const pool=id==='any'?'全部套牌':'「'+cardDecks.find(deck=>deck.id===id)!.name+'」套牌';
    add('cardPack:'+id,cardPacks[id],'market/cardPack-'+id,
      `${cardUnlock} 级后从${pool}随机抽一张卡并获得 ${openingSouls} 卡魂。概率为${cardOddsText}，重复卡转为卡魂。`,
      id==='any'?'精良':'史诗','道具',id==='any'?30:50,'pollen',0,{stack:true});
  }
  for(const it of smithMaterials) add('smith:'+it.id,it.name,'market/smith-'+it.id,it.description,
    it.quality,'道具',it.price,'pollen',0,{stack:true});
  for(const w of weapons) add('weapon:'+w.id,w.name,'weapon/'+w.id+'-01',w.description,w.quality,
    '装备',w.price,'gold',w.dropOnly?1000:Math.floor(w.price/5),{
      listed:w.price>0 && w.quality!=='传说' && !w.dropOnly, craterShape:craterShape(w.id),
      weapon:{damage:w.damage, base:[...w.base], effect:w.id, craterStars:normalizeCraterStars()},
    });
  for(const o of offhands) add('offhand:'+o.id,o.name,'offhand/'+o.id,o.description,o.quality,'装备',o.price,'gold',30);
  for(const p of pets) {
    const q=p.id==='01'?'精良':'史诗';
    for(const suffix of ['','-4']) {
      const id=p.id+suffix;
      add('egg:'+id,p.name+(suffix?'四星':'一星')+'宠物蛋','market/egg'+id,
        '在背包的道具栏孵化。同种保留较高星级和当前成长，较低星每星转成 5 枚绑定碎片。',suffix?'卓越':q,
        '宠物蛋',p.price,'gold',0,{stack:true,listed:false,shop:false});
    }
    add('shard:'+p.id,p.name+'碎片','pet/'+p.id,'可在宠物页给'+p.name+'升星。','优秀','道具',0,'gold',3,{stack:true,shop:true});
  }
  for(const [key,name] of Object.entries(fragments)) add('fragment:'+key,name,'pack/shard','用于合成和培养。','优秀',
    '道具',0,'gold',2,{stack:true,shop:true});
  for(const a of accessories) add('accessory:'+a.id,a.name,'pack/'+a.id,'可在背包中穿戴。','精良','装备',0,'gold',20,{shop:true});
  for(const key of ['gold','pollen','diamonds'] as const) add('currency:'+key,currencies[key].name,'market/'+key,
    currencies[key].description,key==='gold'?'普通':key==='pollen'?'优秀':'卓越','货币',0,'gold',0,{stack:true});
  add('gift','冒险补给礼盒','pack/gift','旧版新手物资。','优秀','道具',0,'gold',0);
  return {revision:0,items};
}

export function owned(p:Profile,key:string):number {
  const [kind,id='']=key.split(':');
  switch(kind) {
    case 'outfit': return Number(p.outfits.includes(id));
    case 'piece': return Number(p.wardrobe.includes(key.slice(6)));
    case 'weapon': return Number(!!p.weapons[id]);
    case 'offhand': return Number(!!p.offhands[id]);
    case 'accessory': return Number(p.pack.owned.includes(id));
    case 'material': return id==='sand'?p.sand:p.stones;
    case 'fragment': return p.pack.fragments[id as Fragment]??0;
    case 'shard': return p.shards[id]??0;
    case 'egg': return p.pack.eggs[id]??0;
    case 'renameCard': return p.trade.renameCards??0;
    case 'genderCard': return p.trade.genderCards??0;
    case 'vipCard': return key==='vipCard' ? p.trade.vipCards??0 : p.trade.supplies?.[key]??0;
    case 'trainingPotion': return p.trade.trainingPotions??0;
    case 'petPill': case 'cardPack': case 'smith': return p.trade.supplies?.[key]??0;
    case 'orb': return p.trade.jewels;
    case 'legacy': return p.pack.xpPotions;
    case 'potion': return p.trade.potions[+id-1]??0;
    case 'currency': return p[id as Money];
    default: return 0;
  }
}

export function boundCount(p:Profile,key:string):number {
  const [kind,id='']=key.split(':');
  if(kind==='weapon'||kind==='offhand') return Number(!!(kind==='weapon'?p.weapons:p.offhands)[id]?.bound);
  if(kind==='accessory') return Number(!!p.pack.instances[id]?.bound);
  if(kind==='outfit') return Number(pieces.some(x=>x.id===id && x.price && p.trade.bound['piece:'+x.key]));
  return Math.min(p.trade.bound[key]??0,owned(p,key));
}

export type StockRow = Attachment & {slot?:number;lock?:string};
/** Equipped or saved looks are kept intact. Only owned, independently transferable pieces count. */
export function stock(p:Profile,items:Goods[]):StockRow[] {
  const rows:StockRow[]=[];
  for(const it of items) {
    const key=it.key, [,id='']=key.split(':');
    const count=owned(p,key);
    if(!count || it.kind==='currency' || it.retired) continue;
    const bound=boundCount(p,key);
    let lock='';
    const extra:Partial<StockRow>={};
    if(it.kind==='piece'||it.kind==='outfit') {
      const parts=pieces.filter(x=>x.price && (it.kind==='piece'?x.key===key.slice(6):x.id===id));
      if(!parts.length) continue;
      if([p.look,...p.looks].some(look=>look && parts.some(x=>look[x.part]===x.id))) lock='搭配方案使用中';
    } else if(it.kind==='weapon'||it.kind==='offhand') {
      const state=it.kind==='weapon'?p.weapons[id]!:p.offhands[id]!;
      if(p[it.kind]===id) lock='已装备';
      if(state.spare) lock='已解锁异纹';
      if(state.active) lock='图鉴已激活';
      extra.level=state.level;
      extra.tier=it.kind==='weapon'?p.weapons[id]!.tier:0;
      setInvestment(extra,state.invested);
      extra.custom=state.custom;
      if(state.spare) rows.push({key,count:1,bound:!!state.spare.bound,level:state.spare.level,tier:state.spare.tier,
        custom:state.spare.custom,invested:state.spare.invested,slot:-1,lock:'异纹不可转移'});
    } else if(it.kind==='accessory') {
      if(Object.values(p.pack.worn).includes(id)||p.pack.owned.includes(id+'-2')) lock='已穿戴或有异纹';
      extra.level=p.pack.instances[id]!.level;
    }
    if(count>bound) rows.push({key,count:count-bound,bound:false,lock,...extra});
    if(bound) rows.push({key,count:bound,bound:true,lock,...extra});
  }
  const retired=new Set(items.filter(item=>item.retired).map(item=>item.key));
  p.trade.reserve.forEach((a,slot)=>{if(!retired.has(a.key)) rows.push({...a,slot});});
  return rows;
}

// Physical slots exclude virtual outfit summaries. A second roll always takes a slot.
export const maxSaleRows=250;
export const bagLimits={gear:75,items:75,style:250};
export function bagKind(key:string):keyof typeof bagLimits {
  if(/^(piece|outfit):/.test(key)) return 'style';
  return /^(weapon|offhand|accessory):/.test(key)?'gear':'items';
}
export function bagRows(p:Profile,items:Goods[]):StockRow[] {
  const rows=stock(p,items).filter(r=>!r.key.startsWith('outfit:')||r.slot!==undefined);
  for(const uid of p.pack.owned) {
    const a=p.pack.instances[uid]!;
    if(uid!==a.template) rows.push({key:'accessory:'+a.template,slot:-1,count:1,bound:!!a.bound,
      level:a.level,lock:'异纹不可转移'});
  }
  if(p.pack.gift) rows.push({key:'gift',count:1,bound:true,lock:'新手补给'});
  return rows;
}

export function bagSize(p:Profile,items:Goods[]) {
  const size={gear:0,items:0,style:0};
  for(const row of bagRows(p,items)) size[bagKind(row.key)]++;
  return size;
}

export function giftable(p:Profile,items:Goods[]):StockRow[] {
  return stock(p,items).filter(row=>!row.lock&&!row.bound);
}

export function validTune(x:Tune) {
  return !!x && Number.isSafeInteger(x.damage) && x.damage>0 && x.damage<=9999 &&
    Array.isArray(x.base) && x.base.length===4 && x.base.every(v=>Number.isSafeInteger(v)&&v>=0&&v<=9999) &&
    weapons.some(w=>w.id===x.effect);
}

/** Complete a suit for the missing pieces' share of its current listing. */
function quotePrice(p:Profile,it:Goods,price:number) {
  if(it.kind!=='outfit') return price;
  const id=it.key.slice(7), set=outfits.find(o=>o.id===id)!;
  const need=pieces.reduce((n,x)=>n+(x.id===id&&!p.wardrobe.includes(x.key)?x.price:0),0);
  return need?Math.ceil(price*need/set.price):0;
}
export function quote(p:Profile,it:Goods) {
  return quotePrice(p,it,it.price);
}
export function originalQuote(p:Profile,it:Goods) {
  return quotePrice(p,it,it.originalPrice??it.price);
}
