import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { test, type TestContext } from 'node:test';
import { WebSocket } from 'ws';
import { newProfile } from '../assets/scripts/online/progression';
import { activateTrial, activateVip, claimVip, vipBattle, vipInfo } from '../assets/scripts/online/vip';
import { Camp } from '../server/camp';
import { gameServer } from '../server/http';
import { dashboard, manage } from '../server/post';
import { Store } from '../server/store';
import { adminCall, setupAdmin } from './admin-client';

const day=86400000, start=Date.parse('2026-04-15T12:00:00+08:00');
const nonce=()=>randomBytes(16).toString('hex');

function fixture(t:TestContext) {
  let now=start;
  t.mock.method(Date,'now',()=>now);
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const camp=new Camp(store);
  const id='alice';
  for(const name of [id,'bob']) {
    store.db.prepare('INSERT INTO users VALUES(?,?,zeroblob(16),zeroblob(32),?)')
      .run(name,name,JSON.stringify(newProfile(name,'female')));
  }
  const user=(target=id)=>dashboard(store).users.find(u=>u.id===target)!;
  const request=(level:number,days?:number,target=id)=>{
    const common={id:target,level,nonce:nonce(),vipKey:user(target).vipKey};
    return days===undefined ? {type:'vipLevel' as const,...common} : {type:'vipGrant' as const,...common,days};
  };
  const send=(input:ReturnType<typeof request>)=>manage(store,camp,input);
  const info=()=>vipInfo(store.profile(id),now);
  return {id,store,user,send,request,info,advance:(days:number)=>{now+=days*day;}};
}

test('管理员赠送正式会员立即生效，同级续赠保留成长、领取和对局记录，修改等级允许降级且不改时长',t=>{
  const {id,store,user,send,request,info}=fixture(t);
  send(request(5,7));
  assert.equal(user().vip,5);
  assert.equal(info().xp,360);
  assert.equal(info().until,start+7*day);
  const p=store.profile(id);
  claimVip(p);
  vipBattle(p,'pve');
  store.save(id,p);
  send(request(5,3));
  assert.equal(info().xp,363);
  assert.equal(info().until,start+10*day);
  assert.equal(info().battles,1);
  assert.throws(()=>send(request(4,1)),/降低|低于/);
  send(request(14,1));
  assert.equal(info().xp,6020);
  send(request(2));
  assert.equal(user().vip,2);
  assert.equal(info().xp,40);
  assert.equal(info().until,start+11*day);
  assert.equal(info().claimed,true);
  assert.throws(()=>claimVip(store.profile(id)),/已领取/);
  assert.deepEqual([info().draws,info().bossPasses,info().pve],[2,1,1]);
  assert.equal(store.profile('bob').vip,undefined);
});

test('管理员改级不会开通会员，离线扣减后的等级、期限与下次扣减时间不被重复结算',t=>{
  const {send,request,user,info,advance}=fixture(t);
  send(request(6));
  advance(100);
  assert.deepEqual([user().vip,user().membership.rank,info().xp,info().until],[0,6,560,0]);
  assert.throws(()=>send(request(1,7)),/低于|降低/);
  send(request(6,1));
  advance(1);
  assert.deepEqual([user().vip,user().membership.rank,user().membership.xp],[0,6,570]);
  advance(2.5);
  assert.deepEqual([info().level,info().rank,info().xp],[0,5,550]);
  send(request(3));
  assert.deepEqual([info().level,info().rank,info().xp],[0,3,110]);
  assert.equal(info().until,start+101*day);
  assert.equal(info().nextDecayAt,start+104*day);
  advance(.5);
  assert.equal(user().membership.xp,100);
  send(request(2,1));
  assert.equal(info().xp,100);
  assert.equal(info().until,start+105*day);
});

test('体验中改级仅调整正式成长，赠送转为正式并保留体验余时和已续期限',t=>{
  const {id,store,send,request,info}=fixture(t);
  const p=store.profile(id);
  activateTrial(p,'vipCard:6-3');
  activateVip(p,5);
  claimVip(p);
  store.save(id,p);
  send(request(3));
  assert.deepEqual([info().level,info().rank,info().xp],[6,3,110]);
  assert.equal(info().trial?.until,start+3*day);
  assert.throws(()=>send(request(4,7)),/低于|降低/);
  send(request(6,7));
  assert.equal(info().trial,undefined);
  assert.deepEqual([info().level,info().rank,info().xp],[6,6,560]);
  assert.equal(info().until,start+15*day);
  assert.throws(()=>claimVip(store.profile(id)),/已领取/);
});

