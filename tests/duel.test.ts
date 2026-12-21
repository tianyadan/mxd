import { activateVip } from '../assets/scripts/online/vip';
import { test, type TestContext } from 'node:test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { manage } from '../server/post';
import { Camp } from '../server/camp';
import { Store } from '../server/store';
import { saveBot } from '../server/bots';
import { duelRewardPool, savePool } from '../server/loot';
import { CONTENT_VERSION, type Command, type Input } from '../assets/scripts/online/protocol';
import { chargeStepMs, playbackDuration } from '../assets/scripts/online/arena';
import { duelAim } from '../assets/scripts/online/duel';
import { totalXp, xpNeeded } from '../assets/scripts/online/experience';

async function pair(t:TestContext) {
  let time=100000;
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const clock=()=>time;
  let camp=new Camp(store,clock);
  const alice=await player(store,'雪中月');
  const bob=await player(store,'远行人','male');
  const state=(id:string)=>camp.state(id);
  const room=(id:string)=>state(id).room!;
  function send(id:string,command:Command) {
    const r=room(id);
    return camp.execute(id,{version:CONTENT_VERSION,nonce:randomUUID(),revision:r?.revision??0,room:r?.code??'',command}).room;
  }
  const match=(id:string)=>send(id,{type:'match'})!;
  const load=(id:string)=>send(id,{type:'loaded',token:room(id).token})!;
  const play=(id:string,input:Input)=>send(id,{type:'play',token:room(id).token,input})!;
  function fire(id:string) {
    time+=room(id).playbackMs;
    const a=room(id).arena!;
    const aim=duelAim(a)??{angle:45,power:44,direction:a.players.find(p=>p.id===id)!.facing};
    play(id,{type:'charge'});
    time+=aim.power*chargeStepMs;
    return play(id,{type:'shoot',...aim});
  }
  const restrict=(id:string,mode:'pvp'|'pve')=>manage(store,camp,{type:'restrict',id,mode,minutes:5});
  return {hall:(id:string,leave=false)=>camp.duelHall(id,leave),alice,bob,restrict,match,load,play,fire,store,state,room,send,advance:(ms:number)=>{time+=ms;},tick:(ms:number)=>{time+=ms;camp.tick();},
    restart:()=>{camp=new Camp(store,clock);}};
}

test('竞技匹配与远征隔离，真人优先、双方加载、服务器判伤、投降无副本奖励',async t=>{
  const {alice,bob,state,room,match,load,play,fire,send,restart,store}=await pair(t);
  const key=state(alice).profileKey;
  const q=match(alice);
  assert.ok(q.duel);
  assert.deepEqual(state(bob).rooms,[]);
  assert.throws(()=>send(bob,{type:'join',code:q.code,password:''}));
  assert.throws(()=>send(alice,{type:'start'}));
  assert.equal(match(bob).phase,'loading');
  assert.equal(load(alice).phase,'loading');
  const announced=room(bob).duel!.mapId;
  const a=load(bob).arena!;
  assert.ok(announced);
  assert.equal(a.terrain?.mapId,announced);
  assert.deepEqual(a.targets,[]);
  assert.equal(a.players.length,2);
  const first=a.active,second=first===alice?bob:alice;
  assert.throws(()=>play(second,{type:'skip'}));
  assert.throws(()=>play(first,{type:'assist',skill:'heal'}));
  const after=fire(first).arena!;
  assert.ok(after.lastShot!.damage>0);
  assert.ok(after.players.find(p=>p.id===second)!.hp<a.players.find(p=>p.id===second)!.hp);
  assert.equal(after.active,second);
  // Earlier versions keep the original terrain and turn when upgrading.
  const oldVersions=['+pack-4+combat-11+','+pack-5+combat-12+','+pack-6+combat-13+','+pack-6+combat-15+','+pack-6+combat-16+']
    .map(previous=>CONTENT_VERSION.replace('+pack-6+combat-17+',previous).replace('+market-7+quests-3','+market-3+quests-2'));
  oldVersions.push(CONTENT_VERSION.replace('+market-7+', '+market-6+'));
  for(const old of oldVersions) {
    assert.notEqual(old,CONTENT_VERSION);
    store.db.prepare("UPDATE rooms SET body=json_set(body,'$.version',?) WHERE code=?").run(old,room(second).code);
    restart();
    assert.deepEqual(room(second).arena!.terrain,after.terrain);
    assert.equal(room(second).arena!.active,second);
  }
  send(first,{type:'leave'});
  const end=room(second);
  assert.equal(end.phase,'result');
  assert.equal(end.arena!.duel?.winner,second);
  assert.equal(end.board,undefined);
  assert.equal(state(alice).profileKey,key);
  assert.throws(()=>send(second,{type:'return'}));
  assert.equal(send(second,{type:'leave'}),null);
  const scores=store.db.prepare('SELECT user_id,won FROM duel_records ORDER BY won').all();
  assert.deepEqual(scores.map(x=>[x.user_id,x.won]),[[first,0],[second,1]]);
});

test('禁赛、取消、加载超时和机器人数量归零，不会造成卡房或绕过限制',async t=>{
  const {alice,bob,room,store,match,tick,load,send}=await pair(t);
  store.db.prepare('INSERT INTO sanctions VALUES(?,?,?)').run(alice,'pvp',Date.now()+60000);
  assert.throws(()=>match(alice),/PVP/);
  store.db.prepare("UPDATE sanctions SET mode='pve'").run();
  saveBot(store,{type:'count',count:0});
  match(alice);tick(10000);
  assert.equal(room(alice).phase,'lobby');
  assert.equal(send(alice,{type:'leave'}),null);
  match(alice);match(bob);load(alice);tick(31000);
  assert.equal(room(alice).remainingMs,59000);
  tick(59000);
  assert.equal(room(alice),null);
  assert.equal(room(bob),null);
});

