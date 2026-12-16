import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import type { Arena } from '../assets/scripts/online/arena';
import { BattleMap, miniX } from '../web/battle-map';
import { drawFlightGuide } from '../web/flight-guide';

function layer(width:number,height:number) {
  const c=createCanvas(width,height).getContext('2d') as unknown as CanvasRenderingContext2D;
  const visible=(x=0,y=0,w=width,h=height)=>c.getImageData(x,y,w,h).data.some(v=>v!==0);
  return {c,visible};
}

test('越顶时提示随镜头平移，视野侧边外、已回到屏内和空回放不显示提示',()=>{
  const {c,visible}=layer(1280,280);
  const icon={naturalWidth:0} as HTMLImageElement;
  drawFlightGuide(c,[{x:600,y:0},{x:400,y:-10},{x:1800,y:-200}],500,icon);
  drawFlightGuide(c,[],500,icon);
  assert.equal(visible(),false);
  const positions=Object.freeze([{x:1040,y:-252},{x:730,y:-15},{x:1045,y:-900}]);
  drawFlightGuide(c,positions,400,icon);
  assert.ok(visible(330,120,3,28));
  assert.ok(visible(640,120,3,28));
  assert.equal(visible(1000,0,150,270),false);
  c.clearRect(0,0,1280,280);
  drawFlightGuide(c,positions,600,icon);
  assert.equal(visible(600,0,100,270),false);
  assert.ok(visible(440,120,3,28));
});

test('越顶分叉靠近画布边缘时，按图标实际占位合并',()=>{
  const {c,visible}=layer(1280,280);
  const icon={naturalWidth:0} as HTMLImageElement;
  drawFlightGuide(c,[{x:0,y:-100},{x:54,y:-100},{x:1226,y:-10},{x:1280,y:-10}],0,icon);
  assert.ok(visible(26,215,2,15));
  assert.ok(visible(1252,195,2,15));
  assert.equal(visible(60,140,1160,110),false);
});

test('飞行点按全图坐标叠加，刷新时清除旧位置，跳过或切换后不残留',()=>{
  for(const terrain of [undefined,{mapId:'14',holes:[]}]) {
    const a={width:2560,terrain} as Arena;
    const {c,visible}=layer(206,60);
    const map=Object.assign(Object.create(BattleMap.prototype),{
      flightLayer:c,track:{style:{setProperty(){}},classList:{toggle(){}}},
    }) as BattleMap;
    const x=1920, px=Math.floor(miniX(a.width,x));
    map.flights(a,[{x,y:-55},{x:1280,y:450}]);
    assert.ok(visible(px,3,2,4));
    assert.ok(visible(103,terrain?46:40,2,2));
    map.flights(a,[{x,y:250}]);
    assert.equal(visible(px,3,2,4),false);
    assert.equal(visible(103,36,2,15),false);
    assert.ok(visible(px,22,2,6));
    map.flights(a,[]);
    assert.equal(visible(),false);
    map.flights(a,[{x,y:-150}]);
    map.prepare('',0,540);
    assert.equal(visible(),false);
  }
});