test('重复提交只发放一次，编号绑定请求和玩家，旧页面不能覆盖最新等级，记账失败回滚',t=>{
  const {id,store,send,request,info}=fixture(t);
  const gift=request(7,3), stale=request(4);
  store.db.exec("CREATE TRIGGER fail BEFORE INSERT ON ledger BEGIN SELECT RAISE(ABORT,'ledger offline'); END;");
  assert.throws(()=>send(gift),/ledger offline/);
  assert.equal(store.profile(id).vip,undefined);
  store.db.exec('DROP TRIGGER fail');
  send(gift);
  send(gift);
  assert.equal(info().until,start+3*day);
  assert.throws(()=>send({...gift,level:8}),/编号/);
  assert.throws(()=>send({...request(7,3,'bob'),nonce:gift.nonce}),/编号/);
  assert.throws(()=>send(stale),/刷新/);
  const change=request(5);
  send(change);
  send(gift);
  send(change);
  assert.equal(info().rank,5);
  const rows=store.db.prepare('SELECT item FROM ledger WHERE user=? ORDER BY rowid').all(id);
  assert.equal(rows.length,2);
  const audit=JSON.parse(String(rows[1]!.item));
  assert.deepEqual([audit.before.rank,audit.after.rank,audit.after.until],[7,5,start+3*day]);
});

test('管理台拒绝畸形参数，不能直接覆盖时长、体验或成长值',t=>{
  const {send,request,store,id}=fixture(t);
  const gift=request(4,7);
  for(const level of [0,-1,15,2.5,'2',null,undefined]) {
    assert.throws(()=>send({...gift,level} as never),/等级/);
    assert.throws(()=>send({...request(4),level} as never),/等级/);
  }
  for(const days of [0,-1,366,2.5,'3',null,undefined]) assert.throws(()=>send({...gift,days} as never),/天/);
  for(const patch of [{xp:6000},{until:start+day},{trial:{}},{nonce:'x'},{vipKey:''},{id:'lost'}])
    assert.throws(()=>send({...gift,...patch}));
  assert.throws(()=>send({...request(4),type:'vipLevel',days:1} as never));
  assert.equal(store.profile(id).vip,undefined);
  assert.equal(store.db.prepare('SELECT count(*) AS n FROM ledger').get()?.n,0);
});

test('仅同源管理会话可赠送或改级，并发重试只生效一次，在线客户端收到刷新信号',async t=>{
  const {server,stop}=gameServer(':memory:','web');
  t.after(async()=>{const closed=once(server,'close');stop();await closed;});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const address=server.address();
  assert(address && typeof address!=='string');
  const origin='http://127.0.0.1:'+address.port;
  const cookie=await setupAdmin(origin);
  const player=await fetch(origin+'/api/register',{method:'POST',headers:{origin,'Content-Type':'application/json'},
    body:JSON.stringify({name:'青芽',gender:'female',password:'moss-test'})});
  assert.equal(player.status,200);
  const playerCookie=player.headers.get('set-cookie')!.split(';')[0]!;
  const admin=(input?:object)=>adminCall(origin,'manage',input,{cookie});
  const [user]=(await (await admin()).json()).users;
  const gift={type:'vipGrant',id:user.id,nonce:nonce(),level:8,days:15,vipKey:user.vipKey};
  const change={type:'vipLevel',id:user.id,nonce:nonce(),level:3,vipKey:user.vipKey};
  for(const action of [gift,change]) {
    assert.equal((await adminCall(origin,'manage',action)).status,401);
    assert.equal((await adminCall(origin,'manage',action,{cookie:playerCookie})).status,401);
    assert.equal((await adminCall(origin,'manage',action,{cookie,origin:'https://invalid.example'})).status,403);
  }
  const socket=new WebSocket('ws://127.0.0.1:'+address.port+'/api/live',{origin,headers:{cookie:playerCookie}});
  await once(socket,'open');
  const notices=new Set<string>();
  const pushes=new Promise<void>(resolve=>socket.on('message',data=>{
    notices.add(data.toString());
    if(notices.has('sync') && notices.has('social')) resolve();
  }));
  const now=Date.now();
  const race=await Promise.all([admin(gift),admin(gift)]);
  assert.deepEqual(race.map(r=>r.status),[200,200]);
  const [updated]=(await race[0]!.json()).users;
  assert.equal(updated.vip,8);
  assert.ok(updated.membership.until>=now+15*day && updated.membership.until<=Date.now()+15*day);
  assert.equal((await admin(change)).status,400);
  assert.equal((await admin({...change,vipKey:updated.vipKey})).status,200);
  const state=await (await fetch(origin+'/api/state',{headers:{cookie:playerCookie}})).json();
  assert.equal(state.profile.vip.xp,110);
  assert.equal(state.profile.vip.until,updated.membership.until);
  await Promise.race([pushes,new Promise(resolve=>setTimeout(resolve,1000).unref())]);
  assert.deepEqual(notices,new Set(['sync','social']));
});
