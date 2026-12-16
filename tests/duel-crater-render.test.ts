import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { createArena, type Fighter } from '../assets/scripts/online/arena';
import { duelMap } from '../assets/scripts/online/duel';
import { getDuelMap } from '../assets/scripts/online/duel-maps';
import type { Crater } from '../assets/scripts/online/duel-shapes';
import { drawDuelMini, miniX } from '../web/battle-map';
import { holidayLights } from '../web/duel-christmas';
import { DuelRenderer } from '../web/duel-render';

const circle:Crater={x:240,y:400,r:50};
const square:Crater={...circle,shape:'square'};
// The point (282,441) is inside the square and outside the circle.
const wide:Crater={...circle,r:90};

test('战场回放切换同尺寸的圆坑、方坑时更新坑角，挪回前一帧能恢复原来的地形',t=>{
  Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
  t.after(()=>{Reflect.deleteProperty(globalThis,'document')});
  const renderer=new DuelRenderer();
  const c=createCanvas(1280,720).getContext('2d');
  const corner=(h:Crater)=>{
    renderer.draw(c as unknown as CanvasRenderingContext2D,{mapId:'01',holes:[h]},
      {naturalWidth:0} as HTMLImageElement,0,0,true);
    return c.getImageData(282,441,1,1).data;
  };
  const sky=corner(wide);
  const rock=corner(circle);
  assert.notDeepEqual(rock,sky);
  assert.deepEqual(corner(square),sky);
  assert.deepEqual(corner(circle),rock);
  renderer.clear();
});

test('小地图按世界坐标切出直角，不会把方坑的角落画成掩体',()=>{
  const p:Fighter={id:'a',name:'甲',hp:150,damage:120,form:0,weapon:'18',outfit:'01',pet:''};
  const a=createArena(duelMap,1,[p,{...p,id:'b'}],2,'easy',true,0);
  const corner=(hole:Crater)=>{
    const c=createCanvas(1648,480).getContext('2d');
    c.scale(8,8);
    drawDuelMini(c as unknown as CanvasRenderingContext2D,a,{mapId:'01',holes:[hole]},'a');
    return c.getImageData(Math.floor(miniX(a.width,282)*8),Math.floor(441*55/540*8),1,1).data;
  };
  const sky=corner(wide);
  assert.notDeepEqual(corner(circle),sky);
  assert.deepEqual(corner(square),sky);
});

test('圣诞树灯落在方坑的角落时同步熄灭',()=>{
  const map=getDuelMap('21'),x=map.width/2;
  const lamp=(h:Crater)=>{
    const c=createCanvas(map.width,540).getContext('2d');
    holidayLights(c as unknown as CanvasRenderingContext2D,map,[h],0);
    return c.getImageData(x,176,1,1).data[3];
  };
  const hole={x:x+23,y:153,r:25};
  assert.ok(lamp(hole));
  assert.equal(lamp({...hole,shape:'square'}),0);
});
