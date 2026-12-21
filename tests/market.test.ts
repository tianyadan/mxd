import { regularPrices } from './market-fixture';
import { fullMessage, expireLetters } from '../server/overflow';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test, type TestContext } from 'node:test';
import { CONTENT_VERSION, type Command } from '../assets/scripts/online/protocol';
import { fighter, stats, type ProfileAction } from '../assets/scripts/online/progression';
import { bagRows, bagSize, boundCount, giftable, qualities, quote, stock, type Attachment, type Tune } from '../assets/scripts/online/market';
import { compatibleLook, pieces, presetLook } from '../assets/scripts/online/look';
import { totalXp, xpNeeded } from '../assets/scripts/online/experience';
import { Camp } from '../server/camp';
import { catalogFor, until } from '../server/catalog';
import { grantCard } from '../server/loot';
import { deliverDaily, manage, socialRequest } from '../server/post';
import { Store } from '../server/store';

const nonce=()=>randomUUID().replace(/-/g,'');
async function game(t:TestContext) {
  const store=new Store(':memory:');
  regularPrices(store);
  t.after(()=>store.close());
  const camp=new Camp(store);
  const token=await store.register('小月','123456','female'), a=store.authenticate(token);
  const user=async(name:string)=>store.authenticate(await store.register(name,'123456','male'));
  const profile=(id=a)=>store.profile(id);
  const act=(command:Command,id=a)=>{
    const r=camp.state(id).room;
    return camp.execute(id,{version:CONTENT_VERSION,nonce:randomUUID(),room:r?.code??'',revision:r?.revision??0,command});
  };
  const edit=(action:ProfileAction,id=a)=>act({type:'edit',profileKey:camp.state(id).profileKey,action},id).profile;
  const post=(input:Parameters<typeof socialRequest>[2],id=a)=>socialRequest(store,id,input).response;
  const admin=(input:Parameters<typeof manage>[2])=>manage(store,camp,input);
  const give=(attachments:Attachment[],id=a)=>admin({type:'mail',id,subject:'春日礼物',body:'',nonce:nonce(),attachments});
  const befriend=(id:string)=>{post({action:'request',target:id});post({action:'accept',target:a},id)};
  return {store,camp,a,token,user,profile,act,edit,post,admin,give,befriend};
}

for(const [id,oldName,name] of [['07','爱心回力标','星翎回环'],['08','远古竹枪','竹灵团团'],['09','牛头怪','曜晶裂月'],['10','疯狂小鸡','啾啾飞航']] as const) {
  test(`旧目录沿用${name}的新默认名，同时保留属性调整和自定义名称`,async t=>{
    const {store,admin}=await game(t);
    const key='weapon:'+id;
    const weapon:Tune={base:[7,8,9,10],damage:152,effect:id};
    admin({type:'item',key,revision:0,patch:{name:oldName,weapon}});
    assert.equal(catalogFor(store).keyed.get(key)!.name,name);
    assert.deepEqual(catalogFor(store).tuning[id],weapon);
    admin({type:'item',key,revision:1,patch:{name:'暮色星辉'}});
    assert.equal(catalogFor(store).keyed.get(key)!.name,'暮色星辉');
  });
}

test('新史诗装备在商城按金币结算，旧角色可购买神风，绑定赠品不会覆盖',async t=>{
  const {store,a,edit,profile}=await game(t);
  const list=catalogFor(store).keyed;
  const starter=profile();
  assert.equal(starter.weapon,'16');
  const duplicate=edit({type:'checkout',revision:0,lines:[{key:'weapon:16',count:1}]});
  assert.deepEqual(duplicate.weapons,starter.weapons);
  assert.deepEqual(duplicate.trade.reserve,[{key:'weapon:16',bound:false,count:1}]);
  starter.weapon='01';
  delete starter.weapons['16'];
  store.save(a,starter);
  const keys=['weapon:13','weapon:14','weapon:15','weapon:16','weapon:18','offhand:03'];
  for(const key of keys) {
    const item=list.get(key)!;
    assert.deepEqual([item.quality,item.currency,item.listed,item.price],['史诗','gold',true,key==='offhand:03'?350:450]);
  }
  const p=edit({type:'checkout',revision:0,lines:keys.map(key=>({key,count:1}))});
  assert.equal(p.gold,starter.gold-5*450-350);
  assert.equal(p.weapon,'01');
  assert.deepEqual(Object.keys(p.weapons).sort(),['01','13','14','15','16','18']);
  assert.deepEqual(Object.keys(p.offhands),['03']);
  for(const key of ['weapon:12','weapon:17']) {
    assert.equal(list.get(key)?.quality,'卓越');
    assert.throws(()=>edit({type:'checkout',revision:0,lines:[{key,count:1}]}));
  }
  assert.deepEqual(profile(),p);
});