test('补位机器人不占玩家表，没有公开档案。服务器自动出手直到正常结算',async t=>{
  const {alice,match,tick,store,room,load,fire}=await pair(t);
  const member=store.profile(alice);
  activateVip(member,7,100000);
  store.save(alice,member);
  match(alice);tick(5000);
  assert.equal(room(alice).phase,'lobby');
  tick(2000);
  assert.equal(room(alice).phase,'loading');
  let r=load(alice);
  const bot=r.arena!.players.find(p=>p.id!==alice)!;
  assert.match(bot.id,/^bot:/);
  assert.equal(bot.display,undefined);
  assert.equal(bot.attack,undefined);
  assert.equal(bot.defense,undefined);
  assert.equal(bot.armor,undefined);
  assert.ok(r.seats.some(s=>s.id===bot.id && s.level>0));
  assert.ok(!store.db.prepare('SELECT id FROM users WHERE id=?').get(bot.id));
  let counter=false;
  for(let i=0;i<40 && r.phase==='battle';i++){
    if(r.arena!.active===alice) r=fire(alice);
    else {
      tick(r.playbackMs+3000);
      r=room(alice);
      counter ||= r.arena!.lastShot?.playerId===bot.id;
    }
  }
  assert.ok(counter);
  assert.equal(r.arena!.players.find(p=>p.id===alice)!.vipLevel,1);
  assert.equal(store.profile(alice).vip?.pvp,1);
  assert.equal(store.profile(alice).vip?.xp,3);
  assert.equal(r.phase,'result');
  assert.ok(r.arena!.duel?.winner);
  assert.equal(r.arena!.status,r.arena!.duel?.winner===alice?'won':'lost');
  assert.equal(r.board?.cards.length,9);
  const scores=store.db.prepare('SELECT user_id,won FROM duel_records').all();
  assert.deepEqual(scores.map(r=>[r.user_id,r.won]),[[alice,Number(r.arena!.duel?.winner===alice)]]);
});

test('仅对应的禁赛会结束当前战斗，并让对手获胜',async t=>{
  const {alice,bob,room,match,load,restrict}=await pair(t);
  match(alice);match(bob);load(alice);load(bob);
  restrict(alice,'pve');
  assert.equal(room(alice).phase,'battle');
  restrict(alice,'pvp');
  assert.equal(room(alice),null);
  assert.equal(room(bob).arena!.duel!.winner,bob);
});

test('同一个机器人不能同时占用两个场地，换装下场生效',async t=>{
  const {alice,bob,room,match,load,store,tick,send}=await pair(t);
  saveBot(store,{type:'count',count:0});
  const source={name:'星夜',gender:'female',outfit:'31',weapon:'08',level:45,enabled:true};
  saveBot(store,{type:'save',bot:source});
  match(alice);tick(7000);
  const id=load(alice).seats.find(s=>s.id!==alice)!.id;
  match(bob);tick(7000);
  assert.equal(room(bob).phase,'lobby');
  saveBot(store,{type:'save',bot:{...source,id,weapon:'10'}});
  assert.equal(room(alice).arena!.players.find(p=>p.id===id)?.weapon,'08');
  send(alice,{type:'leave'});tick(2000);
  assert.equal(room(bob).seats.find(p=>p.id===id)?.weapon,'10');
});

test('隐身对手的移动坐标和投射起点不对外发送，到回合上限按生命比例结算',async t=>{
  const {alice,bob,room,match,load,play,fire,tick}=await pair(t);
  match(alice);match(bob);load(alice);
  const a=load(bob).arena!;
  const self=a.active, other=self===alice?bob:alice;
  play(self,{type:'hide'});
  play(self,{type:'move',dx:35});
  const snap=room(other).arena!;
  assert.notEqual(snap.players[0]!.x,room(self).arena!.players[0]!.x);
  assert.equal(duelAim({...snap,active:other}),null);
  assert.ok(snap.events.every(e=>!e.from && !e.to));
  fire(self);
  assert.equal(room(other).arena!.lastShot,null);
  assert.ok(room(self).arena!.lastShot);
  for(let i=0; i<a.limit && room(other).phase==='battle'; i++) {
    const r=room(self);
    tick(r.playbackMs+r.remainingMs);
  }
  assert.equal(room(other).phase,'result');
  assert.equal(room(other).arena!.duel!.winner,self);
  assert.equal(room(other).arena!.status,'lost');
});

test('连续放弃行动的两个真人在回合上限打平，不领取奖励',async t=>{
  const {alice,bob,room,match,load,play,store}=await pair(t);
  match(alice);match(bob);load(alice);
  const a=load(bob).arena!;
  for(let i=0;i<a.limit;i++) play(room(bob).arena!.active,{type:'skip'});
  assert.equal(room(alice).phase,'result');
  assert.equal(room(alice).arena!.duel!.winner,'');
  assert.deepEqual(store.db.prepare('SELECT won FROM duel_records').all().map(r=>r.won),[0,0]);
  assert.equal(room(alice).board,undefined);
});

test('旧版竞技房归档，玩家保留原档案并可重新匹配',async t=>{
  const {alice,bob,state,room,store,match,load,restart}=await pair(t);
  const key=state(alice).profileKey;
  match(alice); match(bob); load(alice);
  const before=load(bob);
  const old=CONTENT_VERSION.replace(/duel-6$/, 'duel-2');
  store.db.prepare("UPDATE rooms SET body=json_set(body,'$.version',?) WHERE code=?").run(old,before.code);
  restart();
  assert.equal(room(alice),null);
  assert.equal(room(bob),null);
  assert.equal(store.db.prepare("SELECT count(*) AS n FROM retired_rooms WHERE json_extract(body,'$.code')=?").get(before.code)?.n,1);
  assert.equal(state(alice).profileKey,key);
  match(alice);
  assert.equal(match(bob).phase,'loading');
});

async function player(store:Store,name:string,gender:'female'|'male'='female') {
  const id=store.authenticate(await store.register(name,'123456',gender));
  // Matchmaking fixtures represent players who already finished the introductory duel.
  store.db.prepare('UPDATE journeys SET graduated=1 WHERE user_id=?').run(id);
  return id;
}

