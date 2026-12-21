import { playerCatalog } from '../server/discounts';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import {
  editProfile, enhanceCost, fighter, newProfile, upgradeProfile, type ProfileAction,
} from '../assets/scripts/online/progression';
import { advancePlan, affordableStones, enhancePlan } from '../assets/scripts/online/weapon-growth';
import { boundCount, defaultCatalog, stock } from '../assets/scripts/online/market';
import { deposit, tradeAction, withdraw } from '../server/trade';
import { Store } from '../server/store';
import { socialRequest } from '../server/post';

const id = '04', key = 'weapon:'+id;
const enhance = {type:'enhance', id} as const;
const advance = {type:'advance', id} as const;
const miss = (size:number)=>size-1;
function player(level=12, tier=0) {
  const p=newProfile('小火星','female');
  p.weapons[id]={active:false,level,tier};
  p.sand=3536;
  p.stones=1800;
  return p;
}

test('逐级耗材与经验表一致，分批强化与一次补满的总价相同，旧等级不补扣',()=>{
  const costs=[1,5,15,35,70,150,230,330,450,600,750,900];
  const p=player(0);
  const gear=p.weapons[id]!;
  for(const [level,limit] of costs.entries()) {
    const before=p.gold;
    assert.deepEqual(enhanceCost(level),{sand:limit,gold:100*(level+1)});
    if(limit>1) {
      editProfile(p,{...enhance,count:limit-1});
      assert.equal(gear.level,level);
      assert.equal(gear.invested,limit-1);
      assert.equal(enhancePlan(gear).remaining,1);
      assert.deepEqual(upgradeProfile(JSON.parse(JSON.stringify(p))),p);
    }
    editProfile(p,{...enhance,count:1});
    assert.equal(gear.level,level+1);
    assert.equal(gear.invested,undefined);
    assert.equal(before-p.gold,100*(level+1));
  }
  assert.deepEqual([p.sand,p.gold],[0,2200]);
  assert.throws(()=>editProfile(p,enhance),/满级/);
  for(const old of [player(7),player(12,2),player(12,3)]) {
    assert.deepEqual(upgradeProfile(JSON.parse(JSON.stringify(old))),old);
  }
});

test('每一级的累计报价与可负担数量一致，少一枚金币即无法投满当前批次',()=>{
  for(let level=0;level<12;level++) {
    const {sand}=enhanceCost(level);
    for(const invested of [0,Math.floor(sand/3)]) {
      const gear={level,tier:0,invested};
      for(let n=1;n<=sand-invested;n++) {
        const {gold}=enhancePlan(gear,n);
        assert.equal(affordableStones(gear,{gold,sand}),n);
        assert.equal(affordableStones(gear,{gold:gold-1,sand}),n-1);
      }
    }
  }
});

test('逐颗进阶按十万分之一取整，失败累计，下一颗保底无需随机数，成功后清空本阶记录',()=>{
  const p=player();
  p.weapon=id;
  const w=p.weapons[id]!;
  for(const [tier,[limit,increment]] of ([[300,10],[500,6],[1000,3]] as const).entries()) {
    const before=fighter(p,'u');
    assert.equal(advancePlan(w).rate,660);
    editProfile(p,advance,n=>{assert.equal(n,100000);return 660;});
    assert.equal(w.tier,tier);
    assert.equal(w.invested,1);
    assert.equal(advancePlan(w).rate,660+increment);
    assert.deepEqual(fighter(p,'u'),before);
    assert.deepEqual(upgradeProfile(JSON.parse(JSON.stringify(p))),p);
    editProfile(p,{...advance,count:limit-2},miss);
    assert.equal(w.invested,limit-1);
    assert.equal(advancePlan(w).rate,100000);
    editProfile(p,advance,()=>assert.fail('保底应跳过随机数'));
    assert.equal(w.tier,tier+1);
    assert.equal(w.level,12);
    assert.equal(w.invested,undefined);
  }
  assert.equal(p.stones,0);
  assert.throws(()=>editProfile(p,advance,miss),/满阶/);
});

test('连续进阶每颗单独判定，首个成功立即停扣，不跨阶，失败后再试的增量确实生效',()=>{
  const p=player(12,2), w=p.weapons[id]!;
  let calls=0;
  editProfile(p,{...advance,count:1000},()=>{calls++;return 665;});
  assert.equal(calls,3);
  assert.equal(w.tier,3);
  assert.equal(w.invested,undefined);
  assert.equal(p.stones,1797);
  const first=player();
  editProfile(first,{...advance,count:12},()=>659);
  assert.equal(first.weapons[id]!.tier,1);
  assert.equal(first.stones,1799);
});

test('无效请求和随机数、材料或金币不足均不改变余额、等级及进度',()=>{
  for(const p of [player(4),player()]) {
    const a=p.weapons[id]!.level===12?advance:enhance;
    const reject=(input:unknown,roll=miss)=>{
      const old=structuredClone(p);
      assert.throws(()=>editProfile(p,input as ProfileAction,roll));
      assert.deepEqual(p,old);
    };
    for(const count of [-1,0,1.5,'1',null,NaN,Infinity,1001]) reject({...a,count});
    for(const bad of [{rate:100},{invested:299},{randomInt:0},{gold:0},{id:'__proto__'},{id:'13'}]) reject({...a,...bad});
    if(a.type==='advance') {
      assert.throws(()=>editProfile(p,a));
      let calls=0;
      reject({...a,count:2},size=>++calls===1?size-1:size);
      reject({...a,count:301});
      p.stones=1;
      reject({...a,count:2});
    } else {
      reject(advance);
      reject({...a,count:71});
      p.sand=1;
      reject({...a,count:2});
      p.gold=0;
      reject({...a,count:1});
    }
  }
});

