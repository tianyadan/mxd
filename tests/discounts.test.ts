import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { newProfile, type ProfileAction } from '../assets/scripts/online/progression';
import { Store } from '../server/store';
import { Camp } from '../server/camp';
import { tradeAction } from '../server/trade';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { adminCall, setupAdmin } from './admin-client';
import { gameServer } from '../server/http';
import { catalogFor, patchItem } from '../server/catalog';
import { discountConfig, playerCatalog, saveDiscount } from '../server/discounts';
import { quote, originalQuote, type CatalogData } from '../assets/scripts/online/market';
import { marketHairOffer } from '../web/market-view';

const start=Date.parse('2026-12-20T16:00Z'), end=Date.parse('2027-01-31T16:00Z');
function fixture(t:TestContext) {
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const p=newProfile('星轨','female');
  p.diamonds=500;
  p.pollen=500;
  const trade=(a:ProfileAction,now=start)=>tradeAction(store,p,a,[],now);
  return {store,p,trade};
}

test('双旦按北京时间换价，跨界旧购物车不能扣款',async t=>{
  const {store,p,trade}=fixture(t);
  const id=store.authenticate(await store.register('月光','123456','female'));
  let now=start-1;
  const camp=new Camp(store,()=>now);
  const revision=()=>camp.state(id).marketRevision!;
  const before=revision();
  const buy=(revision:number)=>trade({type:'checkout',revision,lines:[{key:'material:sand',count:2}]},now);
  now=start;
  const during=revision();
  assert.notEqual(during,before);
  const gold=p.gold;
  assert.throws(()=>buy(before),/更新/);
  now=end-1;
  buy(during);
  assert.equal(p.gold,gold-96);
  now=end;
  assert.throws(()=>buy(during),/更新/);
  assert.throws(()=>buy(before),/更新/);
  assert.equal(p.gold,gold-96);
  buy(revision());
  assert.equal(p.gold,gold-216);
  now=Date.parse('2027-12-20T16:00Z');
  assert.throws(()=>buy(during),/更新/);
  buy(revision());
  assert.equal(p.gold,gold-312);
});

test('年度活动预告指向最近一轮，后台原价不会被玩家报价覆盖',t=>{
  const {store}=fixture(t);
  const preview=discountConfig(store,start-1);
  assert.deepEqual([preview.active,preview.startsAt,preview.endsAt],[false,start,end]);
  assert.equal(discountConfig(store,start).active,true);
  assert.equal(discountConfig(store,end-1).active,true);
  const next=discountConfig(store,end);
  assert.deepEqual([next.active,next.startsAt,next.endsAt],
    [false,Date.parse('2027-12-20T16:00Z'),Date.parse('2028-01-31T16:00Z')]);
  const sales=playerCatalog(store,start);
  assert.equal(sales.data.discount?.percent,80);
  assert.equal(sales.keyed.get('renameCard')!.price,79);
  assert.equal(sales.keyed.get('renameCard')!.originalPrice,98);
  assert.equal(catalogFor(store).keyed.get('renameCard')!.price,98);
  assert.equal(playerCatalog(store,end).data.discount,undefined);
});

test('一分钟单次活动只给未排除的商品换价，改动配置立即撤销旧报价',t=>{
  const {store,p,trade}=fixture(t);
  const prior=playerCatalog(store,start).data.revision;
  const current=discountConfig(store,start);
  const config=saveDiscount(store,{...current,annual:false,start:'2026-12-21T00:01',end:'2026-12-21T00:01',
    percent:65,excludedKeys:['renameCard'],excludedCategories:['装备']},start);
  assert.equal(config.active,false);
  assert.throws(()=>saveDiscount(store,current),/更新/);
  const now=start+60_000;
  const {data,keyed}=playerCatalog(store,now);
  assert.equal(playerCatalog(store,now-1).data.discount,undefined);
  assert.equal(playerCatalog(store,now+59_999).data.discount?.percent,65);
  assert.equal(playerCatalog(store,now+60_000).data.discount,undefined);
  assert.equal(playerCatalog(store,Date.parse('2027-12-20T16:01Z')).data.discount,undefined);
  assert.equal(keyed.get('renameCard')!.price,98);
  assert.equal(keyed.get('weapon:16')!.price,450);
  assert.equal(keyed.get('genderCard')!.price,129);
  const buy=(revision:number)=>trade({type:'checkout',revision,lines:[
    {key:'genderCard',count:2},{key:'renameCard',count:1},{key:'material:stones',count:3},
  ]},now);
  assert.throws(()=>buy(prior),/更新/);
  buy(data.revision);
  assert.equal(p.diamonds,144);
  assert.equal(p.pollen,461);
  saveDiscount(store,{...config,enabled:false});
  assert.throws(()=>buy(data.revision),/更新/);
  assert.equal(playerCatalog(store,now).keyed.get('genderCard')!.price,198);
});