test('大厅仅列当前访客，自己置顶、其余按等级排序，退场、入房或十秒无心跳即下线',async t=>{
  const {alice,bob,store,hall,advance,send}=await pair(t);
  const guest=await player(store,'新访客');
  const p=store.profile(guest);
  p.level=35;
  store.save(guest,p);
  assert.deepEqual(hall(alice).players.map(p=>p.id),[alice]);
  hall(bob);
  hall(guest);
  const list=hall(alice).players;
  assert.deepEqual(list.map(p=>p.id),[alice,guest,bob]);
  assert.deepEqual(Object.keys(list[1]!).sort(),['gender','id','level','name']);
  activateVip(p,7,100000);
  store.save(guest,p);
  hall(guest);
  const vipGuest=hall(alice).players[1]!;
  assert.equal(vipGuest.vipLevel,1);
  assert.deepEqual(Object.keys(vipGuest).sort(),['gender','id','level','name','vipLevel']);
  hall(guest,true);
  const {code}=send(bob,{type:'duelCreate'})!;
  const next=hall(alice);
  assert.deepEqual(next.players.map(p=>p.id),[alice]);
  assert.deepEqual(next.rooms.map(r=>r.code),[code]);
  hall(guest);
  advance(10_000);
  assert.deepEqual(hall(alice).players.map(p=>p.id),[alice]);
});

test('房主控制席位，关闭、已满或单人房不可速进，选择双人后锁定下排',async t=>{
  const {alice,bob,store,hall,send}=await pair(t);
  const guest=await player(store,'新访客');
  const {code}=send(alice,{type:'duelCreate'})!;
  send(alice,{type:'duelSeat',slot:1});
  assert.equal(hall(bob).rooms[0]?.open,false);
  assert.throws(()=>send(bob,{type:'duelQuick'}),/空闲/);
  assert.throws(()=>send(bob,{type:'join',duel:true,code,password:''}),/已关闭/);
  send(alice,{type:'duelSeat',slot:3});
  assert.equal(hall(bob).rooms[0]?.open,true);
  send(alice,{type:'duelMode',size:1});
  assert.throws(()=>send(bob,{type:'duelQuick'}),/空闲/);
  send(alice,{type:'duelMode',size:2});
  assert.throws(()=>send(alice,{type:'duelSeat',slot:3}),/不可用/);
  assert.equal(send(bob,{type:'duelQuick'})!.code,code);
  assert.equal(hall(guest).rooms[0]?.count,2);
  assert.throws(()=>send(guest,{type:'duelQuick'}),/空闲/);
  assert.throws(()=>send(bob,{type:'duelMap',mapId:'21'}),/房主/);
  assert.throws(()=>send(alice,{type:'duelMode',size:1}),/移出/);
  assert.throws(()=>send(alice,{type:'duelMap',mapId:'00'}),/不存在/);
});

test('指定地图自动补齐双人阵营，机器人不足不保留部分席位，加载就绪后地图一致',async t=>{
  const {alice,store,send,room,match,load}=await pair(t);
  send(alice,{type:'duelCreate'});
  send(alice,{type:'duelMode',size:2});
  send(alice,{type:'duelMap',mapId:'21'});
  send(alice,{type:'duelSeat',slot:1});
  assert.throws(()=>match(alice),/开放/);
  send(alice,{type:'duelSeat',slot:1});
  saveBot(store,{type:'count',count:2});
  assert.throws(()=>match(alice),/不足/);
  assert.equal(room(alice).seats.length,1);
  assert.equal(room(alice).duel!.searching,false);
  saveBot(store,{type:'count',count:3});
  const r=match(alice);
  assert.equal(r.phase,'loading');
  assert.equal(r.duel?.mapId,'21');
  assert.equal(new Set(r.seats.map(s=>s.id)).size,4);
  assert.equal(r.seats.filter(s=>s.team===0).length,2);
  assert.equal(load(alice).arena?.terrain?.mapId,'21');
});

test('加载进度单调递增，不能伪造就绪，重启后旧凭据作废，双方重新加载才开局',async t=>{
  const {alice,bob,send,match,room,load,restart}=await pair(t);
  match(alice);
  const {token}=match(bob);
  const progress=(percent:number)=>send(alice,{type:'duelProgress',token,percent});
  progress(77);
  progress(30);
  assert.equal(room(bob).seats.find(s=>s.id===alice)?.loadPercent,77);
  assert.throws(()=>progress(100),/无效/);
  assert.equal(load(bob).phase,'loading');
  restart();
  assert.throws(()=>progress(99),/结束/);
  assert.equal(room(alice).remainingMs,90_000);
  assert.ok(room(alice).seats.every(s=>!s.loaded && !s.loadPercent));
  assert.equal(load(alice).phase,'loading');
  assert.equal(load(bob).phase,'battle');
});

test('竞技房仅接受有效的同队邀请，非房主不可排队，退出或取消会解除锁定', async t=>{
  const {alice,bob,send,room,state,match,tick,store,restrict}=await pair(t);
  const guest=await player(store,'第三人');
  const {code}=send(alice,{type:'duelCreate'})!;
  const join={type:'join',duel:true,code,inviter:alice,password:''} as const;
  tick(8000);
  assert.equal(room(alice).duel!.searching,false);
  assert.deepEqual(state(bob).rooms,[]);
  assert.throws(()=>send(bob,{...join,inviter:guest}),/过期/);
  assert.throws(()=>send(bob,{...join,duel:false}),/房间类型/);
  restrict(guest,'pvp');
  assert.throws(()=>send(guest,join),/PVP/);
  restrict(bob,'pve');
  assert.equal(send(bob,join)!.partySize,4);
  assert.throws(()=>match(bob),/房主/);
  assert.throws(()=>send(alice,{type:'duelBot',enabled:true}),/已满/);
  assert.ok(match(alice).duel!.searching);
  assert.throws(()=>send(alice,{type:'kick',id:bob}),/取消匹配/);
  send(alice,{type:'duelCancel'});
  send(alice,{type:'kick',id:bob});
  assert.equal(room(bob),null);
  match(alice);
  assert.throws(()=>send(bob,join),/匹配/);
  send(alice,{type:'duelCancel'});
  send(bob,join);
  match(alice);
  send(alice,{type:'leave'});
  assert.equal(room(bob).owner,bob);
  assert.equal(room(bob).duel!.searching,false);
  assert.equal(room(bob).partySize,2);
});