test('三币种的价格以服务端为准，下架、改价与余额不足都不扣款或部分交付',async t=>{
  const {store,admin,profile,edit,give,post}=await game(t);
  const list=catalogFor(store).keyed;
  assert.deepEqual(qualities,['普通','优秀','精良','史诗','卓越','传说']);
  assert.deepEqual([1,2,3,4,5].map(i=>list.get('potion:'+i)!.quality),qualities.slice(0,5));
  assert.equal(list.get('material:sand')!.quality,'卓越');
  give([{key:'currency:pollen',count:36,bound:false}]);
  post({type:'claimAll'});
  const old=profile();
  const lines=[{key:'potion:1',count:3},{key:'potion:4',count:2},{key:'potion:5',count:1}];
  assert.throws(()=>edit({type:'checkout',lines,revision:0}),/钻石不足/);
  assert.deepEqual(profile(),old);
  const key='potion:1';
  const patch={name:'露水',category:'消耗品',quality:'优秀',price:19,sell:11,listed:false} as const;
  admin({type:'item',key,patch,revision:0});
  assert.throws(()=>edit({type:'checkout',lines,revision:0}),/已更新/);
  assert.throws(()=>edit({type:'checkout',lines,revision:1}),/下架/);
  assert.throws(()=>admin({type:'item',key,patch,revision:0}),/更新/);
  assert.throws(()=>admin({type:'item',key,patch:{listed:true,sell:20},revision:1}),/回收价/);
  admin({type:'item',key,patch:{listed:true},revision:1});
  assert.equal(catalogFor(store).keyed.get(key)!.name,patch.name);
  give([{key:'currency:diamonds',count:20,bound:false}]);
  post({type:'claimAll'});
  const p=edit({type:'checkout',lines,revision:2});
  assert.deepEqual([p.gold,p.pollen,p.diamonds],[old.gold-57,old.pollen-36,8]);
  assert.deepEqual(p.trade.potions,[3,0,0,2,1]);
  assert.throws(()=>edit({type:'sell',key,revision:1,count:1,bound:false}),/更新/);
  assert.throws(()=>edit({type:'sell',key,revision:2,count:4,bound:false}),/不足/);
  assert.equal(edit({type:'sell',key,revision:2,count:2,bound:false}).gold,p.gold+22);
  assert.throws(()=>edit({type:'checkout',revision:2,lines:[{key,count:1},{key,count:1}]}),/合并/);
  assert.throws(()=>edit({type:'checkout',revision:2,lines:[{key,count:-1}]}),/数量/);
});

test('五级经验药水逐档验证，指定分堆，满级时多余药水留在背包',async t=>{
  const {store,a,edit,profile,give,post}=await game(t);
  give([1,2,3,4,5].map(i=>({key:'potion:'+i,count:3,bound:true})));
  post({type:'claimAll'});
  edit({type:'checkout',revision:0,lines:[{key:'potion:1',count:1}]});
  const start=edit({type:'potion',id:1,count:1,bound:false});
  assert.equal(boundCount(start,'potion:1'),3);
  assert.throws(()=>edit({type:'potion',id:1,count:1,bound:false}),/不足/);
  let xp=100;
  [100,500,1000,10000,100000].forEach((dose,i)=>{
    const p=edit({type:'potion',id:i+1,count:1,bound:true});
    xp+=dose;
    assert.equal(totalXp(p.level)+p.xp,xp);
    assert.equal(boundCount(p,'potion:'+(i+1)),2);
  });
  store.save(a,{...profile(),level:69,xp:xpNeeded(69)-1});
  const capped=edit({type:'potion',id:5,count:2});
  assert.deepEqual([capped.level,capped.xp,capped.trade.potions[4]],[70,0,1]);
  assert.throws(()=>edit({type:'potion',id:5,count:1}),/满级/);
});

