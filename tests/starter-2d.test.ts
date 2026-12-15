import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { changePart, presetLook, starterLook } from '../assets/scripts/online/look';
import { gestures, type Stance } from '../web/expressions';
import { StarterRig } from '../web/starter-2d';
import { fitting } from '../web/wardrobe-art';
import { starterFit } from '../web/starter-fit';
import { proneAnchor } from '../web/prone';

test('新手装按部位匹配，保留其他衣物、配饰和肤色', () => {
  for (const gender of ['male','female'] as const) {
    const look=starterLook(gender);
    const fit=starterFit(look,'stand')!;
    assert.equal(fit.suit,gender);
    assert.ok(fit.head && fit.shoes && fit.top && fit.bottom);
    assert.deepEqual(starterFit({...look,glasses:'01',hat:'02',coat:'03',back:'01'},'stand'),fit);
    for (const part of ['top','bottom','shoes'] as const) {
      const mix=changePart(look,part,'17');
      assert.deepEqual(starterFit(mix,'stand'),{...fit,[part]:false});
      const low=starterFit(mix,'prone')!;
      assert.ok(low.head && !low.top && !low.bottom && !low.shoes);
    }
    assert.equal(starterFit({...look,skin:'04'},'stand'),undefined);
    assert.equal(starterFit({...look,hairColor:'06'},'face'),undefined);
    assert.ok(!starterFit({...look,dress:'04'},'stand')?.top);
  }
});

test('两套原画通过官方 Spine 运行库读取，站姿与趴姿不串帧', async t => {
  const root='../tools/starter-2d/';
  const { artwork, pack }=await import(root+'parts.mjs');
  const { skeleton }=await import(root+'rig.mjs');
  const sheets=await artwork();
  for (const gender of ['male','female'] as const) {
    await t.test(gender,()=>{
      const pieces=sheets[gender];
      const {canvas,atlas}=pack(pieces,gender);
      const data=skeleton(gender,pieces);
      const rig=new StarterRig({atlas,skeleton:data});
      const options={x:200,y:546,height:546,time:300};
      const s=rig.pose('stand',options);
      const attachment=(name:string)=>s.findSlot(name)!.getAttachment()?.name;
      assert.deepEqual(s.data.animations.map(a=>a.name).sort(),['Blink','Charge','Fire','Hurt','Idle','Prone','Wave']);
      const pose=()=>s.bones.map(b=>[b.worldX,b.worldY,b.a,b.b,b.c,b.d]);
      const reference=pose();
      const menu=gestures(gender);
      const choices=Object.keys(menu).filter((key):key is Stance=>key!=='wave' && key!=='idle');
      assert.equal(menu.wave,'打招呼');
      assert.equal(choices.length,3);
      const frames=new Set([JSON.stringify(reference)]);
      for(const action of choices) {
        rig.pose('stand',{...options,action});
        frames.add(JSON.stringify(pose()));
      }
      assert.equal(frames.size,4);
      rig.pose('stand',options);
      assert.deepEqual(pose(),reference);
      assert.equal(attachment('armR'),'armR');
      assert.equal(attachment('portrait'),'head');
      assert.equal(attachment('lids'),undefined);
      rig.pose('stand',{...options,action:'blink',time:550});
      assert.equal(attachment('portrait'),'head');
      assert.equal(attachment('lids'),'closed');
      rig.pose('stand',{...options,action:'wave',time:5400});
      assert.equal(attachment('armR'),undefined);
      assert.equal(attachment('greeting'),'greeting');
      assert.equal(attachment('palm'),'palm');
      assert.ok(Math.abs(s.findBone('wrist')!.rotation)>0);
      if(gender==='female') {
        // Reusing one skeleton across players must not swap another outfit's arms.
        for (const [id,holdsBear] of [['28',true],['27',false]] as const) {
          const fit=fitting(presetLook(id),'stand')!;
          rig.pose('stand',{...options,action:'wave',time:5400},fit);
          assert.equal(s.findBone('armL')!.worldX>0,holdsBear);
          assert.equal(s.findBone('armR')!.worldX<0,holdsBear);
          assert.equal(attachment('greeting'),'greeting');
        }
      }
      rig.pose('prone',options);
      assert.equal(attachment('greeting'),undefined);
      assert.equal(attachment('palm'),undefined);
      assert.equal(attachment('prone'),'prone');
      assert.equal(attachment('heel'),'heel');
      assert.equal(attachment('top'),undefined);
      assert.equal(attachment('bootR'),undefined);
      assert.ok(Math.abs(200+s.findBone('neck')!.worldX-proneAnchor)<.01);
      for (const action of ['idle','charge','hurt','wave'] as const) {
        for (const frame of ['stand','face','prone'] as const) {
          rig.pose(frame,{...options,action,charge:.45,fire:.8,walk:.2,hurt:.5});
          assert.ok(pose().flat().every(Number.isFinite));
        }
      }
      rig.pose('stand',options);
      assert.deepEqual(pose(),reference);
      const ctx=createCanvas(400,546).getContext('2d');
      rig.draw(ctx as unknown as CanvasRenderingContext2D,canvas,'stand',options);
      const pixels=ctx.getImageData(0,0,400,546).data;
      for (const y of [180,345,409,525]) {
        let ink=0;
        for (let x=0;x<400;x++) if (pixels[4*(400*y+x)+3]!>160) ink++;
        assert.ok(ink>15,gender+' 缺失像素行 '+y);
      }
    });
  }
});