test('2v2 双方真人合房、重启续载、同侧出生，队友投降不打断比赛，按阵营结算', async t=>{
  const {alice,bob,send,room,match,load,store,restart,play}=await pair(t);
  const c=await player(store,'云杉'), d=await player(store,'红豆');
  for(const [captain,partner] of [[alice,bob],[c,d]] as const) {
    const {code}=send(captain,{type:'duelCreate'})!;
    send(partner,{type:'join',code,password:''});
  }
  match(alice);
  const waiting=match(c);
  assert.equal(waiting.seats.length,4);
  for(const id of [alice,bob,c,d]) assert.equal(room(id).code,waiting.code);
  assert.equal(load(bob).phase,'loading');
  restart();
  assert.throws(()=>send(d,{type:'loaded',token:waiting.token}),/加载/);
  for(const id of [alice,bob,c]) assert.equal(load(id).phase,'loading');
  const r=load(d),a=r.arena!;
  assert.equal(r.phase,'battle');
  const find=(id:string)=>a.players.find(p=>p.id===id)!;
  assert.equal(find(alice).team,find(bob).team);
  assert.notEqual(find(alice).team,find(c).team);
  assert.equal(find(c).team,find(d).team);
  assert.equal(find(alice).facing,find(bob).facing);
  assert.notEqual(find(alice).facing,find(c).facing);
  const {active}=a, teammate=a.players.find(p=>p.team===find(active).team && p.id!==active)!;
  const opponents=a.players.filter(p=>p.team!==find(active).team);
  play(active,{type:'hide'});
  assert.equal(room(teammate.id).arena!.players.find(p=>p.id===active)!.x,find(active).x);
  for(const opponent of opponents) {
    assert.equal(room(opponent.id).arena!.players.find(p=>p.id===active)!.x,a.width/2);
  }
  restart();
  assert.equal(room(teammate.id).arena!.active,active);
  send(active,{type:'leave'});
  const after=room(teammate.id);
  assert.equal(after.phase,'battle');
  assert.equal(after.arena!.players.find(p=>p.id===active)!.hp,0);
  assert.notEqual(after.arena!.active,active);
  send(teammate.id,{type:'leave'});
  for(const opponent of opponents) {
    assert.equal(room(opponent.id).phase,'result');
    assert.equal(room(opponent.id).arena!.status,'won');
  }
  const outcomes=store.db.prepare('SELECT user_id,won FROM duel_records').all();
  assert.equal(outcomes.length,4);
  for(const row of outcomes) assert.equal(row.won,Number(opponents.some(p=>p.id===row.user_id)));
  assert.equal(store.db.prepare('SELECT count(*) n FROM results').get()!.n,0);
});

test('单排不会被拉入双排，双人队只匹配两名机器人',async t=>{
  const {alice,bob,send,room,store,match,load,tick}=await pair(t);
  const solo=await player(store,'单人排队');
  const {code}=send(alice,{type:'duelCreate'})!;
  send(bob,{type:'join',code,password:''});
  match(alice);
  assert.equal(match(solo).phase,'lobby');
  tick(7000);
  assert.equal(room(solo).seats.length,2);
  assert.equal(room(alice).seats.length,4);
  assert.notEqual(room(solo).code,room(alice).code);
  assert.equal(load(alice).phase,'loading');
  const battle=load(bob).arena!;
  assert.deepEqual(battle.players.filter(p=>p.team===1).map(p=>p.id.startsWith('bot:')),[true,true]);
  assert.equal(new Set([...room(solo).seats,...room(alice).seats].map(s=>s.id)).size,6);
});

test('真人和机器人共同排队，不足两个敌人时不凑局，补齐后只由服务器驱动三个机器人',async t=>{
  const {alice,send,room,match,tick,store,load,play}=await pair(t);
  saveBot(store,{type:'count',count:2});
  send(alice,{type:'duelCreate'});
  const duo=send(alice,{type:'duelBot',enabled:true})!;
  const buddy=duo.seats.find(s=>s.id!==alice)!;
  match(alice);
  tick(7000);
  assert.equal(room(alice).phase,'lobby');
  assert.deepEqual(room(alice).seats,duo.seats);
  saveBot(store,{type:'count',count:3});
  tick(2000);
  const r=load(alice),a=r.arena!;
  assert.equal(a.players.length,4);
  assert.equal(new Set(a.players.map(p=>p.id)).size,4);
  assert.equal(a.players.find(p=>p.id===buddy.id)!.team,0);
  for(const bot of a.players.filter(p=>p.id!==alice)) {
    assert.match(bot.id,/^bot:/);
    assert.equal(bot.display,undefined);
    assert.equal(bot.defense,undefined);
    assert.equal(bot.armor,undefined);
  }
  const acted=new Set<string>();
  for(let i=0;i<=a.limit;i++) {
    const turn=room(alice);
    if(turn.phase==='result') break;
    const id=turn.arena!.active;
    if(id===alice) {
      tick(turn.playbackMs);
      play(id,{type:'skip'});
    } else {
      tick(turn.playbackMs+turn.remainingMs-1);
      assert.equal(room(alice).arena!.seq,turn.arena!.seq);
      tick(1);
      const shot=room(alice);
      assert.equal(shot.arena!.lastShot?.playerId,id);
      assert.ok(shot.playbackMs>0);
      assert.equal(shot.playbackMs,playbackDuration(shot.arena!,turn.arena!.seq));
      acted.add(id);
    }
  }
  assert.equal(acted.size,3);
  assert.equal(room(alice).phase,'result');
  assert.equal(room(alice).board,undefined);
});

test('两名真人各带一个机器人优先互相匹配，离队释放机器人的占用',async t=>{
  const {alice,bob,send,room,store,match,load}=await pair(t);
  saveBot(store,{type:'count',count:1});
  send(alice,{type:'duelCreate'});
  send(bob,{type:'duelCreate'});
  send(alice,{type:'duelBot',enabled:true});
  assert.throws(()=>send(bob,{type:'duelBot',enabled:true}),/空闲/);
  send(alice,{type:'duelBot',enabled:false});
  send(bob,{type:'duelBot',enabled:true});
  saveBot(store,{type:'count',count:2});
  send(alice,{type:'duelBot',enabled:true});
  match(alice);
  assert.equal(match(bob).phase,'loading');
  load(bob);
  const a=load(alice).arena!;
  for(const team of [0,1]) {
    const side=a.players.filter(p=>p.team===team);
    assert.equal(side.length,2);
    assert.equal(side.filter(p=>p.id.startsWith('bot:')).length,1);
  }
  send(alice,{type:'leave'});
  assert.equal(room(bob).phase,'battle');
  assert.equal(room(bob).arena!.players.find(p=>p.id===alice)!.hp,0);
});

