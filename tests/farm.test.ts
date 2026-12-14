import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { crops,farmLevel,land,production,growthTime,thresholds,type FarmAction } from '../assets/scripts/online/farm';
import { farmRequest } from '../server/farm';
import { Store } from '../server/store';
import { socialRequest } from '../server/post';
import { boundCount,owned } from '../assets/scripts/online/market';

const nonce=()=>randomBytes(16).toString('hex');
const start=1_800_000_000_000;
async function game(t:TestContext) {
  const dir=mkdtempSync(join(tmpdir(),'farm-')), file=join(dir,'test.sqlite');
  const store=new Store(file);
  t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true})});
  const user=async(name:string)=>store.authenticate(await store.register(name,'123456','female'));
  const a=await user('田田');
  let time=start;
  const view=(id=a,owner=id)=>farmRequest(store,id,{owner},time);
  const act=(action:FarmAction,id=a,owner=id)=>farmRequest(store,id,{owner,revision:view(id,owner).revision,nonce:nonce(),action},time);
  return {a,user,store,file,view,act,setTime:(now:number)=>{time=now}};
}

test('农场每级解锁新品，生长时间递增且不超过一天，红土黑土逐级增产提速',()=>{
  for(const [i,v] of thresholds.entries()) {
    assert.equal(farmLevel(v),i+1);
    assert(crops.some(c=>c.level===i+1));
  }
  for(const c of crops) {
    assert(c.minutes>0 && c.minutes<=1440);
    if(c.id) assert(c.minutes>crops[c.id-1]!.minutes);
    for(let tier=2;tier<land.length;tier++) {
      assert(growthTime(c.id,tier)<growthTime(c.id,tier-1));
      assert(production(c.id,tier)>production(c.id,tier-1));
    }
    assert(c.sell*(c.yieldCount-Math.floor(c.yieldCount/3))>c.price);
  }
});
test('开荒、购种、照料、离线成熟、收获和出售都以服务端为准',async t=>{
  const {a,act,store,view,file,setTime}=await game(t);
  const home=view().home!;
  assert.equal(home.gold,10000);
  assert.equal(view().plots[0]!.soil,0);
  assert.throws(()=>act({type:'sow',plot:0,crop:0}));
  assert.throws(()=>act({type:'buy',item:3,count:1}),/解锁/);
  act({type:'land',plot:0});
  act({type:'buy',item:0,count:2});
  act({type:'buy',item:'fertilizer',count:1});
  act({type:'sow',crop:0,plot:0});
  assert.throws(()=>act({type:'land',plot:0}),/收获后/);
  assert.equal(act({type:'water',plot:0}).plots[0]!.plant!.ready,start+51000);
  assert.throws(()=>act({type:'water',plot:0}));
  assert.equal(act({type:'fertilize',plot:0}).plots[0]!.plant!.ready,start+36000);
  assert.throws(()=>act({type:'fertilize',plot:0}));
  assert.equal(view().home!.fertilizer,3);
  assert.equal(view().home!.gold,9908);
  setTime(start+35999);
  assert.throws(()=>act({type:'harvest',plot:0}));
  setTime(start+36000);
  const h=act({type:'harvest',plot:0});
  assert.equal(h.home!.stock[0],5);
  assert.equal(h.xp,5);
  assert.throws(()=>act({type:'harvest',plot:0}));
  assert.equal(act({type:'sell',crop:0,count:5}).home!.gold,9933);
  store.close();
  const reopened=new Store(file);
  try {
    const b=farmRequest(reopened,a,{},start+86400000);
    assert.equal(b.xp,5);
    assert.equal(b.home!.gold,9933);
    assert(b.plots[4]!.plant!.ready<b.now);
    assert.equal(b.home!.stock[0],0);
  } finally {reopened.close()}
});
test('收成兑换绑定道具、领养、喂养、出战和满级保护',async t=>{
  const {a,act,view,store}=await game(t);
  assert.deepEqual(store.profile(a).pets,{});
  assert.throws(()=>act({type:'adopt',pet:'01',crop:1}));
  act({type:'harvest',plot:'all'});
  act({type:'exchange',recipe:0,count:1});
  assert.equal(boundCount(store.profile(a),'material:sand'),1);
  assert.equal(owned(store.profile(a),'material:sand'),1);
  assert.equal(view().home!.stock[0],2);
  assert.throws(()=>act({type:'exchange',recipe:0,count:1}));
  act({type:'adopt',pet:'01',crop:1});
  assert.throws(()=>act({type:'adopt',pet:'01',crop:1}));
  act({type:'follow',pet:'01'});
  assert.equal(store.profile(a).pet,'01');
  const p=store.profile(a);
  p.pets['01']!.xp=47;store.save(a,p);
  act({type:'feed',pet:'01',crop:2,count:2});
  assert.deepEqual(store.profile(a).pets['01'],{level:2,xp:7,stars:1,active:0});
  const q=store.profile(a);
  Object.assign(q.pets['01']!,{level:9,xp:49});store.save(a,q);
  const food=(count:number)=>act({type:'feed',pet:'01',crop:2,count});
  assert.throws(()=>food(2),/浪费/);
  food(1);
  assert.throws(()=>food(1),/满级/);
  assert.equal(view().home!.stock[2],4);
  act({type:'follow',pet:''});
  assert.equal(store.profile(a).pet,'');
});
test('好友只能摘成熟果实，每人每茬一次且合计最多三分之一，不能查看仓库',async t=>{
  const {a,act,view,user,store}=await game(t);
  const b=await user('小叶'),c=await user('小田');
  const steal=(id:string,plot=1)=>act({type:'steal',plot},id,a);
  const first=view();
  assert.throws(()=>view(b,a),/好友/);
  for(const id of [b,c]) {
    view(id);
    socialRequest(store,a,{action:'request',target:id});
    assert.throws(()=>view(id,a),/好友/);
    socialRequest(store,id,{action:'accept',target:a});
    assert.equal(view(id,a).home,undefined);
    assert.throws(()=>act({type:'harvest',plot:1},id,a));
    assert.throws(()=>steal(id,4));
  }
  assert.equal(view(b).home!.friends[0]!.ripe,4);
  assert.throws(()=>act({type:'steal',plot:1}));
  steal(b);
  assert.throws(()=>steal(b));
  assert.throws(()=>steal(c));
  assert.equal(view(b).home!.stock[0],1);
  assert.equal(view(c).home!.stock[0],0);
  assert.throws(()=>farmRequest(store,a,{nonce:nonce(),revision:first.revision,action:{type:'harvest',plot:1}},start),/更新/);
  assert.equal(act({type:'harvest',plot:1}).home!.stock[0],4);
  assert.throws(()=>steal(b));
  steal(b,5); steal(c,5);
  assert.equal(act({type:'harvest',plot:5}).home!.stock[2],5);
});
test('批量操作只处理符合条件的土地，非法数量和重复请求不多扣，等级约束和收益生效',async t=>{
  const {a,view,act,store,setTime}=await game(t);
  const order={nonce:nonce(),revision:0,action:{type:'buy',item:0,count:10} as const};
  farmRequest(store,a,order,start);farmRequest(store,a,order,start);
  assert.equal(view().home!.gold,9880);
  assert.throws(()=>farmRequest(store,a,{...order,action:{...order.action,count:20}},start));
  for(const count of [-1,0,1.1,200,NaN,Infinity]) assert.throws(()=>act({type:'buy',item:0,count}));
  assert.throws(()=>act({type:'buy',item:0,count:9,price:1} as FarmAction));
  assert.throws(()=>act({type:'land',plot:7}));
  act({type:'harvest',plot:'all'});
  act({type:'sow',crop:0,plot:'all'});
  const f=act({type:'water',plot:'all'});
  assert.equal(f.home!.seeds[0],6);
  setTime(start+60000);
  assert.equal(farmLevel(act({type:'harvest',plot:'all'}).xp),2);
  assert.equal(act({type:'land',plot:7}).plots[7]!.soil,2);
  assert.throws(()=>act({type:'land',plot:7}));
  act({type:'buy',item:3,count:1});
  const s=act({type:'sow',plot:7,crop:3});
  assert.equal(s.plots[7]!.plant!.ready,start+60000+648000);
});

