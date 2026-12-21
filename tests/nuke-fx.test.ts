import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, Path2D } from '@napi-rs/canvas';
import type { Bullet, ShotSkill } from '../assets/scripts/online/arena';
import { BattleView } from '../web/battle';
import { BattleArt } from '../web/battle-art';
import { drawFlightGuide } from '../web/flight-guide';
import { prefs } from '../web/preferences';

function branch(y:number,flightMs=1000,delay=200):Bullet {
  return {path:[{x:100,y},{x:900,y}],damage:0,hit:'',angle:0,delay,flightMs};
}

function battle(t:TestContext) {
  const old=globalThis.Path2D, trails=prefs.trails;
  Object.assign(globalThis,{Path2D});
  t.after(()=>{Object.assign(globalThis,{Path2D:old}); prefs.trails=trails;});
  const ctx=createCanvas(1100,720).getContext('2d') as unknown as CanvasRenderingContext2D;
  const image=():never=>assert.fail('核弹不能请求武器、必杀或宠物贴图');
  const view=Object.assign(Object.create(BattleView.prototype),{
    ctx,artboard:new BattleArt(ctx,image),image,arena:{width:1100},
  });
  const clear=()=>ctx.clearRect(0,0,1100,720);
  const draw=(bullets:Bullet[],ms:number,skill:ShotSkill='basic',reduced=false,guide=false)=>{
    clear();
    const shot={bullets,skill,soul:{nuke:true,guide}};
    const before=structuredClone(shot);
    view.reduced=reduced;
    view.drawShot({player:{weapon:'11',form:2},shot,start:0,impact:1600,end:2300,launched:0,sounded:-1},ms);
    assert.deepEqual(shot,before);
    assert.ok(ctx.getTransform().isIdentity);
    assert.equal(ctx.globalAlpha,1);
  };
  const pixels=(x:number,y:number,w=8,h=8)=>ctx.getImageData(x-w/2,y-h/2,w,h).data;
  const visible=(x:number,y:number,w?:number,h?:number)=>pixels(x,y,w,h).some((v,i)=>i%4===3 && v>40);
  return {ctx,draw,clear,pixels,visible};
}

test('灵魂核弹替换普攻、必杀和宠物弹体，徽记与越顶提示一致，关尾迹或低动态时保留弹头',t=>{
  const {ctx,draw,clear,pixels,visible}=battle(t);
  for(const skill of ['basic','ultimate','pet'] as const) {
    const bullets=[branch(240)];
    draw(bullets,700,skill);
    assert.ok(visible(500,240) && visible(530,240) && visible(400,240));
    const core=pixels(500,240,16,16);
    draw(bullets,700,skill,true,true);
    assert.deepEqual(pixels(500,240,16,16),core);
    assert.equal(visible(400,240),false);
    prefs.trails=false;
    draw(bullets,700,skill);
    assert.equal(visible(400,240),false);
    prefs.trails=true;
    clear();
    drawFlightGuide(ctx,[{x:500,y:-20}],0,'nuke');
    assert.deepEqual(pixels(500,142,16,16),core);
  }
});

test('三叉连发核弹按各自时钟发射，出界不炸，巨坑光圈只在服务器标记的大坑出现',t=>{
  const {draw,visible}=battle(t);
  const bullets=[branch(160,500),branch(420,500),branch(600),branch(320,700,900)];
  bullets[0]!.crater={x:935,y:160,r:158};
  bullets[1]!.offMap=true;
  bullets[2]!.crater={x:920,y:600,r:62};
  draw(bullets,199);
  assert.equal(visible(550,360,1100,720),false);
  draw(bullets,780);
  assert.ok(visible(900,160));
  assert.ok(visible(802,160,70,30));
  assert.equal(visible(900,420),false);
  assert.ok(visible(564,600));
  assert.equal(visible(100,320),false);
  draw(bullets,1280);
  assert.equal(visible(800,600,20,20),false);
  assert.ok(visible(900,600));
  assert.ok(visible(534,320));
});

test('三叉的每个核爆都升起独立的火云，减少动画时保留静态云团，余波按时消失',t=>{
  const {draw,pixels,visible}=battle(t);
  const xs=[180,550,920];
  const bullets=xs.map(x=>({...branch(450),path:[{x,y:120},{x,y:450}],terrainHit:true,crater:{x,y:508,r:158}}));
  const clouds=()=>xs.map(x=>pixels(x,310,100,40));
  draw(bullets,1210);
  const onset=clouds();
  draw(bullets,1490);
  const peaks=clouds();
  for(const [i,cloud] of peaks.entries()) {
    assert.notDeepEqual(cloud,onset[i]);
    // An opaque crown well above the contact, clear of the rim and sparks.
    assert.ok(cloud.filter((v,j)=>j%4===3 && v>190).length>1000);
  }
  draw(bullets,1380,'basic',true);
  const fixed=clouds();
  for(const x of xs) assert.ok(visible(x,310,40,30));
  draw(bullets,1490,'basic',true);
  assert.deepEqual(clouds(),fixed);
  draw(bullets,1900);
  assert.equal(visible(550,360,1100,720),false);
});

test('三叉中仍在飞行的弹头绘在核爆前方，即使慢弹在回放数组中排在前面',t=>{
  const {draw,pixels}=battle(t);
  const slow=branch(340,1400);
  const fast={...branch(450,450),path:[{x:500,y:50},{x:500,y:450}],crater:{x:500,y:508,r:158}};
  draw([slow,{...fast,offMap:true}],900);
  const seal=pixels(500,340,10,10);
  draw([slow,fast],900);
  assert.deepEqual(pixels(500,340,10,10),seal);
});
