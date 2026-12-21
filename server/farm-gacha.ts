import { randomInt } from 'node:crypto';
import type { Barn, FarmAction, GachaConfig, GachaDraw, GachaPool, GachaPrize } from '../assets/scripts/online/farm';
import type { Attachment } from '../assets/scripts/online/market';
import { pets } from '../assets/scripts/online/progression-data';
import type { Profile } from '../assets/scripts/online/progression';
import { amount, catalogFor, check, fields } from './catalog';
import { storeOverflow } from './overflow';
import type { Store } from './store';
import { receive } from './trade';

export function gachaConfig(store:Store):GachaConfig {
  const row=store.db.prepare('SELECT version,body FROM farm_gacha ORDER BY version DESC LIMIT 1').get();
  if(row) return {version:Number(row.version),...JSON.parse(String(row.body))};
  return {
    version:1,
    coins:{price:10,rewards:[
      {key:'material:sand',count:1,weight:80},
      {key:'material:stones',count:1,weight:20},
    ]},
    diamonds:{price:5,rewards:[
      {key:'material:sand',count:5,weight:45},
      {key:'material:stones',count:2,weight:25},
      ...pets.map(p=>({key:`egg:${p.id}` as const,count:1,weight:5})),
    ]},
  };
}

function validatePool(pool:GachaPool,diamonds=false) {
  check(fields(pool,['price','rewards']) && amount(pool.price,1_000_000),'单抽价格须为 1 至 1000000 的整数');
  check(Array.isArray(pool.rewards) && amount(pool.rewards.length,20),'每个奖池需配置 1 至 20 项奖励');
  for(const row of pool.rewards) {
    check(fields(row,['key','count','weight']) && (row.key==='material:sand'||row.key==='material:stones'||
      diamonds && pets.some(p=>row.key==='egg:'+p.id || row.key==='egg:'+p.id+'-4')),
      diamonds?'钻石池仅支持强化石、进阶石和宠物蛋':'农场币池仅支持强化石和进阶石');
    check(amount(row.count,999) && amount(row.weight,1_000_000),'奖励数量须为 1 至 999，权重须为 1 至 1000000，且均为整数');
  }
}

export function saveGacha(store:Store,input:GachaConfig):GachaConfig {
  return store.transaction(()=>{
    check(fields(input,['version','coins','diamonds']) && input.version===gachaConfig(store).version,
      '奖池配置已更新，请刷新后重试');
    const {coins,diamonds}=input;
    validatePool(coins);
    validatePool(diamonds,true);
    const version=input.version+1;
    store.db.prepare('INSERT INTO farm_gacha(version,body,created) VALUES(?,?,?)')
      .run(version,JSON.stringify({coins,diamonds}),Date.now());
    return {version,coins,diamonds};
  });
}

// Called under the same write lock as the farm revision, request nonce and ledger.
export function drawGacha(store:Store,id:string,p:Profile,f:Barn,config:GachaConfig,a:Extract<FarmAction,{type:'draw'}>) {
  check(a.currency==='coins'||a.currency==='diamonds','请选择农场币或钻石');
  check(a.count===1||a.count===10,'只能单抽或十连抽');
  check(a.configVersion===config.version,'奖池已更新，请重新确认');
  const free=a.currency==='diamonds'?Math.min(a.count,p.vip?.draws??0):0;
  const {price,rewards}=config[a.currency], cost=price*(a.count-free);
  const currency=a.currency==='coins'?'农场币':'钻石';
  if(a.currency==='coins') {
    check(f.coins>=cost,'农场币不足，收获作物可获得农场币');
    f.coins-=cost;
  } else {
    check(p.diamonds>=cost,'钻石不足');
    if(free) p.vip!.draws-=free;
    p.diamonds-=cost;
  }
  const total=rewards.reduce((n,r)=>n+r.weight,0);
  const draws:GachaPrize[]=[];
  const totals=new Map<GachaPrize['key'],number>();
  for(let i=0;i<a.count;i++) {
    // A ten-pull covers exactly one milestone even when it starts mid-cycle.
    // Keep progress in the player's farm, independent of rolls and pool versions.
    const diamond=a.currency==='diamonds';
    if(diamond) f.eggDraws=((f.eggDraws??0)+1)%10;
    const guaranteed=diamond && f.eggDraws===0;
    let roll=randomInt(total);
    const {key,count}:GachaPrize=guaranteed ?
      {key:`egg:${pets[randomInt(pets.length)]!.id}-4`,count:1} :
      rewards.find(r=>(roll-=r.weight)<0)!;
    draws.push({key,count});
    totals.set(key,(totals.get(key)??0)+count);
  }
  const catalog=catalogFor(store),excess:Attachment[]=[],names:string[]=[];
  for(const [key,count] of totals) {
    receive(p,catalog.data.items,{key,count,bound:true},excess);
    names.push(catalog.keyed.get(key)!.name+' × '+count);
  }
  storeOverflow(store,id,excess);
  const draw:GachaDraw={currency:a.currency,cost,rewards:draws,mailed:excess.length>0};
  const message='扭蛋 '+a.count+' 次，'+(free?'抵扣 '+free+' 次，':'')+'花费 '+cost+' '+currency+'，获得'+names.join('、')+(draw.mailed?'，背包放不下的奖励已寄至邮箱':'');
  return {draw,message};
}
