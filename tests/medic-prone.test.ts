import test from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas,loadImage } from '@napi-rs/canvas';
import { presetLook } from '../assets/scripts/online/look';
import { artwork } from '../web/avatar-art';
import { paintAvatar } from '../web/avatar';
import rawLayout from '../web/medic-layout.json';

test('星港医师趴姿使用另画的腿、躯干、前臂和外套，而非旋转站姿',async()=>{
  const layout=rawLayout as Record<string,number[]>;
  const body=['proneLegs','proneTorso','proneForearms','proneCoat'];
  for (const key of body) assert.ok(layout[key],`缺少专用趴姿分件 ${key}`);
  const atlas=await loadImage('art-source/wardrobe/medic-modular.webp');
  const look=presetLook('08');
  function render(coat:boolean,pose:'prone'|'stand'='prone',right=true){
    const ctx=createCanvas(598,546).getContext('2d'), draw=ctx.drawImage.bind(ctx);
    const observed:string[]=[];
    const shapes=new Map(Object.entries(layout).map(([key,box])=>[box.slice(0,4).join(','),key]));
    ctx.drawImage=((im:Parameters<typeof draw>[0],...args:number[])=>{
      const key=shapes.get(args.slice(0,4).join(','));
      if(key)observed.push(key);
      return Reflect.apply(draw,null,[im,...args]);
    }) as typeof ctx.drawImage;
    paintAvatar(ctx as unknown as CanvasRenderingContext2D,look,artwork(look,pose),
      {x:299,y:pose==='prone'?378:546,height:pose==='prone'?378:546,pose,right,medicParts:{coat}},()=>assert.fail('回退到旧部件'),
      {image:()=>atlas as unknown as HTMLImageElement});
    assert.ok(ctx.getTransform().isIdentity);
    return {observed,image:ctx.getImageData(0,0,598,378).data};
  }
  const a=render(true),b=render(false),stand=render(true,'stand'),mirrored=render(true,'prone',false);
  assert.ok(body.every(k=>a.observed.includes(k)));
  assert.ok(!a.observed.some(k=>['pantsL','pantsR','shirt','sleeveL','sleeveR','coat'].includes(k)));
  assert.deepEqual(b.observed,a.observed.filter(k=>k!=='proneCoat'));
  assert.notDeepEqual(a.image,b.image);
  assert.ok(!stand.observed.some(k=>k.startsWith('prone')));
  assert.deepEqual(mirrored.observed,a.observed);
  assert.notDeepEqual(mirrored.image,a.image);
});