test('加载期间离开只由同侧机器人补位，不能补齐时取消开局',async t=>{
  const {alice,bob,send,room,store,match,load}=await pair(t);
  const guest=await player(store,'营地好友');
  const {code}=send(alice,{type:'duelCreate'})!;
  send(guest,{type:'join',code,password:''});
  send(bob,{type:'duelCreate'});
  send(bob,{type:'duelBot',enabled:true});
  match(alice);
  match(bob);
  load(alice);
  load(bob);
  send(guest,{type:'leave'});
  const battle=room(alice);
  assert.equal(battle.phase,'battle');
  for(const team of [0,1]) {
    assert.equal(battle.seats.filter(p=>p.team===team).length,2);
    assert.equal(battle.seats.filter(p=>p.team===team && p.id.startsWith('bot:')).length,1);
  }
  send(bob,{type:'leave'});
  send(alice,{type:'leave'});
  saveBot(store,{type:'count',count:0});
  match(alice); match(bob); load(bob);
  send(alice,{type:'leave'});
  assert.equal(room(bob),null);
});

test('旧 duel-3 机器人战保留原图、玩家和机器人，房间号不变',async t=>{
  const {alice,room,match,tick,store,load,restart}=await pair(t);
  match(alice);
  tick(7000);
  const r=load(alice);
  const old=CONTENT_VERSION.replace(/duel-6$/, 'duel-3');
  store.db.prepare(`UPDATE rooms SET body=json_remove(
    json_set(body,'$.version',?,'$.duel.bot',json_extract(body,'$.duel.bots[0]'),'$.duel.seed',?),
    '$.duel.bots','$.duel.searching','$.duel.bot.team','$.seats[0].team',
    '$.arena.players[0].team','$.arena.players[1].team'
  ) WHERE code=?`).run(old,r.duel!.mapId==='01'?1:0,r.code);
  restart();
  const migrated=room(alice);
  assert.equal(migrated.code,r.code);
  assert.equal(migrated.duel!.mapId,r.duel!.mapId);
  assert.deepEqual(migrated.arena!.players,r.arena!.players);
  assert.equal(migrated.seats.length,2);
});

test('连发逐波锁定最新角度：两端轨迹一致，旧波不改，费用和行动只结算一次',async t=>{
  const {alice,bob,room,match,load,play,tick}=await pair(t);
  match(alice); match(bob); load(alice);
  const start=load(bob).arena!;
  const actor=start.active, rival=actor===alice ? bob : alice;
  const combo={extra:2,fork:false,boost:0} as const;
  play(actor,{type:'charge',combo});
  tick(30*chargeStepMs);
  const first=play(actor,{type:'shoot',power:99,angle:50,combo,live:true});
  const one=first.volley!;
  assert.equal(one.shot!.power,30); // never accept the client power
  assert.deepEqual(one.shot!.bullets.map(b=>b.angle),[50]);
  assert.deepEqual(room(rival).volley!.shot!.bullets,one.shot!.bullets);
  assert.throws(()=>play(rival,{type:'volleyAim',angle:70}),/轮到|连发/);
  assert.throws(()=>play(actor,{type:'skip'}),/连发/);
  assert.throws(()=>play(actor,{type:'volleyAim',angle:999}),/角度/);
  play(actor,{type:'volleyAim',angle:65});
  const firstPath=one.shot!.bullets[0]!.path;
  tick(one.nextMs);
  const two=room(actor).volley!;
  assert.deepEqual(two.shot!.bullets.map(b=>b.angle),[50,65]);
  assert.deepEqual(two.shot!.bullets[0]!.path,firstPath);
  assert.equal(room(actor).arena!.turn,start.turn);
  play(actor,{type:'volleyAim',angle:40});
  tick(two.nextMs);
  const after=room(actor);
  assert.equal(after.volley,undefined);
  assert.deepEqual(after.arena!.lastShot!.bullets.map(b=>b.angle),[50,65,40]);
  assert.deepEqual(after.arena!.lastShot!.bullets[0]!.path,firstPath);
  assert.deepEqual(room(rival).arena!.lastShot!.bullets,after.arena!.lastShot!.bullets);
  assert.equal(after.arena!.turn,start.turn+1);
  const shots=after.arena!.events.filter(e=>e.turn===start.turn&&e.kind==='shoot');
  assert.equal(shots.length,1);
  assert.equal(shots[0]!.staminaAfter,start.players.find(p=>p.id===actor)!.stamina-110);
});

test('连发重连续播，过了出手点的调角只影响后续未出手波次',async t=>{
  const {alice,bob,room,match,load,play,tick,advance,restart}=await pair(t);
  match(alice); match(bob); load(alice);
  const start=load(bob).arena!;
  const actor=start.active;
  const combo={extra:2,fork:false,boost:0} as const;
  play(actor,{type:'charge',combo});
  tick(28*chargeStepMs);
  const first=play(actor,{type:'shoot',power:0,angle:44,combo,live:true});
  const launched=first.volley!.shot!.bullets[0]!;
  restart();
  assert.equal(room(actor).token,first.token);
  assert.deepEqual(room(actor).volley!.shot!.bullets[0],launched);
  advance(first.volley!.nextMs); // command arrives before the server's next polling tick
  const during=play(actor,{type:'volleyAim',angle:60});
  assert.deepEqual(during.volley!.shot!.bullets.map(b=>b.angle),[44,44]);
  tick(during.volley!.nextMs);
  const after=room(actor).arena!;
  assert.deepEqual(after.lastShot!.bullets.map(b=>b.angle),[44,44,60]);
  assert.deepEqual(after.lastShot!.bullets[0]!.path,launched.path);
  assert.equal(after.players.find(p=>p.id===actor)!.lastAim!.angle,60);
});

