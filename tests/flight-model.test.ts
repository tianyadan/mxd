import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createArena, trajectory, type Fighter, type Flight } from '../assets/scripts/online/arena';
import { screenWidth } from '../assets/scripts/online/arena-aim';
import { duelMap } from '../assets/scripts/online/duel';
import { standingY } from '../assets/scripts/online/duel-physics';
import { flightStride } from '../assets/scripts/online/flight-clock';
import { FIXED_STEP, GRAVITY } from '../assets/scripts/terrain/Trajectory';

const hero:Fighter={id:'a',name:'小星',weapon:'16',pet:'',outfit:'01',form:0,hp:160,damage:130};
const sample=FIXED_STEP*flightStride;
function close(actual:number,expected:number) {
  assert.ok(Math.abs(actual-expected)<1e-6,actual+' ≠ '+expected);
}

// Recover the velocity at release from the first three simulation samples
// independently of the calibration curve, including under acceleration.
function launch({path}:Flight) {
  const origin=path[0]!, one=path[1]!, two=path[2]!;
  const vx=(4*one.x-3*origin.x-two.x)/(2*sample);
  const vy=(4*one.y-3*origin.y-two.y)/(2*sample);
  return {vx,vy,speed:Math.hypot(vx,vy)};
}

test('0 到 100 力逐格提高出手速度，同一力度不受角度、风向与朝向影响',()=>{
  const a=createArena('first-seed',1,[hero]);
  a.targets=[];
  a.width=screenWidth*8;
  a.players[0]!.x=a.width/2;
  let previous=-1;
  for(let power=0;power<=100;power++) {
    a.wind=0;
    const {speed}=launch(trajectory(a,30,power));
    assert.ok(speed>previous);
    if(!power) close(speed,0);
    if(power===95) close(speed,1510);
    previous=speed;
    for(const angle of [15,30,48,60,75,80,83]) for(const wind of [-20,0,20]) {
      a.wind=wind;
      for(const direction of [-1,1] as const) {
        const {vx,vy}=launch(trajectory(a,angle,power,direction));
        close(vx,direction*speed*Math.cos(angle*Math.PI/180));
        close(vy,-speed*Math.sin(angle*Math.PI/180));
      }
    }
  }
});

test('高抛按世界坐标连续越过屏顶并回落，碰撞时长精确到末步内的交点',()=>{
  const pve=createArena('first-seed',1,[hero]);
  const pvp=createArena(duelMap,1,[hero,{...hero,id:'b'}],2,'easy',true,13);
  for(const a of [pve,pvp]) {
    a.wind=0;
    const f=trajectory(a,80,95);
    assert.ok(!f.offMap && f.simMs && f.simMs>4500);
    const {path}=f;
    const {vx,vy}=launch(f);
    const start=path[0]!,end=path.at(-1)!;
    const time=f.simMs/1000;
    assert.ok(Math.min(...path.map(p=>p.y))<-1000);
    assert.ok(end.x>screenWidth && end.y>0);
    assert.ok(time>(path.length-2)*sample && time<=(path.length-1)*sample);
    close(end.x,start.x+vx*time);
    // Interior points are on the parabola. The last sample is obtained by
    // a sweep over the final tick, so its chord has a small bounded error.
    for(let i=1;i<path.length-1;i++) {
      const t=i*sample;
      close(path[i]!.y,start.y+vy*t+GRAVITY*t*t/2);
    }
    assert.ok(Math.abs(end.y-(start.y+vy*time+GRAVITY*time*time/2))<=GRAVITY*FIXED_STEP**2/8+1e-6);
  }
});

test('穿出整图边界的高抛不会回场，贴墙发射在手边就结束',()=>{
  const a=createArena('first-seed',1,[hero]);
  a.wind=0;
  const exit=trajectory(a,75,95);
  assert.ok(exit.offMap && exit.path.at(-1)!.x>a.width);
  assert.ok(exit.path.at(-1)!.y<0 && exit.simMs && exit.simMs>0);
  const duel=createArena(duelMap,1,[hero,{...hero,id:'b'}],2,'easy',true,1);
  const p=duel.players[0]!;
  p.x=647;
  p.y=standingY(duel.terrain!,p.x,0);
  const collision=trajectory(duel,30,63);
  assert.equal(collision.simMs,0);
  assert.equal(collision.terrainHit,true);
  assert.ok(collision.path.at(-1)!.x<p.x+26);
});
