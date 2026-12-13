import { randomInt } from 'node:crypto';
import { dungeons } from '../assets/scripts/online/arena';
import { currencies, weapons, outfits, offhands, pets, type Profile, type Currency } from '../assets/scripts/online/progression';
import { ownedPieces } from '../assets/scripts/online/look';
import { accessories, fragments, addOrnament } from '../assets/scripts/online/pack';
import type { Prize } from '../assets/scripts/online/protocol';
import { AuthError, type Store } from './store';

interface Item {
  key: string; name: string; art: string; group: string; stack: boolean;
}
export interface Drop { key: string; count: number; weight: number }
export interface Pool { dungeon: string; stage: number; revision: number; entries: Drop[]; seconds?: number; duplicate?: number }
export interface Deck {
  revision: number; cards: (Drop & Pick<Prize,'owner'|'ownerName'|'converted'>)[];
  seconds: number; duplicate: number; opens: number; picks: number; revealed: boolean;
}
const items: Item[] = [
  ...Object.entries(currencies).map(([key,c])=>({key,name:c.name,art:key==='stones'?'pack/stone':'ui/'+c.icon,group:'资源',stack:true})),
  ...Object.entries(fragments).map(([id,name])=>({key:'fragment/'+id,name,art:'pack/shard',group:'碎片',stack:true})),
  {key:'jewel',name:'赤焰宝珠',art:'pack/ruby',group:'宝珠',stack:false},
  ...accessories.map(({id,name})=>({key:'gear/'+id,name,art:'pack/'+id,group:'饰品',stack:false})),
  ...offhands.map(({id,name})=>({key:'offhand/'+id,name,art:'offhand/'+id,group:'副手',stack:false})),
  ...weapons.map(({id,name})=>({key:'weapon/'+id,name,art:'weapon/'+id+'-01',group:'武器',stack:false})),
  ...outfits.map(({id,name})=>({key:'outfit/'+id,name,art:'hero/'+id,group:'时装',stack:false})),
  ...pets.map(({id,name})=>({key:'egg/'+id,name:name+'蛋',art:'pack/egg'+id,group:'宠物蛋',stack:false})),
];
const byKey = new Map(items.map(item=>[item.key,item]));
const maps = dungeons.map(({id,name})=>({id,name}));

// Defaults only seed missing pools, never replace operator edits.
export function seedPools(store: Store) {
  const insert = store.db.prepare('INSERT OR IGNORE INTO loot_pools(dungeon,stage,revision,entries,updated) VALUES (?,?,1,?,?)');
  const drop = (key:string, count:number, weight:number) => ({key,count,weight});
  maps.forEach(({id}, i) => {
    insert.run(id,1,JSON.stringify([drop('gold',15,55),drop('gold',30,20),drop('sand',2,20),drop('stones',1,5)]),Date.now());
    insert.run(id,2,JSON.stringify([
      drop('gold',90,24),drop('sand',5,24),drop('stones',2,14),drop('jewel',1,15),
      drop('gear/'+accessories[i%accessories.length]!.id,1,14),drop('offhand/0'+(1+i%2),1,7),
      drop('weapon/0'+(4+i%3),1,1),drop('outfit/0'+(2+i%5),1,1),
    ]),Date.now());
  });
}
export function adminData(store: Store) {
  const pools=store.db.prepare(`SELECT dungeon,stage,revision,entries,updated,seconds,duplicate FROM loot_pools l
    WHERE revision=(SELECT max(revision) FROM loot_pools WHERE dungeon=l.dungeon AND stage=l.stage)`)
    .all().map(row=>({...row,entries:JSON.parse(String(row.entries))}));
  return {maps,items,pools};
}
export function savePool(store: Store, pool: Pool) {
  const {dungeon,stage,entries,revision,seconds=20,duplicate=5}=pool;
  if(!Number.isInteger(seconds) || seconds<5 || seconds>45 || !Number.isInteger(duplicate) || duplicate<1 || duplicate>999)
    throw new AuthError('选牌时间须为 5 至 45 秒，重复补偿须为 1 至 999 颗强化石');
  if(!maps.some(m=>m.id===dungeon) || ![1,2].includes(stage) || !Number.isSafeInteger(revision) ||
    !Array.isArray(entries) || !entries.length || entries.length>80) throw new AuthError('请选择副本和关卡，保留 1 至 80 项奖励');
  const clean=entries.map(e=>{
    const item=byKey.get(e?.key);
    if(!item || !Number.isInteger(e.count) || e.count<1 || e.count>(item.stack?9999:1) ||
        !Number.isInteger(e.weight) || e.weight<1 || e.weight>1000000) throw new AuthError('物品、数量或权重无效');
    return {key:e.key,count:e.count,weight:e.weight};
  });
  store.transaction(()=>{
    const current=store.db.prepare('SELECT max(revision) AS v FROM loot_pools WHERE dungeon=? AND stage=?').get(dungeon,stage);
    if(current?.v!==revision) throw new AuthError('该卡池已变更，请刷新后重试',409);
    store.db.prepare('INSERT INTO loot_pools(dungeon,stage,revision,entries,updated,seconds,duplicate) VALUES (?,?,?,?,?,?,?)').run(dungeon,stage,revision+1,JSON.stringify(clean),Date.now(),seconds,duplicate);
  });
}
export function deal(store: Store, dungeon: string, stage: number, opens: number): Deck {
  const row=store.db.prepare('SELECT revision,entries,seconds,duplicate FROM loot_pools WHERE dungeon=? AND stage=? ORDER BY revision DESC LIMIT 1').get(dungeon,stage)!;
  const entries:Drop[]=JSON.parse(String(row.entries));
  const total=entries.reduce((sum,d)=>sum+d.weight,0);
  const cards=Array.from({length:stage===1?9:24},()=>{
    let draw=randomInt(total);
    return {...entries.find(d=>(draw-=d.weight)<0)!};
  });
  return {cards,revision:Number(row.revision),seconds:Number(row.seconds),duplicate:Number(row.duplicate),opens,picks:stage,revealed:false};
}
export function face(card: Deck['cards'][number]): Prize {
  const {name,art}=byKey.get(card.key)!;
  const {count,owner,ownerName,converted}=card;
  return {name,art,count,owner,ownerName,converted};
}

// Never replace enhanced gear. Unusable duplicates convert at grant time.
export function grantCard(p: Profile, card: Drop, duplicate=5): number {
  const {key,count}=card, [kind,id='']=key.split('/');
  const bag=p.pack;
  if (Object.prototype.hasOwnProperty.call(currencies,key)) p[key as Currency]+=count;
  else if(kind==='fragment') bag.fragments[id as keyof typeof fragments]+=count;
  else if(kind==='jewel' && bag.studies.jewel<5) bag.studies.jewel++;
  else if(kind==='gear' && (!bag.owned.includes(id) || (['ruby','jade'].includes(id) && !bag.owned.includes(id+'-2')))) addOrnament(bag,id);
  else if(kind==='weapon' && !p.weapons[id]) p.weapons[id]={level:0,tier:0,active:false};
  else if(kind==='offhand' && !p.offhands[id]) p.offhands[id]={level:0,active:false};
  else if(kind==='egg' && !bag.eggs[id] && !p.pets[id]) bag.eggs[id]=1;
  else if(kind==='outfit' && !p.outfits.includes(id)) {
    p.outfits.push(id);
    p.wardrobe=[...new Set([...p.wardrobe,...ownedPieces([id])])];
  } else {
    p.sand+=duplicate;
    return duplicate;
  }
  return 0;
}