test('无效强化或进阶进度不能写入主件、异纹、备用件、副手或满阶武器',()=>{
  for(const [level,tier,invested] of [[0,0,1],[1,0,5],[11,0,-1],[12,0,300],[12,1,500],[12,2,1000],[12,3,1],[12,1,1.5]] as const) {
    const extra={level,tier,invested};
    for(const copy of ['primary','spare','reserve','offhand']) {
      const p=player(),w=p.weapons[id]!;
      if(copy==='primary') Object.assign(w,extra);
      if(copy==='spare') {w.spare=extra; w.alternate=false;}
      if(copy==='reserve') p.trade.reserve.push({key,count:1,bound:true,...extra});
      if(copy==='offhand') p.offhands['01']={level:1,active:false,invested};
      assert.throws(()=>upgradeProfile(p),copy);
    }
  }
});

test('切换异纹和备用件各自保留进度，投入绑定材料时先消耗绑定堆',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const p=player(12),w=p.weapons[id]!;
  const swap={type:'swapGear',kind:'weapon',id} as const;
  const select={type:'selectCopy',slot:0} as const;
  p.trade.bound['material:sand']=4;
  w.invested=299;
  w.alternate=false;
  w.spare={level:3,tier:0,invested:10};
  p.trade.reserve.push({key,count:1,bound:true,level:12,tier:1,invested:85});
  tradeAction(store,p,swap);
  assert.deepEqual([w.invested,w.spare!.invested],[10,299]);
  tradeAction(store,p,{...enhance,count:8});
  assert.equal(boundCount(p,'material:sand'),0);
  assert.equal(p.sand,3528);
  tradeAction(store,p,select);
  assert.deepEqual([w.invested,p.trade.reserve[0]!.invested],[85,18]);
  tradeAction(store,p,swap);
  assert.deepEqual([w.invested,w.spare!.invested],[299,85]);
  p.trade.bound['material:stones']=2;
  tradeAction(store,p,advance);
  assert.equal(boundCount(p,'material:stones'),1);
  assert.deepEqual([w.tier,w.invested,w.spare!.invested],[1,undefined,85]);
  assert.doesNotThrow(()=>upgradeProfile(p));
});

test('赠送仅移动所选实物的累计进度，出售后同款新购武器不继承进度',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const p=player(), q=player(1), items=defaultCatalog().items;
  const it=items.find(i=>i.key===key)!;
  editProfile(p,{...advance,count:32},miss);
  deposit(p,it,{key,count:1,bound:false,level:4,invested:16});
  const shipment=withdraw(p,items,{key,count:1},false);
  assert.equal(p.weapons[id]!.invested,16);
  assert.equal(shipment.invested,32);
  deposit(q,it,shipment);
  assert.equal(q.weapons[id]!.invested,undefined);
  assert.equal(stock(q,items).find(r=>r.slot===0)!.invested,32);
  const returned=withdraw(q,items,{key,count:1,slot:0},false);
  assert.equal(returned.invested,32);
  assert.equal(q.trade.reserve.length,0);
  tradeAction(store,p,{type:'sell',key,count:1,bound:false,revision:playerCatalog(store).data.revision});
  tradeAction(store,p,{type:'buy',kind:'weapon',id});
  assert.equal(p.weapons[id]!.invested,undefined);
  assert.equal(p.weapons[id]!.level,0);
});

test('邮件只信服务器记录的投入，不可伪造进度或重发复制同一件武器',async t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const user=async(name:string)=>store.authenticate(await store.register(name,'123456','female'));
  const from=await user('小溪'),to=await user('小河');
  socialRequest(store,from,{action:'request',target:to});
  socialRequest(store,to,{action:'accept',target:from});
  const p=store.profile(from);
  p.weapons[id]={level:12,tier:1,active:false,invested:13};
  store.save(from,p);
  const mail={type:'sendMail' as const,id:to,nonce:randomUUID().replace(/-/g,''),
    subject:'送你',body:'',attachments:[{key,count:1}]};
  const fake={...mail,attachments:[{key,count:1,invested:499}]};
  assert.throws(()=>socialRequest(store,from,fake),/背包/);
  assert.equal(store.profile(from).weapons[id]!.invested,13);
  socialRequest(store,from,mail);
  socialRequest(store,from,mail);
  assert.equal(store.profile(from).weapons[id],undefined);
  socialRequest(store,to,{type:'claimAll'});
  assert.throws(()=>socialRequest(store,to,{type:'claimAll'}),/没有/);
  const received=store.profile(to);
  assert.equal(received.trade.reserve.length,0);
  assert.equal(received.weapons[id]!.invested,13);
  assert.equal(advancePlan(received.weapons[id]!).rate,738);
});
