import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas';
import { require } from 'tsx/cjs/api';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const { PetPainter } = require('../web/pet-motion.ts',import.meta.url);

function egg(id,portrait,rare) {
  const palette={
    '01':['#e5ffac','#89d232','#47841b'],'02':['#ffff94','#ffc639','#c67110'],
    '03':['#80ffcb','#48d270','#187351'],'04':['#ff9686','#d3415a','#792142'],
    '05':['#a8fffe','#64c0ff','#6542ad'],'06':['#fff777','#ffb31e','#e46f0f'],
  };
  const [light,mid,edge]=palette[id], cv=createCanvas(256,256), c=cv.getContext('2d');
  const glow=(x,y,r,...tones)=>{
    const g=c.createRadialGradient(x,y,0,x,y,r);
    tones.forEach((tone,i)=>g.addColorStop(i/(tones.length-1),tone));
    return g;
  };
  const paint=(d,fill,border,width=3)=>{
    const p=new Path2D(d);
    c.fillStyle=fill;c.fill(p);
    if(border){c.strokeStyle=border;c.lineWidth=width;c.stroke(p)}
  };
  const twinkle=(x,y,size)=>{
    c.save();c.translate(x,y);c.scale(size,size);
    paint('M0 -9 Q1 -1 7 0 Q1 1 0 9 Q-1 1 -7 0 Q-1 -1 0 -9','#fffde1',rare?'#e18f17':mid,1.3);
    c.restore();
  };
  const gold=glow(100,94,142,'#fffce1','#ffd958','#ef9719','#ffdf76');
  c.lineJoin='round';
  paint('M128 18C181 18 226 101 219 157C213 212 172 233 128 233C84 233 43 212 37 157C30 101 75 18 128 18Z',
    glow(99,64,157,'white',light,mid,edge),edge,6);
  paint('M67 75Q85 31 126 30Q84 48 76 75Z','#fff');
  paint('M39 123L63 142L90 121L126 142L154 123L188 141L217 119Q232 223 128 230Q27 222 39 123Z',
    glow(90,133,136,'#fff','#fff9e6',rare?'#fff09d':light,mid),rare?'#ffa935':edge,4);
  const circle=(x,y,r,fill)=>{c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()};
  circle(128,128,69,rare?gold:edge);
  circle(128,128,64,'#ffffef');
  circle(128,128,60,glow(124,112,81,'#fff',light,mid));
  const scale=101/Math.max(portrait.width,portrait.height);
  c.drawImage(portrait,128-portrait.width*scale/2,126-portrait.height*scale/2,portrait.width*scale,portrait.height*scale);
  for(let i=0;i<4;i++) {
    const s=(i%2)*2-1,x=126+s*(i<2?66:44),y=i<2?165:191;
    circle(x,y,i<2?8:5,mid);circle(x-1.5,y-2,2,'#fff');
  }
  if(rare) {
    paint('M88 46L76 9L110 23L128 3L143 24L181 9L168 46Q128 32 88 46Z',gold,'#b96115');
    paint('M128 10L138 23L128 34L118 23Z','#fb3382','#fff3b7',2);
    for(const x of [59,105,151,197]) {
      c.save();c.translate(x,211);
      paint('M0 -24L7 -9L24 -7L12 4L14 21L0 13L-14 21L-12 4L-24 -7L-7 -9Z',
        glow(-6,-13,33,'white','#ffef75','#ffb916'),'#ac5013',3.4);
      c.restore();
    }
  }
  twinkle(36,94,2.35);twinkle(65,52,1.25);twinkle(206,78,1.9);twinkle(212,161,1.15);
  return cv;
}

// Bake the same jointed artwork used by the character and farm views. Trim
// transparent borders so the in-battle sprite keeps the old footprint.
function portrait(id,clothes) {
  const master=createCanvas(640,640), c=master.getContext('2d');
  new PetPainter(c,id,clothes).draw(0,true);
  const rgba=c.getImageData(0,0,640,640).data;
  let l=640,t=640,r=0,b=0;
  for(let i=0;i<640*640;i++) if(rgba[4*i+3]>10) {
    const x=i%640,y=Math.floor(i/640);
    l=Math.min(l,x); t=Math.min(t,y); r=Math.max(r,x); b=Math.max(b,y);
  }
  const w=r-l+5,h=b-t+5,cv=createCanvas(Math.ceil(w/2),Math.ceil(h/2));
  const ctx=cv.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(master,l-2,t-2,w,h,0,0,cv.width,cv.height);
  return cv;
}

// One atlas, three growth stages. The chest anchors follow each illustration;
// accessories stay consistent with the outfits worn by the other companions.
async function verdant(save) {
  const sheet=await loadImage(fileURLToPath(new URL('../art-source/pet/verdant.png',import.meta.url)));
  const anchors=[[136,229,.78],[98,213,.94],[119,209,1.02]];
  for(const [i,[x,y,size]] of anchors.entries()) {
    const key='pet/03'+(i?'-'+(i+1):'');
    const sprite=(row,clothes='')=>{
      const cv=createCanvas(512,512), c=cv.getContext('2d');
      c.drawImage(sheet,512*i,512*row,512,512,0,0,512,512);
      // Suppress the atlas's faint alpha floor in the empty gutters.
      const source=c.getImageData(0,0,512,512);
      for(let k=3;k<source.data.length;k+=4) {
        const a=source.data[k];
        source.data[k]=row ? (a-6)*1.04 : (a-38)*1.24;
      }
      c.putImageData(source,0,0);
      if(clothes) {
        c.translate(x,y);
        c.rotate(-.18);
        c.lineJoin=c.lineCap='round';
        new PetPainter(c,'03',clothes).costume(0,0,size);
      }
      return cv;
    };
    const bare=sprite(0);
    await save(key,bare);
    for(const clothes of ['scarf','cape','bell']) await save(key+'-'+clothes,sprite(0,clothes));
    await save('pet/03-skill'+(i+1),sprite(1));
    if(i===0) {
      await save('market/egg03',egg('03',bare,false));
      await save('market/egg03-4',egg('03',bare,true));
    }
  }
}

export async function buildPets(output) {
  for(const dir of ['pet','market']) await mkdir(path.join(output,dir),{recursive:true});
  const save=async(name,cv)=>{
    const file=path.join(output,name+'.webp'), tmp=file+'.'+process.pid+'.tmp';
    await writeFile(tmp,await cv.encode('webp',94));
    await rename(tmp,file);
  };
  const prev=globalThis.Path2D;
  try {
    globalThis.Path2D=Path2D;
    await verdant(save);
    for(const id of ['01','02','04','05','06']) {
      const bare=portrait(id,'');
      // The original two painted inventory icons are still used for bare pets.
      if(id!=='01'&&id!=='02') {
        await save('pet/'+id,bare);
        await save('market/egg'+id,egg(id,bare,false));
      }
      for(const clothes of ['scarf','cape','bell']) await save('pet/'+id+'-'+clothes,portrait(id,clothes));
      await save('market/egg'+id+'-4',egg(id,bare,true));
    }
  } finally {
    if(prev===undefined) delete globalThis.Path2D; else globalThis.Path2D=prev;
  }
}
