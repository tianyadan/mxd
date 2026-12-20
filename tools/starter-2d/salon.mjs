import { fitFace } from './face-fit.mjs';
import { buildDuet } from './star-salon.mjs';
import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas';
import { writeFile, readFile } from 'node:fs/promises';
import { require } from 'tsx/cjs/api';

const { daisyId, sorbetId, summerIds, starIds, designs }=require('../../assets/scripts/online/fashion.ts',import.meta.url);
const { skinScale }=require('../../web/wardrobe-art.ts',import.meta.url);
// Each master uses its own eye centres and lid radii.
const layeredFrames={bangs:[2,2,320,280], rear:[2,288,340,320], face:[326,2,244,252]};
const portraits={
  [starIds.prince]: {...layeredFrames, eyes:[[35,174,-1,34,26],[138,172,1,48,27]]},
  [starIds.singer]: {...layeredFrames, eyes:[[36,170,-1,34,35],[149,168,1,48,36]]},
  [summerIds.berry]: {...layeredFrames, eyes:[[34,176,-1,36,34],[149,175,1,54,34]]},
  [summerIds.spring]: {...layeredFrames, eyes:[[35,176,-1,36,32],[151,173,1,52,32]]},
  [summerIds.dragon]: {...layeredFrames, eyes:[[34,174,-1,36,36],[151,165,1,57,39]]},
  [summerIds.kitty]: {...layeredFrames, eyes:[[35,171,-1,36,37],[150,165,1,56,41]]},
  [daisyId]: {
    bangs:[48,718,480,518], rear:[824,630,378,624], face:[743,177,364,405],
    eyes:[[71,281,-1,46,60],[222,275,1,62,60]],
  },
  [sorbetId]: {
    bangs:[17,0,604,615], rear:[62,617,493,627], face:[692,65,474,475],
    eyes:[[75,328,-1,59,67],[282,320,1,82,74]],
  },
};

function crop(img,[x,y,w,h]) {
  const ctx=createCanvas(w,h).getContext('2d');
  ctx.drawImage(img,x,y,w,h,0,0,w,h);
  return ctx;
}

// Preserve the outline, shine and natural honey colour of the source.
function colourHair(c,target,bow=false) {
  const frame=c.getImageData(0,0,c.canvas.width,c.canvas.height), p=frame.data;
  for(let i=0;i<p.length;i+=4) {
    if(!p[i+3]) continue;
    if(bow && i<104*frame.width*4 && p[i+2]>p[i+1]+18 && p[i+2]>p[i]) continue;
    const v=(p[i]*.33+p[i+1]*.54+p[i+2]*.13)/255;
    const t=Math.min(1,Math.max(0,(v-.74)/.26));
    for (let k=0;k<3;k++) p[i+k]=v<.74 ? target[k]*v/.74 : target[k]+(255-target[k])*t;
  }
  c.putImageData(frame,0,0);
}

// The rose irises are wider than the closed lids. Blend the surrounding
// skin wash vertically from the brow to the blush before drawing the lashes.
function closedWash(c) {
  const {width,height}=c.canvas;
  const f=c.getImageData(0,0,width,height),p=f.data;
  for(const [left,right,top,bottom] of [[9,149,239,397],[200,382,229,392]]) {
    for(let x=left;x<right;x++) {
      // Sample well inside the ear and soften individual glitter flecks
      // so they don't leave streaks when the character blinks.
      const col=Math.max(67,Math.min(x,359));
      const sample=(row,k)=>{
        const mid=(row*width+col)*4+k;
        let sum=0;
        for(let offset=-40;offset<=40;offset+=4) sum+=p[mid+offset];
        return sum/21;
      };
      const from=[0,1,2].map(k=>sample(top,k));
      const to=[0,1,2].map(k=>sample(bottom,k));
      for(let y=top+1;y<bottom;y++) {
        const i=(y*width+x)*4;
        const t=(y-top)/(bottom-top);
        const mix=Math.min(1,(x-left)/9,(right-x)/13,(y-top)/15,(bottom-y)/11);
        for(let k=0;k<3;k++) {
          const color=from[k]+(to[k]-from[k])*Math.pow(t,3.8);
          p[i+k]+=(color-p[i+k])*mix;
        }
      }
    }
  }
  c.putImageData(f,0,0);
}

function face(img,frames,tone,expression) {
  const c=crop(img,frames.face);
  const rose=frames===portraits[sorbetId];
  if (expression) {
    if(rose) closedWash(c);
    for(const [x,y,dir,rx,ry] of frames.eyes) {
      c.save();
      c.translate(x,y);
      c.scale(dir*rx/(dir===1?62:46),ry/60);
      if(!rose) {
        // Eyelid patches end just inside the cheeks and leave the mouth visible.
        c.beginPath(); c.ellipse(0,0,dir===1?62:46,60,0,0,Math.PI*2);c.clip();
        const wash=c.createLinearGradient(0,-60,0,58);
        wash.addColorStop(0,'#ffecdb');wash.addColorStop(.56,'#ffe8d9');wash.addColorStop(1,'#ffd2c5');
        c.fillStyle=wash;c.fillRect(-64,-62,128,124);
      }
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
      if(rose) {
        const x=(i/4)%f.width, y=Math.floor(i/4/f.width);
        if(!expression && (((x-87)/43)**2+((y-332)/48)**2<1 || ((x-280)/60)**2+((y-324)/55)**2<1)) continue;
        if(((x-177-(y-404)*.25)/12)**2+((y-404)/15)**2<1) continue;
      }
      // The yellow star stickers on the right cheek keep their own colour.
      if (frames.face===layeredFrames.face && (i/4)%f.width>134 && i/4>195*f.width && p[i+1]-p[i+2]>44) continue;
      if (p[i]<145 || p[i]<=p[i+1] || p[i+1]<p[i+2] || p[i]-p[i+1]>85) continue;
      for(let k=0;k<3;k++)p[i+k]*=tone[k];
    }
    c.putImageData(f,0,0);
  }
  return c;
}

export async function buildPortrait(file,dyes,id,frames,head) {
  const source=new URL('../../art-source/wardrobe/'+id+'-head.webp',import.meta.url);
  const img=head ?? await loadImage(await readFile(source));
  const natural=designs[id]?.hair[2]??'01';
  const save=async(c,key)=>writeFile(file(key),await c.canvas.encode('webp',97));
  for(const [i,tone] of skinScale.entries()){
    const code='0'+(i+1);
    for(const key of ['bangs','rear']){
      const c=crop(img,frames[key]);
      const bow=id===starIds.singer && key==='rear';
      if(code!==natural) colourHair(c,dyes[code],bow);
      await save(c,key+'-'+id+'-'+code);
      if(code==='03' && code===natural) {
        colourHair(c,[251,147,32],bow);
        await save(c,key+'-'+id+'-03-mix');
      }
    }
    for(const expression of ['','blink','aim']) {
      const name=expression?'portraits-'+expression:'portraits';
      await save(await fitFace(face(img,frames,tone,expression),id,tone),name+'-'+id+'-'+code);
    }
  }
}

export async function buildSalon(file,dyes) {
  const heads=await buildDuet(file);
  for(const [id,frames] of Object.entries(portraits)) await buildPortrait(file,dyes,id,frames,heads[id]);
}
