import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import type { Bullet } from '../assets/scripts/online/arena';
import { BattleArt } from '../web/battle-art';
import { prefs } from '../web/preferences';
import { impactMs } from '../web/projectile';

// The final segment stops at a constant position to isolate the closing flare
// from translation. A missing texture must still leave a visible brush.
const flight=900;
const bullet:Bullet={damage:0,hit:'',delay:0,angle:0,path:[
  {x:20,y:220},{x:490,y:220},{x:490,y:220},
]};
function scene() {
  const c=createCanvas(800,440).getContext('2d') as unknown as CanvasRenderingContext2D;
  const art=new BattleArt(c,()=>({naturalWidth:0} as HTMLImageElement));
  const frame=(age:number,b:Bullet=bullet,reduced=false)=>{
    c.clearRect(0,0,800,440);
    art.volley({weapon:'17',form:6},[b],age,flight,reduced,'ultimate');
    assert.ok(c.getTransform().isIdentity);
    assert.equal(c.globalCompositeOperation,'source-over');
    assert.equal(c.globalAlpha,1);
    return c.getImageData(0,0,800,440).data;
  };
  return {c,frame};
}

test('星河飞帚只在真实落点前聚光，出界不预闪，低动态保持静帧',()=>{
  const {frame}=scene();
  const missed:Bullet={...bullet,offMap:true};
  assert.deepEqual(frame(560),frame(560,missed));
  assert.notDeepEqual(frame(865),frame(865,missed));
  assert.deepEqual(frame(865,bullet,true),frame(560,bullet,true));
  assert.ok(!frame(flight,missed).some(Boolean));
});

test('星河飞帚触地后短暂收束彗尾，关尾迹和低动态不残留，星尘按时消散',t=>{
  const {trails}=prefs;
  t.after(()=>{prefs.trails=trails;});
  const {c,frame}=scene();
  const tail=()=>c.getImageData(286,189,24,62).data.some(Boolean);
  prefs.trails=true;
  frame(flight+14);
  assert.ok(tail());
  prefs.trails=false;
  frame(flight+14);
  assert.ok(!tail());
  prefs.trails=true;
  frame(flight+14,bullet,true);
  assert.ok(!tail());
  // At peak size the shockwave can reach the test strip. Both renders
  // should now be identical because the ribbon has finished collapsing.
  const burst=frame(flight+200);
  prefs.trails=false;
  assert.deepEqual(burst,frame(flight+200));
  prefs.trails=true;
  assert.notDeepEqual(burst,frame(flight+400));
  assert.deepEqual(burst,frame(flight+200));
  assert.ok(!frame(flight+impactMs).some(Boolean));
});