test('好友邮件以服务器库存为准，附件原子扣减，防重复收取与未读删除',async t=>{
  const {a,user,profile,post,give,befriend,edit}=await game(t);
  const b=await user('小枫');
  const key='potion:1';
  give([{key,count:30,bound:true}]);
  post({type:'claimAll'});
  const send={type:'sendMail',id:b,nonce:nonce(),subject:'城外见',body:'',attachments:[{key,count:2}]} as const;
  const mail={...send,attachments:[...send.attachments]};
  assert.throws(()=>post(mail),/好友/);
  befriend(b);
  assert.throws(()=>post(mail),/绑定/);
  edit({type:'checkout',revision:0,lines:[{key,count:3}]});
  assert.throws(()=>post({...mail,attachments:[...mail.attachments,{key:'weapon:02',count:1}]}),/绑定/);
  assert.equal(profile().trade.potions[0],33);
  assert.throws(()=>post({...mail,profileKey:'stale'}),/变化/);
  post(mail);
  post(mail);
  assert.throws(()=>post({...mail,subject:'变更标题'}),/重复/);
  assert.equal(profile().trade.potions[0],31);
  assert.equal(boundCount(profile(),key),30);
  const inbox=post({},b).mail;
  assert.equal(inbox.length,1);
  const {id}=inbox[0]!;
  assert.throws(()=>post({type:'claim',id},a),/没有/);
  assert.throws(()=>post({type:'delete',id},b),/阅读/);
  post({type:'read',id},b);
  assert.throws(()=>post({type:'delete',id},b),/领取/);
  give([{key:'potion:2',count:2,bound:true}],b);
  const all=post({type:'claimAll'},b).mail;
  assert.equal(all.length,2);
  assert(all.every(m=>m.claimed&&m.read));
  assert.equal(profile(b).trade.potions[0],2);
  assert.equal(boundCount(profile(b),'potion:2'),2);
  assert.throws(()=>post({type:'claim',id},b),/没有/);
  assert.throws(()=>post({type:'claimAll'},b),/没有/);
  post({type:'delete',id},b);
  assert.equal(post({},b).mail.length,1);
  post(mail);
  assert.equal(post({},b).mail.length,1);
});

test('全服属性与定制装备互不覆盖，备用装备能切换，赠送保留强化、属性和打击特效',async t=>{
  const {a,user,profile,post,give,befriend,edit,admin}=await game(t);
  const b=await user('小花');
  befriend(b);
  for(const id of [a,b]) edit({type:'equip',kind:'weapon',id:'01'},id);
  const key='weapon:01',custom:Tune={damage:255,base:[160,23,32,61],effect:'05'};
  admin({type:'item',revision:0,key,patch:{quality:'传说',weapon:{damage:137,base:[80,26,13,7],effect:'03'}}});
  assert.equal(fighter(profile(),a).effect,'03');
  assert.equal(stats(profile()).damage,137);
  assert.throws(()=>give([{key,count:1,bound:true,level:13}]),/强化/);
  assert.throws(()=>give([{key,count:1,bound:true,custom:{...custom,effect:'bad'}}]),/定制/);
  give([{key,count:1,bound:false,level:12,custom}]);
  post({type:'claimAll'});
  assert.equal(profile().weapons['01']!.level,0);
  const p=edit({type:'selectCopy',slot:0});
  assert.equal(stats(p).damage,Math.round(255*3.14));
  assert.equal(fighter(p,a).effect,'05');
  assert.equal(p.trade.reserve[0]!.bound,true);
  assert.equal(stats(profile(b)).damage,137);
  edit({type:'selectCopy',slot:0});
  const gift=(slot:number)=>post({type:'sendMail',nonce:nonce(),id:b,subject:'收下吧',body:'',attachments:[{key,count:1,slot}]});
  assert.throws(()=>gift(0),/绑定/);
  give([{key,count:1,bound:false,level:12,custom}]);
  post({type:'claimAll'});
  gift(1);
  assert.equal(profile().trade.reserve.length,1);
  assert.equal(profile().trade.reserve[0]!.bound,true);
  post({type:'claimAll'},b);
  const received=edit({type:'selectCopy',slot:0},b);
  assert.deepEqual(received.weapons['01']!.custom,custom);
  assert.equal(fighter(received,b).weaponLevel,12);
});

