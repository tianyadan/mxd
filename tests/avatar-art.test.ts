import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canWearLook, changePart, pieces, presetLook, starterLook } from '../assets/scripts/online/look';
import { outfits } from '../assets/scripts/online/progression-data';
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { paintAvatar } from '../web/avatar';
import { artwork, blinkFrame, pieceIcon, windows, type Pose } from '../web/avatar-art';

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

test('月光、樱糖和星潮的发片在站姿、头像和趴姿中留出边距，染色不换图层',t=>{
  const original=globalThis.Path2D;
  Object.assign(globalThis,{Path2D});
  t.after(()=>{Object.assign(globalThis,{Path2D:original});});
  for(const id of ['02','04','06']) for(const pose of ['stand','face','prone'] as const) {
    const [w,h]=windows[pose];
    const look={...presetLook(id),hat:'',faceType:'27',hairColor:'05'};
    const art=artwork(look,pose);
    const canvas=createCanvas(w,h).getContext('2d');
    const ctx=canvas as unknown as CanvasRenderingContext2D;
    for(const time of [0,660,1460,2697]) {
      canvas.clearRect(0,0,w,h);
      const drawn=new Set<string>();
      paintAvatar(ctx,look,art,{pose,x:w/2,y:h,height:h,time},(c,key,x,y,width,height)=>{
        if(key!==art.fringe && key!==art.rear) return;
        drawn.add(key);
        // Probe both axes of each layer, leaving the transparent corners clear
        // when the head tilts. Portraits intentionally crop the lower curls.
        assert.ok(height);
        c.beginPath();
        c.ellipse(x+width/2,y+height/2,width/2,height/2,0,0,2*Math.PI);
        c.fill();
      });
      assert.deepEqual([...drawn],['rear-'+id+'-05','bangs-'+id+'-05']);
      const border=(x:number,y:number,w:number,h:number)=>canvas.getImageData(x,y,w,h).data.some(v=>v>0);
      assert.ok(!border(0,0,1,h) && !border(w-1,0,1,h) && !border(0,0,w,1),id+' '+pose+' '+time);
      assert.ok(canvas.getTransform().isIdentity);
    }
  }
});
