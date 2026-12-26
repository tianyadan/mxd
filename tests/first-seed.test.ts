import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,aim,createArena,dungeonFor,trajectory,type Arena,type Stage} from '../assets/scripts/online/arena';
import {stageOrder,stageNumber,dungeonModes} from '../assets/scripts/online/arena-data';
import {dewGoal,watchGoal,windGate} from '../assets/scripts/online/first-seed';
import {fighter,newProfile} from '../assets/scripts/online/progression';
import {weapons} from '../assets/scripts/online/progression-data';

function start(stage:Stage,size=1,mode:'easy'|'normal'='normal',weapon?:string) {
  const p=newProfile('花田','female');
  p.level=mode==='easy'?1:3;
  const team=Array.from({length:size},(_,i)=>fighter(p,String(i)));
  if(weapon) for(const f of team) f.weapon=weapon;
  const a=createArena('first-seed',stage,team,size,mode);
  a.critSeed=1701;
  return a;
}
function hit(a:Arena,id=a.recommended,repeat=false) {
  const shot=aim(a,id);
  assert.ok(shot,JSON.stringify([a.stage,a.round,a.turn,a.players[0]!.weapon,id,a.hint]));
  assert.equal(trajectory(a,shot.angle,shot.power,shot.direction).hit,id);
  act(a,a.active,{type:'shoot',...shot,...(repeat?{combo:{extra:2 as const,fork:false,boost:0}}:{})});
}
function skip(a:Arena) {act(a,a.active,{type:'skip'});}
function endRound(a:Arena) {
  const round=a.round;
  for(let i=0;i<24 && a.round===round && a.status==='playing';i++) skip(a);
  assert.ok(a.round!==round || a.status!=='playing');
}

test('首本按公开序号推进，1 至 4 名入场等级角色单发通关，每次行动前重连',()=>{
  const d=dungeonFor('first-seed');
  assert.deepEqual(dungeonModes(d),['easy','normal']);
  for(const mode of ['easy','normal'] as const) for(const n of [1,2,3,4]){
    const order=stageOrder(d,mode);
    assert.deepEqual(order,mode==='easy'?[1,3]:[1,2,3]);
    for(const [i,stage] of order.entries()){
      let a=start(stage,n,mode);
      assert.equal(stageNumber(a),i+1);
      const seen=new Set<string>();
      for(let turn=0;turn<42 && a.status==='playing';turn++){
        a=JSON.parse(JSON.stringify(a));
        seen.add(a.recommended);
        hit(a);
      }
      assert.equal(a.status,'won',[n,mode,stage,a.message].join(' '));
      if(stage===1) {
        assert.equal(a.progress,mode==='easy'?4:6);
        assert.equal(seen.has('plant'),mode==='easy');
      } else if(stage===2) {
        assert.equal(a.progress,dewGoal(a));
        assert.ok(seen.has('patch'));
        assert.ok(!a.watch);
      } else {
        assert.ok(seen.has('heart'));
        assert.equal(a.phase,3);
      }
    }
  }
});

test('所有武器都能首发选择两闸或月印，连发只能推进一次，第二发起中央恢复耐久',()=>{
  for(const w of weapons) {
    const a=start(2,1,'normal',w.id);
    for(const id of ['west','east','patch']) assert.ok(aim(a,id),[w.id,id].join(' '));
  }
  const a=start(2);
  const initial=windGate(a);
  hit(a,initial,true);
  assert.equal(a.progress,2);
  assert.equal(a.lastShot!.bullets.length,3);
  hit(a,'patch');
  assert.equal(a.durability,5);
  assert.ok(!a.watch);
  assert.equal(a.progress,2);
  const b=start(2);
  hit(b,windGate(b)==='west'?'east':'west');
  assert.equal(b.progress,1);
  assert.equal(b.durability,5);
  endRound(b);
  assert.notEqual(windGate(b),initial);
  for(let i=0;i<5 && b.status==='playing';i++) endRound(b);
  assert.equal(b.status,'lost');
  assert.match(b.message,/干涸/);
});

test('守夜按整轮耗火，一次性风障保护双灯，失败、重开与不同队伍人数',()=>{
  const a=start(2);
  hit(a,'patch');
  assert.deepEqual(a.watch,{west:4,east:4,started:1,screen:true});
  assert.equal(a.progress,0);
  const round=a.round;
  hit(a,'patch');
  if(a.round===round) endRound(a);
  assert.equal(a.progress,1);
  assert.deepEqual(a.watch,{west:4,east:4,started:1,screen:false});
  assert.ok(!a.targets.some(t=>t.id==='patch'));
  for(let i=0;i<3 && a.status==='playing';i++) endRound(a);
  assert.equal(a.status,'lost');
  assert.match(a.message,/熄灭/);
  for(const size of [1,2,3,4]) {
    let b=start(2,size);
    assert.equal(b.watch,undefined);
    hit(b,'patch');
    for(let i=0;i<32 && b.status==='playing';i++) {
      b=JSON.parse(JSON.stringify(b));
      hit(b);
    }
    assert.equal(b.status,'won');
    assert.equal(b.progress,watchGoal);
    assert.equal(b.round,1+watchGoal);
  }
});

test('鹿王落印可走出，蓄力可被打断，错过窗口则全员受伤，半血打藤心给出休整轮',()=>{
  const a=start(3,2,'easy');
  const boss=()=>a.targets.find(t=>t.id==='boss')!;
  assert.equal(start(3).targets[0]!.maxHp,825);
  assert.equal(start(3,1,'easy').targets[0]!.maxHp,660);
  const x=boss().x;
  act(a,a.active,{type:'move',dx:60});
  endRound(a);
  assert.notEqual(boss().x,x);
  assert.ok(a.players.every(p=>p.hp===p.maxHp));
  assert.equal(a.intents[0]!.breakDamage,Math.ceil(boss().maxHp*.065));
  const missed=structuredClone(a);
  endRound(missed);
  assert.ok(missed.players.every(p=>p.hp<p.maxHp));
  for(let i=0;i<3 && a.intents.some(t=>t.breakDamage);i++) hit(a);
  assert.ok(a.events.some(e=>e.kind==='block' && e.text?.includes('万花齐放')));
  for(let i=0;i<16 && a.phase===1;i++) hit(a);
  assert.equal(boss().hp,Math.round(boss().maxHp/2));
  assert.equal(a.interrupt,'heart');
  const skipHeart=structuredClone(a);
  endRound(skipHeart);
  assert.ok(skipHeart.players.some(p=>p.hp<p.maxHp));
  hit(a,'heart');
  assert.equal(a.phase,3);
  assert.equal(a.restUntil,a.round);
  assert.deepEqual(a.intents,[]);
  assert.ok(!boss().guarded);
});
