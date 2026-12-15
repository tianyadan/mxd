import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advance, farmRoute, fieldPoint, keyboardStep, plotAt, plotCenter, walkPoint, type Foot } from '../web/farm-layout';

const start={x:270,y:392};
const distance=(a:Foot,b:Foot)=>Math.hypot(a.x-b.x,a.y-b.y);

function checkPath(from:Foot,route:Foot[]) {
  for(const to of route) {
    const samples=Math.max(1,Math.ceil(distance(from,to)/2));
    for(let i=0;i<=samples;i++) {
      const x=from.x+(to.x-from.x)*i/samples,y=from.y+(to.y-from.y)*i/samples;
      assert.ok(distance(fieldPoint(x,y),{x,y})<1e-6,'步伐必须在河岸和围栏之内');
      assert.ok(Math.abs(x-704)*.52+Math.abs(y-448)>=208+28-1e-6,'脚步必须与田埂保留间距');
      assert.equal(plotAt(x,y),-1);
    }
    from=to;
  }
}

test('16 格土地及边界可以直接点选，点击地块不会触发移动',()=>{
  for(let i=0;i<16;i++) {
    const {x,y}=plotCenter(i);
    assert.equal(plotAt(x,y),i);
    assert.equal(plotAt(x+42,y-27),i);
    assert.deepEqual(farmRoute(start,x,y),[]);
  }
  assert.equal(plotAt(704,240),0);
  assert.equal(plotAt(1104,448),3);
  assert.equal(plotAt(304,448),12);
  assert.equal(plotAt(704,656),15);
  assert.equal(plotAt(704,657),-1);
  assert.equal(plotAt(1105,448),-1);
});

test('草地可直达，隔着田地走近侧，绕开河岸与田埂拐角',()=>{
  assert.deepEqual(farmRoute(start,570,215),[{x:570,y:215}]);
  assert.deepEqual(farmRoute({x:280,y:330},1120,330),[{x:704,y:212},{x:1120,y:330}]);
  assert.deepEqual(farmRoute({x:280,y:570},1120,570),[{x:704,y:684},{x:1120,y:570}]);
  const goals=[start,{x:104,y:510},{x:234,y:302},{x:1180,y:500},{x:1300,y:620},
    {x:704,y:200},{x:704,y:710},{x:248,y:450},{x:950,y:582},{x:246,y:510}];
  for(const from of goals) for(const to of goals) {
    const route=farmRoute(from,to.x,to.y);
    assert.deepEqual(route.at(-1),to);
    checkPath(from,route);
  }
});

test('行走中重新点选从当前位置改道，目的地太靠近田埂时停在草地',()=>{
  const first=farmRoute(start,1190,560)[0]!;
  const mid=advance(start,first,40);
  assert.ok(Math.abs(distance(start,mid)-40)<1e-6);
  const route=farmRoute(mid,703,657);
  assert.deepEqual(route.at(-1),walkPoint(703,657));
  checkPath(mid,route);
  assert.deepEqual(advance(mid,start,42),start);
});

test('长按移动沿田埂滑行，斜向移动和跨过尖角时都不能穿模或超速',()=>{
  for(const [dx,dy] of [[1,0],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]] as const) {
    let from={x:280,y:330};
    for(let i=0;i<240;i++) {
      const next=keyboardStep(from,dx,dy,4);
      assert.ok(distance(from,next)<=4+1e-6);
      checkPath(from,[next]);
      from=next;
    }
    if(dx===1 && dy===0) assert.ok(from.x>704);
  }
  const nearTip={x:702,y:213};
  const next=keyboardStep(nearTip,1,0,6);
  assert.deepEqual(next,{x:704,y:212});
  checkPath(nearTip,[next]);
});
