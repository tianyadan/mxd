import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abandon, act, createArena, ground, nextActor, type Fighter } from '../assets/scripts/online/arena';
import { duelAim, duelMap, duelRivals, duelWon, sameTeam } from '../assets/scripts/online/duel';
import { duelMaps, ordinaryMaps } from '../assets/scripts/online/duel-maps';

function member(id:string,team:0|1):Fighter {
  return {id,name:id,weapon:'02',hp:300,damage:200,agility:2000,pet:'',form:0,outfit:'01',team};
}
const players=[member('A',0),member('B',1),member('C',0),member('D',1)];
function pair(seed=0,seats=players) {
  const a=createArena(duelMap,1,seats,seats.length,'easy',true,seed);
  a.wind=0;
  a.critSeed=1701;
  return a;
}

test('竞技场拒绝不对等阵容，任意合法地图换边或调整入队顺序都不会拆散友军',()=>{
  assert.throws(()=>pair(0,players.slice(0,3)),/1v1|2v2/);
  assert.throws(()=>pair(0,[member('A',1),...players.slice(1)]),/人数/);
  const joined=[players[1]!,players[3]!,players[0]!,players[2]!];
  for(const [i,map] of ordinaryMaps.entries()) for(let side=0;side<8;side++){
    const a=pair(i+side*duelMaps.length,joined);
    assert.equal(a.terrain!.mapId,map.id);
    assert.equal(new Set(a.players.map(p=>p.x)).size,4);
    for(const p of a.players) for(const q of a.players) {
      assert.equal(sameTeam(p,q),p.facing===q.facing);
      assert.equal(sameTeam(p,q),(p.x<a.width/2)===(q.x<a.width/2));
    }
  }
});

test('同速时开局交替行动，行动预告与实际一致，倒地和退出不再占用出手顺序',()=>{
  const a=pair();
  const acted:string[]=[];
  for(let i=0;i<4;i++) {
    acted.push(a.active);
    const team=a.players.find(p=>p.id===a.active)!.team;
    assert.equal(team,i%2);
    const prediction=nextActor(a);
    act(a,a.active,{type:'skip'});
    assert.equal(prediction,a.active);
  }
  assert.equal(new Set(acted).size,4);
  const quitter=a.active;
  abandon(a,quitter);
  assert.equal(a.players.find(p=>p.id===quitter)!.hp,0);
  for(let i=0;i<6;i++) {
    assert.equal(a.status,'playing');
    assert.notEqual(a.active,quitter);
    act(a,a.active,{type:'skip'});
  }
});

test('同队不挡弹也不受溅射，敌方两名玩家分别结算并保留各自体力',()=>{
  const a=pair();
  delete a.terrain;
  a.players.forEach((p,i)=>{ p.x=[126,475,450,500][i]!;p.y=ground; });
  act(a,'A',{type:'shoot',angle:21,power:35,direction:1});
  assert.equal(a.lastShot!.hit,'B');
  assert.deepEqual(a.events.filter(e=>e.kind==='hit').map(e=>e.target),['B','D']);
  for(const p of a.players) assert.equal(p.hp<p.maxHp,p.team===1);
  assert.equal(a.lastShot!.damage,a.players.reduce((sum,p)=>sum+p.maxHp-p.hp,0));
  assert.deepEqual(a.targets,[]);
});

test('隐身或倒地的敌人不会被选为机器人瞄准目标，不能将队友选成目标',()=>{
  const a=pair();
  a.players[1]!.hidden=true;
  assert.equal(duelRivals(a)[0]!.id,'D');
  const aim=duelAim(a);
  assert.ok(aim);
  const spawn=a.players[1]!.x;
  a.players[1]!.x=900;
  assert.deepEqual(duelAim(a),aim);
  a.players[3]!.hp=0;
  assert.equal(duelAim(a),null);
  assert.deepEqual(duelRivals(a).map(p=>p.id),['B']);
  a.players[1]!.x=spawn;
  a.players[1]!.hidden=false;
  assert.ok(duelAim(a));
});

test('前排坠落后后排仍可继续战斗，最后一个对手出局才结算',()=>{
  const a=pair();
  const barrage={extra:2,fork:false,boost:0} as const;
  for(let i=0;i<2;i++) {
    while(a.active!=='A' && a.status==='playing') act(a,a.active,{type:'skip'});
    a.wind=0;
    act(a,a.active,{type:'shoot',...duelAim(a)!,combo:barrage});
  }
  assert.equal(a.status,'playing');
  assert.equal(a.players[1]!.hp,0);
  assert.equal(a.players[1]!.y,660);
  assert.ok(a.players[3]!.hp);
  const drop=a.events.find(e=>e.kind==='fall'&&e.target==='B'&&e.after===0)!;
  assert.ok(drop.before!>0);
  assert.ok(a.lastShot!.bullets.slice(drop.bullet!+1).every(b=>b.hit!=='B'));
  abandon(a,'D');
  assert.equal(duelWon(a,'A'),true);
  assert.equal(duelWon(a,'C'),true);
  assert.equal(duelWon(a,'B'),false);
});

test('超时按整队剩余生命比例比较，包含已倒地成员，双方相等时平局',()=>{
  for(const diff of [-1,0,1]) {
    const a=pair();
    a.players[0]!.hp=0;
    a.players[1]!.hp=500;
    a.players[2]!.hp=900+diff;
    a.players[3]!.hp=400;
    a.active='B';
    a.turn=a.limit;
    act(a,'B',{type:'skip'});
    assert.notEqual(a.status,'playing');
    assert.equal(duelWon(a,'A'),diff>0);
    assert.equal(duelWon(a,'C'),diff>0);
    assert.equal(duelWon(a,'B'),diff<0);
    assert.equal(duelWon(a,'D'),diff<0);
    assert.equal(a.duel!.winner==='',!diff);
  }
});

test('新竞技场第 30 回合继续，且完成第 200 回合才按生命比例结算',()=>{
  const a=pair();
  assert.equal(a.limit,200);
  for(let n=0;n<199;n++) act(a,a.active,{type:'skip'});
  assert.equal(a.turn,200);
  assert.equal(a.status,'playing');
  act(a,a.active,{type:'skip'});
  assert.equal(a.status,'won');
  assert.match(a.message,/回合上限/);
});
