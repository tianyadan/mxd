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

test('趴姿独立使用朝前的头部，且不随瞄准侧倾',async()=>{
  const layout=rawLayout as Record<string,number[]>;
  for(const part of ['proneHead','proneEyesOpen','proneHairFront']) assert.ok(layout[part],`缺少正向头部图层 ${part}`);
  const atlas=await loadImage('art-source/wardrobe/medic-modular.webp');
  const look=presetLook('08');
  function render(opts:Partial<Parameters<typeof paintAvatar>[3]>={}){
    const ctx=createCanvas(598,378).getContext('2d');
    const draw=ctx.drawImage.bind(ctx), seen=new Set<string>();
    const parts=new Map(Object.entries(layout).map(([key,box])=>[box.slice(0,4).join(','),key]));
    ctx.drawImage=((im:Parameters<typeof draw>[0],...args:number[])=>{
      const part=parts.get(args.slice(0,4).join(','));
      if(part)seen.add(part);
      return Reflect.apply(draw,null,[im,...args]);
    }) as typeof ctx.drawImage;
    paintAvatar(ctx as unknown as CanvasRenderingContext2D,look,artwork(look,'prone'),
      {x:299,y:378,height:378,pose:'prone',...opts},()=>assert.fail('回退到旧部件'),
      {image:()=>atlas as unknown as HTMLImageElement});
    return {seen,pixels:ctx.getImageData(0,0,598,378).data};
  }
  const normal=render(),aimed=render({aim:1}),blink=render({action:'blink'});
  assert.ok(normal.seen.has('proneHead')&&normal.seen.has('proneEyesOpen'));
  assert.ok(!normal.seen.has('head')&&!normal.seen.has('eyesOpen'));
  assert.deepEqual(aimed.pixels,normal.pixels);
  assert.ok(blink.seen.has('proneEyesClosed')&&!blink.seen.has('proneEyesOpen'));
  const glassesOff=render({medicParts:{glasses:false}});
  assert.ok(!glassesOff.seen.has('proneGlasses'));
  assert.notDeepEqual(glassesOff.pixels,normal.pixels);
});

test('趴姿右视时近眼宽、远眼窄，翻向后透视也跟着翻转',async()=>{
  const atlas=await loadImage('art-source/wardrobe/medic-modular.webp');
  const look=presetLook('08');
  const [,,,,ex,ey,ew,eh]=rawLayout.proneEyesOpen as [number,number,number,number,number,number,number,number];
  function eyes(right:boolean){
    const ctx=createCanvas(598,378).getContext('2d');
    paintAvatar(ctx as unknown as CanvasRenderingContext2D,look,artwork(look,'prone'),
      {x:299,y:378,height:378,pose:'prone',right,medicParts:{glasses:false,hat:false}},()=>assert.fail('回退到旧部件'),
      {image:()=>atlas as unknown as HTMLImageElement});
    const left=Math.floor(right?ex:598-ex-ew),top=Math.floor(ey);
    const region=ctx.getImageData(left,top,Math.ceil(ew)+2,Math.ceil(eh)+2);
    const spans=[new Set<number>(),new Set<number>()] as const;
    for(let y=0;y<region.height;y++)for(let x=0;x<region.width;x++){
      const i=(y*region.width+x)*4,[r=0,g=0,b=0,a=0]=region.data.subarray(i,i+4);
      if(a>200&&g>36&&g>r*1.19&&g>b*1.07)spans[x<region.width/2?0:1].add(x);
    }
    return [spans[0].size,spans[1].size] as const;
  }
  const [near,far]=eyes(true),[mirroredFar,mirroredNear]=eyes(false);
  assert.ok(near>=13&&far>=8,`两眼均需可见：${near}/${far}`);
  assert.ok(far/near<.88,`右向的远眼应更窄：${near}/${far}`);
  assert.ok(Math.abs(near-mirroredNear)<=2&&Math.abs(far-mirroredFar)<=2,`翻转后近远眼应交换：${mirroredFar}/${mirroredNear}`);
});

test('星港医师战斗爬行、蓄力、出手及收势使用独立分件，不再复用同一帧',async()=>{
  const look=presetLook('08');
  const atlas=await loadImage('art-source/wardrobe/medic-modular.webp');
  const layout=rawLayout as Record<string,number[]>;
  const shapes=new Map(Object.entries(layout).map(([k,p])=>[p.slice(0,4).join(','),k]));
  function frame(motion:Partial<Parameters<typeof paintAvatar>[3]>={}){
    const ctx=createCanvas(598,378).getContext('2d');
    const draw=ctx.drawImage.bind(ctx), parts=new Map<string,number[]>();
    ctx.drawImage=((im:Parameters<typeof draw>[0],...args:number[])=>{
      const part=shapes.get(args.slice(0,4).join(','));
      if(part){ const m=ctx.getTransform();parts.set(part,[m.a,m.b,m.c,m.d,m.e,m.f]); }
      return Reflect.apply(draw,null,[im,...args]);
    }) as typeof ctx.drawImage;
    paintAvatar(ctx as unknown as CanvasRenderingContext2D,look,artwork(look,'prone'),
      {x:299,y:378,height:378,pose:'prone',...motion},()=>assert.fail('回退到旧部件'),
      {image:()=>atlas as unknown as HTMLImageElement});
    assert.ok(ctx.getTransform().isIdentity);
    return {parts,pixels:ctx.getImageData(0,0,598,378).data};
  }
  const idle=frame(),stepA=frame({walk:.12}),stepB=frame({walk:.37}),charge=frame({charge:1,aim:.54});
  const release=frame({fire:.77,aim:.54}),recoil=frame({fire:.38,aim:.54}),end=frame({fire:0,aim:.54});
  for(const active of [stepA,stepB,charge,release,recoil]){
    assert.notDeepEqual(active.pixels,idle.pixels);
    assert.equal(active.parts.get('proneEyesOpen')?.[1],0,'保持头部朝向，不要又跟着瞄准歪头');
  }
  assert.notDeepEqual(stepA.pixels,stepB.pixels);
  assert.notDeepEqual(charge.pixels,release.pixels);
  assert.notDeepEqual(recoil.pixels,release.pixels);
  assert.deepEqual(end.pixels,idle.pixels);
  for(const k of ['proneNearArm','proneFarArm','proneNearLeg','proneFarLeg']) {
    assert.ok(stepA.parts.has(k),k+' 必须是独立战斗分件');
    assert.notDeepEqual(stepA.parts.get(k),stepB.parts.get(k));
  }
  assert.ok(release.parts.has('proneReleaseArm'),'出手帧必须使用单独手势');
  const left=frame({fire:.77,aim:.54,right:false});
  assert.equal(left.parts.get('proneReleaseArm')?.[0],-(release.parts.get('proneReleaseArm')?.[0]??0));
  const noCoat=frame({walk:.12,medicParts:{coat:false}});
  assert.ok(!noCoat.parts.has('proneCoat'));
  assert.equal(noCoat.parts.size,stepA.parts.size-1);
});
