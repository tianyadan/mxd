import assert from 'node:assert/strict';
import test from 'node:test';
import {createCanvas} from '@napi-rs/canvas';
import {presetLook} from '../assets/scripts/online/look';
import {medicModelKey,usesMedicModel} from '../web/medic-model';
import {artwork} from '../web/avatar-art';
import {paintAvatar} from '../web/avatar';

test('完整星港医师在三种视角使用独立角色，混搭不冒用专属模型',()=>{
  const look=presetLook('08');
  assert(usesMedicModel(look));
  assert(!usesMedicModel({...look,top:'07'}));
  assert(usesMedicModel({...look,hideHat:true}));
  assert(!usesMedicModel(presetLook('33')));
  for(const pose of ['stand','face','prone'] as const){
    const invoked:string[]=[];
    const c=createCanvas(600,550).getContext('2d') as unknown as CanvasRenderingContext2D;
    const image=createCanvas(1024,1152) as unknown as HTMLCanvasElement;
    paintAvatar(c,look,artwork(look,pose),{x:300,y:550,height:420,pose},()=>assert.fail('不得绘制旧部件'),
      {image:k=>{invoked.push(k);return k===medicModelKey?image:undefined;}});
    assert.deepEqual(invoked,[medicModelKey]);
    assert(c.getTransform().isIdentity);
  }
});
