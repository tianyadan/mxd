import { regularPrices } from './market-fixture';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test, type TestContext } from 'node:test';
import { aim, chargeStepMs } from '../assets/scripts/online/arena';
import { xpNeeded } from '../assets/scripts/online/experience';
import { bagLimits, bagRows, bagSize, boundCount, giftable, owned } from '../assets/scripts/online/market';
import type { ProfileAction } from '../assets/scripts/online/progression';
import { CONTENT_VERSION, type Command, type Envelope } from '../assets/scripts/online/protocol';
import { trainingDaily, trainingDrops } from '../assets/scripts/online/training';
import { Camp } from '../server/camp';
import { catalogFor } from '../server/catalog';
import { adminGifts, redeemGift } from '../server/gifts';
import { manage, socialRequest } from '../server/post';
import { adminQuests, claimQuest, saveQuest } from '../server/quests';
import { Store } from '../server/store';

const key='trainingPotion';
const daily={type:'training',op:'daily'} as const;
const train={type:'training',op:'train',stat:'attack',count:1} as const;
const nonce=()=>randomUUID().replace(/-/g,'');

async function fixture(t:TestContext,level=25) {
  let now=Date.UTC(2026,11,13,15,59);
  const store=new Store(':memory:');
  regularPrices(store);
  t.after(()=>store.close());
  const camp=new Camp(store,()=>now);
  const id=store.authenticate(await store.register('星罗','123456','female'));
  const profile=()=>store.profile(id);
  const p=profile();
  p.level=level;
  p.pollen=500;
  store.save(id,p);
  const state=()=>camp.state(id);
  function packet(command:Command):Envelope {
    const room=state().room;
    return {version:CONTENT_VERSION,room:room?.code??'',revision:room?.revision??0,nonce:randomUUID(),command};
  }
  const edit=(action:ProfileAction)=>packet({type:'edit',profileKey:state().profileKey,action});
  const send=(request:Envelope)=>camp.execute(id,request);
  return {store,camp,id,profile,edit,send,packet,advance:(ms:number)=>{now+=ms;}};
}

test('修炼药水按目录点券价结算，保留旧档，24 级可持有但不能使用或领补给',async t=>{
  const {store,camp,id,profile,edit,send}=await fixture(t,24);
  const item=catalogFor(store).keyed.get(key)!;
  assert.deepEqual([item.name,item.art,item.price,item.currency,item.sell,item.stack,item.listed],
    ['修炼药水','market/training-potion',50,'pollen',0,true,true]);
  const p=profile();
  delete p.trade.trainingPotions;
  store.save(id,p);
  assert.equal(owned(profile(),key),0);
  const buy=(revision:number)=>edit({type:'checkout',lines:[{key,count:10}],revision});
  manage(store,camp,{type:'item',key,revision:0,patch:{listed:false}});
  assert.throws(()=>send(buy(0)),/已更新/);
  assert.throws(()=>send(buy(1)),/下架/);
  manage(store,camp,{type:'item',key,revision:1,patch:{listed:true,price:40}});
  const packet=buy(2), bought=send(packet).profile;
  assert.equal(owned(bought,key),10);
  assert.equal(bought.pollen,100);
  assert.equal(boundCount(bought,key),0);
  assert.deepEqual(send(packet).profile,bought);
  assert.throws(()=>send(buy(2)),/点券不足/);
  assert.throws(()=>send(edit(train)),/25/);
  assert.throws(()=>send(edit(daily)),/25/);
  assert.throws(()=>send(edit({type:'sell',key,count:1,bound:false,revision:2})),/不可出售/);
  assert.deepEqual(profile(),bought);
});

test('每日补给和修炼共用服务端时钟，优先消耗绑定瓶，跨堆扣减、断线重发均只结算一次',async t=>{
  const {store,profile,edit,send,advance}=await fixture(t);
  const items=catalogFor(store).data.items;
  const request=edit(daily);
  const initial=send(request).profile;
  assert.equal(boundCount(initial,key),trainingDaily);
  assert.deepEqual(send(request).profile,initial);
  assert.throws(()=>send(edit(daily)));
  assert.throws(()=>send(edit({...train,count:trainingDaily+1})));
  assert.deepEqual(profile(),initial);
  const mixed=send(edit({type:'checkout',lines:[{key,count:10}],revision:0})).profile;
  assert.deepEqual(bagRows(mixed,items).filter(r=>r.key===key).map(r=>[r.count,r.bound]),[[10,false],[trainingDaily,true]]);
  const once=send(edit(train)).profile;
  assert.equal(boundCount(once,key),trainingDaily-1);
  assert.equal(giftable(once,items).find(r=>r.key===key)?.count,10);
  const bulk=edit({...train,count:trainingDaily+1});
  const used=send(bulk).profile;
  assert.equal(owned(used,key),8);
  assert.equal(boundCount(used,key),0);
  assert.deepEqual(send(bulk).profile,used);
  advance(60000);
  assert.equal(boundCount(send(edit(daily)).profile,key),trainingDaily);
});

