import { regularPrices } from './market-fixture';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test, type TestContext } from 'node:test';
import { dungeons } from '../assets/scripts/online/arena-data';
import { cardDecks, cardOddsText, cardPackIds } from '../assets/scripts/online/cards';
import {
  bagLimits, bagSize, bossSupplies, boundCount, defaultCatalog, giftable, owned, type Attachment,
} from '../assets/scripts/online/market';
import { newProfile, upgradeProfile, type ProfileAction } from '../assets/scripts/online/progression';
import { CONTENT_VERSION, type Envelope } from '../assets/scripts/online/protocol';
import { Camp } from '../server/camp';
import { catalogFor } from '../server/catalog';
import { adminGifts, redeemGift } from '../server/gifts';
import { manage, socialRequest } from '../server/post';
import { Store } from '../server/store';
import { settleSupplies } from '../server/trade';

const nonce=()=>randomUUID().replace(/-/g,'');
const starter={type:'cards',op:'starter'} as const;
const ten={type:'cards',op:'open',pack:'relic',count:10} as const;
const box='cardPack:relic', bird='smith:bird', ore='smith:ore';
async function setup(t:TestContext,level=15) {
  const store=new Store(':memory:');
  regularPrices(store);
  t.after(()=>store.close());
  const camp=new Camp(store);
  const id=store.authenticate(await store.register('星工坊','123456','male'));
  const read=()=>store.profile(id);
  const p=read();
  p.level=level;
  p.pollen=1000;
  store.save(id,p);
  function packet(action:ProfileAction):Envelope {
    return {version:CONTENT_VERSION,room:'',revision:0,nonce:randomUUID(),
      command:{type:'edit',profileKey:camp.state(id).profileKey,action}};
  }
  const send=(request:Envelope)=>camp.execute(id,request);
  const apply=(action:ProfileAction)=>send(packet(action)).profile;
  const mail=(attachments:Attachment[])=>manage(store,camp,{
    type:'mail',id,subject:'星匠补给',body:'',nonce:nonce(),attachments,
  });
  return {store,camp,id,read,packet,send,apply,mail};
}

test('卡盒和铁匠铺材料有独立道具图，不能把单卡当作可交易物品或伪造绑定数量',()=>{
  const items=defaultCatalog().items;
  const stacks=items.filter(i=>['cardPack','smith'].includes(i.kind));
  assert.equal(stacks.length,15);
  for(const it of stacks) {
    assert.equal(it.art,'market/'+it.key.replace(':','-'));
    assert.equal(it.category,'道具');
    assert.ok(it.stack && !it.sell);
    assert.equal(it.listed,it.key!==ore);
    if(it.kind==='cardPack') assert.ok(it.description.includes(cardOddsText));
  }
  const p=newProfile('老玩家');
  assert.equal(owned(upgradeProfile(p),box),0);
  for(const supplies of [{[box]:-1},{[bird]:.5},{'smith:fake':2},{'cardPack:6':1},{'card:relic-0':1}])
    assert.throws(()=>upgradeProfile({...p,trade:{...p.trade,supplies}}),/存档/);
  assert.throws(()=>upgradeProfile({...p,trade:{...p.trade,supplies:{[box]:1},bound:{[box]:2}}}),/绑定/);
});

test('前五副本各有专属卡盒，解锁等级、难度与材料档次决定绑定掉落，不改变翻牌池',()=>{
  const first=()=>0, last=(n:number)=>n-1;
  for(const [index,dungeon] of dungeons.slice(0,5).entries()) {
    const id='cardPack:'+(index+1);
    assert.deepEqual(bossSupplies(dungeon.id,'easy',14,first),{[bird]:1});
    assert.deepEqual(bossSupplies(dungeon.id,'easy',15,first),{[id]:1,[bird]:1});
    assert.deepEqual(bossSupplies(dungeon.id,'normal',29,last),{[id]:2,'smith:tiger':2});
    assert.deepEqual(bossSupplies(dungeon.id,'hard',30,last),{[id]:3,'smith:tiger':3,'smith:spirit':3});
  }
  assert.deepEqual(bossSupplies('sky-harbor','easy',15,last),{'cardPack:any':1});
  assert.deepEqual(bossSupplies('sky-harbor','hard',30,first),{'cardPack:any':3,'smith:blessing':3});
  assert.equal(cardPackIds.length,7);
});

