import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { canWearLook, changePart, pieces, presetLook, starterLook } from '../assets/scripts/online/look';
import { outfits } from '../assets/scripts/online/progression-data';
import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas';
import { paintAvatar } from '../web/avatar';
import { artwork, blinkFrame, hairIconBox, pieceIcon, windows, type Pose } from '../web/avatar-art';

test('初始造型和六套时装在头像、站姿、趴姿间保留染色与显隐', () => {
  const looks = [starterLook(), ...outfits.map(({id}) => presetLook(id))];
  for (const look of looks) {
    for (const { id } of outfits) {
      for (const pose of ['face', 'stand', 'prone'] as Pose[]) {
        const a = artwork({ ...look, hairColor:id, skin:id, back:'05' }, pose);
        assert.equal(a.fringe, 'bangs-' + look.frontHair + '-' + id);
        assert.equal(a.rear, 'rear-' + look.backHair + '-' + id);
        assert.equal(a.base, 'portraits-' + look.faceType + '-' + id);
        assert.equal(a.focus, 'portraits-aim-' + look.faceType + '-' + id);
        assert.equal(a.closed, 'portraits-blink-' + look.faceType + '-' + id);
        assert.equal(a.hat, look.hat ? 'hats-' + look.hat : '');
        assert.equal(a.back, pose === 'face' ? '' : 'back-05');
        assert.doesNotMatch(JSON.stringify(a), /NaN|undefined/);
      }
    }
    const hidden = artwork({ ...look, hat:'01', back:'05', hideHat:true, hideBack:true }, 'stand');
    assert.equal(hidden.hat, '');
    assert.equal(hidden.back, '');
    assert.ok(hidden.fringe && hidden.rear);
  }
});

test('连衣裙遮盖上下装，切换下装恢复上衣，趴姿独立使用横向原画', () => {
  const dress = presetLook('04');
  for (const pose of ['stand','prone'] as const) {
    const body = artwork(dress, pose);
    const prefix = pose === 'stand' ? 'stand-' : 'low-';
    assert.equal(body.top, prefix + '04-01');
    assert.equal(body.bottom, body.top);
    const separates = { ...changePart(dress, 'bottom', '02'), skin:'05', shoes:'00' };
    assert.ok(canWearLook(separates,'female'));
    const mixed = artwork(separates, pose);
    assert.equal(mixed.top, prefix + '00-05');
    assert.equal(mixed.bottom, prefix + '02-05');
    assert.equal(mixed.feet, prefix + '00-05');
  }
  for (const { part, id, key } of pieces) {
    const icon = pieceIcon(part, changePart(dress, part, id));
    assert.doesNotMatch(icon, /NaN|undefined/, key);
    if (part === 'frontHair' || part === 'backHair') {
      assert.match(icon, /<svg\b/, key);
      assert.match(icon, /<image data-hair-mannequin="" href="data:image\/svg\+xml,/, key);
      const layer = part === 'frontHair' ? 'bangs' : 'rear';
      assert.ok(icon.includes(`href="/game-art/doll/${layer}-${id}-`), key);
    } else if (part === 'faceType') {
      assert.ok(icon.includes(`href="/game-art/doll/portraits-${id}-${dress.skin}.webp"`), key);
      assert.doesNotMatch(icon,/hats-|glasses-|bangs-|rear-/);
    } else {
      assert.match(icon, /<img .*src="\/game-art\/.+\.webp"/, key);
      assert.doesNotMatch(icon, /<svg/, key);
    }
  }
});

test('整张脸型在睁眼、半闭和闭眼三帧间切换', () => {
  for (const preview of [true, false]) {
    const t = preview ? 720 : 3320;
    const step = preview ? 3 : 1;
    assert.deepEqual([-110,-66,0,66,110].map(d => blinkFrame(t+d*step,preview)), [0,1,2,1,0]);
  }
});

test('月光、樱糖、星潮保留六种发色，前发不挡瞳孔，动作不裁发尾',async t=>{
  const module='../tools/build-art.mjs';
  const {buildHeadLayers}=await import(module);
  const folder=await mkdtemp(path.join(tmpdir(),'salon-'));
  t.after(()=>rm(folder,{recursive:true,force:true}));
  await buildHeadLayers(folder);
  const files=new Set(await readdir(folder));
  const original=globalThis.Path2D;
  Object.assign(globalThis,{Path2D});
  t.after(()=>{Object.assign(globalThis,{Path2D:original});});
  const frames = {
    stand:[{}, {action:'ballet'}, {action:'coy'}, {action:'victory'}, {uniform:'female',walk:.75}],
    face:[{}],
    prone:[{}, {walk:.25,aim:1}, {charge:1}, {cast:{coil:1,extend:0,show:1}}, {cast:{coil:0,extend:1,show:1}}],
  } as const;
  for(const id of ['02','04','06']) {
    const look={...presetLook(id),hat:'',faceType:'27'};
    for(const hairColor of ['01','02','03','04','05','06']) {
      const a=artwork({...look,hairColor},'stand');
      for(const key of [a.fringe,a.rear]) assert.ok(files.has(key+'.webp'),key);
    }
    const load=(key:string)=>loadImage(path.join(folder,key+'.webp'));
    const {fringe,rear}=artwork(look,'stand');
    const front=await load(fringe), back=await load(rear);
    // Check the two standard face plates in chin coordinates.
    const bangs=createCanvas(400,350).getContext('2d');
    bangs.translate(200,300);
    bangs.drawImage(front,...hairIconBox('frontHair',id));
    for(const [cx,cy] of [[-55,-66],[-60,-69],[49,-65],[43,-69]] as const) {
      const pixels=bangs.getImageData(cx+182,cy+284,36,32).data;
      assert.ok(!pixels.some((v,i)=>i%4===3 && v>127),fringe+' 遮挡眼睛');
    }
    for(const pose of ['stand','face','prone'] as const) {
      const [w,h]=windows[pose], margin=24;
      const canvas=createCanvas(w+2*margin,h+2*margin).getContext('2d');
      const ctx=canvas as unknown as CanvasRenderingContext2D;
      const art=artwork(look,pose);
      const outside=(x:number,y:number,w:number,h:number)=>
        canvas.getImageData(x,y,w,h).data.some((v,i)=>i%4===3 && v>127);
      for(const motion of frames[pose]) for(const time of [0,660,1460,2697]) {
        canvas.clearRect(0,0,canvas.canvas.width,canvas.canvas.height);
        const drawn=new Set<string>();
        paintAvatar(ctx,look,art,{pose,x:w/2+margin,y:h+margin,height:h,time,...motion},(_,key,x,y,width,height)=>{
          if(key!==fringe && key!==rear) return;
          drawn.add(key);
          assert.ok(height);
          canvas.drawImage(key===fringe ? front : back,x,y,width,height);
        });
        assert.deepEqual([...drawn],[rear,fringe]);
        // Portraits are cropped at the chin by design.
        assert.ok(!outside(0,0,margin,h+margin) && !outside(w+margin,0,margin,h+margin) &&
          !outside(0,0,w+2*margin,margin) && (pose==='face'||!outside(0,h+margin,w+2*margin,margin)),
          [id,pose,time,JSON.stringify(motion)].join(' '));
        assert.ok(canvas.getTransform().isIdentity);
      }
    }
  }
});
