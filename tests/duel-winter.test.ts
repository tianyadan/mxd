import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { getDuelMap } from '../assets/scripts/online/duel-maps';
import type { Crater } from '../assets/scripts/online/duel-shapes';
import { holidayLights } from '../web/duel-christmas';
import { paintPlatforms } from '../web/duel-materials';

const map=getDuelMap('21');

test('圣诞夜实体层绘出树顶与礼盒，拐杖糖内侧和平台间隙保持透明',()=>{
  const c=createCanvas(map.width,540).getContext('2d');
  paintPlatforms(c as unknown as CanvasRenderingContext2D,map);
  const alpha=(x:number,y:number)=>c.getImageData(x,y,1,1).data[3];
  assert.equal(alpha(map.width/2,176),255);
  for(const side of [(x:number)=>x,(x:number)=>map.width-x]) {
    assert.equal(alpha(side(656),411),255);
    assert.equal(alpha(side(472),370),255);
    assert.equal(alpha(side(490),370),0);
    assert.equal(alpha(side(574),411),0);
  }
});

test('圣诞树彩灯随时间闪烁，挖走星星只熄灭对应的灯，挖空整棵树后无残光',()=>{
  const x=map.width/2;
  const c=createCanvas(map.width,540).getContext('2d');
  const lights=(ms:number,holes:Crater[])=>{
    c.clearRect(0,0,map.width,540);
    holidayLights(c as unknown as CanvasRenderingContext2D,map,holes,ms);
    return c.getImageData(x-160,120,320,320).data;
  };
  const first=lights(0,[]);
  assert.ok(c.getImageData(x,176,1,1).data[3]);
  assert.notDeepEqual(lights(650,[]),first);
  assert.ok(lights(650,[{x,y:176,r:45}]).some(Boolean));
  assert.equal(c.getImageData(x,176,1,1).data[3],0);
  assert.equal(lights(650,[{x,y:280,r:160}]).some(Boolean),false);
});