test('旧礼盒、合成保持绑定，宠物蛋兑换关闭，翻卡和购买仍可赠送，衣橱补齐只收缺件的价格',async t=>{
  const {store,a,profile,edit,give,post}=await game(t);
  const items=catalogFor(store).data.items;
  assert.deepEqual(giftable(profile(),items),[]);
  assert.equal(profile().pack.gift,0);
  const old=profile();old.pack.gift=1;old.pollen=360;store.save(a,old);
  edit({type:'use',id:'gift'});
  const p=edit({type:'craft',id:'pendant'});
  assert.equal(p.pack.instances.pendant!.bound,true);
  assert.equal(boundCount(p,'fragment:gem'),0);
  const bag=profile();
  grantCard(bag,{key:'sand',count:4,weight:1});
  bag.pack.eggs['01']=1;
  store.save(a,bag);
  assert.equal(giftable(profile(),items).find(r=>r.key==='material:sand')!.count,4);
  assert.throws(()=>give([{key:'egg:01',count:2,bound:true}]),/无效/);
  assert.throws(()=>edit({type:'use',id:'egg01'}),/背包道具栏/);
  assert.equal(profile().pack.eggs['01'],1);
  const buy=(key:string)=>edit({type:'checkout',revision:0,lines:[{key,count:1}]});
  const withHat=buy('piece:hat:17'), suit=items.find(r=>r.key==='outfit:17')!;
  const full=buy(suit.key);
  assert.equal(full.pollen,p.pollen-suit.price);
  assert.equal(withHat.pollen-full.pollen,quote(withHat,suit));
  assert(giftable(full,items).some(r=>r.key===suit.key));
  const worn=edit({type:'equip',kind:'outfit',id:'17'});
  assert(stock(worn,items).find(r=>r.key===suit.key)?.lock);
  assert.throws(()=>edit({type:'sell',revision:0,key:'piece:hat:17',count:1,bound:false}),/使用中/);
});

for(const [id,name,gender,dye] of [
  ['27','雏菊学园','female','03'], ['28','菠萝晴空','female','03'],
  ['29','蓝莓之夏','male','05'], ['30','春日假期','male','06'],
  ['31','夏日龙约','female','04'], ['32','喵酱','female','02'],
  ['33','星轨王子','male','03'], ['34','虹音公主','female','03'],
] as const) {
  test(name+'在售，先买发型再补齐按整套计价，七件保存后仅限对应性别穿戴',async t=>{
    const {store,user,give,post,edit,profile,a}=await game(t);
    const male=await user('小林');
    const [buyer,other]=gender==='male' ? [male,a] : [a,male];
    const goods=catalogFor(store).keyed;
    const suit=goods.get('outfit:'+id)!;
    assert.deepEqual([suit.name,suit.gender,suit.listed,suit.quality,suit.currency,suit.price],
      [name,gender,true,'史诗','pollen',160]);
    const parts=pieces.filter(p=>p.id===id);
    assert.equal(parts.length,7);
    give([{key:'currency:pollen',count:160,bound:false}],buyer);
    post({type:'claimAll'},buyer);
    const before=profile(buyer).pollen;
    const buy=(key:string)=>edit({type:'checkout',revision:0,lines:[{key,count:1}]},buyer);
    const hairKeys=['piece:frontHair:'+id,'piece:backHair:'+id];
    const partial=edit({type:'checkout',revision:0,hairStyle:id,
      lines:hairKeys.map(key=>({key,count:1}))},buyer);
    assert.equal(quote(partial,suit),160-hairKeys.reduce((total,key)=>total+goods.get(key)!.price,0));
    const complete=buy(suit.key);
    assert.equal(complete.pollen,before-160);
    assert(parts.every(p=>complete.wardrobe.includes(p.key)));
    assert.notEqual(complete.look.frontHair,id);
    const wear={type:'equip',kind:'outfit',id} as const;
    const worn=edit(wear,buyer);
    assert.deepEqual(worn.look,presetLook(id));
    assert.equal(worn.look.hairColor,dye);
    assert.deepEqual(fighter(profile(buyer),buyer).look,worn.look);
    const after=stats(worn), prior=stats(complete);
    assert.equal(after.armor,100);
    for(const stat of ['attack','defense','agility','luck'] as const) assert.equal(after[stat]-prior[stat],20);
    assert(parts.every(p=>boundCount(worn,'piece:'+p.key)===1));
    give([{key:suit.key,count:1,bound:false}],other);
    post({type:'claimAll'},other);
    assert(profile(other).outfits.includes(id));
    assert(giftable(profile(other),catalogFor(store).data.items).some(row=>row.key===suit.key));
    assert.throws(()=>edit(wear,other),/性别/);
  });
}

test('限时管理独立生效，移出房间、禁止发言、立即踢下线及解禁重登',async t=>{
  const {store,act,admin,post,camp,a,token}=await game(t);
  const create=()=>act({type:'create',dungeon:'first-seed',stage:1,practice:false,solo:false,password:''});
  create();
  const restrict=(mode:'pve'|'pvp'|'login'|'kick'|'mute',minutes=5)=>admin({type:'restrict',id:a,mode,minutes});
  restrict('pve');
  assert(!camp.state(a).room);
  assert.throws(create,/PVE/);
  restrict('pvp');
  assert(camp.state(a).pvpUntil!>Date.now());
  restrict('mute');
  assert.throws(()=>post({action:'send',channel:'world',text:'你好'}),/禁言/);
  const clock=Date.now();
  t.mock.method(Date,'now',()=>clock+301000);
  assert.equal(until(store,a,'mute'),0);
  assert.equal(until(store,a,'pve'),0);
  create();
  restrict('kick',0);
  assert.throws(()=>store.authenticate(token));
  assert(!camp.state(a).room);
  restrict('login',1);
  await assert.rejects(store.login('小月','123456'),/限制登录/);
  restrict('login',0);
  assert.equal(store.authenticate(await store.login('小月','123456')),a);
});