async function finishedDuel(t:TestContext, configure?:(store:Store)=>void) {
  const h=await pair(t);
  configure?.(h.store);
  h.match(h.alice); h.match(h.bob); h.load(h.alice);
  const loaded=h.load(h.bob);
  const state=h.store.db.prepare('SELECT body FROM rooms WHERE code=?').get(loaded.code)!;
  const saved=JSON.parse(String(state.body));
  saved.arena.limit=1;
  saved.arena.players.find((p:{id:string})=>p.id===h.bob).hp=1;
  h.store.db.prepare('UPDATE rooms SET body=? WHERE code=?').run(JSON.stringify(saved),loaded.code);
  const before=[h.state(h.alice).profile,h.state(h.bob).profile];
  h.play(loaded.arena!.active,{type:'skip'});
  return {...h,before};
}

test('真人 1v1 正常完赛一次性结算，先展示结果，再共享五秒九宫格',async t=>{
  const {alice,bob,before,state,room,send,advance,restart,store}=await finishedDuel(t);
  const a=room(alice), b=room(bob);
  assert.equal(a.phase,'result');
  assert.equal(a.arena!.duel!.winner,alice);
  assert.equal(a.duelSettlement!.pickMs-a.duelSettlement!.introMs,5000);
  assert.ok(a.duelSettlement!.introMs>0);
  for(const [id,i] of [[alice,0],[bob,1]] as const) {
    const r=room(id), p=state(id).profile;
    assert.deepEqual(r.board!.cards,Array(9).fill(null));
    const baseXp=Math.round(xpNeeded(before[i]!.level)*(i===0?25:15)/100);
    assert.equal(r.duelSettlement!.xp,baseXp);
    assert.equal(p.xp+totalXp(p.level)-before[i]!.xp-totalXp(before[i]!.level),baseXp);
    assert.equal(r.duelSettlement!.gold,2000);
    assert.equal(p.gold,before[i]!.gold+2000);
  }
  assert.throws(()=>send(alice,{type:'flip',token:a.token,index:0}),/尚未开始/);
  advance(a.duelSettlement!.introMs);
  assert.equal(room(alice).duelSettlement!.pickMs,5000);
  const picked=send(alice,{type:'flip',token:a.token,index:0})!;
  assert.equal(picked.board!.cards[0]!.owner,alice);
  assert.deepEqual(room(bob).board!.cards,picked.board!.cards);
  assert.throws(()=>send(bob,{type:'flip',token:b.token,index:0}),/未翻开/);
  assert.throws(()=>send(alice,{type:'flip',token:a.token,index:1}),/次数/);
  restart();
  const second=send(bob,{type:'flip',token:b.token,index:1})!;
  assert.equal(second.board!.revealed,true);
  assert.equal(second.duelSettlement!.pickMs,0);
  assert.deepEqual(second.board!.cards.map(c=>c?.owner??null),[alice,bob,...Array(7).fill(null)]);
  assert.deepEqual(room(alice).board!.cards,second.board!.cards);
  assert.equal(store.db.prepare("SELECT count(*) AS n FROM ledger WHERE source LIKE 'duel:%'").get()?.n,2);
  assert.equal(store.db.prepare("SELECT count(*) AS n FROM ledger WHERE source LIKE 'flip:%'").get()?.n,2);
  assert.equal(store.db.prepare("SELECT count(*) AS n FROM results").get()?.n,0);
});

test('不翻牌也能领到：断线重启和离开结算不丢失已赚到的奖励',async t=>{
  const {alice,bob,room,restart,tick,store,send}=await finishedDuel(t);
  const wait=room(bob).duelSettlement!.pickMs;
  send(alice,{type:'leave'});
  restart();
  tick(wait);
  const r=room(bob);
  assert.equal(r.board!.revealed,true);
  assert.deepEqual(r.board!.cards.flatMap(c=>c?.owner?[c.owner]:[]).sort(),[alice,bob].sort());
  tick(60_000);
  assert.equal(store.db.prepare("SELECT count(*) AS n FROM ledger WHERE source LIKE 'flip:%'").get()?.n,2);
});

test('后台调高的经验比例和金币实际发放，更新后不会改写已经开始的结算',async t=>{
  const pool={dungeon:duelRewardPool,stage:1,revision:1,entries:[{key:'sand',count:5,weight:1}],
    baseRewards:{winXpPercent:40,lossXpPercent:35,gold:2600}};
  const {alice,bob,before,room,store,tick}=await finishedDuel(t,store=>savePool(store,pool));
  const snapshot=room(alice).duelSettlement!;
  assert.equal(snapshot.gold,2600);
  assert.equal(snapshot.xp,Math.round(xpNeeded(before[0]!.level)*0.4));
  assert.equal(room(bob).duelSettlement!.xp,Math.round(xpNeeded(before[1]!.level)*0.35));
  savePool(store,{...pool,revision:2,entries:[{key:'gold',count:30,weight:1}],
    baseRewards:{winXpPercent:1,lossXpPercent:1,gold:1}});
  assert.deepEqual(room(alice).duelSettlement,snapshot);
  tick(snapshot.pickMs);
  const picked=room(alice).board!.cards.filter(card=>card!==null);
  assert.equal(picked.length,2);
  assert.ok(picked.every(card=>card.count===5));
  assert.equal(room(alice).duelSettlement!.gold,2600);
});

