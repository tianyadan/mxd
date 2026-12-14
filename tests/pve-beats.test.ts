import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createArena, dungeons, stageOrder, type Fighter } from '../assets/scripts/online/arena';
import { beginRound, enemyPhase } from '../assets/scripts/online/arena-enemies';

const hero:Fighter={id:'a',name:'露珠',weapon:'01',hp:700,damage:46,agility:2100,pet:'',form:0,outfit:'01'};
const other={...hero,id:'b'};
test('单发和连射均保留弹道，旧版 610 毫秒的长抛改为每波 1220 毫秒',()=>{
  for(const extra of [0,1,2] as const){
    const a=createArena('first-seed',3,[hero,other]);
    act(a,'a',{type:'shoot',power:98,angle:69,combo:{extra,boost:0,fork:false}});
    const bullets=a.lastShot!.bullets;
    assert.ok(bullets[0]!.path.length>=39);
    assert.equal(bullets.length,extra+1);
    assert.equal(a.events.find(e=>e.kind==='shoot')!.duration-bullets[extra]!.delay,1220);
    for(let i=1;i<bullets.length;i++) assert.ok(bullets[i]!.delay>bullets[i-1]!.delay+1220);
  }
});

test('所有首领换阶段后都固定在原位置，边界玩家和首领左右距离不变',()=>{
  for(const d of dungeons){
    const a=createArena(d.id,stageOrder(d).at(-1)!,[hero,other]);
    a.players[1]!.x=a.width-63;
    const locate=()=>[a.players[0]!.x,a.players[1]!.x,a.targets.find(t=>t.kind==='boss')!.x];
    const before=locate();
    a.phase=3;a.round=5;a.progress=2;
    beginRound(a);
    assert.deepEqual(locate(),before,d.id);
  }
});

test('每个首领在敌方行动时只对 1.5 距内目标发动近身绝技，替代原有攻击',()=>{
  for(const d of dungeons){
    const a=createArena(d.id,stageOrder(d).at(-1)!,[hero,other]);
    const king=a.targets.find(t=>t.kind==='boss')!;
    const [near,far]=a.players;
    Object.assign(near!,{x:king.x+192,shield:5000,hidden:true,ward:true,barrier:600});
    far!.x=king.x-193;
    enemyPhase(a);
    assert.equal(near!.hp,0,d.id);
    assert.ok(far!.hp>0,d.id);
    assert.equal(a.status,'playing');
    assert.deepEqual(a.events.filter(e=>e.kind==='attack'&&e.source==='boss').map(e=>e.cast),['proximity']);
    assert.equal(a.events.filter(e=>e.kind==='death'&&e.target==='a').length,1);
  }
});
test('贴身后退出范围可避开，左右多人滞留时依次倒下并正常结束战斗',()=>{
  const a=createArena('first-seed',3,[hero,other]);
  const king=a.targets.find(t=>t.kind==='boss')!;
  a.players[0]!.x=king.x-160;
  beginRound(a);
  a.players[0]!.x=king.x-193;
  enemyPhase(a);
  assert.ok(a.players[0]!.hp>0);
  a.players[0]!.x=king.x-160;
  a.players[1]!.x=king.x+145;
  enemyPhase(a);
  assert.deepEqual(a.players.map(p=>p.hp),[0,0]);
  assert.equal(a.status,'lost');
});
test('草甸小兵换波避开提前抵达的玩家，不把玩家送回队伍',()=>{
  const a=createArena('first-seed',2,[hero,other]);
  a.progress=4;
  a.targets=[];
  a.players[0]!.x=894;
  a.players[1]!.x=1074;
  beginRound(a);
  assert.deepEqual(a.players.map(p=>p.x),[894,1074]);
  assert.equal(a.targets.length,4);
  for(const t of a.targets)assert.ok(a.players.every(p=>Math.abs(p.x-t.x)>=96));
});
