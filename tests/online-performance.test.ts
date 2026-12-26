import { classicSeed } from './classic-seed';
import { stageOrder } from '../assets/scripts/online/arena-data';
import { WalkBuffer } from '../web/walk';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, aim, createArena, dungeons, registerDungeons, trajectory, type Fighter } from '../assets/scripts/online/arena';
import { distanceUnit, previewWalk, screenWidth, planeRoute } from '../assets/scripts/online/arena-aim';
import { FrameGate, parseSettings } from '../web/preferences';
import { viewportX, atProgress } from '../web/battle-map';
import { flightRibbon, RibbonPool } from '../web/projectile';

const hero: Fighter = { id:'a',name:'苔苔',weapon:'01',pet:'',outfit:'01',form:0,hp:999,damage:36 };

test('关卡距离由内容包确定，十距等于一屏，越界配置拒绝载入', () => {
  assert.equal(distanceUnit*10,screenWidth);
  for (const d of dungeons) for (const stage of stageOrder(d)) {
    const a = createArena(d.id,stage,[hero]);
    const b = createArena(d.id,stage,[hero]);
    assert.equal(a.width,d.distances[stage-1]! * distanceUnit);
    assert.ok(a.width >= screenWidth && a.width <= 2*screenWidth);
    assert.equal(a.width,b.width);
    assert.equal(a.wind,b.wind);
    assert.ok(a.wind && Math.abs(a.wind) <= d.wind);
    assert.equal(viewportX(a.width,-50),0);
    assert.equal(viewportX(a.width,a.width+500),a.width-screenWidth);
    assert.equal(viewportX(a.width,a.width/2),(a.width-screenWidth)/2);
  }
  for (const distances of [[9,12],[10,21],[12.5,16]] as [number,number][]) {
    assert.throws(()=>registerDungeons([{id:'test',version:1,dungeons:[{...dungeons[0]!,distances}]}]),/距离/);
  }
});

test('95 力高抛按顺风加角，逆风减角，左右镜像，30 度 48 力约 10 距', () => {
  const a = createArena('first-seed',1,[hero]);
  a.width = screenWidth * 6; // Give the 20-distance calibration shot room on either side.
  a.players[0]!.x = a.width/2;
  a.targets.length = 0;
  function range(wind:number, angle:number, power:number, dir:1|-1=1) {
    a.wind = wind;
    const {path} = trajectory(a,angle,power,dir);
    const end = path[path.length-1]!;
    assert.equal(end.y,502);
    return dir * (end.x-path[0]!.x)/distanceUnit;
  }
  const chart = [14,20,25,29,32,36,39,42,45,48,50,53,55,58,60,63,65,67,69,71];
  for (const [index,power] of chart.entries()) {
    const calm = range(0,30,power);
    assert.ok(Math.abs(calm + 26/distanceUnit - (index+1))<.01);
    // Wind now accelerates the projectile throughout the flight. It cannot
    // be cancelled by adding a flat number of charge ticks at every range.
    const tailwind = range(20,30,power);
    const headwind = range(-20,30,power);
    assert.ok(headwind < calm && calm < tailwind);
    assert.ok(Math.abs((tailwind+headwind)/2-calm)<1e-7);
    assert.ok(Math.abs(range(-20,30,power,-1)-tailwind)<1e-7);
  }
  for (const w of [-20,-10,0,10,20]) {
    const angle = 75 + 2*w/10;
    const d = range(w,angle,95);
    assert.ok(Math.abs(d-15)<.15);
    assert.ok(Math.abs(range(-w,angle,95,-1)-d)<1e-7);
  }
  assert.ok(range(10,48,42)>range(0,48,42));
  assert.ok(range(0,48,42)>range(-10,48,42));
});

test('同一区域保留相对站位，屏外机关可被实际命中，旧路径保持原坐标', () => {
  const a = classicSeed([hero]);
  const before = a.players[0]!.x;
  const target = aim(a)!;
  const flight = trajectory(a,target.angle,target.power,target.direction);
  act(a,hero.id,{type:'shoot',...target});
  assert.equal(a.origin,0);
  assert.equal(a.players[0]!.x,a.origin+before);
  assert.equal(a.players[0]!.moved,0);
  assert.equal(a.players[0]!.stamina,a.players[0]!.maxStamina);
  assert.equal(a.lastShot!.path[0]!.x,flight.path[0]!.x);
  assert.ok(a.wind !== a.prevWind);
  const far = aim(a)!;
  const path = trajectory(a,far.angle,far.power,far.direction).path;
  assert.ok(atProgress(path,1) > a.origin + screenWidth);
  assert.ok(atProgress(path,.5) < atProgress(path,1));
  act(a,hero.id,{type:'shoot',...far});
  assert.equal(a.status,'won');
});

