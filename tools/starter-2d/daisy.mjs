import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas';
import { writeFile, readFile } from 'node:fs/promises';
import { require } from 'tsx/cjs/api';

const { daisyId:id }=require('../../assets/scripts/online/fashion.ts',import.meta.url);
const { skinScale }=require('../../web/wardrobe-art.ts',import.meta.url);
const source=new URL('../../art-source/wardrobe/'+id+'-head.webp',import.meta.url);
const frames={
  bangs:[48,718,480,518], rear:[824,630,378,624], face:[743,177,364,405],
};

function crop(img,[x,y,w,h]) {
  const ctx=createCanvas(w,h).getContext('2d');
  ctx.drawImage(img,x,y,w,h,0,0,w,h);
  return ctx;
}

// Preserve the outline, shine and natural honey colour of the source.
function colourHair(c,target) {
  const frame=c.getImageData(0,0,c.canvas.width,c.canvas.height), p=frame.data;
  for(let i=0;i<p.length;i+=4) {
    if(!p[i+3]) continue;
    const v=(p[i]*.33+p[i+1]*.54+p[i+2]*.13)/255;
    const t=Math.min(1,Math.max(0,(v-.74)/.26));
    for (let k=0;k<3;k++) p[i+k]=v<.74 ? target[k]*v/.74 : target[k]+(255-target[k])*t;
  }
  c.putImageData(frame,0,0);
}

function face(img,tone,expression) {
  const c=crop(img,frames.face);
  if (expression) {
    for(const [x,y,dir] of [[71,281,-1],[222,275,1]]) {
      c.save();
      c.translate(x,y);
      c.scale(dir,1);
      // Eyelid patches end just inside the cheeks and leave the mouth visible.
      c.beginPath(); c.ellipse(0,0,dir===1?62:46,60,0,0,Math.PI*2);c.clip();
      const wash=c.createLinearGradient(0,-60,0,58);
      wash.addColorStop(0,'#ffecdb');wash.addColorStop(.56,'#ffe8d9');wash.addColorStop(1,'#ffd2c5');
      c.fillStyle=wash;c.fillRect(-64,-62,128,124);
      c.fillStyle='#562427';
      c.fill(new Path2D(expression==='blink'
        ? 'M-35 4 Q-4 18 31 -1 L43 -9 L40 -1 L48 -4 Q23 23 -21 12Z'
        : 'M-35 1 Q3 -19 32 -1 L43 -4 L36 3 L41 7 Q5 -5 -34 10Z'));
      c.restore();
    }
  }
  if (tone!==skinScale[0]) {
    const f=c.getImageData(0,0,c.canvas.width,c.canvas.height),p=f.data;
    for(let i=0;i<p.length;i+=4) {
      if (p[i]<145 || p[i]<=p[i+1] || p[i+1]<p[i+2] || p[i]-p[i+1]>85) continue;
      for(let k=0;k<3;k++)p[i+k]*=tone[k];
    }
    c.putImageData(f,0,0);
  }
  return c;
}

export async function buildDaisy(file,dyes) {
  const img=await loadImage(await readFile(source));
  const save=async(c,key)=>writeFile(file(key),await c.canvas.encode('webp',97));
  for(const [i,tone] of skinScale.entries()){
    const code='0'+(i+1);
    for(const key of ['bangs','rear']){
      const c=crop(img,frames[key]);
      if(code!=='03') colourHair(c,dyes[code]);
      await save(c,key+'-'+id+'-'+code);
      if(code==='03') {
        colourHair(c,[251,147,32]);
        await save(c,key+'-'+id+'-03-mix');
      }
    }
    for(const expression of ['','blink','aim']) {
      const name=expression?'portraits-'+expression:'portraits';
      await save(face(img,tone,expression),name+'-'+id+'-'+code);
    }
  }
}
