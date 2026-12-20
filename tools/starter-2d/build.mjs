import { createCanvas } from '@napi-rs/canvas';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { artwork, pack } from './parts.mjs';
import { skeleton } from './rig.mjs';

// Inventory icons come from the same artwork as the worn pieces.
async function icons(base, parts, suit) {
  // Join the two bands at their shared six-pixel seam. Only the sleeves
  // belong on the hanger, not the starter rig's hands or legs.
  const garment=createCanvas(212,212);
  const ctx=garment.getContext('2d');
  ctx.imageSmoothingQuality='high';
  const female=suit==='female';
  const {top,bottom,armL,armR}=parts;
  const width=female?196:136;
  const sleeveHeight=female?112:231;
  for (const [side,arm] of [[-1,armL],[1,armR]]) {
    const w=arm.image.width/2;
    ctx.drawImage(arm.image,0,0,arm.image.width,sleeveHeight,
      106+side*(female?54:67)-w/2,female?14:20,w,sleeveHeight/2);
  }
  ctx.drawImage(bottom.image,106-width/2,10+(top.image.height-6)/2,width,bottom.image.height/2);
  ctx.drawImage(top.image,106-width/2,10,width,top.image.height/2);
  await writeFile(base+'-clothes.webp',await garment.encode('webp',92));

  for (const key of ['top','bottom','shoes']) {
    const image=createCanvas(172,172);
    const c=image.getContext('2d');
    c.imageSmoothingQuality='high';
    if (key==='shoes') {
      c.drawImage(parts.bootL.image,10,24,78,123);
      c.drawImage(parts.bootR.image,84,23,78,123);
    } else {
      const piece=parts[key].image;
      const src=key==='top' && piece.width>350 ? 240 : piece.width;
      const scale=Math.min(166/src,156/piece.height);
      const w=src*scale, h=piece.height*scale;
      c.drawImage(piece,(piece.width-src)/2,0,src,piece.height,(172-w)/2,(172-h)/2,w,h);
    }
    await writeFile(base+'-'+key+'.webp',await image.encode('webp',94));
  }
}

export async function buildStarters(root, editor=false) {
  const folder=editor?root:path.join(root,'game-art','doll');
  await mkdir(folder,{recursive:true});
  const suits=await artwork();
  for(const [suit,parts] of Object.entries(suits)) {
    const {canvas,atlas}=pack(parts,suit);
    const data=skeleton(suit,parts);
    if (editor) {
      const dir=path.join(folder,suit);
      await mkdir(path.join(dir,'images'),{recursive:true});
      await writeFile(path.join(dir,suit+'.atlas'),atlas);
      await writeFile(path.join(dir,suit+'.png'),await canvas.encode('png'));
      await writeFile(path.join(dir,suit+'.json'),JSON.stringify(data,null,2));
      for (const [key,{image}] of Object.entries(parts)) {
        await writeFile(path.join(dir,'images',key+'.png'),await image.encode('png'));
      }
    } else {
      const base=path.join(folder,'starter-2d-'+suit);
      await icons(base,parts,suit);
      const page=atlas.replace(suit+'.png','starter-2d-'+suit+'.webp');
      await writeFile(base+'.json',JSON.stringify({skeleton:data,atlas:page}));
      await writeFile(base+'.webp',await canvas.encode('webp',96));
    }
  }
}

if (process.argv[1]===fileURLToPath(import.meta.url)) {
  await buildStarters(path.resolve(process.argv[2]||'build/starter-2d'),true);
}
