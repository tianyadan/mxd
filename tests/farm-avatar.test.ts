import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { genderForSet, presetLook, starterLook } from '../assets/scripts/online/look';
import { outfits } from '../assets/scripts/online/progression-data';
import { avatarHtml, paintAvatar } from '../web/avatar';
import { artwork } from '../web/avatar-art';
import { farmStep } from '../web/avatar-overalls';
import { farmAvatar } from '../web/farm-avatar';
import { farmStride } from '../web/farm-layout';
import { fitting } from '../web/wardrobe-art';

test('农场只替换服装，专属头像、混搭及隐藏头饰保留，离开后不改存档', () => {
  for (const {id} of outfits) {
    const preset = presetLook(id);
    const gender = genderForSet(id)!;
    for (const look of [preset, {...preset, skin:'03', hairColor:'02', hideHat:true, glasses:'03', face:'01', back:'02'}]) {
      const before = {...look};
      const {frontHair, backHair, hairColor, faceType, skin, face, glasses, hat, hideHat} = look;
      const farmer = {...starterLook(gender), frontHair, backHair, hairColor, faceType, skin, face, glasses, hat, hideHat};
      const html = farmAvatar({look, gender});
      assert.equal(html,avatarHtml(farmer,'stand','','idle',gender));
      assert.equal(html,farmAvatar({look,gender:null}));
      assert.deepEqual(look,before);
      const fit = fitting(farmer,'stand')!;
      assert.equal(fit.stage,undefined);
      assert.equal(fit.blouse + fit.skirt + fit.footwear,'');
      if (id==='33' || id==='34') assert.equal(fit.salon?.id,id);
    }
  }
});

test('农场支撑脚全程贴地，换脚时足底平移距离与实际步长一致', () => {
  for (const scale of [1,.84]) {
    for (let i=0; i<40; i++) {
      const t = i/40;
      const step = farmStep(t,scale);
      const foot = t < .5 ? step.near : step.far;
      const other = t < .5 ? step.far : step.near;
      assert.equal(step.bob + foot.y, t < .5 ? 541 : 536);
      assert.equal(foot.lift,0);
      if (i%20) assert.ok(other.lift>0);
      const start = t < .5 ? farmStep(0,scale).near : farmStep(.5,scale).far;
      const distance = (start.x - foot.x + step.sway) * scale * 173/546;
      assert.ok(Math.abs(distance - farmStride*(t%.5)) < 1e-6);
    }
  }
});

test('背带短裤和背带裙共用玩家头部图层，行走时双脚交替，手臂随步幅摆动', t => {
  const original = globalThis.Path2D;
  Object.assign(globalThis,{Path2D});
  t.after(()=>{ Object.assign(globalThis,{Path2D:original}); });
  const c = createCanvas(400,546).getContext('2d') as unknown as CanvasRenderingContext2D;
  const still = new Set<string>();
  for (const uniform of ['male','female'] as const) {
    const look = {...starterLook(uniform),skin:'03',hairColor:'02'};
    const layers = artwork(look,'stand');
    const arms = new Set<string>(), boots = new Set<string>();
    for (const walk of [undefined,0,.25,.5,.75]) {
      c.clearRect(0,0,400,546);
      const drawn:string[] = [];
      paintAvatar(c,look,layers,{x:200,y:546,height:546,uniform,walk},(_,key)=>drawn.push(key));
      assert.deepEqual(drawn,[layers.rear,layers.base,layers.fringe]);
      assert.ok(c.getTransform().isIdentity);
      if (walk===undefined) still.add(c.getImageData(130,410,140,45).data.join());
      else {
        arms.add(c.getImageData(90,325,220,70).data.join());
        boots.add(c.getImageData(80,477,240,69).data.join());
      }
    }
    assert.equal(arms.size,4);
    assert.equal(boots.size,4);
  }
  assert.equal(still.size,2);
});
