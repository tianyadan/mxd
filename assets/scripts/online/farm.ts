import type { Profile } from './progression';

// Positions double as persistent crop IDs and art indices. Append new crops at the end.
const rows:[string,number,number,number,number,number,number,number][] = [
  ['胡萝卜',1,1,12,5,5,5,3],
  ['大白菜',1,3,18,6,6,7,4],
  ['西红柿',1,6,25,7,8,10,5],
  ['玉米',2,12,36,8,10,14,6],
  ['草莓',3,25,48,8,14,20,8],
  ['南瓜',4,45,65,9,17,28,10],
  ['西瓜',5,90,80,10,22,38,12],
  ['葡萄',6,180,110,10,31,52,15],
  ['水蜜桃',7,300,145,11,38,68,18],
  ['菠萝',8,480,180,12,45,86,21],
  ['橙子',9,720,215,13,52,105,25],
  ['苹果',10,1440,260,15,58,130,30],
];
export const crops = rows.map(([name,level,minutes,price,yieldCount,sell,xp,food],id) =>
  ({id,name,level,minutes,price,yieldCount,sell,xp,food}));
export const thresholds = [0,40,110,210,360,580,900,1350,1950,2800];
export const farmLevel = (xp:number) => thresholds.filter(v=>v<=xp).length;
export const land = [
  {name:'荒地',cost:0,level:1,extra:0,speed:0},
  {name:'沃土',cost:60,level:1,extra:0,speed:0},
  {name:'红土',cost:240,level:2,extra:2,speed:10},
  {name:'黑土',cost:680,level:4,extra:5,speed:20},
];
export const fertilizerPrice=8;
export const care={water:15,fertilize:25};
export const growthTime=(crop:number,soil:number)=>crops[crop]!.minutes*600*(100-land[soil]!.speed);
export const production=(crop:number,soil:number)=>crops[crop]!.yieldCount+land[soil]!.extra;
export const pickLimit=(crop:number,soil:number)=>Math.floor(production(crop,soil)/3);
export const exchanges = [
  {crop:0,count:8,key:'material:sand'},
  {crop:1,count:8,key:'potion:1'},
  {crop:2,count:12,key:'material:stones'},
  {crop:4,count:5,key:'potion:2'},
  {crop:7,count:6,key:'potion:3'},
  {crop:3,count:8,key:'petPill'},
];
export type GachaCurrency = 'coins'|'diamonds';
export interface GachaPrize {
  key:'material:sand'|'material:stones'|`egg:${string}`;
  count:number;
}
export interface GachaPool {
  price:number;
  rewards:(GachaPrize & {weight:number})[];
}
export interface GachaConfig {
  version:number;
  coins:GachaPool;
  diamonds:GachaPool;
}
export interface GachaDraw {
  currency:GachaCurrency;
  cost:number;
  rewards:GachaPrize[];
  mailed:boolean;
}
export type FarmAction =
  | {type:'land';plot:number}
  | {type:'buy';item:number|'fertilizer';count:number}
  | {type:'sow';plot:number|'all';crop:number}
  | {type:'water'|'harvest';plot:number|'all'}
  | {type:'fertilize'|'steal';plot:number}
  | {type:'sell';crop:number;count:number}
  | {type:'exchange';recipe:number;count:number}
  | {type:'draw';currency:GachaCurrency;count:1|10;configVersion:number}
  | {type:'feed';crop:number;pet:string;count:number}
  | {type:'follow';pet:string};

export interface FarmRequest {
  owner?:string; nonce?:string; revision?:number; action?:FarmAction;
}
export interface Plant {
  crop:number; sown:number; ready:number; water:boolean; fertilize:boolean;
}
export interface Plot {
  soil:number;
  plant?:Plant & {picked:number;mine:boolean};
}
export interface Barn {
  eggDraws?:number; // Diamond pool draws since the last guaranteed four-star egg.
  seeds:number[]; stock:number[]; fertilizer:number; coins:number;
  log:{at:number;text:string}[];
}
export interface FarmBoard {
  owner:string; name:string; revision:number; now:number; xp:number;
  plots:Plot[]; buddy:string; buddyLevel?:number;
  home?:Barn & {vipDraws?:number;gold:number;diamonds:number;gacha:GachaConfig;active:string;pets:Profile['pets'];friends:{id:string;name:string;open:boolean;ripe:number}[]};
  draw?:GachaDraw;
  message?:string;
}
export const pickable=(plot:Plot,now:number)=>{
  const p=plot.plant;
  return !!p && now>=p.ready && !p.mine && p.picked<pickLimit(p.crop,plot.soil);
};
