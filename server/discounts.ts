import type { CatalogData, Goods } from '../assets/scripts/online/market';
import { pieces } from '../assets/scripts/online/look';
import { recipes } from '../assets/scripts/online/pack';
import { outfits } from '../assets/scripts/online/progression-data';
import { amount, catalogFor, check, fields } from './catalog';
import type { Store } from './store';

interface Discount {
  revision:number;
  enabled:boolean;
  name:string;
  percent:number;
  start:string;
  end:string;
  annual:boolean;
  excludedKeys:string[];
  excludedCategories:string[];
}

const defaults:Discount={
  revision:0,enabled:true,name:'双旦商城',percent:80,
  start:'2026-12-21T00:00',end:'2027-01-31T23:59',annual:true,
  excludedKeys:[],excludedCategories:[],
};
const beijing=8*3600_000;
const minute=60_000;
const timestamp=(s:string)=>Date.parse(s+'+08:00');
const yearAt=(time:number)=>new Date(time+beijing).getUTCFullYear();

function validTime(s:string) {
  if(typeof s!=='string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) return false;
  const time=timestamp(s);
  return Number.isFinite(time) && new Date(time+beijing).toISOString().slice(0,16)===s;
}
function inYear(s:string,year:number) {
  const day=new Date(timestamp(s)+beijing),month=day.getUTCMonth();
  day.setUTCFullYear(year);
  // An annual schedule containing Feb 29 runs only when that date exists.
  return day.getUTCMonth()===month ? day.getTime()-beijing : NaN;
}

// The admin form specifies the last included minute. Expose a half-open
// interval to consumers so they can schedule a refresh without a grace period.
function windowFor(config:Discount,now:number) {
  const {start,end,annual}=config;
  if (!annual) return {startsAt:timestamp(start),endsAt:timestamp(end)+minute};
  const crossesYear=Number(end.slice(4)<start.slice(4)),current=yearAt(now);
  // Include a possible cross-year window, and the longest gap between leap years.
  for(let year=current-1;year<=current+8;year++) {
    const startsAt=inYear(start,year),endsAt=inYear(end,year+crossesYear)+minute;
    if(endsAt>now && startsAt<endsAt) return {startsAt,endsAt};
  }
  throw Error('年度活动日期无效');
}

export function discountConfig(store:Store,now=Date.now()) {
  const row=store.db.prepare('SELECT revision,config FROM market_discounts ORDER BY revision DESC LIMIT 1').get();
  const config:Discount=row ? {...JSON.parse(String(row.config)),revision:Number(row.revision)}
    : {...defaults,excludedKeys:[],excludedCategories:[]};
  const {startsAt,endsAt}=windowFor(config,now);
  return {...config,startsAt,endsAt,active:config.enabled && startsAt<=now && now<endsAt};
}

export function saveDiscount(store:Store,input:Discount,now=Date.now()) {
  return store.transaction(()=>{
    const current=discountConfig(store,now);
    check(fields(input,[...Object.keys(defaults),'active','startsAt','endsAt']),'活动参数无效');
    const {revision,name,enabled,annual,start,end,percent,excludedKeys,excludedCategories}=input;
    check(current.revision===revision,'折扣配置已更新，请刷新后重试');
    check(typeof name==='string' && name===name.trim() && name.length && [...name].length<=20 &&
      !/[<>&"'\x00-\x1f\x7f]/.test(name),'活动名称须为 1 至 20 字');
    check(typeof enabled==='boolean' && typeof annual==='boolean','活动开关无效');
    check(amount(percent,99),'折扣支付比例须为 1 至 99 的整数');
    check(validTime(start) && validTime(end) && (annual || start<=end),'请检查活动起止时间');
    const items=catalogFor(store).data.items.filter(item=>item.shop || item.hairBundle);
    const subset=(values:string[],valid:Set<string>)=>Array.isArray(values) && values.length<=valid.size &&
      new Set(values).size===values.length && values.every(x=>valid.has(x));
    check(subset(excludedKeys,new Set(items.map(item=>item.key))),'排除商品不存在或重复');
    check(subset(excludedCategories,new Set([...items.map(item=>item.category),...current.excludedCategories])),
      '排除分类不存在或重复');
    const config={name,enabled,annual,start,end,percent,excludedKeys,excludedCategories};
    store.db.prepare('INSERT INTO market_discounts(revision,config) VALUES(?,?)')
      .run(revision+1,JSON.stringify(config));
    cache.delete(store);
    return discountConfig(store,now);
  });
}

// A physical part and its share in a completed outfit are interchangeable.
// Protect both paths, including a standalone purchase followed by a completion.
function goldFloors(keyed:Map<string,Goods>) {
  const floors=new Map<string,number>();
  for(const set of outfits) {
    const outfit=keyed.get('outfit:'+set.id)!;
    if(!outfit.listed || outfit.currency!=='gold') continue;
    const group=[outfit];
    let minimum=outfit.sell;
    for(const part of pieces) if(part.id===set.id && part.price) {
      const piece=keyed.get('piece:'+part.key)!;
      minimum=Math.max(minimum,Math.ceil(piece.sell*set.price/part.price));
      if(piece.listed && piece.currency==='gold') {
        group.push(piece);
        floors.set(piece.key,Math.max(piece.sell,Math.ceil(outfit.sell*part.price/set.price)));
      }
    }
    floors.set(outfit.key,minimum);
    // Never raise an admin's low price. Leave the entire group at list price
    // when even one piece already costs less than its share of the resale value.
    if(group.some(item=>item.price<floors.get(item.key)!)) {
      for(const item of group) floors.set(item.key,item.price);
    }
  }
  // Include recipes where the crafted output can be resold for gold.
  for(const r of recipes) {
    if(r.kind==='egg') continue;
    const key='fragment:'+r.ingredient;
    const output=r.kind==='sand'?'material:sand':r.kind+':'+r.output;
    const value=(keyed.get(output)?.sell??0)*(r.kind==='sand'?3:1);
    floors.set(key,Math.max(floors.get(key)??0,Math.ceil(value/r.cost)));
  }
  return floors;
}

function buildCatalog(base:ReturnType<typeof catalogFor>,config:ReturnType<typeof discountConfig>,revision:number) {
  const data:CatalogData={revision,items:base.data.items};
  if(!config.active) return {data,keyed:base.keyed};
  data.discount={name:config.name,percent:config.percent,endsAt:config.endsAt};
  const keys=new Set(config.excludedKeys), categories=new Set(config.excludedCategories);
  const floors=goldFloors(base.keyed);
  data.items=data.items.map((item):Goods=>{
    if(!(item.shop && item.listed || item.hairBundle) || keys.has(item.key) || categories.has(item.category)) return item;
    const minimum=item.currency==='gold'?Math.max(item.sell,floors.get(item.key)??0):0;
    const price=Math.max(1,minimum,Math.ceil(item.price*config.percent/100));
    return price<item.price ? {...item,price,originalPrice:item.price} : item;
  });
  return {data,keyed:new Map(data.items.map(item=>[item.key,item]))};
}

const cache=new WeakMap<Store,ReturnType<typeof buildCatalog>>();
export function playerCatalog(store:Store,now=Date.now()) {
  const base=catalogFor(store),config=discountConfig(store,now);
  // Every save advances by more than all possible calendar phases combined.
  // Include the season year to invalidate even orders left open for a full year.
  const phase=!config.enabled ? 0 : config.annual ? yearAt(config.startsAt)*2+Number(config.active)
    : now<config.startsAt ? 0 : config.active ? 1 : 2;
  const revision=base.data.revision+config.revision*32768+phase;
  const previous=cache.get(store);
  if(previous?.data.revision===revision) return previous;
  const catalog=buildCatalog(base,config,revision);
  cache.set(store,catalog);
  return catalog;
}
