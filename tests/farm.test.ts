import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { crops,farmLevel,land,production,growthTime,thresholds,type FarmAction,type GachaConfig } from '../assets/scripts/online/farm';
import { petXpNeeded } from '../assets/scripts/online/pet-growth';
import { farmRequest } from '../server/farm';
import { gameServer } from '../server/http';
import { gachaConfig, saveGacha } from '../server/farm-gacha';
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
  assert.equal(home.coins,10);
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
  assert.equal(h.home!.coins,15);
  assert.equal(h.xp,5);
  assert.throws(()=>act({type:'harvest',plot:0}));
  assert.equal(act({type:'sell',crop:0,count:5}).home!.gold,9933);
  store.close();
  const reopened=new Store(file);
  try {
    const b=farmRequest(reopened,a,{},start+86400000);
    assert.equal(b.xp,5);
    assert.equal(b.home!.gold,9933);
    assert.equal(b.home!.coins,15);
    assert(b.plots[4]!.plant!.ready<b.now);
    assert.equal(b.home!.stock[0],0);
  } finally {reopened.close()}
});
test('关闭旧领养接口后仍可兑换绑定道具、喂养已有伙伴、出战和满级保护',async t=>{
  const {a,act,view,store}=await game(t);
  assert.deepEqual(store.profile(a).pets,{});
  assert.throws(()=>act({type:'feed',pet:'01',crop:1,count:1}),/尚未拥有/);
  act({type:'harvest',plot:'all'});
  act({type:'exchange',recipe:0,count:1});
  assert.equal(boundCount(store.profile(a),'material:sand'),1);
  assert.equal(owned(store.profile(a),'material:sand'),1);
  assert.equal(view().home!.stock[0],2);
  assert.throws(()=>act({type:'exchange',recipe:0,count:1}));
  assert.throws(()=>act({type:'adopt',pet:'01',crop:1} as unknown as FarmAction),/操作无效/);
  const existing=store.profile(a);
  existing.pets['01']={level:1,xp:0,stars:1,active:0};
  store.save(a,existing);
  act({type:'follow',pet:'01'});
  assert.equal(store.profile(a).pet,'01');
  const p=store.profile(a);
  p.pets['01']!.xp=47;store.save(a,p);
  act({type:'feed',pet:'01',crop:2,count:2});
  assert.deepEqual(store.profile(a).pets['01'],{level:2,xp:7,stars:1,active:0});
  const q=store.profile(a);
  Object.assign(q.pets['01']!,{level:59,xp:petXpNeeded(59)-1});store.save(a,q);
  const food=(count:number)=>act({type:'feed',pet:'01',crop:2,count});
  assert.throws(()=>food(2),/浪费/);
  assert.match(food(1).message!,/经验 \+1，升至 60 级/);
  assert.deepEqual(store.profile(a).pets['01'],{level:60,xp:0,stars:1,active:0});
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
    assert.throws(()=>act({type:'draw',currency:'coins',count:1,configVersion:1},id,a),/不能操作/);
    assert.throws(()=>steal(id,4));
  }
  assert.equal(view(b).home!.friends[0]!.ripe,4);
  assert.throws(()=>act({type:'steal',plot:1}));
  steal(b);
  assert.throws(()=>steal(b));
  assert.throws(()=>steal(c));
  assert.equal(view(b).home!.stock[0],1);
  assert.equal(view(b).home!.coins,10);
  assert.equal(view(c).home!.stock[0],0);
  assert.throws(()=>farmRequest(store,a,{nonce:nonce(),revision:first.revision,action:{type:'harvest',plot:1}},start),/更新/);
  assert.equal(act({type:'harvest',plot:1}).home!.stock[0],4);
  assert.equal(view(a).home!.coins,14);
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

const single={type:'draw',currency:'coins',count:1,configVersion:1} as const;
const fixedPools:GachaConfig={
  version:1,
  coins:{price:2,rewards:[{key:'material:sand',count:3,weight:1}]},
  diamonds:{price:8,rewards:[{key:'material:stones',count:2,weight:1}]},
};

test('旧农场首次赠币，扭蛋结果和账本落盘，重启和换奖池后重试也不重复扣款或发奖',async t=>{
  const {a,act,view,store,file}=await game(t);
  act({type:'water',plot:4});
  store.db.prepare("UPDATE farms SET body=json_remove(body,'$.coins') WHERE user_id=?").run(a);
  const board=view(),home=board.home!;
  assert.equal(home.coins,10);
  assert.equal(home.gacha.coins.price,10);
  assert.equal(home.gacha.diamonds.price,5);
  assert.equal(home.diamonds,0);
  const order={nonce:nonce(),revision:board.revision,action:single};
  const result=farmRequest(store,a,order,start);
  assert.equal(result.home!.coins,0);
  assert.equal(result.home!.gold,home.gold);
  assert.match(result.home!.log[0]!.text,/扭蛋 1 次，花费 10 农场币/);
  assert.equal(result.draw!.rewards.length,1);
  const reward=result.draw!.rewards[0]!;
  assert(home.gacha.coins.rewards.some(x=>x.key===reward.key && x.count===reward.count));
  assert.equal(boundCount(store.profile(a),reward.key),reward.count);
  assert.throws(()=>act(single),/农场币不足/);
  assert.throws(()=>farmRequest(store,a,{...order,action:{...single,count:10}},start),/复用/);
  const row=store.db.prepare('SELECT previous,balance,item FROM ledger WHERE user=? AND source=?').get(a,'farm/'+order.nonce)!;
  assert.equal(JSON.parse(String(row.previous)).coins,10);
  assert.equal(JSON.parse(String(row.balance)).coins,0);
  assert.deepEqual(JSON.parse(String(row.item)).draw,result.draw);
  const config=saveGacha(store,fixedPools);
  store.close();
  const reopened=new Store(file);
  try {
    const retry=farmRequest(reopened,a,order,start+10);
    assert.deepEqual(retry.draw,result.draw);
    assert.equal(retry.revision,result.revision);
    assert.equal(retry.home!.coins,0);
    assert.deepEqual(retry.home!.gacha,config);
    assert.equal(owned(reopened.profile(a),reward.key),reward.count);
  } finally {reopened.close()}
});

test('两池独立计价，单抽和十连返回每一抽的奖励，统一入包且绑定',async t=>{
  const {a,act,view,store}=await game(t);
  const {version}=saveGacha(store,fixedPools);
  const p=store.profile(a);
  p.diamonds=88;
  store.save(a,p);
  const harvested=act({type:'harvest',plot:'all'}).home!;
  assert.equal(harvested.coins,10+harvested.stock.reduce((sum,n)=>sum+n,0));
  for(const currency of ['coins','diamonds'] as const) {
    const pool=fixedPools[currency],{key,count:n}=pool.rewards[0]!;
    for(const count of [1,10] as const) {
      const before=view().home!;
      const after=act({type:'draw',currency,count,configVersion:version});
      const cost=count*pool.price;
      const rewards=Array(count).fill({key,count:n});
      if(currency==='diamonds' && count===10) {
        // One preceding single pull means the ninth draw in this batch is guaranteed.
        const egg=after.draw!.rewards[8]!;
        assert.match(egg.key,/^egg:0[1-6]-4$/);
        assert.equal(egg.count,1);
        assert.equal(boundCount(store.profile(a),egg.key),1);
        rewards[8]=egg;
      }
      assert.deepEqual(after.draw,{currency,cost,rewards,mailed:false});
      assert.equal(after.home!.gold,before.gold);
      assert.equal(after.home!.coins,before.coins-(currency==='coins'?cost:0));
      assert.equal(after.home!.diamonds,before.diamonds-(currency==='diamonds'?cost:0));
    }
    const count=(currency==='coins'?11:10)*n;
    assert.equal(owned(store.profile(a),key),count);
    assert.equal(boundCount(store.profile(a),key),count);
    assert.equal(view().home!.eggDraws,currency==='coins'?0:1);
  }
  assert.equal(store.profile(a).diamonds,0);
  assert.throws(()=>act({...single,configVersion:version,currency:'diamonds'}),/钻石不足/);
});

test('拒绝无效币种、抽数、伪造价格或奖励及已过期的农场和奖池版本',async t=>{
  const {a,act,view,store}=await game(t);
  const board=view();
  const before=store.profile(a);
  for(const patch of [{currency:'gold'},{currency:'__proto__'},{price:0},{rewards:[]},{configVersion:'1'},
    ...[0,2,11,.5,-1,'1',true,null].map(count=>({count}))]) {
    assert.throws(()=>act({...single,...patch} as FarmAction));
  }
  assert.throws(()=>act({...single,count:10}),/农场币不足/);
  assert.throws(()=>act({...single,currency:'diamonds'}),/钻石不足/);
  assert.throws(()=>farmRequest(store,a,{nonce:nonce(),revision:board.revision+1,action:single}),/农场已更新/);
  assert.throws(()=>farmRequest(store,a,{revision:board.revision,action:single}),/操作编号/);
  saveGacha(store,fixedPools);
  assert.throws(()=>act(single),/奖池已更新/);
  assert.equal(view().revision,board.revision);
  assert.equal(view().home!.coins,10);
  assert.deepEqual(store.profile(a),before);
});

test('配置必须完整且版本一致，拒绝负数、超范围数值、非法物品或单侧修改失败',async t=>{
  const {store}=await game(t);
  const initial=gachaConfig(store);
  const pool=fixedPools.coins,entry=pool.rewards[0]!;
  for(const patch of [null,{price:1},{...pool,extra:1},{...pool,price:'8'},{...pool,price:1.5},
    {...pool,price:0},{...pool,price:1000001},{...pool,rewards:[]},{...pool,rewards:Array(21).fill(entry)},
    ...[{key:'currency:diamonds'},{count:0},{count:1000},{weight:-1},{weight:0},{weight:1.5},{weight:1000001},
      {weight:'1'},{bound:false}].map(r=>({...pool,rewards:[{...entry,...r}]}))]) {
    assert.throws(()=>saveGacha(store,{...fixedPools,diamonds:patch} as GachaConfig));
  }
  assert.deepEqual(gachaConfig(store),initial);
  const saved=saveGacha(store,fixedPools);
  assert.equal(saved.version,initial.version+1);
  assert.throws(()=>saveGacha(store,initial),/更新/);
  assert.deepEqual(gachaConfig(store),saved);
});

test('满包奖励合并寄存，账本写入失败回滚货币、发奖、邮件和操作编号',async t=>{
  const {a,store,view}=await game(t);
  const {version}=saveGacha(store,fixedPools);
  const p=store.profile(a);
  p.diamonds=80;
  p.trade.reserve=Array.from({length:75},()=>({key:'potion:1',count:1,bound:true}));
  store.save(a,p);
  const board=view();
  const order={nonce:nonce(),revision:board.revision,action:{...single,currency:'diamonds',count:10,configVersion:version} as const};
  const mail=()=>store.db.prepare('SELECT attachments FROM letters JOIN letter_expiry ON id=letter WHERE recipient=?').all(a);
  store.db.exec("CREATE TRIGGER fail_draw BEFORE INSERT ON ledger BEGIN SELECT raise(ABORT,'cannot log'); END");
  assert.throws(()=>farmRequest(store,a,order,start),/cannot log/);
  assert.deepEqual(view(),board);
  assert.deepEqual(store.profile(a),p);
  assert.equal(mail().length,0);
  store.db.exec('DROP TRIGGER fail_draw');
  const result=farmRequest(store,a,order,start);
  assert.equal(result.draw!.mailed,true);
  assert.equal(result.home!.diamonds,0);
  assert.equal(store.profile(a).stones,0);
  assert.deepEqual(farmRequest(store,a,order,start).draw,result.draw);
  const letters=mail();
  assert.equal(letters.length,1);
  const egg=result.draw!.rewards[9]!;
  assert.match(egg.key,/^egg:0[1-6]-4$/);
  assert.deepEqual(JSON.parse(String(letters[0]!.attachments)),[
    {key:'material:stones',count:18,bound:true},{key:egg.key,count:1,bound:true},
  ]);
});

test('管理员授权读写扭蛋配置，在线玩家须重新确认新价格并按更新后的奖池结算',async t=>{
  const old=process.env.MOSS_ADMIN_KEY,key='farm-gacha-local-test-key-only';
  process.env.MOSS_ADMIN_KEY=key;
  const root=mkdtempSync(join(tmpdir(),'farm-api-'));
  const {server,stop}=gameServer(':memory:',root);
  t.after(async()=>{
    if(old===undefined) delete process.env.MOSS_ADMIN_KEY;
    else process.env.MOSS_ADMIN_KEY=old;
    const closed=once(server,'close');
    stop();
    await closed;
    rmSync(root,{recursive:true,force:true});
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const address=server.address();
  assert(address && typeof address!=='string');
  const url='http://127.0.0.1:'+address.port+'/api/';
  const request=(path:string,headers:Record<string,string>,body?:object)=>fetch(url+path,{
    method:body?'POST':'GET',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body),
  });
  const signup=await request('register',{},{name:'农场玩家',gender:'female',password:'123456'});
  assert.equal(signup.status,200);
  const player={Cookie:signup.headers.get('set-cookie')!.split(';')[0]!};
  const admin={Authorization:'Bearer '+key};
  assert.equal((await request('admin/gacha',player)).status,403);
  assert.equal((await request('admin/gacha',player,fixedPools)).status,403);
  const home=(await (await request('farm',player,{})).json()).home;
  assert.deepEqual((await (await request('admin/gacha',admin)).json()),home.gacha);
  assert.equal((await request('admin/gacha',admin,{...fixedPools,coins:null})).status,400);
  const config=await (await request('admin/gacha',admin,fixedPools)).json();
  assert.deepEqual(config,{...fixedPools,version:2});
  const order={nonce:nonce(),revision:0,action:single};
  assert.equal((await request('farm',player,order)).status,400);
  const result=await (await request('farm',player,{...order,action:{...single,configVersion:2}})).json();
  assert.deepEqual(result.home.gacha,config);
  assert.equal(result.home.coins,8);
  assert.deepEqual(result.draw.rewards,[{key:'material:sand',count:3}]);
});

test('钻石单抽累计保底，改池、普通四星、切换农场币、余额不足和重放均不吞次数',async t=>{
  const {a,store,view,act}=await game(t);
  const p=store.profile(a);
  p.diamonds=9;
  store.save(a,p);
  const defaults=gachaConfig(store);
  assert.deepEqual(defaults.diamonds.rewards.filter(r=>r.key.startsWith('egg:')),
    ['01','02','03','04','05','06'].map(id=>({key:'egg:'+id,weight:5,count:1})));
  assert.equal(defaults.diamonds.rewards.reduce((n,r)=>n+r.weight,0),100);
  const reward={key:'egg:03-4',count:1,weight:1} as const;
  const eggs={price:1,rewards:[reward]};
  assert.throws(()=>saveGacha(store,{...fixedPools,coins:eggs}),/农场币池/);
  assert.throws(()=>saveGacha(store,{...fixedPools,diamonds:{...eggs,rewards:[{...reward,key:'egg:03-5'}]}}),/钻石池/);
  const first=saveGacha(store,{...fixedPools,diamonds:eggs});
  for(let i=1;i<10;i++) {
    const out=act({...single,currency:'diamonds',configVersion:first.version});
    assert.equal(out.home!.eggDraws,i);
    assert.equal(out.draw!.rewards[0]!.key,'egg:03-4');
  }
  assert.equal(boundCount(store.profile(a),reward.key),9);
  const {version}=saveGacha(store,{...fixedPools,version:first.version});
  assert.equal(act({...single,configVersion:version}).home!.eggDraws,9);
  const action={...single,currency:'diamonds',configVersion:version} as const;
  assert.throws(()=>act(action),/钻石不足/);
  assert.equal(view().home!.eggDraws,9);
  const q=store.profile(a);
  q.diamonds=8;
  store.save(a,q);
  const command={nonce:nonce(),revision:view().revision,action};
  const board=farmRequest(store,a,command);
  const egg=board.draw!.rewards[0]!;
  assert.match(egg.key,/^egg:0[1-6]-4$/);
  assert.equal(board.home!.eggDraws,0);
  assert.deepEqual(farmRequest(store,a,command).draw,board.draw);
  assert.equal(view().home!.eggDraws,0);
  assert.equal(store.profile(a).diamonds,0);
  assert.equal(Object.values(store.profile(a).pack.eggs).reduce((x,y)=>x+y,0),10);
});

test('投喂跨越进化门槛时显示对应形态，玉米可换绑定洗髓丹',async t=>{
  const {a,act,store,setTime}=await game(t);
  const p=store.profile(a);
  for(const [id,level] of [['03',19],['05',39]] as const)
    p.pets[id]={level,xp:petXpNeeded(level)-1,stars:2,active:1};
  store.save(a,p);
  act({type:'harvest',plot:'all'});
  for(const [pet,level,form] of [['03',20,'第二形态，解锁火眼金睛'],['05',40,'第三形态，解锁潮汐之歌']] as const) {
    const board=act({type:'feed',pet,crop:0,count:2});
    assert.ok(board.message?.includes(form));
    assert.deepEqual(board.home!.pets[pet],{level,xp:5,stars:2,active:1});
  }
  setTime(start+360000);
  act({type:'harvest',plot:'all'});
  act({type:'buy',item:3,count:1});
  act({type:'sow',plot:1,crop:3});
  setTime(start+1200000);
  act({type:'harvest',plot:'all'});
  const board=act({type:'exchange',recipe:5,count:1});
  assert.match(board.message!,/洗髓丹/);
  assert.equal(board.home!.stock[3],0);
  assert.equal(boundCount(store.profile(a),'petPill'),1);
});
