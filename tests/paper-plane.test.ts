import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act, angleRange, createArena, ground, trajectory, type Arena, type Fighter, type Point} from '../assets/scripts/online/arena';
import {distanceUnit,planeRoute} from '../assets/scripts/online/arena-aim';
import {duelMap} from '../assets/scripts/online/duel';
import {standingY} from '../assets/scripts/online/duel-physics';
import {flightProgress} from '../assets/scripts/online/flight-clock';
import {weapons} from '../assets/scripts/online/progression-data';
import {BattleView} from '../web/battle';
import {lessonAim} from '../web/coach-aim';

const hero:Fighter={id:'a',name:'星',weapon:'16',pet:'',outfit:'01',form:0,hp:500,damage:40};
const team=[hero,{...hero,id:'b'}];
function duel(seed:number) {
  const a=createArena(duelMap,1,team,2,'easy',true,seed);
  a.wind=0;
  return a;
}

test('空场同武器同角度同力度，纸飞机与普通投射逐点、逐毫秒一致',()=>{
  const a=createArena('first-seed',1,team);
  a.targets=[];
  a.width=12000;
  const p=a.players[0]!;
  p.x=a.width/2;
  for(const {id:weapon} of weapons) for(const wind of [-20,0,20])
    for(const direction of [-1,1] as const) for(const [angle,power] of [[30,0],[30,14],[30,32],[30,48],[angleRange(weapon)[1],95],[70,100]] as const) {
      p.weapon=weapon;
      a.wind=wind;
      const shot=trajectory(a,angle,power,direction);
      const plane=planeRoute(a,angle,power,direction);
      assert.deepEqual(plane.path,shot.path);
      assert.equal(plane.simMs,shot.simMs);
      assert.deepEqual(plane.landing,{x:Math.round(shot.path.at(-1)!.x),y:ground});
      if(weapon==='01' && !wind && angle===30 && power===48)
        assert.equal(plane.landing!.x,p.x+direction*10*distanceUnit);
    }
});

test('纸飞机越过沿途单位和机关，不造成伤害、不触发机关、不挖坑',()=>{
  const a=createArena('first-seed',1,team);
  const obstacle=a.targets[0]!;
  Object.assign(obstacle,{x:200,y:455,radius:40});
  const clear=trajectory({...a,targets:[]},15,32);
  for(const kind of ['mechanism','enemy'] as const) {
    Object.assign(obstacle,{kind,hp:kind==='enemy'?100:0});
    assert.equal(trajectory(a,15,32).hit,obstacle.id);
    const plane=planeRoute(a,15,32,1);
    assert.deepEqual(plane.path,clear.path);
    assert.equal(plane.hit,'ground');
  }
  act(a,'a',{type:'fly',angle:15,power:32,direction:1});
  assert.equal(obstacle.hp,100);
  assert.equal(a.lastShot,null);
  assert.equal(a.progress,0);
  assert.ok(!a.events.some(e=>e.kind==='hit'||e.kind==='mechanism'));
});

test('竞技场按现有坑底落脚，可与角色重叠，撞到坑壁或坠入深渊均留在原位',()=>{
  const a=duel(1), p=a.players[0]!, opponent=a.players[1]!;
  const terrain=a.terrain!;
  terrain.holes.push({x:365,y:408,r:32});
  const clear=planeRoute(a,48,17,1);
  assert.deepEqual(clear.path,trajectory(a,48,17).path);
  const foot=clear.landing!;
  assert.ok(foot.y>p.y!);
  assert.equal(foot.y,standingY(terrain,foot.x,0));
  Object.assign(opponent,foot);
  assert.deepEqual(planeRoute(a,48,17,1).landing,foot);
  const hidden=structuredClone(a);
  hidden.players[1]!.hidden=true;
  assert.deepEqual(planeRoute(hidden,48,17,1).landing,foot);
  const holes=structuredClone(terrain.holes);
  for(const [angle,power] of [[48,17],[48,18],[25,24]] as const) {
    const scene=structuredClone(a);
    act(scene,'a',{type:'fly',angle,power,direction:1});
    const event=scene.events.find(e=>e.flight)!;
    assert.deepEqual(event.to,power===17?foot:event.from);
    assert.equal(event.flight!.hit,power===17?'ground':'');
    assert.deepEqual(scene.terrain!.holes,holes);
    assert.equal(scene.lastShot,null);
  }
});

