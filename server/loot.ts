import { catalogFor } from './catalog';
import { isDeerRaiment } from '../assets/scripts/online/fashion';
import { doses } from '../assets/scripts/online/market';
import { randomInt } from 'node:crypto';
import { dungeons, dungeonFor } from '../assets/scripts/online/arena';
import { awardPetXp } from '../assets/scripts/online/pet-growth';
import { rewards, rareDenominator, deerRelics } from '../assets/scripts/online/progression-data';
import { currencies, weapons, outfits, offhands, pets, type Profile, type Currency } from '../assets/scripts/online/progression';
import { ownedPieces } from '../assets/scripts/online/look';
import { accessories, fragments, addOrnament } from '../assets/scripts/online/pack';
import type { Prize, DropPreview } from '../assets/scripts/online/protocol';
import { AuthError, type Store } from './store';

interface Item {
  key: string; name: string; art: string; group: string; stack: boolean;
}
export interface Drop { key: string; count: number; weight: number }
export const duelRewardPool = 'pvp-arena';
const duelSeconds = 5;
export interface DuelBaseRewards { winXpPercent: number; lossXpPercent: number; gold: number }
const defaultDuelRewards: DuelBaseRewards = {winXpPercent:25,lossXpPercent:15,gold:2000};
export interface Pool { dungeon: string; stage: number; revision: number; entries: Drop[]; seconds?: number; duplicate?: number; baseRewards?: DuelBaseRewards }