test('预测与服务端实际扣费一致，能走过旧边界，不能穿越地图右墙或敌人', () => {
  const a = createArena('first-seed',1,[hero]);
  const p = a.players[0]!;
  p.x=1199;
  for (const delta of [110,-1,2,-15]) {
    const old = p.stamina, x = p.x;
    const prediction = previewWalk(a,p,delta);
    assert.equal(p.x,x);
    act(a,p.id,{type:'move',dx:delta});
    assert.deepEqual([p.x,old-p.stamina,p.facing],[prediction.x,prediction.cost,prediction.direction]);
  }
  assert.ok(p.x>1280);
  assert.equal(p.stamina,p.maxStamina-64);
  p.x=a.width-82;
  assert.equal(previewWalk(a,p,100).x,a.width-60);
  assert.equal(planeRoute(a,15,25,1).hit,'wall');
  p.x=1300;
  Object.assign(a.targets[0]!,{hp:10,x:1400,radius:43});
  const hit=previewWalk(a,p,250);
  assert.deepEqual([hit.x,hit.cost],[1331,16]);
  assert.equal(previewWalk(a,p,250,p.stamina-1).distance,2);
});

test('帧率限制保留时间余量，设置只接受三档和手动帧率，损坏配置恢复默认', () => {
  for (const hz of [60,90,120,144]) for (const fps of [30,60] as const) {
    const gate = new FrameGate();
    let drawn = 0;
    for (let i=0;i<hz*10;i++) if (gate.due(i*1000/hz,fps)) drawn++;
    assert.equal(drawn,10*fps);
    assert.equal(gate.due(60000,fps),true);
    assert.equal(gate.due(60001,fps),false);
  }
  const saved = parseSettings('{"quality":"medium","fps":30,"monitor":true,"volume":0}');
  assert.deepEqual([saved.quality,saved.fps,saved.monitor,saved.volume],['medium',30,true,0]);
  for (const raw of ['{bad','{"quality":"auto","fps":20,"volume":-1,"assist":"no"}'])
    assert.deepEqual(parseSettings(raw),parseSettings(null));
});

test('轨迹缓冲按实例复用，不让上一枚弹的尾迹混入下一枚', () => {
  const pool = new RibbonPool();
  const path = [{x:0,y:0},{x:20,y:15},{x:40,y:18}];
  const first = flightRibbon(path,1,100,pool);
  const q = first[0];
  assert.equal(first.length,3);
  const next = flightRibbon(path,0,0,pool);
  assert.equal(q,next[0]);
  assert.equal(next.length,1);
  assert.equal(next[0]!.x,0);
  assert.deepEqual(flightRibbon([],0,0,pool),[]);
});

test('高延迟时最多预走三步，同向合并，折返分开，下一回合拒绝旧输入', () => {
  const a = createArena('first-seed',1,[hero]);
  const p = a.players[0]!;
  const buffer = new WalkBuffer(a.turn,p);
  assert.ok(buffer.enqueue(a,32,0));
  const first = buffer.take()!;
  assert.equal(first.dx,32);
  for (const dx of [32,32,-32]) assert.ok(buffer.enqueue(a,dx,0));
  assert.equal(buffer.full,true);
  assert.equal(buffer.enqueue(a,32,0),false);
  assert.equal(p.x,126);
  assert.deepEqual([buffer.projected.x,buffer.projected.stamina],[190,176]);
  const second = buffer.take()!, third = buffer.take()!;
  assert.deepEqual([second.dx,third.dx],[64,-32]);
  for(const batch of [first,second,third]) {
    act(a,p.id,{type:'move',dx:batch.dx});
    assert.deepEqual([p.x,p.moved,p.stamina],[batch.after.x,batch.after.moved,batch.after.stamina]);
  }
  act(a,p.id,{type:'skip'});
  assert.equal(buffer.enqueue(a,32,0),false);
});