test('每日首胜以北京时间结算，活动邮件与已核验订单即使删信重试也只能发放一次',async t=>{
  const {store,a,admin,profile,post,user}=await game(t);
  const b=await user('阿枝');
  const before=Date.parse('2026-05-01T15:59:59Z');
  deliverDaily(store,a,before);
  deliverDaily(store,a,before);
  assert.equal(post({}).mail.length,1);
  deliverDaily(store,a,before+1000);
  const order={type:'mail' as const,order:'qa-0501-33',id:a,subject:'到账',body:'',nonce:nonce(),
    attachments:[{key:'currency:diamonds',count:50,bound:false}]};
  admin(order);
  admin({...order,nonce:nonce()});
  assert.throws(()=>admin({...order,id:b}),/订单已发放/);
  assert.throws(()=>admin({...order,attachments:[{key:'potion:1',count:1,bound:false}]}),/只能发放钻石/);
  assert.equal(profile().diamonds,0);
  const original=profile().pollen;
  const letters=post({type:'claimAll'}).mail;
  assert.equal(letters.length,3);
  assert.equal(profile().pollen,original+40);
  assert.equal(profile().diamonds,50);
  for(const {id} of letters) post({type:'delete',id});
  admin({...order,nonce:nonce()});
  deliverDaily(store,a,before);
  assert.deepEqual(post({}).mail,[]);
});

test('旧赤焰宝珠达到 20 级可提炼，剩余宝珠可赠送或出售，已持有单件仍能完整领取套装',async t=>{
  const {store,profile,give,post,edit,a}=await game(t);
  const p=profile();
  grantCard(p,{key:'jewel',weight:1,count:1});
  store.save(a,p);
  give([{key:'orb',count:6,bound:true},{key:'piece:hat:17',count:1,bound:true}]);
  post({type:'claimAll'});
  give([{key:'outfit:17',count:1,bound:false}]);
  post({type:'claimAll'});
  const extract={type:'orb',refine:true,count:5,bound:true} as const;
  assert.throws(()=>edit(extract),/20 级/);
  const ready=profile();
  ready.level=20;
  store.save(a,ready);
  const next=edit(extract);
  assert.equal(next.pack.studies.jewel,0);
  assert.equal(next.orbs?.essence,300+5*180);
  assert.equal(next.trade.jewels,2);
  assert.equal(boundCount(next,'orb'),1);
  assert.throws(()=>edit({type:'orb',refine:true,count:2,bound:false}),/数量不足/);
  const gifts=giftable(next,catalogFor(store).data.items);
  assert.equal(gifts.find(row=>row.key==='orb')!.count,1);
  assert.equal(gifts.find(row=>row.key==='piece:hat:17')!.slot,0);
  const after=edit({type:'sell',key:'outfit:17',bound:true,revision:0,count:1});
  assert(!after.outfits.includes('17'));
  assert(after.wardrobe.includes('hat:17'));
  assert.equal(boundCount(after,'piece:hat:17'),0);
});

test('商城清退传说武器和旧宠物蛋配置，改品质后下架，服务端拒绝旧购买入口',async t=>{
  const {store,admin,edit,profile}=await game(t);
  const key='weapon:04';
  const before=profile();
  const list=()=>catalogFor(store).keyed;
  assert(list().get(key)!.listed);
  assert.equal(list().get('weapon:06')!.listed,false);
  admin({type:'item',key,patch:{quality:'传说'},revision:0});
  assert.equal(list().get(key)!.listed,false);
  for(const bad of [key,'weapon:06','egg:02']) {
    assert.throws(()=>admin({type:'item',key:bad,patch:{listed:true},revision:1}),/上架/);
    assert.throws(()=>edit({type:'checkout',lines:[{key:bad,count:1}],revision:1}),/下架/);
  }
  assert.throws(()=>edit({type:'buy',kind:'weapon',id:'04'}),/下架/);
  assert.deepEqual(profile(),before);
});

