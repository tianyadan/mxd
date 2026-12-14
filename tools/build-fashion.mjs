import { createCanvas, loadImage } from '@napi-rs/canvas';
import { require } from 'tsx/cjs/api';
import { mkdir, rename, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { brushes } from './fashion-brushes.mjs';
import { headwear } from './fashion-hats.mjs';
import { garment, skinLayer } from './fashion-garments.mjs';

const { fashion, designs } = require('../assets/scripts/online/fashion.ts',import.meta.url);
const { presetLook } = require('../assets/scripts/online/look.ts',import.meta.url);
const { artwork } = require('../web/avatar-art.ts',import.meta.url);
const { paintAvatar } = require('../web/avatar.ts',import.meta.url);
const { skin } = require('../web/prone.ts',import.meta.url);

async function modified(name) {
  try { return (await stat(name)).mtimeMs; }
  catch(error) { if (error.code === 'ENOENT') return 0; throw error; }
}

function render(w,h,fn,scale=2) {
  const canvas = createCanvas(w*scale,h*scale);
  const c = canvas.getContext('2d');
  c.scale(scale,scale);
  fn(c);
  return canvas;
}

// The dress form's articulation frame contains transparent space above and
// below each garment. Trim it just for the standalone wardrobe icons.
function icon(canvas) {
  const {width, height} = canvas;
  const data = canvas.getContext('2d').getImageData(0,0,width,height).data;
  let left=width, right=0, top=height, bottom=0;
  for(let i=3;i<data.length;i+=4) if(data[i+3]>8) {
    const x=(i>>2)%width, y=Math.floor((i>>2)/width);
    left=Math.min(x,left); right=Math.max(x,right);
    top=Math.min(top,y); bottom=Math.max(bottom,y);
  }
  if (right<left || bottom<top) throw new Error('Empty clothing layer');
  return render(right-left+5,bottom-top+5,c=>c.drawImage(canvas,2-left,2-top),1);
}

async function write(canvas, ...names) {
  const bytes = await canvas.encode('webp',93);
  for (const name of names) {
    const tmp = name+'.'+process.pid+'.tmp';
    await writeFile(tmp,bytes);
    await rename(tmp,name);
  }
}

// Run after buildDoll and the salon sheets, so each set's thumbnail can use
// the same eyes, bangs, articulated garment layers and composition as the game.
export async function buildFashion(out) {
  const doll = key => path.join(out,'doll',key+'.webp');
  const dependencies = ['./build-fashion.mjs','./fashion-brushes.mjs','./fashion-hats.mjs',
    './fashion-garments.mjs','../assets/scripts/online/fashion.ts','../assets/scripts/online/look.ts',
    '../web/avatar.ts','../web/avatar-art.ts','../web/prone.ts'];
  const stamp = Math.max(...await Promise.all(dependencies.map(file=>modified(new URL(file,import.meta.url)))));
  await Promise.all(['doll','costume','hero'].map(key=>mkdir(path.join(out,key),{recursive:true})));
  for (const [i,tones] of skin.entries()) {
    for (const part of ['legs','hand']) {
      const file=doll(part+'-0'+(i+1));
      if (await modified(file) < stamp) {
        const draw = c => skinLayer(part,brushes(c,tones));
        await write(part==='hand' ? render(80,170,draw) : render(200,300,draw),file);
      }
    }
  }
  const bases=new Map();
  for (const {id} of fashion) {
    // The illustrated salon sets are built directly by buildWardrobe.
    if (designs[id].salon) continue;
    const draft = presetLook(id), layers = artwork(draft,'stand');
    const baseKeys = [layers.rear,layers.fringe,layers.base,layers.hand,layers.legs];
    const files = [path.join(out,'costume',id+'.webp'),path.join(out,'hero',id+'.webp')];
    const parts = ['hats','sleeve','cuff','stand-top','stand-bottom','stand-shoes','top','bottom','boots',
      'low-top','low-bottom','low-shoes'];
    const previous = await Promise.all([...files,...parts.map(key=>doll(key+'-'+id))].map(modified));
    const latest = await Promise.all(baseKeys.map(key=>modified(doll(key))));
    if (Math.min(...previous)>=Math.max(stamp,...latest)) continue;

    const images = new Map();
    for(const key of baseKeys) {
      if (!bases.has(key)) {
        const source = await modified(doll(key)) ? doll(key) :
          fileURLToPath(new URL('../dist/game-art/doll/'+key+'.webp',import.meta.url));
        bases.set(key,await loadImage(source));
      }
      images.set(key,bases.get(key));
    }
    const art = part => images.get(part+'-'+id);
    for(const part of parts) {
      const key=part+'-'+id;
      const tools = c => brushes(c,designs[id].dyes);
      let image;
      if (part==='hats') {
        image = render(388,244,c=>{ c.translate(194,0); headwear(id,tools(c)); },1.5);
      } else if (part==='top') {
        image = icon(render(200,300,c=>{
          c.drawImage(art('stand-top'),0,0,200,300);
          c.drawImage(art('sleeve'),0,0,80,170);
          c.translate(200,0); c.scale(-1,1);
          c.drawImage(art('sleeve'),0,0,80,170);
        }));
      } else if (part==='boots' || part==='bottom') {
        image = icon(art(part==='boots' ? 'stand-shoes' : 'stand-bottom'));
      } else {
        const draw = c => garment(id,part,tools(c));
        image = part==='sleeve' ? render(80,170,draw) : part==='cuff' ? render(50,50,draw) :
          part.startsWith('low-') ? render(400,150,draw,1.5) : render(200,300,draw);
      }
      images.set(key,image);
      await write(image,doll(key));
    }
    const thumbnail=render(400,546,c=>{
      paintAvatar(c,draft,layers,{x:200,y:546,height:546},(ctx,key,...bounds)=>{
        ctx.drawImage(images.get(key),...bounds);
      });
    },1);
    await write(thumbnail,...files);
  }
}
