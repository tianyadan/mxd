import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { createCanvas, Path2D } from '@napi-rs/canvas';
import type { Bullet } from '../assets/scripts/online/arena';
import { BattleArt } from '../web/battle-art';
import { prefs } from '../web/preferences';
import { impactMs } from '../web/projectile';

const ids=Array.from({length:10},(_,i)=>String(i+1).padStart(2,'0'));
const flight=800;
function branch(y:number,delay=0):Bullet {
  return {delay,angle:45,hit:'',damage:0,path:Array.from({length:81},(_,i)=>({x:55+i*7,y}))};
}

function scene(t:TestContext) {
  const original=globalThis.Path2D,trails=prefs.trails;
  Object.assign(globalThis,{Path2D});
  t.after(()=>{Object.assign(globalThis,{Path2D:original});prefs.trails=trails});
  const c=createCanvas(770,300).getContext('2d') as unknown as CanvasRenderingContext2D;
  const requested:string[]=[];
  const art=new BattleArt(c,id=>{
    requested.push(id);
    return {naturalWidth:0} as HTMLImageElement;
  });
  function draw(id:string,ms:number,bullets:Bullet[],reduced=false,basic=false){
    c.clearRect(0,0,c.canvas.width,c.canvas.height);
    requested.length=0;
    // An administrator can assign this skin to a different weapon.
    art.volley({weapon:'16',effect:id,form:2},bullets,ms,flight,reduced,basic?'basic':'ultimate');
    assert.ok(c.getTransform().isIdentity);
    assert.equal(c.globalAlpha,1);
  }
  function visible(x:number,y:number,r=8){
    return c.getImageData(x-r,y-r,2*r,2*r).data.some((v,i)=>i%4===3&&v>25);
  }
  function signature(x:number,y:number,r:number) {
    return createHash('sha256').update(c.getImageData(x-r,y-r,2*r,2*r).data).digest('hex');
  }
  return {draw,signature,visible,requested};
}

test('前十款必杀在发射、弹体、尾迹与命中阶段都有专属造型，素材未就绪时保留手绘演出',t=>{
  const {draw,signature,visible,requested}=scene(t);
  const stages=[[147,55,52],[400,335,48],[400,232,41],[flight+275,615,114]] as const;
  const bullets=[branch(150)];
  for(const [ms,x,r] of stages){
    const shapes=new Set<string>();
    for(const id of ids){
      draw(id,ms,bullets);
      assert.ok(visible(x,150,r),id+' at '+ms);
      if(ms<flight)assert.deepEqual(requested,['vfx/'+id+'-03']);
      const special=signature(x,150,r);
      shapes.add(special);
      draw(id,ms,bullets,false,true);
      assert.notEqual(signature(x,150,r),special,id+' at '+ms);
    }
    assert.equal(shapes.size,ids.length);
  }
});

test('三叉按实际分支和波次收尾，出界无爆炸，低动态效果固定，关闭尾迹只保留弹体',t=>{
  const {draw,signature,visible,requested}=scene(t);
  const bullets=[0,1100].flatMap(delay=>[44,150,256].map(y=>branch(y,delay)));
  const previous=structuredClone(bullets);
  for(const id of ids){
    prefs.trails=false;
    draw(id,400,bullets);
    assert.equal(requested.length,3);
    for(const y of [44,150,256]){
      assert.ok(visible(335,y));assert.ok(!visible(232,y,30));
    }
    draw(id,1099,bullets);
    assert.equal(requested.length,0);
    draw(id,1100,bullets);
    assert.equal(requested.length,3);
    assert.ok(visible(55,150));assert.ok(!visible(615,150,130));
    draw(id,flight+1,[{...bullets[1]!,offMap:true}]);
    assert.ok(!visible(615,150,130));
    draw(id,1100+flight+impactMs,bullets);
    assert.ok(!visible(615,150,130));
    prefs.trails=true;
    draw(id,400,bullets,true);
    assert.ok(!visible(232,150,30));
    draw(id,flight+180,[bullets[1]!],true);
    const still=signature(615,150,130);
    draw(id,flight+360,[bullets[1]!],true);
    assert.equal(signature(615,150,130),still);
  }
  assert.deepEqual(bullets,previous);
});
