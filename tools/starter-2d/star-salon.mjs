// The two figures on the performance sheet use the same facial features
// as the interchangeable heads. Extract them once, during the art build.
import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas';
import { readFile, writeFile } from 'node:fs/promises';
import { require } from 'tsx/cjs/api';

const { starIds }=require('../../assets/scripts/online/fashion.ts',import.meta.url);
const { stageFrames }=require('../../web/star-stage.ts',import.meta.url);
const profiles={
  [starIds.prince]:{
    offset:0, bangs:[148,14,526,434], rear:[167,543,500,472],
    neck:'M0 0H704V585L528 562Q448 614 316 594L194 558H0Z',
    eyes:[[276,481,-1,53,38],[452,475,1,70,40]],
  },
  [starIds.singer]:{
    offset:768, bangs:[822,6,494,520], rear:[812,526,535,498],
    // Pass between the cheek and the raised hand, then around both curls.
    neck:'M0 0H704V706H486L474 653L448 641L425 598Q343 623 272 600L237 569L246 612L237 646L212 709H0Z',
    eyes:[[239,488,-1,45,44],[404,485,1,63,47]],
  },
};

function canvas(w,h) {
  const ctx=createCanvas(w,h).getContext('2d');
  ctx.imageSmoothingQuality='high';
  return ctx;
}

// A soft wash under the lashes covers the iris without painting over
// the outer cheek or the adjacent locks.
function eyeOverlay(ctx,profile) {
  for (const [x,y,dir,rx,ry] of profile.eyes) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(dir*rx,ry);
    const wash=ctx.createLinearGradient(0,-1,0,1);
    wash.addColorStop(0,'#ffdfca');
    wash.addColorStop(.56,'#ffedda');
    wash.addColorStop(1,'#ffcebc');
    const lid=new Path2D('M-1 .02 Q-1 -1.1 -.08 -1.04 Q.44 -1.09 .95 -.64 L1.14 -.72 L1.02 -.26 Q1.1 1.07 .04 1.03 Q-.85 1.06 -1 .02Z');
    ctx.fillStyle=wash;
    ctx.fill(lid);
    ctx.fillStyle='#643143';
    ctx.fill(new Path2D('M-.70 .01 Q0 .35 .7 -.04 L.87 -.23 L.84 -.09 L.99 -.15 Q.52 .46 -.4 .2Z'));
    ctx.restore();
  }
}

async function stage(source,id,profile,file) {
  const {offset,neck}=profile;
  const sheet=canvas(704,1290);
  const clip=new Path2D(neck);
  const region=(key,fn)=>{
    const [x,y,w,h]=stageFrames[key];
    sheet.save();sheet.translate(x,y);
    sheet.beginPath();sheet.rect(0,0,w,h);sheet.clip();
    fn();sheet.restore();
  };
  region('head',()=>{
    sheet.clip(clip);
    sheet.drawImage(source,-offset,0);
    if(offset) sheet.clearRect(0,665,161,46);
  });
  region('body',()=>{
    sheet.translate(0,-560);
    sheet.drawImage(source,-offset,0);
    sheet.globalCompositeOperation='destination-out';
    sheet.fill(clip);
    sheet.globalCompositeOperation='source-over';
    if(offset) {
      sheet.clearRect(0,666,161,83);
      sheet.clearRect(70,744,66,18);
    }
  });
  region('lids',()=>{
    sheet.translate(offset?-170:-181,-424);
    eyeOverlay(sheet,profile);
  });
  if(offset) region('bird',()=>{
    sheet.clip(new Path2D('M0 0H101V67L82 96H0Z'));
    sheet.drawImage(source,-offset-54,-666);
  });
  await writeFile(file('duet-'+id),await sheet.canvas.encode('webp',96));
}

