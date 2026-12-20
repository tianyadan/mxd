import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { mapleKey, paintMaple } from '../web/maple-visual';
import { gestures } from '../web/expressions';
import { presetLook, wearClothes } from '../assets/scripts/online/look';
import { keysFor, paintAvatar } from '../web/avatar';
import { artwork } from '../web/avatar-art';

test('Maple’s female lobby buttons animate different poses; return keeps the letter illustration', async () => {
  const stand=await loadImage('art-source/wardrobe/maple-letter/maple-stand.webp');
  const lobby=await loadImage('art-source/wardrobe/maple-letter/maple-lobby.webp');
  const render=(action:string,time:number) => {
    const canvas=createCanvas(400,546);
    const c=canvas.getContext('2d');
    assert.ok(paintMaple(c as unknown as CanvasRenderingContext2D,
      (mapleKey('stand',action)==='maple-lobby'?lobby:stand) as unknown as CanvasImageSource,
      {action,time,pose:'stand',x:200,y:546,height:546}));
    return canvas.toBuffer('image/png');
  };
  const base=render('idle',600), designs:Buffer[]=[];
  for(const action of Object.keys(gestures('female')).filter(key=>key!=='idle')) {
    const first=render(action,600), second=render(action,1000);
    assert.notDeepEqual(first,base,action+' must not fall back to the static pose');
    assert.notDeepEqual(first,second,action+' must move');
    for(const previous of designs) assert.notDeepEqual(first,previous,action+' must have its own pose');
    designs.push(first);
  }
  assert.deepEqual(render('idle',1000),base);
  assert.deepEqual(render('maple-letter',0),base);
  assert.deepEqual(render('maple-letter',0),render('maple-letter',1000));
});

test('枫糖书信混搭仍使用原画的手和信封，不带原画头部，待机和结算一致',async()=>{
  const letter=await loadImage('art-source/wardrobe/maple-letter/maple-lobby.webp');
  const look=wearClothes({...presetLook('02'),hat:''},presetLook('37'));
  const parts=artwork(look,'stand');
  assert.ok(keysFor(parts,look,'stand').has('maple-lobby'));
  const reference=createCanvas(400,546).getContext('2d');
  reference.drawImage(letter,0,0,400,546);
  const hand=reference.getImageData(105,350,95,60).data;
  assert.ok(hand.some(n=>n>0));
  for(const action of [undefined,'idle','blink','victory'] as const) {
    const ctx=createCanvas(400,546).getContext('2d');
    const sprites:string[]=[];
    const source={image:(key:string)=>key==='maple-lobby'?letter:undefined};
    paintAvatar(ctx as unknown as CanvasRenderingContext2D,look,parts,
      {x:200,y:546,height:546,action,victory:action==='victory'?1:0},
      (_,key)=>{sprites.push(key);},source as unknown as NonNullable<Parameters<typeof paintAvatar>[5]>);
    assert.equal(sprites[0],parts.rear);
    assert.ok(sprites.includes(parts.fringe));
    assert.ok(ctx.getTransform().isIdentity);
    assert.ok(Buffer.from(hand).equals(Buffer.from(ctx.getImageData(140,350,95,60).data)), '手和信封应保持原画像素');
    assert.ok(!ctx.getImageData(0,0,400,300).data.some(n=>n>0));
  }
});
