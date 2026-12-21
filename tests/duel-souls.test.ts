import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abandon, act, createArena, trajectory, validatePlane, type Arena, type Player } from '../assets/scripts/online/arena';
import { duelAim, duelMap, duelTargets } from '../assets/scripts/online/duel';
import { soulTurn, type Gift } from '../assets/scripts/online/duel-souls';
import { botTurn, duelView } from '../server/duel';
import { duelMaps } from '../assets/scripts/online/duel-maps';

function party(seed=21,ghost='C',owner='A') {
  const seats=[owner,'B',ghost,'D'].map(id=>({id,name:id,weapon:'16',hp:300,damage:100,pet:'',form:0,outfit:'01'}));
  const a=createArena(duelMap,1,seats,4,'easy',true,seed);
  a.active=owner;
  a.critSeed=2001;
  a.wind=0;
  const p=a.players[2]!,q=a.players[0]!;
  p.hp=0;
  soulTurn(a);
  return {a,p,q};
}
const gift=(a:Arena,p:Player,gift:Gift)=>act(a,p.id,{type:'soulGift',gift});

test('坠落灵魂出现在死亡点附近，每回合只能沿一次移动路径拾取，不影响行动队列',()=>{
  const {a,p,q}=party();
  const grave=p.x;
  delete p.soul;
  p.y=660;
  soulTurn(a);
  assert.equal(p.soul!.x,p.x);
  assert.ok(p.soul!.y<510);
  assert.equal(p.soul!.points.length,7);
  const start=a.turn, move={type:'soulMove',...p.soul!.points[0]!} as const;
  for(const x of [NaN,-1,a.width+1,Infinity]) assert.throws(()=>act(a,p.id,{...move,x}));
  assert.throws(()=>act(a,q.id,move));
  act(a,p.id,move);
  assert.ok(p.spirit>0);
  assert.equal(p.soul!.points.length+p.spirit,7);
  assert.equal(p.x,grave);
  assert.throws(()=>act(a,p.id,move),/本回合/);
  assert.equal(a.turn,start);
  assert.equal(a.active,q.id);
  assert.equal(duelView(a,'B').players[2]!.soul,undefined);
  assert.ok(duelView(a,q.id).players[2]!.soul);
  act(a,q.id,{type:'skip'});
  act(a,p.id,{type:'soulMove',x:a.width-2,y:655});
  assert.equal(p.soul!.x,a.width-2);
  abandon(a,p.id);
  assert.throws(()=>act(a,p.id,move));
  assert.equal(p.soul,undefined);
});

test('助战只支援同队存活者，限制价格、重复增益、每回合两次及每场二十次',()=>{
  const {a,p,q}=party();
  assert.throws(()=>gift(a,p,'guide'),/灵力/);
  p.spirit=10;
  assert.throws(()=>gift(a,p,'__proto__' as Gift));
  assert.throws(()=>gift(a,p,'heal'),/已满/);
  q.hp=10;
  gift(a,p,'boost40');
  assert.throws(()=>gift(a,p,'boost10'));
  gift(a,p,'heal');
  assert.equal(q.hp,10+Math.ceil(q.maxHp*.2));
  assert.equal(p.spirit,3);
  assert.equal(q.soulBuff!.boost,40);
  assert.equal(a.players[1]!.soulBuff,undefined);
  assert.throws(()=>gift(a,p,'ward'),/两次/);
  act(a,q.id,{type:'skip'});
  p.soul!.total=19;
  p.spirit=10;
  gift(a,p,'hide');
  assert.equal(q.hidden,true);
  assert.equal(duelView(a,'B').players[0]!.x,a.width/2);
  assert.throws(()=>gift(a,p,'guide'),/上限/);
  assert.equal(p.spirit,7);
});

