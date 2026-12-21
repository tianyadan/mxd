import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { test, type TestContext } from 'node:test';
import { boundCount, giftable, owned, type Attachment } from '../assets/scripts/online/market';
import { newProfile } from '../assets/scripts/online/progression';
import { Camp } from '../server/camp';
import { catalogFor, patchItem } from '../server/catalog';
import { adminGifts, redeemGift } from '../server/gifts';
import { dashboard, manage, socialRequest } from '../server/post';
import { Store } from '../server/store';
import { bindStarter, consumeVipCard, tradeAction } from '../server/trade';
import { gameServer } from '../server/http';

const nonce=()=>randomBytes(16).toString('hex');
const issue = () => ({
  type:'create' as const, nonce:nonce(), name:'星轨启程',
  mode:'single' as const, quantity:2, expires:Date.now()+86400000,
  rewards:[{key:'currency:diamonds',count:30,bound:false}],
});
const activation = (vipDays=30) => ({
  type:'create' as const, nonce:nonce(), name:'星轨会员', mode:'single' as const,
  quantity:2, expires:Date.now()+86400000, vipDays,
});

test('只有管理端能生成 SDK，登录玩家并发抢兑同一张单次码仅一人到账', async t => {
  const old=process.env.MOSS_ADMIN_KEY;
  const key=process.env.MOSS_ADMIN_KEY=randomBytes(24).toString('hex');
  const {server,stop}=gameServer(':memory:','web');
  t.after(async()=>{
    if(old===undefined) delete process.env.MOSS_ADMIN_KEY;
    else process.env.MOSS_ADMIN_KEY=old;
    const closed=once(server,'close');
    stop();
    await closed;
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const address=server.address();
  assert(address && typeof address!=='string');
  const request=(path:string,body?:object,cookie='',admin=false)=>fetch('http://127.0.0.1:'+address.port+'/api/'+path,{
    method:body?'POST':'GET',body:JSON.stringify(body),
    headers:{'Content-Type':'application/json',cookie,authorization:admin?'Bearer '+key:''},
  });
  const admin=(body?:object)=>request('admin/gifts',body,'',true);
  const input=issue();
  assert.equal((await request('admin/gifts')).status,403);
  assert.equal((await request('admin/gifts',input)).status,403);
  const created=await admin(input);
  assert.equal(created.status,200);
  const {codes,batch}=await created.json();
  const {code}=codes[0];
  assert.equal((await request('redeem',{code})).status,401);
  const cookies=await Promise.all(['星云','星光'].map(async name=>{
    const r=await request('register',{name,gender:'male',password:'forest-123'});
    assert.equal(r.status,200);
    return r.headers.get('set-cookie')!.split(';')[0]!;
  }));
  assert.equal((await request('admin/gifts',input,cookies[0])).status,403);
  assert.equal((await request('redeem',{code,rewards:[]},cookies[0])).status,400);
  const race=await Promise.all(cookies.map(cookie=>request('redeem',{code},cookie)));
  assert.deepEqual(race.map(r=>r.status).sort(),[200,400]);
  for(const [i,response] of race.entries()){
    const result=await response.json();
    const state=await (await request('state',undefined,cookies[i])).json();
    if(response.ok) {
      assert.equal(result.name,'星轨启程');
      assert.match(result.rewards[0],/钻石.*30/);
      assert.equal(state.profile.diamonds,30);
    } else {
      assert.match(result.error,/已.*兑换|已.*使用/);
      assert.equal(state.profile.diamonds,0);
    }
    assert(!JSON.stringify([state,result]).includes(codes[1].code));
  }
  const detail=await (await admin({type:'detail',id:batch.id})).json();
  assert.equal(detail.claims.length,1);
  assert.equal(detail.claims[0].code,code);
  assert.equal((await (await admin()).json()).batches[0].used,1);

  const vip=activation(21);
  assert.equal((await request('admin/gifts',vip,cookies[0])).status,403);
  const issued=await (await admin(vip)).json();
  const redeem={code:issued.codes[0].code,vipOnly:true};
  assert.equal((await request('redeem',{...redeem,vipDays:365},cookies[0])).status,400);
  const activations=await Promise.all(cookies.map(cookie=>request('redeem',redeem,cookie)));
  assert.deepEqual(activations.map(r=>r.status).sort(),[200,400]);
  assert.equal((await activations.find(r=>r.ok)!.json()).vipDays,21);
  for(const [i,response] of activations.entries()) {
    const state=await (await request('state',undefined,cookies[i])).json();
    assert.equal(!!state.profile.vip?.until,response.ok);
  }
});

function game(t:TestContext) {
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const player=(name:string)=>{
    store.db.prepare('INSERT INTO users VALUES(?,?,zeroblob(16),zeroblob(32),?)')
      .run(name,name,JSON.stringify(bindStarter(newProfile(name,'female'))));
    return name;
  };
  const admin=(input:NonNullable<Parameters<typeof adminGifts>[1]>)=>{
    const response=adminGifts(store,input);
    assert('batch' in response);
    return response;
  };
  const claim=(id:string,code:string)=>redeemGift(store,id,{code});
  return {store,player,admin,claim};
}

test('批量生成不会碰码，超时重试返回原批次，不能复用编号修改奖励', t=>{
  const {admin,store}=game(t);
  const input={...issue(),quantity:1000};
  const issued=admin(input);
  assert.equal(issued.codes.length,1000);
  assert.equal(new Set(issued.codes.map(row=>row.code)).size,1000);
  assert(issued.codes.every(row=>/^[A-Z2-9]{16}$/.test(String(row.code))));
  const retry=admin(input);
  assert.equal(retry.batch.id,issued.batch.id);
  assert.deepEqual(retry.codes,issued.codes);
  assert.throws(()=>admin({...input,quantity:1}),/编号/);
  const list=adminGifts(store);
  assert('batches' in list);
  assert.equal(list.batches.length,1);
});

test('整批码按账号限领，发放期包含开始时刻，停用和过期后不能继续领取', t=>{
  const {admin,player,claim}=game(t);
  let now=Date.now();
  t.mock.method(Date,'now',()=>now);
  const a=player('星云'), b=player('星月');
  const issued=admin({...issue(),starts:now+10,expires:now+20});
  const first=String(issued.codes[0]!.code), second=String(issued.codes[1]!.code);
  assert.throws(()=>claim(a,first),/尚未开始/);
  now+=10;
  claim(a,' '+first.toLowerCase().match(/.{4}/g)!.join('-')+' ');
  assert.throws(()=>claim(a,second),/已领取/);
  const id=issued.batch.id;
  const disabled=admin({type:'disable',id});
  assert(disabled.batch.disabled);
  assert.equal(disabled.batch.used,1);
  assert.throws(()=>claim(b,second),/停用/);
  const another=admin({...issue(),expires:now+10});
  now+=10;
  assert.throws(()=>claim(b,String(another.codes[0]!.code)),/过期/);
});

test('共用码按总名额和账号双重限领，记录按时间倒序翻页', t=>{
  const {admin,player,claim,store}=game(t);
  const {batch,codes}=admin({...issue(),mode:'shared',quantity:21});
  assert.equal(codes.length,1);
  const code=String(codes[0]!.code), id=batch.id;
  for(let i=0;i<21;i++) claim(player('玩家'+i),code);
  assert.throws(()=>claim('玩家0',code),/已领取/);
  assert.throws(()=>claim(player('超额'),code),/领完|名额/);
  assert.equal(store.profile('超额').diamonds,0);
  const first=admin({type:'detail',id});
  assert.equal(first.batch.used,21);
  assert.equal(first.codes[0]!.used,21);
  assert.equal(first.claims.length,20);
  assert.equal(first.claims[0]!.name,'玩家20');
  const second=admin({type:'detail',id,page:2});
  assert.deepEqual(second.claims.map(r=>r.name),['玩家0']);
});

test('礼包可同时发放三种货币、道具、配饰、副手、时装和定制武器，已有装备保留', t=>{
  const {admin,player,claim,store}=game(t);
  const user=player('小花'), before=store.profile(user);
  const rewards:Attachment[]=[
    {key:'currency:gold',count:100,bound:false},
    {key:'currency:pollen',count:45,bound:false},
    {key:'currency:diamonds',count:10,bound:false},
    {key:'potion:2',count:3,bound:true},
    {key:'accessory:ruby',count:1,bound:true},
    {key:'offhand:02',count:1,bound:true},
    {key:'outfit:27',count:1,bound:true},
    {key:'weapon:01',count:1,bound:false,level:12,custom:{damage:255,base:[160,23,32,61],effect:'05'}},
  ];
  const created=admin({...issue(),rewards});
  const result=claim(user,String(created.codes[0]!.code));
  assert(!result.overflow);
  assert.equal(result.rewards.length,8);
  assert.match(result.rewards[1]!,/点券.*45/);
  assert.match(result.rewards[7]!,/\+12/);
  const after=store.profile(user);
  assert.deepEqual([after.gold,after.pollen,after.diamonds],[before.gold+100,before.pollen+45,before.diamonds+10]);
  assert.equal(after.trade.potions[1],3);
  assert.equal(after.trade.bound['potion:2'],3);
  assert.equal(after.offhands['02']?.bound,true);
  assert.equal(after.pack.instances.ruby?.bound,true);
  assert(after.outfits.includes('27'));
  assert.deepEqual(after.weapons['01'],before.weapons['01']);
  assert.deepEqual(after.trade.reserve,[rewards[7]]);
  assert.equal(store.db.prepare('SELECT count(*) n FROM ledger').get()?.n,1);
});

test('战斗或记账失败不会消耗兑换资格，满包只寄存溢出的奖励七天', t=>{
  const {admin,claim,player,store}=game(t);
  const user=player('星光');
  const profile=store.profile(user);
  profile.trade.reserve=Array.from({length:75-Object.keys(profile.weapons).length},()=>({key:'weapon:01',bound:false,count:1}));
  store.save(user,profile);
  const input=issue(), gear={key:'weapon:04',bound:true,count:1};
  const {codes,batch}=admin({...input,rewards:[...input.rewards,gear]});
  const code=String(codes[0]!.code);
  const mail=()=>socialRequest(store,user,{}).response.mail;
  store.db.prepare('INSERT INTO rooms VALUES(?,?)').run('12345','{"phase":"battle"}');
  store.db.prepare('INSERT INTO seats VALUES(?,?)').run(user,'12345');
  assert.throws(()=>claim(user,code),/战斗/);
  store.db.exec('DELETE FROM rooms');
  store.db.exec("CREATE TEMP TRIGGER fail BEFORE INSERT ON ledger BEGIN SELECT RAISE(ABORT,'无法记账'); END");
  assert.throws(()=>claim(user,code),/无法记账/);
  assert.deepEqual(store.profile(user),profile);
  assert.deepEqual(mail(),[]);
  const details=admin({type:'detail',id:batch.id});
  assert.equal(details.batch.used,0);
  assert.deepEqual(details.claims,[]);
  store.db.exec('DROP TRIGGER fail');
  const result=claim(user,code);
  assert(result.overflow);
  assert.match(result.message,/7 天/);
  assert.equal(store.profile(user).diamonds,30);
  assert.throws(()=>claim(user,code),/已领取/);
  const letters=mail();
  assert.equal(letters.length,1);
  assert.equal(letters[0]!.expires!-letters[0]!.time,7*86400000);
  assert.deepEqual(letters[0]!.attachments,[gear]);
});

test('拒绝无效批次及非法奖励，整套服装和同套散件不能重复发放', t=>{
  const {admin,store}=game(t);
  const item={key:'weapon:01',count:1,bound:true};
  const gems={key:'currency:diamonds',count:1,bound:false};
  for(const patch of [
    {name:' '},{nonce:'bad'},{quantity:1001},{quantity:0},{quantity:2.2},{mode:'shared' as const,quantity:100001},
    {expires:Date.now()-1},{starts:Date.now()+90000000},{expires:Infinity},
    {rewards:[]},{rewards:[gems,gems]},{rewards:[{...gems,count:0}]},{rewards:[{...gems,count:10000}]},
    {rewards:[{...item,key:'unknown'}]},{rewards:[{...item,key:'gift'}]},{rewards:[{...item,key:'egg:01'}]},
    {rewards:[{...item,key:'outfit:01'}]},{rewards:[{...item,count:2}]},{rewards:[{...item,level:13}]},
    {rewards:[{...item,tier:1}]},{rewards:[{...gems,level:1}]},
    {rewards:[{...item,key:'piece:hat:17'},{...item,key:'outfit:17'}]},
  ]) assert.throws(()=>admin({...issue(),...patch}),JSON.stringify(patch));
  const list=adminGifts(store);
  assert('batches' in list && list.batches.length===0);
});

test('邮件和礼包发放 VIP 体验卡，绑定卡优先消耗，普通礼包不能从激活入口误领', t=>{
  const {admin,player,store,claim}=game(t), id=player('月光'), key='vipCard';
  const camp=new Camp(store);
  const items=catalogFor(store).data.items;
  const old=store.profile(id);
  delete old.trade.vipCards;
  assert.equal(owned(old,key),0);
  assert.throws(()=>consumeVipCard(old),/体验卡/);
  store.save(id,old);
  const mail={type:'mail' as const,id,subject:'VIP 体验卡',body:'',nonce:nonce(),
    attachments:[{key,count:2,bound:true}]};
  manage(store,camp,mail);
  manage(store,camp,mail);
  socialRequest(store,id,{type:'claimAll'});
  const batch=admin({...issue(),rewards:[{key,count:1,bound:false}]});
  const code=String(batch.codes[0]!.code);
  assert.throws(()=>redeemGift(store,id,{code,vipOnly:true}),/VIP 激活码/);
  assert.equal(boundCount(store.profile(id),key),2);
  assert.match(claim(id,code).rewards[0]!,/VIP 体验卡/);
  const p=store.profile(id);
  assert.equal(dashboard(store).users[0]!.vip,0);
  assert.equal(owned(p,key),3);
  assert.equal(giftable(p,items).find(r=>r.key===key)?.count,1);
  consumeVipCard(p);
  assert.equal(boundCount(p,key),1);
  consumeVipCard(p);
  assert.equal(p.trade.bound[key],undefined);
  assert.equal(owned(p,key),1);
  consumeVipCard(p);
  assert.equal(owned(p,key),0);
  assert.throws(()=>consumeVipCard(p),/体验卡/);
});

test('禁止上架、买卖 VIP 体验卡和手工设置 VIP 等级', t=>{
  const {store,player}=game(t), id=player('月光'), key='vipCard';
  const item=catalogFor(store).keyed.get(key)!;
  assert.deepEqual([item.stack,item.shop,item.listed,item.sell,item.price],[true,false,false,0,0]);
  assert.throws(()=>patchItem(store,key,0,{price:1,listed:true}));
  assert.throws(()=>patchItem(store,key,0,{sell:50}));
  const p=store.profile(id);
  p.trade.vipCards=1;
  assert.throws(()=>tradeAction(store,p,{type:'checkout',lines:[{key,count:1}],revision:0}),/下架/);
  const row={key,count:1,bound:false};
  assert.throws(()=>tradeAction(store,p,{type:'sell',...row,revision:0}),/不可出售/);
  assert.throws(()=>tradeAction(store,p,{type:'sellMany',lines:[row],revision:0}),/不可出售/);
  assert.equal(owned(p,key),1);
  assert.throws(()=>manage(store,new Camp(store),{type:'vip',id,level:6} as never),/操作无效/);
  assert.equal(dashboard(store).users[0]!.vip,0);
});

test('VIP 激活码按批次设置时长，单码限兑，跨批续期，过期后管理端等级归零', t=>{
  let now=Date.now();
  t.mock.method(Date,'now',()=>now);
  const {store,admin,player,claim}=game(t), a=player('月光'), b=player('星光');
  const input={...activation(1),starts:now+1};
  const {batch,codes}=admin(input);
  assert.equal(batch.vipDays,1);
  assert.deepEqual(batch.rewards,[]);
  assert.deepEqual(admin(input).codes,codes);
  assert.throws(()=>admin({...input,vipDays:2}),/编号/);
  const code=String(codes[0]!.code), second=String(codes[1]!.code);
  const level=()=>dashboard(store).users.find(u=>u.id===a)!.vip;
  assert.throws(()=>claim(a,code),/尚未开始/);
  now++;
  const result=redeemGift(store,a,{code,vipOnly:true});
  assert.equal(result.vipDays,1);
  assert.equal(result.overflow,false);
  assert.match(result.message,/VIP.*1 天/);
  assert(level()>0);
  assert.equal(owned(store.profile(a),'vipCard'),0);
  assert.throws(()=>claim(b,code),/已被兑换/);
  assert.throws(()=>claim(a,second),/已领取/);
  const disabled=admin({type:'disable',id:batch.id});
  assert.equal(disabled.batch.used,1);
  assert.equal(disabled.claims[0]!.id,a);
  assert.throws(()=>claim(b,second),/停用/);
  const renewed=admin(activation(365));
  assert.equal(claim(a,String(renewed.codes[0]!.code)).vipDays,365);
  now+=366*86400000-1;
  assert(level()>0);
  now++;
  assert.equal(level(),0);
  assert.throws(()=>claim(b,String(renewed.codes[1]!.code)),/过期/);
});

test('拒绝伪造 VIP 时长或混合奖励，事务回滚后允许持原码重试', t=>{
  const {store,admin,player}=game(t), id=player('星光');
  for(const vipDays of [-1,0,1.5,366,Infinity,'7',null]) {
    assert.throws(()=>admin({...activation(),vipDays} as never));
  }
  assert.throws(()=>admin({...activation(),mode:'shared'} as never));
  assert.throws(()=>admin({...activation(),rewards:issue().rewards} as never));
  assert.throws(()=>admin({...issue(),rewards:[{vipDays:365}]} as never));
  const {batch,codes}=admin(activation());
  const code=String(codes[0]!.code);
  const before=store.profile(id);
  for(const extra of [{vipDays:365},{days:1},{level:8},{vipOnly:'true'},{vipOnly:false}]) {
    assert.throws(()=>redeemGift(store,id,{code,...extra} as never));
  }
  store.db.exec("CREATE TEMP TRIGGER fail BEFORE INSERT ON ledger BEGIN SELECT RAISE(ABORT,'无法记账'); END");
  assert.throws(()=>redeemGift(store,id,{code,vipOnly:true}),/无法记账/);
  assert.deepEqual(store.profile(id),before);
  assert.equal(admin({type:'detail',id:batch.id}).batch.used,0);
  store.db.exec('DROP TRIGGER fail');
  assert.equal(redeemGift(store,id,{code,vipOnly:true}).vipDays,30);
  assert.equal(admin({type:'detail',id:batch.id}).batch.used,1);
});

test('高级体验卡从礼包到账，激活码只续正式期限，不延长临时等级',t=>{
  const {admin,player,store,claim}=game(t), id=player('云岚'), key='vipCard:6-3';
  const cards=admin({...issue(),rewards:[{key,count:2,bound:true}]});
  claim(id,String(cards.codes[0]!.code));
  const p=store.profile(id);
  assert.equal(boundCount(p,key),2);
  tradeAction(store,p,{type:'vipActivate',key});
  assert.equal(boundCount(p,key),1);
  store.save(id,p);
  const gift=admin(activation(30));
  const code=String(gift.codes[0]!.code);
  assert.match(redeemGift(store,id,{code,vipOnly:true}).message,/体验结束后生效/);
  const after=store.profile(id);
  assert.equal(after.vip!.trial?.level,6);
  assert.equal(after.vip!.trial?.until,p.vip!.until);
  assert.equal(after.vip!.until,p.vip!.until+30*86400000);
  assert.throws(()=>tradeAction(store,after,{type:'vipActivate',key}),/不可使用/);
  assert.equal(boundCount(after,key),1);
});