test('混合分堆须确认后才全绑，不改变纯未绑定道具，批量出售整单原子回滚且跨备用格结算',async t=>{
  const {store,edit,give,post,profile}=await game(t);
  const items=catalogFor(store).data.items;
  const key='potion:1';
  for(const bound of [true,false,false]) give([{key,count:5,bound},{key:'weapon:04',count:1,bound}]);
  give([{key:'material:sand',count:50,bound:false}]);
  post({type:'claimAll'});
  const before=edit({type:'organize',bind:false});
  assert.deepEqual(bagRows(before,items).filter(r=>r.key===key).map(r=>[r.count,r.bound]),[[10,false],[5,true]]);
  const p=edit({type:'organize',bind:true});
  assert.equal(boundCount(p,key),15);
  assert.equal(boundCount(p,'material:sand'),0);
  assert.deepEqual(bagSize(p,items),{gear:6,items:2,style:0});
  const lines=bagRows(p,items).filter(r=>r.key==='weapon:04'||r.key===key).map(({key,count,bound,slot})=>({key,count,bound,slot}));
  const sale={type:'sellMany',revision:0,lines} as const;
  assert.throws(()=>edit({...sale,lines:[...lines,lines[0]!]}),/重复/);
  assert.throws(()=>edit({...sale,lines:[...lines,{key:'weapon:01',count:1,bound:true}]}),/不可出售/);
  assert.throws(()=>edit({...sale,lines:[...lines,{key:'weapon:16',count:1,bound:true}]}),/使用中/);
  assert.throws(()=>edit({...sale,revision:1}),/更新/);
  assert.deepEqual(profile(),p);
  const sold=edit(sale);
  assert.equal(sold.gold,p.gold+3*catalogFor(store).keyed.get('weapon:04')!.sell+15*5);
  assert.equal(sold.weapons['04'],undefined);
  assert.equal(sold.trade.reserve.length,0);
  assert.equal(sold.sand,50);
});

test('装备、时装、配饰均在穿戴时绑定，脱下也不能转寄，异性时装保留赠送资格',async t=>{
  const {store,give,edit,post,profile}=await game(t);
  const items=catalogFor(store).data.items;
  const keys=['outfit:17','outfit:07','offhand:02','weapon:04','accessory:ruby'];
  give(keys.map(key=>({key,bound:false,count:1})));
  post({type:'claimAll'});
  const initial=profile();
  for(const key of keys) assert.equal(boundCount(initial,key),0);
  assert.throws(()=>edit({type:'equip',kind:'outfit',id:'07'}),/性别/);
  edit({type:'equip',kind:'outfit',id:'17'});
  edit({type:'saveLook',slot:0,look:initial.look});
  edit({type:'equip',kind:'weapon',id:'04'});
  edit({type:'equip',kind:'weapon',id:'01'});
  edit({type:'equip',kind:'offhand',id:'02'});
  edit({type:'equip',kind:'offhand',id:''});
  edit({type:'wear',slot:'ring1',id:'ruby'});
  const p=edit({type:'wear',slot:'ring1',id:''});
  for(const key of keys.filter(k=>k!=='outfit:07')) assert.equal(boundCount(p,key),1,key);
  assert(giftable(p,items).every(r=>r.key.endsWith(':07')));
  assert(giftable(p,items).some(r=>r.key==='outfit:07'));
});

test('装备第 76 格与领取超量附件寄存七天，部分领取不重置有效期，过期连附件删除',async t=>{
  const {store,camp,a,profile,edit,give,post}=await game(t);
  const p=profile();
  const items=catalogFor(store).data.items;
  p.trade.reserve=Array.from({length:75-bagSize(p,items).gear},()=>({key:'weapon:01',bound:false,count:1}));
  store.save(a,p);
  const key='weapon:04';
  edit({type:'checkout',lines:[{key,count:1}],revision:0});
  const mail=()=>post({}).mail;
  const first=mail()[0]!;
  assert.equal(first.body,fullMessage);
  assert.equal(camp.state(a).overflow,first.id);
  assert.equal(first.expires!-first.time,7*86400000);
  assert.deepEqual(first.attachments,[{key,count:1,bound:false}]);
  assert.throws(()=>post({type:'claim',id:first.id}),/背包内容不足/);
  assert.equal(mail()[0]!.expires,first.expires);
  give([{key:'offhand:02',count:1,bound:true},{key:'weapon:05',level:9,count:1,bound:false},
    {key:'potion:1',count:200,bound:false}]);
  post({type:'claimAll'});
  assert.equal(profile().trade.potions[0],200);
  const second=mail().find(l=>l.expires&&l.id!==first.id)!;
  assert.equal(second.attachments.length,2);
  assert.equal(bagSize(profile(),items).gear,75);
  // Free exactly one physical slot, retaining the other attachment in its original mail.
  const next=profile();
  next.trade.reserve.pop();
  store.save(a,next);
  post({type:'claim',id:second.id});
  assert.equal(profile().offhands['02']!.bound,true);
  const pending=mail().find(m=>m.id===second.id)!;
  assert.equal(pending.expires,second.expires);
  assert.deepEqual(pending.attachments,[{key:'weapon:05',level:9,count:1,bound:false}]);
  assert.throws(()=>post({type:'delete',id:pending.id}),/领取/);
  assert.equal(expireLetters(store,first.expires!-1),0);
  assert.equal(expireLetters(store,second.expires!),2);
  assert.equal(mail().length,1);
  assert.equal(camp.state(a).overflow,undefined);
  assert.equal(store.db.prepare('SELECT count(*) n FROM letter_expiry').get()?.n,0);
  assert.equal(profile().weapons['05'],undefined);
});