test('后台只能发卡盒，商城下架和改价立即生效，未到 15 级的角色能收取和购买但不能抽取',async t=>{
  const {store,camp,id,mail,apply,read}=await setup(t,14);
  const gift=(key:string)=>adminGifts(store,{type:'create',name:'星匠补给',nonce:nonce(),mode:'single',quantity:1,
    expires:Date.now()+60_000,rewards:[{key,count:2,bound:true},{key:bird,count:1,bound:true}]});
  assert.throws(()=>gift('card:relic-0'),/物品/);
  assert.throws(()=>mail([{key:'card:relic-0',count:1,bound:true}]),/物品/);
  const batch=gift(box);
  assert.ok('batch' in batch);
  redeemGift(store,id,{code:String(batch.codes[0]!.code)});
  mail([{key:box,count:3,bound:false},{key:ore,count:5,bound:true}]);
  socialRequest(store,id,{type:'claimAll'});
  const buy=(revision:number)=>apply({type:'checkout',revision,lines:[{key:box,count:5},{key:bird,count:1}]});
  manage(store,camp,{type:'item',key:box,revision:0,patch:{listed:false}});
  assert.throws(()=>buy(0),/更新/);
  assert.throws(()=>buy(1),/下架/);
  manage(store,camp,{type:'item',key:box,revision:1,patch:{listed:true,price:20}});
  const p=buy(2);
  assert.equal(p.pollen,870);
  assert.deepEqual([owned(p,box),boundCount(p,box),owned(p,bird),owned(p,ore)],[10,2,2,5]);
  assert.equal(giftable(p,catalogFor(store).data.items).find(r=>r.key===box)?.count,8);
  assert.throws(()=>apply({type:'sell',key:box,bound:false,revision:2,count:1}),/不可出售/);
  assert.throws(()=>apply({type:'checkout',revision:2,lines:[{key:'card:relic-0',count:1}]}));
  assert.throws(()=>apply(ten),/15/);
  assert.throws(()=>apply(starter),/15/);
  assert.deepEqual(read(),p);
});

test('十连只消耗指定卡盒，优先使用绑定库存，重发不重抽，账本中断不扣盒不发卡',async t=>{
  const {store,id,packet,send,apply,read}=await setup(t);
  const first=read();
  settleSupplies(store,first,{[box]:7},[]);
  store.save(id,first);
  const bought=apply({type:'checkout',revision:0,lines:[{key:box,count:5}]});
  assert.equal(owned(bought,box),12);
  assert.throws(()=>apply({...ten,quality:2} as ProfileAction));
  const request=packet(ten);
  store.db.exec("CREATE TEMP TRIGGER fail BEFORE INSERT ON ledger BEGIN SELECT RAISE(ABORT,'中断'); END");
  assert.throws(()=>send(request),/中断/);
  assert.deepEqual(read(),bought);
  store.db.exec('DROP TRIGGER fail');
  const result=send(request).profile;
  assert.equal(result.cards!.last.length,10);
  assert.ok(result.cards!.last.every(draw=>draw.id.startsWith('relic-')));
  assert.ok(Object.keys(result.cards!.collection).length<=cardDecks.find(d=>d.id==='relic')!.cards.length);
  assert.equal(owned(result,box),2);
  assert.equal(boundCount(result,box),0);
  assert.deepEqual(send(request).profile,result);
  assert.throws(()=>apply(ten),/不足/);
  assert.deepEqual(read(),result);
});

test('卡牌初见礼满包只寄存一次，分解先腾格再放入矿砂，熔炼和消耗全程保持绑定',async t=>{
  const {store,id,packet,send,apply,read}=await setup(t);
  const p=read(), items=catalogFor(store).data.items;
  settleSupplies(store,p,{[bird]:1,[ore]:3},[]);
  p.trade.reserve=Array.from({length:bagLimits.items-bagSize(p,items).items},()=>({key:'potion:1',count:1,bound:true}));
  store.save(id,p);
  const request=packet(starter), bonus=send(request);
  assert.ok(bonus.overflow);
  assert.equal(owned(bonus.profile,'cardPack:any'),0);
  assert.equal(send(request).overflow,bonus.overflow);
  assert.throws(()=>apply(starter),/已领取/);
  const scrap=apply({type:'smith',op:'salvage',key:bird,slot:null});
  assert.equal(owned(scrap,bird),0);
  assert.equal(boundCount(scrap,ore),5);
  socialRequest(store,id,{type:'claim',id:bonus.overflow});
  assert.equal(boundCount(read(),'cardPack:any'),10);
  assert.equal(bagSize(read(),items).items,bagLimits.items);
  const made=apply({type:'smith',op:'smelt',target:'bird'});
  assert.equal(boundCount(made,bird),1);
  assert.equal(owned(made,ore),0);
  const used=apply({type:'smith',op:'inlay',target:'bird'});
  assert.equal(owned(used,bird),0);
  assert.equal(used.trade.bound[bird],undefined);
  assert.ok(used.smith?.['inlay.bird']);
});

test('混合配方校验全部通过才扣料，非法键、非整数或余额不足不影响库存',async t=>{
  const {store,read}=await setup(t);
  const p=read();
  settleSupplies(store,p,{[ore]:5,'material:sand':2,'fragment:metal':3},[]);
  const copy=structuredClone(p);
  for(const [key,count] of [['currency:gold',100],['smith:fake',2],[box,-1],[bird,1.2]] as const) {
    assert.throws(()=>settleSupplies(store,p,{[ore]:-1,[key]:count},[]));
    assert.deepEqual(p,copy);
  }
  settleSupplies(store,p,{[ore]:-5,'material:sand':-2,'fragment:metal':-3,[bird]:1},[]);
  assert.equal(owned(p,ore),0);
  assert.equal(p.sand,0);
  assert.equal(p.pack.fragments.metal,0);
  assert.equal(boundCount(p,bird),1);
});