// Extend the painted skin behind the fringe. This keeps the original irises,
// mouth and cheek motifs even with another set's hair or a hidden crown.
function portrait(ctx,source,singer) {
  ctx.save();
  ctx.translate(326,2);
  const face=new Path2D('M2 136C-7 55 49 1 119 2C209 1 254 76 235 163C251 179 238 217 206 216C164 255 50 274 15 204Q2 179 2 136Z');
  const wash=ctx.createRadialGradient(99,116,36,126,128,127);
  wash.addColorStop(0,'#fff7df');wash.addColorStop(.65,'#ffe4cf');wash.addColorStop(1,'#ecaa99');
  ctx.fillStyle=wash;ctx.fill(face);ctx.strokeStyle='#884848';ctx.lineWidth=2;ctx.stroke(face);
  if(singer) {
    ctx.save();
    ctx.clip(face);
    ctx.fillStyle='#ffcfb2';ctx.strokeStyle='#a85948';ctx.lineWidth=1.4;
    ctx.beginPath();ctx.ellipse(219,188,21,24,.65,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle='#c27a69';ctx.beginPath();ctx.ellipse(220,189,9,13,.65,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  // Feather the cut round each feature, leaving the upper edge of the
  // skin clear for different bangs. The star earring belongs to this face.
  const feature=(sx,sy,sw,sh,dx,dy,dw,dh)=>{
    const patch=canvas(sw,sh);
    patch.drawImage(source,sx,sy,sw,sh,0,0,sw,sh);
    const data=patch.getImageData(0,0,sw,sh);
    for(let y=0;y<sh;y++) for(let x=0;x<sw;x++) {
      const radius=Math.hypot(2*x/(sw-1)-1,2*y/(sh-1)-1);
      const t=Math.min(1,Math.max(0,(1-radius)*3.8));
      data.data[4*(y*sw+x)+3]*=t*t*(3-2*t);
    }
    patch.putImageData(data,0,0);
    ctx.drawImage(patch.canvas,dx,dy,dw,dh);
  };
  if(singer) {
    feature(957,435,105,104,3,136,68,68);
    feature(1102,427,141,112,103,130,92,73);
    feature(1046,531,78,50,58,198,52,33);
    ctx.fillStyle='#aa7366';
    ctx.fill(new Path2D('M8 126Q26 111 55 133Q28 119 8 126M112 130Q137 109 170 114Q141 117 112 130'));
    ctx.save();
    ctx.translate(-11,-3);
    ctx.clip(new Path2D('M152 199H166L171 204Q193 209 197 224L186 232Q174 214 152 216Z'));
    ctx.drawImage(source,1162,542,59,52,151,195,46,38);
    ctx.restore();
  } else {
    feature(218,425,117,101,1,141,69,60);
    feature(362,417,177,112,85,137,105,67);
    ctx.fillStyle='#75402f';
    ctx.fill(new Path2D('M6 131Q32 128 57 144L59 151Q28 135 6 131'));
    feature(370,392,143,54,91,118,85,32);
    feature(306,528,108,54,54,200,64,32);
    ctx.save();
    ctx.translate(187,141);
    ctx.scale(.59,.59);
    ctx.translate(-537,-402);
    ctx.clip(new Path2D('M537 484L560 431Q605 366 636 429L639 580H534Z'));
    ctx.drawImage(source,0,0);
    ctx.restore();
  }
  ctx.restore();
}

export async function buildDuet(file) {
  const load=async key=>loadImage(await readFile(new URL('../../art-source/wardrobe/'+key+'.webp',import.meta.url)));
  const source=await load('duet'), hair=await load('duet-hair');
  const princeFringe=await load('prince-fringe');
  const heads={};
  for (const [id,profile] of Object.entries(profiles)) {
    const ctx=canvas(572,610);
    // The Prince's standalone fringe keeps the original crop size and pivot;
    // the stage illustration, shared rear hair and Singer remain unchanged.
    if (id===starIds.prince) ctx.drawImage(princeFringe,2,2,320,280);
    else ctx.drawImage(hair,...profile.bangs,2,2,320,280);
    ctx.drawImage(hair,...profile.rear,2,288,340,320);
    portrait(ctx,source,id===starIds.singer);
    heads[id]=ctx.canvas;
    await stage(source,id,profile,file);
  }
  return heads;
}