for (const humanWins of [true,false]) {
  test(`人机 1v1 ${humanWins?'胜利手动选牌':'失败超时选牌'}：真人和机器人各翻一张，只发真人奖励`,async t=>{
    const {alice,match,load,room,store,state,play,send,advance,restart,tick}=await pair(t);
    match(alice);tick(7000);
    const loaded=load(alice);
    const bot=loaded.seats.find(s=>s.id!==alice)!;
    const row=store.db.prepare('SELECT body FROM rooms WHERE code=?').get(loaded.code)!;
    const saved=JSON.parse(String(row.body));
    saved.arena.limit=1;
    saved.arena.active=alice;
    saved.arena.players.find((p:{id:string})=>p.id===(humanWins?bot.id:alice)).hp=1;
    store.db.prepare('UPDATE rooms SET body=? WHERE code=?').run(JSON.stringify(saved),loaded.code);
    const before=state(alice).profile;
    play(alice,{type:'skip'});
    const result=room(alice), settlement=result.duelSettlement!;
    assert.equal(result.arena!.duel!.winner,humanWins?alice:bot.id);
    assert.ok(settlement,'普通人机 1v1 应有竞技翻牌');
    assert.equal(settlement.pickMs-settlement.introMs,5000);
    assert.equal(settlement.gold,2000);
    assert.equal(settlement.xp,Math.round(xpNeeded(before.level)*(humanWins?25:15)/100));
    assert.equal(state(alice).profile.gold-before.gold,2000);
    assert.equal(state(alice).profile.xp+totalXp(state(alice).profile.level)-before.xp-totalXp(before.level),settlement.xp);
    assert.deepEqual(result.board!.cards,Array(9).fill(null));
    if (humanWins) {
      advance(settlement.introMs);
      send(alice,{type:'flip',token:result.token,index:4});
    } else {
      restart();
      tick(settlement.pickMs);
    }
    restart();
    const board=room(alice).board!;
    assert.equal(board.revealed,true);
    assert.deepEqual(board.cards.flatMap(card=>card?.owner?[card.owner]:[]).sort(),[alice,bot.id].sort());
    assert.equal(board.cards.filter(card=>card===null).length,7);
    assert.equal(board.cards.find(card=>card?.owner===bot.id)!.ownerName,bot.name);
    if (humanWins) assert.equal(board.cards[4]!.owner,alice);
    assert.equal(store.db.prepare("SELECT count(*) AS n FROM users WHERE id=?").get(bot.id)?.n,0);
    assert.equal(store.db.prepare("SELECT count(*) AS n FROM ledger WHERE source LIKE 'duel:%'").get()?.n,1);
    assert.equal(store.db.prepare("SELECT count(*) AS n FROM ledger WHERE source LIKE 'flip:%'").get()?.n,1);
  });
}

test('八人专用地图切换模式，加载和开战继承服务端地形规则，旧加载保持原图',async t=>{
  const {alice,send,match,load,store,restart,room}=await pair(t);
  send(alice,{type:'duelCreate'});
  const selected=send(alice,{type:'duelMap',mapId:'36'})!;
  assert.equal(selected.duel!.size,4);
  assert.equal(selected.duel!.indestructible,undefined);
  const solo=send(alice,{type:'duelMode',size:1})!;
  assert.equal(solo.duel!.chosenMap,undefined);
  send(alice,{type:'duelMap',mapId:'32'});
  const lobby=match(alice);
  assert.equal(lobby.seats.length,8);
  assert.equal(typeof lobby.duel!.indestructible,'boolean');
  assert.equal(lobby.duel!.mapId,'32');
  restart();
  const arena=load(alice).arena!;
  assert.equal(!!arena.terrain!.indestructible,lobby.duel!.indestructible);
  assert.equal(arena.terrain!.mapId,'32');
  send(alice,{type:'leave'});
  send(alice,{type:'duelCreate'});
  send(alice,{type:'duelMap',mapId:'20'});
  const old=match(alice);
  const version=CONTENT_VERSION.replace(/duel-6$/, 'duel-4');
  store.db.prepare(`UPDATE rooms SET body=json_remove(json_set(body,'$.version',?,'$.duel.seed',?),'$.duel.indestructible') WHERE code=?`)
    .run(version,21*15+19,old.code);
  restart();
  assert.equal(room(alice).duel?.mapId,'20');
  assert.equal(load(alice).arena!.terrain!.mapId,'20');
});

test('灵魂指令走真实房间，队友蓄力时可移动助战，不改行动者、凭据或蓄力计时',async t=>{
  const {alice,bob,send,room,match,load,store,play,advance}=await pair(t);
  const {code}=send(alice,{type:'duelCreate'})!;
  send(bob,{type:'join',code,password:''});
  send(alice,{type:'duelMap',mapId:'24'});
  match(alice);load(alice);load(bob);
  const row=store.db.prepare('SELECT body FROM rooms WHERE code=?').get(code)!;
  const saved=JSON.parse(String(row.body));
  const a=saved.arena;
  const p=a.players.find((u:{id:string})=>u.id===bob);
  p.hp=0;
  p.soul={x:p.x,y:250,points:[{x:p.x+50,y:250}],serial:1,total:0,used:[],movedTurn:0};
  a.active=alice;
  store.db.prepare('UPDATE rooms SET body=? WHERE code=?').run(JSON.stringify(saved),code);
  const charging=play(alice,{type:'charge'});
  advance(120);
  const move={type:'soulMove',x:p.x+80,y:250} as const;
  play(bob,move);
  const next={x:p.x+12,y:262};
  const queued=play(bob,{...move,...next}).arena!.players.find(u=>u.id===bob)!.soul!;
  assert.equal(queued.x,move.x);
  assert.deepEqual(queued.queued,next);
  play(bob,{type:'soulGift',gift:'boost10'});
  const after=room(alice);
  assert.equal(after.token,charging.token);
  assert.equal(after.chargingId,alice);
  assert.equal(after.chargeMs,120);
  assert.equal(after.remainingMs,charging.remainingMs);
  assert.equal(after.arena!.active,alice);
  const release=play(alice,{type:'shoot',angle:48,power:1,direction:1});
  assert.equal(release.arena!.lastShot!.soul?.boost,10);
  assert.equal(release.arena!.players.find(u=>u.id===alice)!.soulBuff,undefined);
});

