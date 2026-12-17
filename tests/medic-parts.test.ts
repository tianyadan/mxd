import assert from 'node:assert/strict';
import test from 'node:test';
import { createCanvas } from '@napi-rs/canvas';
import { presetLook } from '../assets/scripts/online/look';
import * as model from '../web/medic-model';

test('摘帽不会换回旧身体；独立眼镜、罩衣和表情有分别的挂件', () => {
  const look=presetLook('08');
  assert.ok(model.usesMedicModel({...look,hideHat:true}));
  const normal:string[]=model.medicDrawList({});
  for (const key of ['hairBack','hairFront','head','brows','eyesOpen','mouth','glasses','hat','coat','shirt','sleeveL','sleeveR','handL','handR','pantsL','pantsR','shoeL','shoeR'])
    assert.ok(normal.includes(key),key);
  for (const key of ['glasses','hat','coat','hairFront','hairBack'] as const)
    assert.deepEqual(model.medicDrawList({[key]:false}),normal.filter(x=>x!==key));
  assert.deepEqual(model.medicDrawList({expression:'blink'}),normal.map(k=>k==='eyesOpen'?'eyesClosed':k));
  assert.deepEqual(model.medicDrawList({expression:'smile'}),normal.map(k=>k==='mouth'?'mouthSmile':k));
});

test('实图换眼镜、表情、外套只改对应范围，隐藏帽子不改变角色身高与挂点',async () => {
  const { createCanvas,loadImage }=await import('@napi-rs/canvas');
  const { artwork }=await import('../web/avatar-art');
  const { paintAvatar }=await import('../web/avatar');
  const atlas=await loadImage('art-source/wardrobe/medic-modular.webp');
  const look=presetLook('08');
  const render=(parts:model.MedicParts={},hideHat=false)=>{
    const target={...look,hideHat};
    const c=createCanvas(494,476).getContext('2d');
    const fetched:string[]=[];
    paintAvatar(c as unknown as CanvasRenderingContext2D,target,artwork(target,'stand'),
      {x:215,y:467,height:455,medicParts:parts},()=>assert.fail('切换部件时不得回退到旧角色'),
      {image:key=>{fetched.push(key);return atlas as unknown as HTMLImageElement;}});
    assert.deepEqual(fetched,[model.medicModelKey]);
    assert(c.getTransform().isIdentity);
    return c.getImageData(0,0,494,476).data;
  };
  const complete=render();
  const diff=(actual:Uint8ClampedArray,rect:number[])=>{
    let count=0;
    for(let y=0;y<476;y++) for(let x=0;x<494;x++){
      const i=(y*494+x)*4;
      if([0,1,2,3].some(k=>actual[i+k]!==complete[i+k])){
        count++;
        assert.ok(x>=rect[0]!&&y>=rect[1]!&&x<=rect[2]!&&y<=rect[3]!,`unexpected pixel ${x},${y}`);
      }
    }
    assert(count>40,`not visibly different: ${count}`);
  };
  diff(render({glasses:false}),[134,240,267,268]);
  diff(render({expression:'blink'}),[138,223,277,261]);
  diff(render({expression:'smile'}),[185,270,219,286]);
  const withoutCoat=render({coat:false});
  diff(withoutCoat,[108,298,196,428]);
  assert.equal(withoutCoat[(328*494+174)*4+3],255,'衬衣与抬起的手臂依旧存在');
  diff(render({},true),[191,31,316,182]);
});
