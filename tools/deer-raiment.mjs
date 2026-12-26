// Rebuild with node tools/deer-raiment.mjs. Regions follow wardrobe-art.ts,
// including the separate rear boot that pivots during a crawl.
import { createCanvas } from '@napi-rs/canvas';
import { writeFile } from 'node:fs/promises';
import { require } from 'tsx/cjs/api';
import { brushes } from './fashion-brushes.mjs';
import { headwear } from './fashion-hats.mjs';
import { garment, skinLayer } from './fashion-garments.mjs';

const {designs}=require('../assets/scripts/online/fashion.ts',import.meta.url);
const {regions}=require('../web/wardrobe-art.ts',import.meta.url);
const {skin}=require('../web/prone.ts',import.meta.url);
for (const id of ['38','39']) {
  const c=createCanvas(896,690).getContext('2d');
  const b=brushes(c,designs[id].dyes);
  function tile(area, width, height, draw) {
    const [x,y,w,h]=regions[area];
    c.save(); c.translate(x,y);
    c.beginPath(); c.rect(0,0,w,h); c.clip();
    c.scale(w/width,h/height); draw(); c.restore();
  }
  function layer(name) {
    c.save();
    garment(id,name,b);
    c.restore();
  }
  tile('body',200,215,()=>{layer('stand-bottom');layer('stand-top');});
  tile('boot',71,85,()=>{c.translate(-102,-215); layer('stand-shoes');});
  tile('hat',388,244,()=>{c.translate(194,0); headwear(id,b);});
  for (const part of ['left','right','wave']) tile(part,80,156,()=>{
    if(part==='right'){ c.translate(80,0); c.scale(-1,1); }
    if(part==='wave'){ c.translate(56,146); c.rotate(2.89); }
    skinLayer('hand',brushes(c,skin[0]));
    layer('sleeve');
  });
  tile('prone',400,150,()=>{
    layer('low-shoes'); layer('low-bottom'); layer('low-top');
  });
  await writeFile(new URL('../art-source/wardrobe/'+id+'.webp',import.meta.url),await c.canvas.encode('webp',97));
}