test('方坑内沿实际坑底落脚，碰到竖直坑壁不会穿透',()=>{
  const a=duel(1);
  a.players[0]!.weapon='18';
  a.terrain!.holes.push({x:365,y:408,r:32,shape:'square'});
  const floor=planeRoute(a,48,17,1), side=planeRoute(a,48,18,1);
  assert.deepEqual(floor.path,trajectory(a,48,17).path);
  assert.equal(floor.landing!.y,440);
  assert.deepEqual(side.path,trajectory(a,48,18).path);
  assert.equal(side.reason,'撞到障碍');
  assert.equal(side.landing,undefined);
});

function playback(before:Arena,after:Arena) {
  let markers:Point[]=[];
  const view=Object.assign(Object.create(BattleView.prototype),{
    latest:after,selfId:'a',camera:0,cameraAt:0,refresh(){},effect(){},image(){},positionTools(){},
    map:{paint(){},flights(_:unknown,p:Point[]){markers=p;}},el:()=>({}),
  });
  const events=after.events.filter(e=>e.seq>before.seq);
  view.startPlayback(before,events,1000,1000+events.reduce((ms,e)=>ms+e.duration,0));
  return (age:number)=>{
    const live=view.updateCamera(view.arena,1000+age);
    assert.deepEqual(live,markers);
    return markers;
  };
}

test('副本和竞技场中越顶超过四秒仍会落地，结算、回放和小地图同步，出手前不提示落点',()=>{
  for(const a of [createArena('first-seed',1,team),duel(13)]) {
    const aim={angle:81,power:95,direction:1} as const;
    const view=Object.assign(Object.create(BattleView.prototype),{
      arena:a,self:a.players[0],flying:true,aim,mode:'basic',combo:{extra:0,boost:0,fork:false},predicted:[],
      oval(){assert.fail('出手前不画纸飞机落点');},label(){assert.fail('出手前不提示能否落地');},
    });
    view.previewLandings();
    assert.deepEqual(view.predicted,[]);
    const flying=structuredClone(a), shooting=structuredClone(a);
    act(flying,'a',{type:'fly',...aim});
    act(shooting,'a',{type:'shoot',...aim});
    const event=flying.events.find(e=>e.flight)!, flight=event.flight!;
    const bullet=shooting.lastShot!.bullets[0]!;
    assert.equal(flight.hit,'ground');
    assert.deepEqual(event.to,flight.landing);
    assert.deepEqual(flight.path,bullet.path);
    assert.ok(flight.simMs!>4000 && flight.sky);
    assert.deepEqual(flight.sky,bullet.sky);
    assert.equal(event.duration,bullet.flightMs);
    const planePoints=playback(a,flying), shotPoints=playback(a,shooting);
    for(let age=0;age<event.duration;age+=17) {
      const plane=planePoints(age);
      assert.equal(plane.length,1);
      assert.deepEqual(plane,shotPoints(bullet.delay+age));
    }
    assert.deepEqual(planePoints(event.duration),[]);
  }
});

test('贴墙出手在手部偏移范围内也会撞墙，滑落时间跟在碰撞之后',()=>{
  const a=createArena('first-seed',1,team);
  a.players[0]!.x=72;
  act(a,'a',{type:'fly',angle:15,power:25,direction:-1});
  const event=a.events.find(e=>e.flight)!, route=event.flight!;
  assert.equal(route.hit,'wall');
  assert.equal(route.simMs,0);
  assert.equal(route.path[route.wallIndex!]!.x,60);
  assert.equal(flightProgress(route,1,0),route.wallIndex!/(route.path.length-1));
  assert.equal(flightProgress(route,event.duration,0),1);
  assert.deepEqual(event.to,{x:60,y:ground});
});

test('教学赛按实时地形推荐力度，早松或晚松三格仍能落地',()=>{
  const a=duel(1);
  for(const angle of [15,48,80]) {
    const aim=lessonAim(a,angle,true)!;
    assert.equal(aim.angle,angle);
    for(let offset=-3;offset<=3;offset++) {
      const flight=planeRoute(a,aim.angle,aim.power+offset,aim.direction);
      assert.equal(flight.hit,'ground');
      assert.ok(flight.landing!.x-a.players[0]!.x>100);
    }
  }
});
