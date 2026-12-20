import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { mapleKey, paintMaple } from '../web/maple-visual';
import { gestures } from '../web/expressions';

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
  assert.notDeepEqual(render('maple-letter',0),base);
  assert.deepEqual(render('maple-letter',0),render('maple-letter',1000));
});