test('逐级买种直到解锁苹果，黑土加双重照料后离线成熟并按增产量收获',async t=>{
  const {act,view,setTime}=await game(t);
  let now=start+360000;
  setTime(now);
  act({type:'harvest',plot:'all'});
  for(let round=0;farmLevel(view().xp)<10 && round<15;round++) {
    const level=farmLevel(view().xp);
    const c=crops.filter(c=>c.level<=level).at(-1)!;
    act({type:'buy',item:c.id,count:9});
    act({type:'sow',crop:c.id,plot:'all'});
    now+=c.minutes*60000;
    setTime(now);
    const f=act({type:'harvest',plot:'all'});
    act({type:'sell',crop:c.id,count:Math.min(99,f.home!.stock[c.id]!)});
  }
  assert.equal(farmLevel(view().xp),10);
  act({type:'land',plot:7});
  act({type:'land',plot:7});
  assert.throws(()=>act({type:'land',plot:7}),/满级/);
  act({type:'buy',item:11,count:1});
  const f=act({type:'sow',plot:7,crop:11});
  assert.equal(f.plots[7]!.plant!.ready,now+69120000);
  act({type:'fertilize',plot:7});
  const watered=act({type:'water',plot:7});
  assert.equal(watered.plots[7]!.plant!.ready,now+41472000);
  setTime(now+41471999);
  assert.throws(()=>act({type:'harvest',plot:7}),/成熟/);
  setTime(now+41472000);
  assert.equal(act({type:'harvest',plot:7}).home!.stock[11],20);
});

test('好友采摘请求重放不重复入库，换茬可再摘，解除好友后立即失去访问权限',async t=>{
  const {a,user,view,act,store,setTime}=await game(t);
  const guest=await user('南瓜');
  view(guest);
  socialRequest(store,a,{action:'request',target:guest});
  socialRequest(store,guest,{action:'accept',target:a});
  const input={owner:a,revision:view(a).revision,nonce:nonce(),action:{type:'steal',plot:1} as const};
  farmRequest(store,guest,input,start);
  farmRequest(store,guest,input,start);
  assert.equal(view(guest).home!.stock[0],1);
  assert.equal(view(a).plots[1]!.plant!.picked,1);
  act({type:'harvest',plot:1});
  act({type:'sow',plot:1,crop:0});
  setTime(start+60000);
  act({type:'steal',plot:1},guest,a);
  assert.equal(view(guest).home!.stock[0],2);
  socialRequest(store,a,{action:'remove',target:guest});
  assert.throws(()=>view(guest,a),/好友/);
  assert.throws(()=>farmRequest(store,guest,input,start+60000),/好友/);
});