test('赠送的飞机独立于携带、体力与冷却，真人和机器人都可用',()=>{
  for(const owner of ['A','bot:A']) {
    const {a,p,q}=party(21,'C',owner);
    p.spirit=5;
    q.skills=[];q.flyAt=30;q.stamina=0;
    gift(a,p,'plane');
    gift(a,p,'ward');
    assert.equal(q.ward,true);
    assert.equal(validatePlane(q).cost,0);
    if(owner==='A') act(a,q.id,{type:'fly',direction:1,angle:45,power:40});
    else botTurn(a);
    assert.ok(a.events.some(e=>e.flight));
    assert.equal(q.flyAt,30);
    assert.throws(()=>validatePlane(q));
  }
});

test('增伤与核弹在下一次投射生效，连发只开一个巨坑，固定地形照常判伤且不收核弹费用',()=>{
  for(const map of duelMaps.filter(m=>m.fourOnly)) {
    const {a,p,q}=party(duelMaps.indexOf(map));
    const shot={type:'shoot',...duelAim(a)!} as const;
    const control=structuredClone(a);
    act(control,q.id,shot);
    const before=a.players.map(t=>t.y);
    a.terrain!.indestructible=true;
    q.skills=['noPit'];
    assert.throws(()=>act(a,q.id,{type:'tactic',id:'noPit'}),/地形固定/);
    p.spirit=10;
    assert.throws(()=>gift(a,p,'nuke'),/地形固定/);
    assert.equal(p.spirit,10);
    gift(a,p,'boost50');
    act(a,q.id,shot);
    assert.ok(a.lastShot!.damage>control.lastShot!.damage);
    assert.equal(q.soulBuff,undefined);
    assert.deepEqual(a.players.map(t=>t.y),before);
    assert.equal(a.terrain!.indestructible,true);
    assert.equal(a.terrain!.holes.length,0);
    assert.ok(control.terrain!.holes.length);
    assert.ok(control.players.every(t=>t.hp || t.id===p.id),map.name);
    const fresh=party(duelMaps.indexOf(map));
    fresh.p.spirit=5;
    gift(fresh.a,fresh.p,'nuke');
    act(fresh.a,q.id,{...shot,combo:{extra:2,boost:0,fork:false}});
    assert.equal(fresh.a.terrain!.holes.filter(h=>h.r===158).length,1);
    assert.equal(fresh.q.soulBuff,undefined);
  }
});

test('引导可使原本擦过的弹道命中，隐身目标不会被锁定，近墙仍阻挡炮弹',()=>{
  const {a,p}=party();
  a.targets=duelTargets(a);
  const aim=duelAim(a)!;
  const before=structuredClone(a);
  p.spirit=3;
  gift(a,p,'guide');
  for(let power=aim.power+1;power<=100;power++) {
    const route=(scene:Arena)=>trajectory(scene,aim.angle,power,aim.direction);
    const miss=route(before), hit=route(a);
    if(miss.hit || !hit.hit) continue;
    assert.notDeepEqual(hit.path,miss.path);
    for(const t of a.targets) t.hidden=true;
    assert.deepEqual(route(a),miss);
    const wall=party();
    const actor=wall.q;
    actor.soulBuff={guide:true};
    actor.x=wall.a.width/2;
    actor.y=500;
    wall.a.targets=duelTargets(wall.a);
    wall.a.targets[0]!.x=actor.x+100;
    assert.equal(route(wall.a).terrainHit,true);
    return;
  }
  assert.fail('没有发现引导修正的擦边球');
});

test('机器人灵魂自动移动并按相同价格给我方治疗，结束时不复活也不拖延结算',()=>{
  const {a,p,q}=party(22,'bot:friend');
  assert.equal(p.soul!.movedTurn,a.turn);
  q.hp=1;
  for(let i=0;i<5 && q.hp===1;i++) act(a,a.active,{type:'skip'});
  assert.ok(q.hp>1);
  assert.ok(p.soul!.total>0);
  assert.equal(p.hp,0);
  q.poison={amount:q.maxHp,left:1};
  a.active=q.id;
  act(a,q.id,{type:'skip'});
  assert.equal(a.status,'won');
  assert.throws(()=>gift(a,p,'heal'));
});
