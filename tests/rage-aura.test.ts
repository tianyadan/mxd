import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { drawRage } from '../web/rage-aura';
import { tile } from '../web/skill-art';

function frame(time:number,dir:number,charge:number,onlyFront=false) {
  const ctx=createCanvas(200,170).getContext('2d') as unknown as CanvasRenderingContext2D;
  ctx.translate(100,138);
  if(!onlyFront) drawRage(ctx,time,dir,charge,false);
  drawRage(ctx,time,dir,charge,true);
  const {a,d,e,f}=ctx.getTransform();
  assert.deepEqual([a,d,e,f,ctx.globalAlpha],[1,1,100,138,1]);
  const {data}=ctx.getImageData(0,0,200,170);
  let count=0;
  for(let y=0;y<170;y++) for(let x=0;x<200;x++){
    if(data[(200*y+x)*4+3]!<10) continue;
    count++;
    assert.ok(Math.abs(x-100)<=72 && y>=138-94 && y<=138+16,'怒焰不应延伸到角色框之外');
    if(onlyFront) assert.ok(y>138-20 || Math.abs(x-100)>29,'前景星火不能遮脸');
  }
  assert.ok(count>(onlyFront?180:5000));
  return data;
}

test('激怒跟随趴姿锚点，左右朝向及蓄力时贴身，前景避开面部',()=>{
  for(const dir of [-1,1]) {
    const ready=frame(0,dir,0), moving=frame(290,dir,0);
    assert.notDeepEqual(ready,moving);
    assert.notDeepEqual(moving,frame(290,dir,1));
    frame(290,dir,1,true);
  }
});

test('激怒在已使用道具栏有独立图标，增幅数值不改变它',()=>{
  const icon=tile('ultimate');
  assert.match(icon,/class="cast-icon"/);
  assert.equal(icon,tile('ultimate',50));
  for(const other of ['boost','plus1','plus2','fork','fly','hide'] as const) assert.notEqual(icon,tile(other));
});