test('后台拒绝越界折扣、伪造商品、重复选项、无效时间和多余字段',t=>{
  const {store}=fixture(t);
  const config=discountConfig(store,start);
  for(const patch of [{percent:0},{percent:-5},{percent:100},{percent:14.5},{percent:'80'},{enabled:1},
    {annual:'true'},{start:'2026-02-29T00:00'},{end:'2027-01-31T24:00'},{start:'2026-02-01'},
    {annual:false,end:'2026-01-01T00:00'},{excludedKeys:['missing']},{excludedCategories:['missing']},
    {excludedKeys:['renameCard','renameCard']},{excludedCategories:'服饰'},{name:'<script>'},{price:0}]) {
    assert.throws(()=>saveDiscount(store,{...config,...patch} as never,start),/无效|时间|名称|整数|重复/);
  }
  assert.deepEqual(discountConfig(store,start),config);
});

test('折扣保留最低单位和回收下限，整套补齐也无法买卖散件赚金币',t=>{
  const {store,p,trade}=fixture(t);
  saveDiscount(store,{...discountConfig(store,start),percent:1});
  patchItem(store,'outfit:17',0,{currency:'gold',price:200,sell:0});
  const {data,keyed}=playerCatalog(store,start);
  assert.equal(keyed.get('material:sand')!.price,6);
  assert.equal(keyed.get('renameCard')!.price,1);
  const buy=(key:string)=>trade({type:'checkout',revision:data.revision,lines:[{key,count:1}]});
  buy('outfit:17');
  const balance=p.gold;
  trade({type:'sell',key:'piece:hat:17',count:1,bound:false,revision:data.revision});
  assert.equal(p.gold,balance+40);
  buy('outfit:17');
  assert(p.gold<=balance);
});

test('折扣整套按缺件计价，发型按发片汇总，结算与显示一致',t=>{
  const {store,p,trade}=fixture(t);
  const {data,keyed}=playerCatalog(store,start);
  const revision=data.revision;
  p.wardrobe.push('hat:17');
  const outfit=keyed.get('outfit:17')!;
  assert.equal(quote(p,outfit),48);
  assert.equal(originalQuote(p,outfit),60);
  trade({type:'checkout',revision,lines:[{key:outfit.key,count:1}]});
  assert.equal(p.pollen,452);
  const offer=marketHairOffer(p,data.items,'34')!;
  assert.equal(offer.costs.pollen,38);
  assert.equal(offer.originalCosts.pollen,46);
  trade({type:'checkout',revision,lines:offer.lines,hairStyle:'34'});
  assert.equal(p.pollen,414);
});

test('无卡改名必须确认活动价，价格调整令旧改名报价失效',t=>{
  const {store,p,trade}=fixture(t);
  const revision=playerCatalog(store,start).data.revision;
  const rename=(price:number)=>trade({type:'rename',nickname:'北辰',purchase:{revision,price}});
  assert.throws(()=>rename(98),/更新/);
  patchItem(store,'renameCard',0,{price:99});
  assert.throws(()=>rename(79),/更新/);
  trade({type:'rename',nickname:'北辰',purchase:{revision:playerCatalog(store,start).data.revision,price:80}});
  assert.equal(p.diamonds,420);
});

test('修炼快捷购买同时展示原价和活动小计，并按显示的版本结算',async t=>{
  const {store,p,trade}=fixture(t);
  const {installCatalog,listings}=await import('../web/catalog');
  const {TrainingView}=await import('../web/training-view');
  t.after(()=>installCatalog(listings));
  installCatalog(playerCatalog(store,start).data);
  p.level=25; p.pollen=720;
  let confirm:(()=>void)|undefined;
  const html=new TrainingView().dialog(p,{page:'buy',count:10},{
    now:start,open:()=>{},send:trade,button:(html,click)=>{
      if(html==='确认购买') confirm=click;
      return html;
    },
  });
  assert(html.includes('400 点券'));
  assert(html.includes('500 点券'));
  assert(confirm);
  confirm();
  assert.equal(p.pollen,320);
  assert.equal(p.trade.trainingPotions,10);
});

