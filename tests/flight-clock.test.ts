import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createArena, type Bullet, type Fighter, type Point } from '../assets/scripts/online/arena';
import { duelMap } from '../assets/scripts/online/duel';
import { flightProgress, flightStride, scheduleVolley } from '../assets/scripts/online/flight-clock';
import { FIXED_STEP } from '../assets/scripts/terrain/Trajectory';
import { BattleView } from '../web/battle';

const step=FIXED_STEP*flightStride*1000;
const hero:Fighter={id:'a',name:'星',weapon:'16',hp:160,damage:130,outfit:'01',pet:'',form:0};

function branch(path:Point[],simMs:number,delay=0):Bullet {
  return {path,simMs,delay,angle:65,hit:'',damage:0};
}

test('飞行时钟使用碰撞末步实际时长，贴墙出手、旧回放和越界均有终点',()=>{
  const b=branch([{x:0,y:0},{x:1,y:0},{x:2,y:1}],step+6);
  const blocked=branch([{x:0,y:0},{x:0,y:0}],0,1);
  const miss=branch([{x:0,y:0},{x:-1,y:-2}],20,2);
  miss.offMap=true;
  const finish=scheduleVolley([b,blocked,miss]);
  assert.equal(b.flightMs,48);
  assert.equal(flightProgress(b,step,0),.5);
  assert.equal(flightProgress(b,step+3,0),.75);
  assert.equal(blocked.flightMs,1);
  assert.equal(blocked.delay,368);
  assert.equal(flightProgress(blocked,1,0),1);
  assert.equal(finish,709);
  assert.equal(flightProgress({...b,simMs:undefined,flightMs:undefined},150,600),.25);
});

test('三叉中仍有一枚在画面内时不快进，下一波从最慢一枚结束后计时',()=>{
  const high=branch(Array.from({length:97},(_,i)=>({x:i,y:100-1200*Math.sin(Math.PI*i/96)})),96*step);
  const low=branch(high.path.map(p=>({...p,y:30})),96*step);
  const next=branch(high.path,96*step,1);
  const finish=scheduleVolley([high,low,next]);
  assert.equal(high.sky,undefined);
  assert.equal(high.flightMs,4000);
  assert.equal(next.delay,4320);
  assert.ok(next.sky && next.flightMs!<4000);
  assert.equal(finish,next.delay+next.flightMs!);
  const {start,end,saved}=next.sky;
  for(const t of [0,start-10,start,end-saved,end-saved+10,4000-saved]){
    const world=t<=start ? t : t+saved;
    assert.ok(Math.abs(flightProgress(next,t,0)-world/4000)<1e-8);
  }
});

test('副本与竞技回放和小地图跟随同一条越顶轨迹，出屏后从真实位置落回',()=>{
  for(const a of [createArena('first-seed',1,[hero]),createArena(duelMap,1,[hero,{...hero,id:'b'}],2,'easy',true,13)]) {
    a.wind=0;
    const previous=structuredClone(a);
    act(a,'a',{type:'shoot',angle:80,power:95,direction:1});
    const events=a.events.filter(e=>e.seq>previous.seq);
    const view=Object.assign(Object.create(BattleView.prototype),{
      latest:a,selfId:'a',camera:0,cameraAt:0,refresh(){},effect(){},image(){},positionTools(){},
      map:{paint(){},flights(_:unknown,p:Point[]){markers=p;}},el:()=>({}),
    });
    let markers:Point[]=[];
    view.startPlayback(previous,events,1000,1000+events.reduce((ms,e)=>ms+e.duration,0));
    const b=a.lastShot!.bullets[0]!;
    assert.equal(view.currentPower,95);
    assert.deepEqual(view.replay.shot.bullets[0].path,b.path);
    let minY=Infinity,lastX=-Infinity,lastY=Infinity,crossings=0;
    for(let t=0;t<b.flightMs!;t+=8) {
      const live:Point[]=view.updateCamera(view.arena,1000+t);
      assert.deepEqual(live,markers);
      assert.equal(live.length,1);
      const {x,y}=live[0]!;
      assert.ok(x>lastX);
      if((lastY<0)!==(y<0)) crossings++;
      minY=Math.min(minY,y);
      lastX=x;
      lastY=y;
    }
    assert.ok(minY<-1000 && lastY>0);
    assert.equal(crossings,2);
    view.updateCamera(view.arena,1000+b.flightMs!);
    assert.deepEqual(markers,[]);
  }
});

test('同一玩家连续失去支撑时，从实际下落中的位置继续，跳帧也能落到最终地面',()=>{
  const fall=(at:number,from:number,to:number)=>({
    at,shown:false,action:{kind:'fall',target:'a',from:{x:90,y:from},to:{x:90,y:to}},
  });
  const unit={id:'a',y:320},terrain={holes:[]};
  const view=Object.assign(Object.create(BattleView.prototype),{
    latest:{terrain},arena:{terrain,players:[unit]},refresh(){},effect(){},
    playback:{end:900,actions:[fall(100,320,360),fall(150,360,400)],cuts:[]},
  });
  view.tickPlayback(149);
  const before=unit.y;
  view.tickPlayback(150);
  assert.ok(before>320 && unit.y>before && unit.y-before<1);
  view.tickPlayback(800);
  assert.equal(unit.y,400);
});
