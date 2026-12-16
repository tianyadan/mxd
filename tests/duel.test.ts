import { test, type TestContext } from 'node:test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { manage } from '../server/post';
import { Camp } from '../server/camp';
import { Store } from '../server/store';
import { saveBot } from '../server/bots';
import { CONTENT_VERSION, type Command, type Input } from '../assets/scripts/online/protocol';
import { chargeStepMs } from '../assets/scripts/online/arena';
import { duelAim } from '../assets/scripts/online/duel';

async function pair(t:TestContext) {
  let time=100000;
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const clock=()=>time;
  let camp=new Camp(store,clock);
  const alice=store.authenticate(await store.register('雪中月','123456','female'));
  const bob=store.authenticate(await store.register('远行人','123456','male'));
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
  return {alice,bob,restrict,match,load,play,fire,store,state,room,send,tick:(ms:number)=>{time+=ms;camp.tick();},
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
  // Both versions keep the original terrain and turn when upgrading.
  for(const previous of ['+pack-4+combat-11+','+pack-5+combat-12+']) {
    const old=CONTENT_VERSION.replace('+pack-6+combat-13+',previous);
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
  assert.equal(room(alice),null);
  assert.equal(room(bob),null);
});

test('补位机器人不占玩家表，没有公开档案。服务器自动出手直到正常结算',async t=>{
  const {alice,match,tick,store,room,load,fire}=await pair(t);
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
  assert.equal(r.phase,'result');
  assert.ok(r.arena!.duel?.winner);
  assert.equal(r.arena!.status,r.arena!.duel?.winner===alice?'won':'lost');
  assert.equal(r.board,undefined);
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
  const {alice,bob,room,match,load,play}=await pair(t);
  match(alice);match(bob);load(alice);
  const a=load(bob).arena!;
  for(let i=0;i<a.limit;i++) play(room(bob).arena!.active,{type:'skip'});
  assert.equal(room(alice).phase,'result');
  assert.equal(room(alice).arena!.duel!.winner,'');
  assert.equal(room(alice).board,undefined);
});

test('旧版竞技房归档，玩家保留原档案并可重新匹配',async t=>{
  const {alice,bob,state,room,store,match,load,restart}=await pair(t);
  const key=state(alice).profileKey;
  match(alice); match(bob); load(alice);
  const before=load(bob);
  const old=CONTENT_VERSION.replace(/duel-3$/, 'duel-2');
  store.db.prepare("UPDATE rooms SET body=json_set(body,'$.version',?) WHERE code=?").run(old,before.code);
  restart();
  assert.equal(room(alice),null);
  assert.equal(room(bob),null);
  assert.equal(store.db.prepare("SELECT count(*) AS n FROM retired_rooms WHERE json_extract(body,'$.code')=?").get(before.code)?.n,1);
  assert.equal(state(alice).profileKey,key);
  match(alice);
  assert.equal(match(bob).phase,'loading');
});