test('时装分件占格，补齐购买满 250 格时只寄缺件，腾空后仅入账一次',async t=>{
  const {store,a,profile,edit,post}=await game(t);
  const p=profile(), items=catalogFor(store).data.items;
  p.pollen=1000;
  p.wardrobe.push('frontHair:34');
  p.trade.reserve=Array.from({length:249},()=>({key:'piece:hat:17',bound:false,count:1}));
  store.save(a,p);
  const next=edit({type:'checkout',revision:0,lines:[{key:'outfit:34',count:1}]});
  assert.equal(bagSize(next,items).style,250);
  const letter=post({}).mail[0]!;
  assert.deepEqual(letter.attachments.map(a=>a.key).sort(),['piece:hat:34']);
  assert(next.wardrobe.includes('faceType:34'));
  assert(next.wardrobe.includes('shoes:34')); // Invisible outfit layers don't use bag slots.
  assert(!next.trade.reserve.some(a=>a.key==='piece:frontHair:34'));
  const sell=[{key:'piece:hat:17',bound:false,count:1,slot:10}];
  edit({type:'sellMany',revision:0,lines:sell});
  post({type:'claim',id:letter.id});
  assert.equal(bagSize(profile(),items).style,250);
  assert(profile().outfits.includes('34'));
  assert.throws(()=>post({type:'claim',id:letter.id}),/没有/);
});

test('变性卡只收钻石，逐套换下不兼容的部件，保留时装并撤销所有登录',async t=>{
  const {store,a,token,admin,profile,give,post,edit}=await game(t);
  const key='genderCard';
  const card=catalogFor(store).keyed.get(key)!;
  assert.deepEqual([card.category,card.quality,card.listed,card.currency,card.price],['道具','史诗',true,'diamonds',198]);
  for(const patch of [{currency:'gold'},{quality:'普通'}] as const)
    assert.throws(()=>admin({type:'item',key,patch,revision:0}),/变性卡/);
  const checkout:ProfileAction={type:'checkout',revision:0,lines:[{key,count:1}]};
  const change={type:'changeGender',target:'male',bound:false} as const;
  const first=store.remember(a), second=store.remember(a);
  assert.throws(()=>edit(change),/数量不足/);
  assert.throws(()=>edit(checkout),/钻石不足/);
  give([{key:'currency:diamonds',count:250,bound:false},{key:'outfit:27',count:1,bound:false}]);
  post({type:'claimAll'});
  edit({type:'saveLook',slot:1,look:presetLook('27')});
  const before=edit({type:'saveLook',slot:2,look:{...presetLook('27'),hideHat:true}});
  const bought=edit(checkout);
  assert.equal(bought.diamonds,before.diamonds-198);
  assert.equal(bought.gold,before.gold);
  assert.equal(bought.trade.genderCards,1);
  assert.throws(()=>edit({...change,target:'female'}),/重新确认/);
  assert.throws(()=>edit({...change,bound:true}),/数量不足/);
  assert.deepEqual(profile(),bought);
  assert.equal(store.authenticate(token),a);
  assert.equal(store.remembered(first)?.id,a);
  const result=edit(change);
  assert.equal(result.gender,'male');
  assert.equal(result.trade.genderCards,0);
  assert.equal(result.activeLook,before.activeLook);
  assert.deepEqual(result.looks,before.looks.map(look=>look && compatibleLook(look,'male')));
  assert.deepEqual(result.look,result.looks[result.activeLook]);
  assert.deepEqual(result.wardrobe,before.wardrobe);
  assert.deepEqual(result.outfits,before.outfits);
  assert.deepEqual(result.weapons,before.weapons);
  assert.deepEqual(profile(),result);
  assert.throws(()=>store.authenticate(token),/登录已失效/);
  assert.equal(store.remembered(first),undefined);
  assert.equal(store.remembered(second),undefined);
});

