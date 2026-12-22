import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createArena, type Point } from '../assets/scripts/online/arena';
import { aim, planeRoute, previewWalk, trajectory } from '../assets/scripts/online/arena-aim';
import { getDuelMap } from '../assets/scripts/online/duel-maps';
import { abyss, DuelSurface, duelSurface, standingY } from '../assets/scripts/online/duel-physics';
import { polygon, type Terrain } from '../assets/scripts/online/duel-shapes';
import { fighter, newProfile } from '../assets/scripts/online/progression';
import { WalkBuffer } from '../web/walk';

function rect(x:number,y:number,w:number,h:number) {
  return polygon([[x,y],[x+w,y],[x+w,y+h],[x,y+h]]);
}
function near(actual:number,expected:number) {
  assert.ok(Math.abs(actual-expected)<1e-6,actual+' ≠ '+expected);
}
function stage(mapId:string) {
  const arena=createArena('first-seed',1,[fighter(newProfile('星','male'),'a')]);
  const map=getDuelMap(mapId);
  const terrain:Terrain={mapId,holes:[]};
  const player=arena.players[0]!;
  Object.assign(player,map.spawns[0],{weapon:'16',stamina:300});
  Object.assign(arena,{terrain,width:map.width,targets:[],wind:0});
  return {arena,terrain,map,player};
}

test('高速弹连续检测薄壁两侧、擦边和切口尖角，接触点包含弹体半径',()=>{
  const surface=new DuelSurface([rect(100,20,2,60)],[{x:100,y:50,r:15}]);
  const sweep=(y:number)=>surface.sweep({x:0,y},{x:256,y},6);
  near(sweep(24)*256,94);
  near(surface.sweep({x:256,y:30},{x:0,y:30},6)*256,256-108);
  near(sweep(16)*256,100-Math.sqrt(36-16));
  near(sweep(40)*256,100-Math.sqrt(36-25));
  assert.equal(sweep(50),Infinity);
  assert.equal(sweep(13),Infinity);
});

test('圆坑内壁、交叠坑肩和多层落脚面均按剩余实体判定',()=>{
  const bridge=rect(0,40,200,60),lower=rect(0,130,200,12);
  const pit={x:80,y:40,r:20};
  const upper=new DuelSurface([bridge,lower],[pit]);
  assert.equal(upper.floor(80,40),60);
  near(upper.sweep({x:80,y:0},{x:80,y:200},6)*200,54);
  const open=new DuelSurface([bridge,lower],[pit,{x:80,y:77,r:25}]);
  assert.equal(open.floor(80,40),130);
  near(open.sweep({x:80,y:0},{x:80,y:200},6)*200,124);
  assert.equal(open.floor(80,150),undefined);
  const seam=new DuelSurface([rect(0,0,200,120)],[{x:60,y:60,r:25},{x:80,y:60,r:25}]);
  near(seam.sweep({x:70,y:60},{x:70,y:100},4)*40,Math.sqrt(25**2-10**2)-4);
  assert.equal(new DuelSurface([bridge,lower],[]).fits(80,130),false);
});

test('风车叶片可阻挡低射，切掉命中部分后沿同轨道继续飞行，穿底无爆点',()=>{
  const {arena,terrain,player}=stage('02');
  const shot=trajectory(arena,15,42);
  assert.equal(shot.terrainHit,true);
  const from=shot.path[0]!,tip=shot.path.at(-1)!;
  assert.equal(from.y,player.y!-42);
  assert.ok(tip.x>570 && tip.x<760);
  const before=duelSurface(terrain);
  terrain.holes.push({...tip,r:62});
  assert.notEqual(duelSurface(terrain),before);
  const next=trajectory(arena,15,42);
  assert.ok(next.path.at(-1)!.x>tip.x+50);
  terrain.holes=[{x:player.x+26,y:player.y!+40,r:112}];
  const lost=trajectory(arena,45,0);
  assert.ok(lost.offMap && !lost.terrainHit);
  assert.ok(lost.path.at(-1)!.y>=abyss);
});

test('坡道移动预测与合并步数一致，不能一步穿越深坑或越过实心高墙',()=>{
  const {arena,terrain,player}=stage('04');
  player.x=360;
  const buffer=new WalkBuffer(arena.turn,player);
  for(let i=0;i<3;i++) assert.ok(buffer.enqueue(arena,32,0));
  const batch=buffer.take()!;
  const step=previewWalk(arena,player,batch.dx);
  assert.equal(step.y,batch.after.y);
  assert.equal(step.y,standingY(terrain,step.x,0));
  assert.ok(step.y!<player.y!);
  assert.equal(batch.after.stamina,player.stamina-step.cost);
  assert.ok(previewWalk(arena,player,480).x<600);
  terrain.holes=[{x:470,y:392,r:135}];
  assert.equal(previewWalk(arena,{...player,x:200},500).x,335);
});

test('纸飞机在真实高度落地，遇障碍和无支撑深渊不能凭空停在默认地面',()=>{
  const {arena,terrain,player}=stage('02');
  const route=planeRoute(arena,25,0,1);
  assert.equal(route.hit,'ground');
  const end=route.landing!;
  assert.equal(end.y,player.y);
  assert.equal(end.y,standingY(terrain,end.x,0));
  const failed=planeRoute(arena,25,43,1);
  assert.equal(failed.hit,'');
  assert.equal(failed.reason,'撞到障碍');
  const gap=planeRoute(arena,25,24,1);
  assert.equal(gap.hit,'');
  assert.ok(gap.path.at(-1)!.y>=abyss);
});

test('高低台互射从实际手部高度发射且瞄准与命中使用相同碰撞体',()=>{
  const {arena,map,player}=stage('04');
  for(const [origin,enemy] of [[map.spawns[0],map.spawns[3]],[map.spawns[3],map.spawns[0]]] as [Point,Point][]) {
    Object.assign(player,origin);
    arena.targets=[{id:'rival',kind:'enemy',name:'月',radius:36,hp:100,maxHp:100,burn:0,lit:false,
      x:enemy.x,y:enemy.y-47,footY:enemy.y}];
    const solution=aim(arena,'rival')!;
    const flight=trajectory(arena,solution.angle,solution.power,solution.direction);
    assert.equal(flight.path[0]!.y,origin.y-42);
    assert.equal(flight.hit,'rival');
    assert.equal(flight.terrainHit,undefined);
  }
});

test('竞技场低射和高抛都飞进趴姿角色再爆炸，头顶掠过不触发直击',()=>{
  const {arena,player}=stage('02');
  delete arena.terrain;
  arena.duel={};
  arena.active=player.id;
  player.x=150;
  player.y=510;
  arena.width=3000;
  for(const angle of [15,48,78]) {
    const path=trajectory(arena,angle,40).path;
    const point=path.find((p,i)=>i>0 && p.y>=470 && p.y>path[i-1]!.y)!;
    const target={...player,kind:'enemy' as const,id:'rival',x:point.x,footY:510,y:473,radius:24,lit:false,burn:0};
    arena.targets=[target];
    const shot=trajectory(arena,angle,40);
    assert.equal(shot.hit,target.id);
    const end=shot.path.at(-1)!;
    assert.ok(Math.hypot(end.x-target.x,end.y-473)<=25,JSON.stringify(end));
    arena.targets=[];
  }
  const start=trajectory(arena,15,40).path[0]!;
  arena.targets=[{...player,kind:'enemy',id:'rival',x:start.x+5,footY:start.y+95,y:start.y+58,radius:24,lit:false,burn:0}];
  assert.equal(trajectory(arena,15,40).hit,'');
});