test('年度 2 月 29 日档期跳过非闰年，录入跨年档期会保留当年最近一轮',t=>{
  const {store}=fixture(t);
  const leap=saveDiscount(store,{...discountConfig(store),start:'2028-02-29T11:00',end:'2028-02-29T20:00'},
    Date.parse('2096-03-01T00:00Z'));
  assert.equal(leap.startsAt,Date.parse('2104-02-29T03:00Z'));
  assert.equal(discountConfig(store,leap.startsAt).active,true);
  const wrapped=saveDiscount(store,{...leap,start:'2028-12-23T12:00',end:'2028-01-02T12:00'},start);
  assert.equal(wrapped.startsAt,Date.parse('2026-12-23T04:00Z'));
  assert.equal(wrapped.endsAt,Date.parse('2027-01-02T04:01Z'));
});

test('碎片活动价不能低于可合成物品的回收价值',t=>{
  const {store}=fixture(t);
  patchItem(store,'fragment:dust',0,{price:10,currency:'gold',listed:true});
  saveDiscount(store,{...discountConfig(store),percent:10});
  // 4 dust produce three stones, each recoverable for 6 coins.
  assert.equal(playerCatalog(store,start).keyed.get('fragment:dust')!.price,5);
});

for(const price of [12,60]) test('先用 '+price+' 金币原价的散件补齐整套，回收不能超过总支出',t=>{
  const {store,p,trade}=fixture(t);
  saveDiscount(store,{...discountConfig(store,start),percent:1});
  patchItem(store,'outfit:17',0,{currency:'gold',price:200,sell:160});
  patchItem(store,'piece:hat:17',1,{currency:'gold',price,sell:1});
  const {revision}=playerCatalog(store,start).data;
  const before=p.gold;
  for(const key of ['piece:hat:17','outfit:17']) trade({type:'checkout',revision,lines:[{key,count:1}]});
  trade({type:'sell',key:'outfit:17',count:1,bound:false,revision});
  assert(p.gold<=before);
});

test('HTTP 仅管理员可保存活动，保存后玩家目录、活动页及实际结算立即同步',async t=>{
  const {server,stop}=gameServer(':memory:','web');
  t.after(async()=>{const closed=once(server,'close');stop();await closed;});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const address=server.address();
  assert(address && typeof address!=='string');
  const origin='http://127.0.0.1:'+address.port;
  const admin=await setupAdmin(origin);
  const settings=(input?:object)=>adminCall(origin,'discounts',input,{cookie:admin});
  const login=await fetch(origin+'/api/register',{method:'POST',headers:{origin,'Content-Type':'application/json'},
    body:JSON.stringify({name:'星火旅人',password:'starlight-2026',gender:'female'})});
  const initial=await login.json();
  const cookie=login.headers.get('set-cookie')!.split(';')[0]!;
  assert.equal((await adminCall(origin,'discounts',{}, {cookie})).status,401);
  const current=await (await settings()).json();
  assert.equal((await settings({...current,percent:0})).status,400);
  const next=await settings({...current,percent:55,start:'2026-01-01T00:00',end:'2026-12-31T23:59'});
  assert.equal(next.status,200);
  assert.equal((await next.json()).active,true);
  const get=async(path:string)=>(await fetch(origin+'/api/'+path,{headers:{cookie}})).json();
  const base:CatalogData=await (await adminCall(origin,'manage',undefined,{cookie:admin})).json();
  const market:CatalogData=await get('market');
  const key='material:sand';
  assert.equal(base.items.find(i=>i.key===key)!.price,60);
  assert.equal(market.items.find(i=>i.key===key)!.price,33);
  assert.equal((await get('events')).sale.percent,55);
  assert.equal((await get('state')).marketRevision,market.revision);
  const pay=(revision:number)=>fetch(origin+'/api/command',{method:'POST',headers:{origin,cookie,'Content-Type':'application/json'},
    body:JSON.stringify({version:initial.version,nonce:randomUUID(),room:'',revision:0,command:{
      type:'edit',profileKey:initial.profileKey,action:{type:'checkout',revision,lines:[{key,count:2}]},
    }})});
  assert.equal((await pay(initial.marketRevision)).status,400);
  const result=await (await pay(market.revision)).json();
  assert.equal(result.profile.gold,initial.profile.gold-66);
});