test('散件退役不重置已购部件，不能单买、重新上架或发放，套装仍能补齐',async t=>{
  const {store, a, admin, edit, give, profile}=await game(t);
  const old = profile();
  old.pollen=500;
  old.wardrobe.push('frontHair:34');
  const look={...old.look,frontHair:'34'};
  old.look=look;
  old.looks[0]=look;
  old.trade.reserve.push({key:'piece:shoes:34',count:1,bound:false});
  store.save(a,old);
  const keys=['piece:frontHair:34','piece:backHair:34','piece:top:34','piece:bottom:34','piece:dress:04','piece:coat:04','piece:shoes:34'];
  const {data,keyed}=catalogFor(store);
  for(const key of keys) {
    const item=keyed.get(key)!;
    assert.equal(item.retired,true,key);
    assert.deepEqual([item.shop,item.listed,item.sell],[false,false,0],key);
    assert.throws(()=>edit({type:'checkout',revision:0,lines:[{key,count:1}]}),/下架/);
    assert.throws(()=>admin({type:'item',key,revision:0,patch:{listed:true}}));
    assert.throws(()=>give([{key,count:1,bound:false}]),/物品/);
  }
  assert.equal(bagRows(profile(),data.items).some(r=>keys.includes(r.key)),false);
  assert.deepEqual(profile(),old);
  const suit=keyed.get('outfit:34')!;
  const expected=quote(old,suit);
  const bought=edit({type:'checkout',revision:0,lines:[{key:suit.key,count:1}]});
  assert.equal(bought.pollen,old.pollen-expected);
  assert.deepEqual(bought.look,look);
  const worn=edit({type:'equip',kind:'outfit',id:'34'});
  assert.deepEqual(worn.look,presetLook('34'));
  assert(partsFor34.every(key=>worn.wardrobe.includes(key)));
});

const partsFor34=pieces.filter(p=>p.id==='34').map(p=>p.key);
test('眼睛可单买、穿戴并绑定，补齐整款衣服时抵扣已付金额',async t=>{
  const {store,a,profile,edit}=await game(t);
  const old=profile();
  old.pollen=500;
  store.save(a,old);
  const goods=catalogFor(store).keyed;
  const eyes=goods.get('piece:faceType:34')!, clothes=goods.get('outfit:34')!;
  assert.equal(eyes.listed,true);
  const buy=(key:string)=>edit({type:'checkout',revision:0,lines:[{key,count:1}]});
  const partial=buy(eyes.key);
  assert.equal(partial.pollen,old.pollen-eyes.price);
  assert.equal(quote(partial,clothes),clothes.price-eyes.price);
  const look={...partial.look,faceType:'34'};
  const worn=edit({type:'saveLook',slot:0,look});
  assert.deepEqual(worn.look,look);
  assert.equal(boundCount(worn,eyes.key),1);
  const complete=buy(clothes.key);
  assert.equal(complete.pollen,old.pollen-clothes.price);
  assert.deepEqual(complete.look,look);
  assert.equal(complete.wardrobe.filter(k=>k==='faceType:34').length,1);
});

test('发型只允许按整款补齐，已购半边不重复收费',async t=>{
  const {store,a,edit,profile}=await game(t);
  const old=profile();
  old.pollen=100;
  store.save(a,old);
  const front={key:'piece:frontHair:34',count:1}, rear={key:'piece:backHair:34',count:1};
  assert.throws(()=>edit({type:'checkout',revision:0,hairStyle:'34',lines:[front]} as ProfileAction));
  assert.throws(()=>edit({type:'checkout',revision:0,hairStyle:'34',lines:[front,{key:'piece:backHair:33',count:1}]} as ProfileAction));
  assert.equal(profile().pollen,100);
  old.wardrobe.push('frontHair:34');
  store.save(a,old);
  const want=catalogFor(store).keyed.get(rear.key)!.price;
  const bought=edit({type:'checkout',revision:0,hairStyle:'34',lines:[rear]} as ProfileAction);
  assert.equal(bought.pollen,100-want);
  assert(bought.wardrobe.includes('frontHair:34')&&bought.wardrobe.includes('backHair:34'));
  assert(!bought.outfits.includes('34'));
  assert.deepEqual(bought.look,old.look);
});