// PvP stores base rewards and card weights in the same version. PvE keeps its existing array format.
function poolContents(raw:string): {entries:Drop[];baseRewards?:DuelBaseRewards} {
  const value=JSON.parse(raw);
  return Array.isArray(value)?{entries:value}:value;
}
function poolRow(store:Store,dungeon:string,stage:number) {
  return store.db.prepare('SELECT revision,entries,seconds,duplicate FROM loot_pools WHERE dungeon=? AND stage=? ORDER BY revision DESC LIMIT 1').get(dungeon,stage)!;
}
export function duelBaseRewards(store:Store): DuelBaseRewards {
  return poolContents(String(poolRow(store,duelRewardPool,1).entries)).baseRewards ?? {...defaultDuelRewards};
}
export interface Deck {
  revision: number; cards: (Drop & Pick<Prize,'owner'|'ownerName'|'converted'>)[];
  seconds: number; duplicate: number; opens: number; picks: number; revealed: boolean;
}
const items: Item[] = [
  ...Object.entries(currencies).filter(([key])=>key!=='diamonds').map(([key,c])=>({key,name:c.name,art:'market/'+key,group:'资源',stack:true})),
  ...doses.map((_,i)=>({key:'potion/'+(i+1),name:(i+1)+'级经验药水',art:'market/xp'+(i+1),group:'经验',stack:true})),
  ...Object.entries(fragments).map(([id,name])=>({key:'fragment/'+id,name,art:'pack/shard',group:'碎片',stack:true})),
  {key:'jewel',name:'赤焰宝珠',art:'pack/ruby',group:'宝珠',stack:false},
  {key:'potion',name:'星露经验剂（旧版）',art:'pack/xp',group:'经验',stack:true},
  ...pets.map(p=>({key:'shard/'+p.id,name:p.name+'碎片',art:'pet/'+p.id,group:'宠物碎片',stack:true})),
  ...accessories.map(({id,name})=>({key:'gear/'+id,name,art:'pack/'+id,group:'饰品',stack:false})),
  ...offhands.map(({id,name})=>({key:'offhand/'+id,name,art:'offhand/'+id,group:'副手',stack:false})),
  ...weapons.map(({id,name})=>({key:'weapon/'+id,name,art:'weapon/'+id+'-01',group:'武器',stack:false})),
  ...outfits.map(({id,name})=>({key:'outfit/'+id,name,art:'hero/'+id,group:'时装',stack:false})),
  ...pets.map(({id,name})=>({key:'egg/'+id,name:name+'蛋',art:'market/egg'+id,group:'宠物蛋',stack:false})),
];
export function marketKey(code:string) {
  if(code==='jewel') return 'orb';
  if(code==='potion') return 'legacy';
  if(code==='gold'||code==='pollen') return 'currency:'+code;
  if(code==='sand'||code==='stones') return 'material:'+code;
  return code.replace(/^gear\//,'accessory/').replace('/',':');
}
function display(store:Store,item:Item) {
  const current=catalogFor(store).keyed.get(marketKey(item.key));
  const result=current?{...item,name:current.name,art:current.art}:item;
  const outfit=item.key.startsWith('outfit/')?item.key.slice(7):'';
  return isDeerRaiment(outfit)?{...result,art:'doll/clothing-'+outfit}:result;
}
const byKey = new Map(items.map(item=>[item.key,item]));
const maps = dungeons.map(({id,name,rare})=>({id,name,
  special:rare?{name:byKey.get('weapon/'+rare)!.name,chance:1/rareDenominator}:undefined,
}));
const exclusive = new Set(weapons.filter(w=>w.dropOnly).map(w=>'weapon/'+w.id));
const seedRewards = deerRelics.filter(key=>key!=='outfit:39').map(key=>key.replace(':','/'));
const ordinaryItems = items.filter(item=>!item.key.startsWith('egg/') &&
  item.key!=='outfit/39' && (!exclusive.has(item.key) || seedRewards.includes(item.key)));

// Eggs come from diamond gacha. Preserve historical dungeon weights and revisions.
function available(entries:Drop[]) {
  return entries.map(row=>row.key.startsWith('egg/')?{...row,key:'potion/2'}:row);
}

// Only upgrade exact shipped payloads. The previous migration produced
// revision 2 with the same defaults as a fresh installation's revision 1.
export function seedPools(store: Store) {
  const insert = store.db.prepare('INSERT OR IGNORE INTO loot_pools(dungeon,stage,revision,entries,updated) VALUES (?,?,?,?,?)');
  const migrate = store.db.prepare('INSERT OR IGNORE INTO loot_pools(dungeon,stage,revision,entries,updated,seconds,duplicate) VALUES (?,?,?,?,?,?,?)');
  const read = store.db.prepare('SELECT revision,entries,seconds,duplicate FROM loot_pools WHERE dungeon=? AND stage=? ORDER BY revision DESC LIMIT 1');
  const drop = (key:string, count:number, weight:number) => ({key,count,weight});
  insert.run(duelRewardPool,1,1,JSON.stringify({baseRewards:defaultDuelRewards,
    entries:[drop('gold',100,60),drop('sand',2,30),drop('potion/2',1,10)]}),Date.now());
  maps.forEach(({id}, i) => {
    const gear = drop('gear/'+accessories[i%accessories.length]!.id,1,14);
    const offhand = drop('offhand/0'+(1+i%2),1,7);
    const weapon = drop('weapon/0'+(4+i%3),1,1);
    const outfit = drop('outfit/0'+(2+i%5),1,1);
    const legacy = [
      [drop('gold',15,55),drop('gold',30,20),drop('sand',2,20),drop('stones',1,5)],
      [drop('gold',90,24),drop('sand',5,24),drop('stones',2,14),drop('jewel',1,15),gear,offhand,weapon,outfit],
    ];
    const pet = i%2 ? '01' : '02';
    const shards = rewards[id]?.shards ?? { [pet]: 1 };
    const small = [drop('sand',2,28),drop('fragment/metal',2,19), drop('fragment/gem',1,14),
      drop('fragment/dust',2,15),drop('fragment/spirit',1,14),drop('potion/2',1,10)];
    const boss = [drop('sand',5,20),drop('stones',2,16),drop('jewel',1,8),gear,offhand,weapon,outfit,
      drop('potion/3',1,13),drop('egg/'+pet,1,3),drop('potion/4',1,2),
      ...Object.entries(shards).map(([key,n])=>drop('shard/'+key,n,8))];
    const previous=[small.map(d=>d.key==='potion/2'?drop('pollen',10,10):d),
      boss.map(d=>d.key==='potion/3'?drop('pollen',25,13):d.key==='potion/4'?drop('potion',1,2):d)];
    for (const [iStage, entries] of [small,boss].entries()) {
      const stage=iStage+1;
      const old=read.get(id,stage);
      const seedBoss=id==='first-seed' && stage===2;
      const base=available(entries);
      const defaults=JSON.stringify(seedBoss ? [...seedRewards.map(key=>drop(key,1,6)),...base] : base);
      if (!old) insert.run(id,stage,1,defaults,Date.now());
      else if((old.revision===1 && old.entries===JSON.stringify(legacy[iStage])) ||
        (old.revision===1 && old.entries===JSON.stringify(previous[iStage])) ||
        (seedBoss && (old.revision===1 || old.revision===2) && old.entries===JSON.stringify(base)))
        migrate.run(id,stage,Number(old.revision)+1,defaults,Date.now(),old.seconds!,old.duplicate!);
    }
  });
}

export function adminData(store: Store) {
  const pools=store.db.prepare(`SELECT dungeon,stage,revision,entries,updated,seconds,duplicate FROM loot_pools l
    WHERE revision=(SELECT max(revision) FROM loot_pools WHERE dungeon=l.dungeon AND stage=l.stage)`)
    .all().map(row=>{
      const config=poolContents(String(row.entries));
      const fields={...row,dungeon:String(row.dungeon),stage:Number(row.stage),revision:Number(row.revision),
        seconds:Number(row.seconds),duplicate:Number(row.duplicate)};
      return row.dungeon===duelRewardPool
        ? {...fields,seconds:duelSeconds,entries:config.entries,baseRewards:config.baseRewards ?? defaultDuelRewards}
        : {...fields,entries:available(config.entries)};
    });
  return {maps:[...maps.map(m=>{
    const id=dungeonFor(m.id).rare;
    return id?{...m,special:{...m.special,name:catalogFor(store).keyed.get('weapon:'+id)!.name}}:m;
  }),{id:duelRewardPool,name:'竞技奖池',pvp:true,special:undefined}],items:ordinaryItems.map(i=>seedRewards.includes(i.key)
    ? {...display(store,i),seedBossOnly:true} : display(store,i)),pools};
}
export function savePool(store: Store, pool: Pool) {
  const {dungeon,stage,entries,revision,duplicate=5,baseRewards}=pool;
  const pvp=dungeon===duelRewardPool;
  const seconds=pvp?duelSeconds:pool.seconds??20;
  if(!Number.isInteger(seconds) || seconds<5 || seconds>45 || !Number.isInteger(duplicate) || duplicate<1 || duplicate>999)
    throw new AuthError('选牌时间须为 5 至 45 秒，重复补偿须为 1 至 999 颗强化石');
  if(!(pvp?stage===1:maps.some(m=>m.id===dungeon)&&[1,2].includes(stage)) || !Number.isSafeInteger(revision) ||
    !Array.isArray(entries) || !entries.length || entries.length>80) throw new AuthError('请选择卡池，保留 1 至 80 项奖励');
  const bounded=(n:unknown,max:number)=>typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<=max;
  if(pvp && (!baseRewards || !bounded(baseRewards.winXpPercent,100) || !bounded(baseRewards.lossXpPercent,100) ||
    !bounded(baseRewards.gold,10000000))) throw new AuthError('竞技经验比例须为 0 至 100，金币须为 0 至 10000000 的整数');
  const clean=entries.map(e=>{
    const item=byKey.get(e?.key);
    if(item && seedRewards.includes(item.key) && (dungeon!=='first-seed' || stage!==2))
      throw new AuthError('鹿王限定装备只能配置在第一颗种子的首领奖池');
    if(!item || !ordinaryItems.includes(item) || !Number.isInteger(e.count) || e.count<1 || e.count>(item.stack?9999:1) ||
        !Number.isInteger(e.weight) || e.weight<1 || e.weight>1000000) throw new AuthError('物品、数量或权重无效');
    return {key:e.key,count:e.count,weight:e.weight};
  });
  store.transaction(()=>{
    const current=store.db.prepare('SELECT max(revision) AS v FROM loot_pools WHERE dungeon=? AND stage=?').get(dungeon,stage);
    if(current?.v!==revision) throw new AuthError('该卡池已变更，请刷新后重试',409);
    store.db.prepare('INSERT INTO loot_pools(dungeon,stage,revision,entries,updated,seconds,duplicate) VALUES (?,?,?,?,?,?,?)').run(dungeon,stage,revision+1,JSON.stringify(pvp?{entries:clean,baseRewards:{winXpPercent:baseRewards!.winXpPercent,lossXpPercent:baseRewards!.lossXpPercent,gold:baseRewards!.gold}}:clean),Date.now(),seconds,duplicate);
  });
}
function poolFor(store: Store, dungeon: string, stage: number) {
  const pvp=dungeon===duelRewardPool;
  const d=pvp?undefined:dungeonFor(dungeon);
  const row=poolRow(store,dungeon,stage);
  const entries=available(poolContents(String(row.entries)).entries);
  const total=entries.reduce((sum,d)=>sum+d.weight,0);
  const rare = stage===2 && d?.rare ? { key:'weapon/'+d.rare, count:1, weight:1 } : undefined;
  return {entries,rare,total,revision:Number(row.revision),seconds:pvp?duelSeconds:Number(row.seconds),duplicate:Number(row.duplicate)};
}

// One independent roll per physical card. Operator weights only affect the
// ordinary fallback, so a rare cannot be diluted or added to another map.
export function drawCard(pool:Pick<ReturnType<typeof poolFor>,'rare'|'entries'|'total'>, roll:(max:number)=>number=randomInt):Drop {
  if (pool.rare && roll(rareDenominator)===0) return {...pool.rare};
  let draw = roll(pool.total);
  return {...pool.entries.find(d=>(draw-=d.weight)<0)!};
}
export function deal(store: Store, dungeon: string, stage: number, opens: number): Deck {
  const pool=poolFor(store,dungeon,stage);
  const cards=Array.from({length:stage===1?9:24},()=>drawCard(pool));
  const {revision,seconds,duplicate}=pool;
  return {cards,revision,seconds,duplicate,opens,picks:stage,revealed:false};
}
export function preview(store: Store, dungeon:string, wearer?: Pick<Profile,'gender'>): DropPreview[][] {
  return [1,2].map(stage=>{
    const {entries,total,rare}=poolFor(store,dungeon,stage);
    const chance = rare ? 1/rareDenominator : 0;
    // Combine identical ordinary prizes, without exposing any deck positions.
    const drops = new Map<string,Drop>();
    for(const d of entries) {
      const key = d.key+'#'+d.count;
      const item = drops.get(key);
      if (item) item.weight+=d.weight;
      else drops.set(key,{...d});
    }
    const ordinary = [...drops.values()].map(d=>{
      const key=wearer?fitDrop(wearer,d.key):d.key;
      return {...face({...d,key},store),key:marketKey(key),chance:(1-chance)*d.weight/total};
    });
    return rare ? [{...face(rare,store),key:marketKey(rare.key),chance,rare:true},...ordinary] : ordinary;
  });
}
export function face(card: Deck['cards'][number],store?:Store): Prize {
  const template=byKey.get(card.key)!;
  const {name,art}=store?display(store,template):template;
  const {count,owner,ownerName,converted}=card;
  return {name,art,count,owner,ownerName,converted};
}

// Match the garment cut before the flip receipt, bag capacity check and
// overflow delivery. Both cuts have the same stats and take a single roll.
export function fitDrop(p:Pick<Profile,'gender'>,key:string) {
  return key==='outfit/38' && p.gender==='female'?'outfit/39':key;
}

// Never replace enhanced gear. Unusable duplicates convert at grant time.
export function grantCard(p: Profile, card: Drop, duplicate=5): number {
  const {count}=card, key=fitDrop(p,card.key), [kind,id='']=key.split('/');
  const bag=p.pack;
  if (Object.prototype.hasOwnProperty.call(currencies,key)) p[key as Currency]+=count;
  else if(kind==='potion' && id) p.trade.potions[+id-1]!+=count;
  else if (kind==='potion') bag.xpPotions+=count;
  else if (kind==='shard') {
    p.shards[id]=(p.shards[id]??0)+count;
    const pet=p.pets[id];
    if(pet) awardPetXp(pet,25*count);
  }
  else if(kind==='fragment') bag.fragments[id as keyof typeof fragments]+=count;
  else if(kind==='jewel') p.trade.jewels+=count;
  else if(kind==='gear' && (!bag.owned.includes(id) || (['ruby','jade'].includes(id) && !bag.owned.includes(id+'-2')))) addOrnament(bag,id);
  else if(kind==='weapon' && !p.weapons[id]) p.weapons[id]={level:0,tier:0,active:false};
  else if(kind==='offhand' && !p.offhands[id]) p.offhands[id]={level:0,active:false};
  else if(kind==='egg') bag.eggs[id]=(bag.eggs[id]??0)+count;
  else if(kind==='outfit' && !p.outfits.includes(id)) {
    p.outfits.push(id);
    p.wardrobe=[...new Set([...p.wardrobe,...ownedPieces([id])])];
  } else {
    p.sand+=duplicate;
    return duplicate;
  }
  return 0;
}
