import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { drawBlessing, drawHealNumber } from '../web/healing';
import { festivalMotifs } from '../web/projectile';
import { mainArt, steps } from '../web/weapon-forms';

test('六款武器的实战和图鉴贴图能从原画独立构建，进阶二仅复用进阶一图像', async t=>{
  const root='../tools/';
  const {buildRelics}=await import(root+'build-relics.mjs');
  const dir=await mkdtemp(path.join(tmpdir(),'star-weapons-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  await buildRelics(dir);
  const hashes=new Set<string>();
  for (const id of Object.keys(festivalMotifs)) for (const vfx of [false,true]) {
    const files=new Set(steps.map((_,i)=>mainArt(id,i,vfx)+'.webp'));
    assert.equal(files.size,6);
    for (const file of files) {
      const data=await readFile(path.join(dir,file));
      const digest=createHash('sha256').update(data).digest('hex');
      assert.ok(!hashes.has(digest),file);
      hashes.add(digest);
      const img=await loadImage(data);
      assert.equal(Math.max(img.width,img.height),480,file);
    }
  }
  assert.equal(hashes.size,72);
  assert.deepEqual(await readFile(path.join(dir,'offhand/03.webp')),await readFile('art-source/weapon/angel.webp'));
});

test('治疗数字为绿色，星羽天使的光环支持低动态，绘制后恢复画布', async ()=>{
  const sprite=await loadImage('art-source/weapon/angel.webp') as unknown as HTMLImageElement;
  const ctx=createCanvas(400,300).getContext('2d') as unknown as CanvasRenderingContext2D;
  const frame=(t:number,reduced:boolean)=>{
    ctx.clearRect(0,0,400,300);
    drawBlessing(ctx,sprite,120,225,1,t,reduced);
    drawHealNumber(ctx,'+50',226,86,t,reduced);
    assert.ok(ctx.getTransform().isIdentity);
    assert.equal(ctx.globalAlpha,1);
    const text=ctx.getImageData(150,18,155,95).data;
    let green=0;
    for(let i=0;i<text.length;i+=4) {
      if(text[i+1]!>240 && text[i]!<110 && text[i+2]!<170 && text[i+3]!>245) green++;
    }
    assert.ok(green>60);
    return ctx.getImageData(0,0,400,300).data;
  };
  assert.deepEqual(frame(.2,true),frame(.55,true));
  assert.notDeepEqual(frame(.2,false),frame(.55,false));
});