test('4v4 席位关闭、补位、换房主和离队不会挤走其他席位',async t=>{
  const {alice,bob,room,match,send,load}=await pair(t);
  send(alice,{type:'duelCreate'});
  send(alice,{type:'duelMode',size:4});
  send(alice,{type:'duelSeat',slot:1});
  send(alice,{type:'duelBot',enabled:true,slot:3});
  assert.throws(()=>send(alice,{type:'duelBot',enabled:true,slot:3}),/占用/);
  const joined=send(bob,{type:'duelQuick'})!;
  assert.equal(joined.seats.find(s=>s.id===bob)!.slot,2);
  assert.deepEqual(joined.duel?.closedSlots,[1]);
  assert.throws(()=>send(alice,{type:'duelMode',size:2}),/移出/);
  assert.throws(()=>match(alice),/开放/);
  assert.equal(room(alice).seats.length,3);
  send(alice,{type:'duelSeat',slot:1});
  const full=send(alice,{type:'duelBot',enabled:true,slot:1})!;
  const bot=full.seats.find(s=>s.slot===1)!;
  send(alice,{type:'duelBot',enabled:false,id:bot.id});
  send(alice,{type:'leave'});
  const left=room(bob);
  assert.equal(left.owner,bob);
  assert.deepEqual(left.seats.map(s=>s.slot),[0,3]);
  send(bob,{type:'duelMap',mapId:'35'});
  const lobby=match(bob);
  assert.equal(lobby.partySize,8);
  assert.equal(new Set(lobby.seats.map(s=>s.id)).size,8);
  for(const team of [0,1]) assert.deepEqual(lobby.seats.filter(s=>s.team===team).map(s=>s.slot).sort(),[0,1,2,3]);
  const a=load(bob).arena!;
  assert.equal(a.terrain?.mapId,'35');
  assert.equal(a.players.length,8);
});

test('4v4 两支真人与机器人混队合房，保留八个独立出生位及重连状态',async t=>{
  const {alice,bob,send,room,match,load,restart,advance,play,tick}=await pair(t);
  for(const id of [alice,bob]) {
    send(id,{type:'duelCreate'});
    send(id,{type:'duelMode',size:4});
    match(id);
  }
  const ready=room(bob);
  assert.equal(ready.phase,'loading');
  assert.match(ready.duel!.mapId!,/^3[2-6]$/);
  assert.equal(new Set(ready.seats.map(s=>s.id)).size,8);
  restart();
  load(bob);
  const a=load(alice).arena!;
  assert.equal(new Set(a.players.map(p=>p.x)).size,8);
  const host=a.players.find(p=>p.id===alice)!;
  assert.notEqual(host.team,a.players.find(p=>p.id===bob)!.team);
  for(const p of a.players) assert.equal(p.team===host.team,(p.x<a.width/2)===(host.x<a.width/2));
  for(let i=0;i<8;i++) {
    const r=room(alice);
    const actor=r.arena!.active;
    if(actor.startsWith('bot:')) tick(r.playbackMs+r.remainingMs+1);
    else { advance(r.playbackMs); play(actor,{type:'skip'}); }
    assert.ok(room(alice).arena!.turn>r.arena!.turn,actor);
  }
});

test('普通地图可单挑，duel-5 加载房重启后保留原图和随机换边',async t=>{
  const {alice,send,room,store,restart,match,load}=await pair(t);
  send(alice,{type:'duelCreate'});
  send(alice,{type:'duelMode',size:1});
  const regular=send(alice,{type:'duelMap',mapId:'31'})!;
  assert.equal(regular.duel?.size,1);
  const q=match(alice);
  const old=CONTENT_VERSION.replace(/duel-6$/,'duel-5');
  store.db.prepare("UPDATE rooms SET body=json_set(body,'$.version',?,'$.duel.seed',?) WHERE code=?")
    .run(old,31*13+30,q.code);
  restart();
  assert.equal(room(alice).duel!.mapId,'31');
  const arena=load(alice).arena!;
  assert.equal(arena.players.length,2);
  assert.equal(arena.terrain!.mapId,'31');
  assert.equal(arena.players[0]!.facing,-1);
});

test('竞技取消蓄力只取消动作，跨重连保留组合，允许追加，下一行动清空',async t=>{
  const {alice,bob,match,load,play,room,restart}=await pair(t);
  match(alice);match(bob);load(alice);
  const active=load(bob).arena!.active;
  const combo={extra:1,boost:0,fork:false} as const;
  play(active,{type:'charge',combo});
  const canceled=play(active,{type:'cancel'});
  assert.equal(canceled.chargingId,'');
  assert.deepEqual(canceled.chargingCombo,combo);
  restart();
  assert.deepEqual(room(active).chargingCombo,combo);
  assert.throws(()=>play(active,{type:'charge'}),/不可撤销/);
  assert.throws(()=>play(active,{type:'charge',plane:true}),/不可撤销/);
  assert.throws(()=>play(active,{type:'charge',combo:{...combo,extra:2}}),/不可撤销/);
  assert.throws(()=>play(active,{type:'skill',skill:'offhand'}),/不能更换/);
  play(active,{type:'charge',combo:{...combo,boost:10}});
  play(active,{type:'cancel'});
  const next=play(active,{type:'skip'}).arena!.active;
  assert.equal(room(next).chargingCombo,undefined);
  play(next,{type:'charge',plane:true});
  assert.equal(play(next,{type:'cancel'}).chargingPlane,true);
  assert.throws(()=>play(next,{type:'charge'}),/不可撤销/);
});

test('八名真人可以分队邀请、合房并全部加载，只有最后一名对手离开才结束',async t=>{
  const {alice,bob,store,send,match,room,load}=await pair(t);
  const members=await Promise.all(Array.from({length:6},(_,i)=>player(store,'星空旅人'+i)));
  const left=[alice,...members.slice(0,3)],right=[bob,...members.slice(3)];
  for(const [host,...team] of [left,right]) {
    const {code}=send(host!,{type:'duelCreate'})!;
    send(host!,{type:'duelMode',size:4});
    for(const id of team) send(id,{type:'join',duel:true,inviter:host!,code,password:''});
    assert.equal(room(host!).seats.length,4);
    match(host!);
  }
  const all=[...left,...right];
  for(const [i,id] of all.entries()) assert.equal(load(id).phase,i===7?'battle':'loading');
  const a=room(alice).arena!;
  assert.equal(a.players.length,8);
  assert.ok(a.players.every(p=>p.team===(left.includes(p.id)?0:1)));
  for(const [i,id] of right.entries()) {
    send(id,{type:'leave'});
    assert.equal(room(alice).phase,i===3?'result':'battle');
  }
  assert.equal(store.db.prepare('SELECT count(*) AS n FROM duel_records WHERE won=1').get()?.n,4);
  assert.equal(store.db.prepare('SELECT count(*) AS n FROM duel_records WHERE won=0').get()?.n,4);
});