test('25 级五项共享 100 次，领取不刷新上限，扣瓶和次数同事务回滚，次日重置',async t=>{
  const {store,id,profile,edit,send,advance}=await fixture(t);
  const p=profile();
  p.trade.trainingPotions=120;
  store.save(id,p);
  const first=send(edit({...train,count:50})).profile;
  assert.equal(first.training!.used,50);
  const request=edit({...train,stat:'hp',count:50});
  store.db.exec("CREATE TEMP TRIGGER stop BEFORE INSERT ON ledger BEGIN SELECT RAISE(ABORT,'中断'); END");
  assert.throws(()=>send(request),/中断/);
  assert.deepEqual(profile(),first);
  store.db.exec('DROP TRIGGER stop');
  const full=send(request).profile;
  assert.equal(full.training!.used,100);
  assert.equal(owned(full,key),20);
  const claimed=send(edit(daily)).profile;
  assert.equal(claimed.training!.used,100);
  assert.throws(()=>send(edit({...train,stat:'luck'})),/次数/);
  assert.deepEqual(profile(),claimed);
  advance(60000);
  const tomorrow=send(edit({...train,stat:'luck'})).profile;
  assert.equal(tomorrow.training!.used,1);
  assert.equal(tomorrow.training!.claimed,false);
  assert.equal(owned(tomorrow,key),20+trainingDaily-1);
});

test('满包的绑定补给转寄邮件，账本失败不扣领取资格，也不会留下多余附件',async t=>{
  const {store,id,profile,edit,send}=await fixture(t);
  const p=profile(), items=catalogFor(store).data.items;
  p.trade.reserve=Array.from({length:bagLimits.items-bagSize(p,items).items},()=>({key:'potion:1',count:1,bound:true}));
  store.save(id,p);
  const request=edit(daily);
  store.db.exec("CREATE TEMP TRIGGER stop BEFORE INSERT ON ledger BEGIN SELECT RAISE(ABORT,'中断'); END");
  assert.throws(()=>send(request),/中断/);
  assert.deepEqual(profile(),p);
  assert.equal(store.db.prepare('SELECT count(*) n FROM letters').get()!.n,0);
  store.db.exec('DROP TRIGGER stop');
  const result=send(request);
  assert.ok(result.overflow);
  assert.equal(owned(result.profile,key),0);
  assert.equal(send(request).overflow,result.overflow);
  assert.throws(()=>send(edit(daily)));
  assert.equal(store.db.prepare('SELECT count(*) n FROM letters').get()!.n,1);
  const free=profile();
  free.trade.reserve.pop();
  store.save(id,free);
  socialRequest(store,id,{type:'claim',id:result.overflow});
  assert.equal(boundCount(profile(),key),trainingDaily);
});

test('后台礼包与邮件可分别发放绑定和非绑定修炼药水',async t=>{
  const {store,camp,id,profile}=await fixture(t);
  const batch=adminGifts(store,{type:'create',name:'修炼补给',nonce:nonce(),quantity:1,mode:'single',
    expires:Date.now()+60000,rewards:[{key,count:7,bound:true}]});
  assert.ok('batch' in batch);
  redeemGift(store,id,{code:String(batch.codes[0]!.code)});
  manage(store,camp,{type:'mail',id,subject:'修炼奖励',body:'',nonce:nonce(),attachments:[{key,count:2,bound:false}]});
  socialRequest(store,id,{type:'claimAll'});
  assert.equal(owned(profile(),key),9);
  assert.equal(boundCount(profile(),key),7);
});

test('从 24 级通关升至 25 级时只发副本药水，另领任务药水，重发请求不重复发放',async t=>{
  const {store,id,profile,send,packet,advance}=await fixture(t,24);
  const p=profile(), dungeon='first-seed';
  p.xp=xpNeeded(24)-1;
  p.weapons[p.weapon]!.level=12;
  store.save(id,p);
  const {quests,revision}=adminQuests(store);
  saveQuest(store,{revision,quest:{...quests.find(q=>q.id==='easy-'+dungeon)!,items:[{key,count:4,bound:false}]}});
  send(packet({type:'create',dungeon,stage:1,practice:false,solo:true,password:'',boss:'pollen'}));
  const lobby=send(packet({type:'start'})).room!;
  let room=send(packet({type:'loaded',token:lobby.token})).room!;
  for(let i=0;i<30 && room.phase==='battle';i++) {
    advance(room.playbackMs);
    const shot=aim(room.arena!);
    if(!shot) {
      room=send(packet({type:'play',token:room.token,input:{type:'skip'}})).room!;
      continue;
    }
    room=send(packet({type:'play',token:room.token,input:{type:'charge'}})).room!;
    advance(shot.power*chargeStepMs);
    const request=packet({type:'play',token:room.token,input:{type:'shoot',...shot}});
    room=send(request).room!;
    if(room.phase==='result') send(request);
  }
  assert.ok(room.result?.won);
  assert.match(room.result.reward,/修炼药水 ×3/);
  assert.match(room.result.reward,/晨露卡盒 ×1/);
  const next=profile();
  assert.equal(next.level,25);
  assert.equal(owned(next,key),trainingDrops.easy);
  assert.equal(boundCount(next,key),trainingDrops.easy);
  assert.equal(boundCount(next,'cardPack:1'),1);
  const stones=['bird','shell','dragon','tiger'];
  assert.equal(stones.reduce((n,id)=>n+boundCount(next,'smith:'+id),0),1);
  const claim=()=>claimQuest(store,id,{id:'easy-'+dungeon,period:0});
  assert.throws(claim,/战斗结束/);
  send(packet({type:'leave'}));
  assert.equal(claim().claimed,true);
  assert.equal(claim().claimed,false);
  assert.equal(owned(profile(),key),4+trainingDrops.easy);
  assert.equal(boundCount(profile(),key),trainingDrops.easy);
});
