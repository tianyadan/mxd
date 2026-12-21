import { defaultCatalog, qualities, validTune, type Goods, type WeaponTemplate } from '../assets/scripts/online/market';
import type { Store } from './store';

const defaults=defaultCatalog();
const formerNames:Record<string,string>={'weapon:07':'爱心回力标','weapon:08':'远古竹枪','weapon:09':'牛头怪','weapon:10':'疯狂小鸡',
  'egg:03':'绿芽一星宠物蛋','egg:03-4':'绿芽四星宠物蛋','shard:03':'绿芽碎片'};
const cache=new WeakMap<Store,ReturnType<typeof load>>();
function load(store:Store,revision:number) {
  const items=defaults.items.map(item=>({...item}));
  const keyed=new Map(items.map(item=>[item.key,item]));
  const tuning:Record<string,WeaponTemplate>={};
  for(const row of store.db.prepare('SELECT code,patch FROM market_edits ORDER BY revision').all()) {
    const item=keyed.get(String(row.code));
    if(!item || item.kind==='vipCard') continue;
    const patch=JSON.parse(String(row.patch));
    // Older stat edits also saved the default name. Keep actual custom names.
    if(patch.name && patch.name===formerNames[item.key]) {
      patch.name=defaults.items.find(x=>x.key===item.key)!.name;
    }
    if(patch.weapon) {
      // Older editors only knew damage, base and effect. Replay their changes
      // without dropping either the default depth or a later admin selection.
      const id=item.key.slice(7);
      tuning[id]={...tuning[id],...patch.weapon};
      patch.weapon={...item.weapon,...patch.weapon};
    }
    Object.assign(item,patch);
    if(item.retired) {
      const original=defaults.items.find(x=>x.key===item.key)!;
      if(patch.listed!==undefined) item.hairBundle=!!original.hairBundle && patch.listed===true;
      item.listed=false; item.shop=false; item.sell=0;
    }
    if(!item.shop || item.kind==='weapon' && item.quality==='传说') item.listed=false;
  }
  return {data:{revision,items},keyed,tuning};
}
export function catalogFor(store:Store) {
  const revision=Number(store.db.prepare('SELECT max(revision) AS rev FROM market_edits').get()!.rev??0);
  const current=cache.get(store);
  if(current?.data.revision===revision) return current;
  const next=load(store,revision);
  cache.set(store,next);
  return next;
}
export function check(condition:unknown,message:string):asserts condition {
  if(!condition) throw Error(message);
}
export const amount=(x:unknown,max=9999,min=1):x is number =>
  typeof x==='number' && Number.isSafeInteger(x) && x>=min && x<=max;
export const fields=(obj:unknown,names:string[])=>!!obj && typeof obj==='object' && !Array.isArray(obj) &&
  Object.keys(obj).every(k=>names.includes(k));
const title=(s:string,n:number)=>typeof s==='string' && s.trim()===s && s.length>0 && [...s].length<=n &&
  !/[<>&"'\x00-\x1f\x7f]/.test(s);
export function patchItem(store:Store,key:string,revision:number,patch:Partial<Goods>) {
  const {keyed,data}=catalogFor(store);
  check(data.revision===revision,'商品已更新，请刷新后重试');
  const item=keyed.get(key);
  check(item && !item.retired && fields(patch,['name','category','quality','sell','price','listed','currency','weapon']) &&
    Object.keys(patch).length,'商品参数无效');
  const next={...item,...patch};
  if(next.kind==='weapon' && next.quality==='传说') {
    check(!patch.listed,'传说武器不可上架');
    next.listed=false;
  }
  if(next.kind==='renameCard') check(next.currency==='diamonds' && next.quality==='史诗','改名卡仅支持史诗品质和钻石定价');
  if(next.kind==='genderCard') check(next.currency==='diamonds' && next.quality==='史诗','变性卡仅支持史诗品质和钻石定价');
  check(next.kind!=='gift','补给礼盒不可修改');
  check(next.kind!=='vipCard','VIP 体验卡不可修改、上架或出售');
  check(title(next.name,24)&&title(next.category,12)&&qualities.includes(next.quality),'请检查名称、分类和品质');
  check(typeof next.listed==='boolean' && amount(next.sell,1_000_000,0) &&
    amount(next.price,1_000_000,next.listed?1:0) && ['gold','pollen','diamonds'].includes(next.currency),'价格或币种无效');
  check(!next.listed || item.shop,'该物品不支持上架');
  check(next.kind!=='currency'||!next.sell,'货币不可出售');
  check(!next.listed || next.currency!=='gold'||next.sell<=next.price,'回收价不能高于金币售价');
  if('weapon' in patch) {
    check(item.kind==='weapon' && patch.weapon && validTune(patch.weapon) &&
      fields(patch.weapon,['base','damage','effect','craterStars']),'武器配置无效');
    if('craterStars' in patch.weapon) check(amount(patch.weapon.craterStars,5),'地图破坏深度须为 1 至 5 星整数');
  }
  store.db.prepare('INSERT INTO market_edits(code,patch,created) VALUES(?,?,?)').run(key,JSON.stringify(patch),Date.now());
  cache.delete(store);
}

export type Sanction='mute'|'login'|'pvp'|'pve';
export function until(store:Store,id:string,mode:Sanction) {
  return Number(store.db.prepare('SELECT expires FROM sanctions WHERE user_id=? AND mode=? AND expires>?')
    .get(id,mode,Date.now())?.expires??0);
}
