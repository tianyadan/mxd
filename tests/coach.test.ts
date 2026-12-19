import { test, type TestContext } from 'node:test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { chargeStepMs } from '../assets/scripts/online/arena';
import { type ProfileAction } from '../assets/scripts/online/progression';
import { CONTENT_VERSION, type Command, type Input } from '../assets/scripts/online/protocol';
import { Camp } from '../server/camp';
import { Store } from '../server/store';
import { saveBot } from '../server/bots';
import { claimQuest, questBoard } from '../server/quests';
import { lessonAim } from '../web/coach-aim';

async function setup(t:TestContext) {
  let time=100000;
  const db=new Store(':memory:');
  t.after(()=>db.close());
  let camp=new Camp(db,()=>time);
  saveBot(db,{type:'count',count:0});
  const user=async(name:string)=>db.authenticate(await db.register(name,'abc123','female'));
  const id=await user('小银月');
  const state=()=>camp.state(id);
  const room=()=>state().room!;
  function act(command:Command,who=id) {
    const r=camp.state(who).room;
    return camp.execute(who,{version:CONTENT_VERSION,nonce:randomUUID(),revision:r?.revision??0,room:r?.code??'',command}).room;
  }
  const play=(input:Input)=>act({type:'play',token:room().token,input})!;
  const edit=(action:ProfileAction)=>act({type:'edit',profileKey:state().profileKey,action});
  const load=()=>act({type:'loaded',token:room().token})!;
  const tick=(ms:number)=>{time+=ms;camp.tick();};
  function shot(kind:'basic'|'extra'|'ultimate'|'fly'='basic') {
    const r=room(), a=r.arena!;
    time+=r.playbackMs;
    assert.equal(a.active,id);
    const aim=lessonAim(a,48,kind==='fly');
    assert(aim,a.hint);
    const {angle,direction,power}=aim;
    const combo=kind==='extra'?{extra:1 as const,fork:false,boost:0}:undefined;
    const skill=kind==='ultimate'?'ultimate' as const:undefined;
    play(kind==='fly'?{type:'charge',plane:true}:{type:'charge',combo,skill});
    time+=power*chargeStepMs;
    const next=play(kind==='fly'?{type:'fly',power,direction,angle}:{type:'shoot',angle,direction,power,combo,skill});
    if(kind==='fly') {
      const flight=next.arena!.events.find(e=>e.turn===a.turn && e.flight)?.flight;
      assert.equal(flight?.hit,'ground');
      assert.equal(next.arena!.players[0]!.x,flight?.landing?.x);
    }
    return next;
  }
  return {id,db,user,act,edit,state,room,load,play,tick,shot,restart(){camp=new Camp(db,()=>time);camp.reconnect(id);}};
}

test('首战隔离真人队列、不可补队友，退出不会毕业，教学不占用公共机器人名额',async t=>{
  const {id,db,user,act,state,load,shot,room}=await setup(t);
  const old=await user('前辈');
  db.db.prepare('DELETE FROM journeys WHERE user_id=?').run(old);
  assert(!questBoard(db,old).quests.some(q=>q.id==='first-duel'));
  const code=act({type:'duelCreate'},old)!.code;
  assert.throws(()=>act({type:'join',code,password:'',duel:true,inviter:old}),/教学赛/);
  act({type:'leave'},old);
  const lesson=act({type:'duelCreate'})!.code;
  assert.throws(()=>act({type:'duelBot',enabled:true}),/教学赛/);
  assert.throws(()=>act({type:'join',code:lesson,password:''},old),/教学赛/);
  act({type:'match'});
  const other=act({type:'match'},await user('新同学'))!;
  assert.notEqual(other.code,lesson);
  assert.equal(other.phase,'loading');
  assert.equal(load().arena!.active,id);
  assert.match(room().arena!.players[1]!.id,/^bot:mentor:/);
  shot();
  act({type:'leave'});
  assert.equal(state().journey!.graduated,false);
  assert.equal(state().questClaimable,0);
  assert.equal(act({type:'match'})!.duel!.lesson?.shots,0);
});

test('首战全程跳过不会拿到首战奖励或解锁真人队列',async t=>{
  const {act,state,room,load,play,tick}=await setup(t);
  act({type:'match'});
  load();
  const limit=room().arena!.limit;
  for(let i=0;i<limit && room().phase==='battle';i++) {
    const r=room();
    if(r.arena!.active===state().self) {
      tick(r.playbackMs);
      play({type:'skip'});
    } else tick(r.playbackMs+r.remainingMs+1);
  }
  assert.equal(room().phase,'result');
  assert.equal(state().questClaimable,0);
  act({type:'leave'});
  assert(act({type:'match'})!.duel?.lesson);
});

test('免费穿戴、连击、飞行、必杀、手动领取首战经验后引导首个副本至首领',async t=>{
  const {id,db,act,edit,state,room,load,shot,play,tick,restart}=await setup(t);
  const before=state().profile;
  assert.equal(before.pack.instances.rank?.bound,true);
  edit({type:'wear',id:'rank',slot:'rank'});
  edit({type:'equip',kind:'weapon',id:'01'});
  edit({type:'saveLook',slot:0,look:{...before.look,top:'02'}});
  assert.deepEqual(state().journey,{gear:true,weapon:true,outfit:true,graduated:false,duelPrize:false,bossPrize:false});
  assert.equal(state().profile.gold,before.gold);
  act({type:'match'});
  assert.equal(load().remainingMs,45000);
  const instructor=room().arena!.players[1]!;
  restart();
  assert.equal(room().arena!.players[1]!.damage,instructor.damage);
  const first=shot('extra');
  assert.equal(first.arena!.players[0]!.rage,100);
  for(let i=0;i<30 && room().phase==='battle';i++) {
    const r=room(), lesson=r.duel!.lesson!;
    if(r.arena!.active!==id) tick(r.playbackMs+r.remainingMs+1);
    else shot(!lesson.flew?'fly':!lesson.ultimate?'ultimate':'basic');
  }
  assert.equal(room().phase,'result');
  assert(room().duel?.lesson?.flew && room().duel?.lesson?.ultimate);
  assert(state().journey?.graduated && state().journey?.duelPrize);
  assert.equal(db.db.prepare('SELECT count(*) n FROM duel_records').get()!.n,0);
  act({type:'leave'});
  restart();
  assert.equal(state().profile.level,1);
  assert.equal(state().questClaimable,1);
  const prize={id:'first-duel',period:0};
  assert(claimQuest(db,id,prize).claimed);
  assert(!claimQuest(db,id,prize).claimed);
  assert.equal(state().profile.level,2);
  assert.equal(state().questClaimable,0);
  assert.equal(act({type:'match'})!.duel!.lesson,undefined);
  act({type:'leave'});
  act({type:'create',solo:false,password:'',dungeon:'first-seed',stage:1,difficulty:'easy',practice:false});
  for(const stage of [1,2,3]) {
    assert.equal(room().stage,stage);
    act({type:'start'});
    assert.equal(load().remainingMs,45000);
    for(let i=0;i<50 && room().phase==='battle';i++) {
      const r=room();
      if(r.arena!.recommended) shot();
      else { tick(r.playbackMs); play({type:'skip'}); }
    }
    const r=room();
    assert.equal(r.arena!.status,'won',r.arena!.message);
    tick(r.playbackMs+r.remainingMs+1);
    tick(3000);
  }
  assert(state().journey?.bossPrize);
  assert(claimQuest(db,id,{id:'easy-first-seed',period:0}).claimed);
  assert(!state().journey?.bossPrize);
});
