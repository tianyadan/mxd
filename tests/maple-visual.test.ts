import test from 'node:test';
import assert from 'node:assert/strict';
import { mapleLook, mapleMotion, mapleKey, paintMaple, mapleHeldPoint } from '../web/maple-visual';

const look={top:'37',bottom:'37',shoes:'37',dress:'',coat:'',frontHair:'37'};
test('Maple is a whole visual; outfit preview, lobby and battle use separate assets',()=>{
  assert.ok(mapleLook(look));
  assert.equal(mapleLook({...look,bottom:'11'}),false);
  const restyled={...look,frontHair:'01'};
  assert.ok(mapleLook(restyled));
  for(const action of [undefined,'idle','victory','blink']) assert.equal(mapleKey('stand',action),'maple-lobby');
  assert.equal(mapleKey('stand','wave'),'maple-stand');
  assert.equal(mapleKey('stand','maple-letter'),'maple-lobby');
  assert.equal(mapleKey('prone','maple-letter'),'maple-prone');
});
test('four redrawn crawl frames reach, transfer, extend and tuck, using shared move progress',()=>{
  assert.deepEqual([undefined,0,.2,.4,.6,.8,1].map(x=>mapleMotion(x,undefined)),[0,0,1,2,3,4,0]);
});
test('painted toss leads the existing release boundary; the pose resets promptly',()=>{
  assert.deepEqual([-211,-210,-130,-90,-1,0,54,80,189,190].map(t=>mapleMotion(.4,t)),[2,5,5,6,6,7,7,8,8,2]);
  assert.equal(mapleMotion(undefined,190),0);
});
test('held prop joins the unmodified launch point at release',()=>{
  const p={x:22,y:-25};
  assert.deepEqual(mapleHeldPoint(0,p,.2),p);
  assert.notDeepEqual(mapleHeldPoint(-150,p,.2),p);
  const almost=mapleHeldPoint(-.01,p,.2);
  assert.ok(Math.hypot(almost.x-p.x,almost.y-p.y)<.01);
});
test('both facings sample the same single painted cast frame, no procedural arm overlay',()=>{
  for (const right of [true,false]){
    const draws:unknown[][]=[],flips:number[][]=[];
    const c={save(){},restore(){},translate(){},scale(...x:number[]){flips.push(x)},drawImage(...x:unknown[]){draws.push(x)}}, img={};
    assert.equal(paintMaple(c as never,img as never,{x:0,y:0,height:378,pose:'prone',right,cast:{t:0}}),true);
    assert.deepEqual(flips,[[right?1:-1,1]]);
    assert.equal(draws.length,1);
    assert.deepEqual(draws[0]?.slice(1,5),[598,756,598,378]);
    assert.equal(paintMaple(c as never,undefined,{x:0,y:0,height:378,pose:'prone'}),false);
  }
});
