import { createCanvas, Path2D } from '@napi-rs/canvas';
import { require } from 'tsx/cjs/api';
import { mkdir, rename, writeFile, readdir, unlink } from 'node:fs/promises';
import path from 'node:path';

const { PetPainter } = require('../web/pet-motion.ts',import.meta.url);

function petPill() {
  const cv=createCanvas(256,256), c=cv.getContext('2d');
  c.lineJoin='round';
  const paint=(d,fill,edge,width=4)=>{
    const shape=new Path2D(d);
    c.fillStyle=fill; c.fill(shape);
    if(edge) {c.lineWidth=width; c.strokeStyle=edge; c.stroke(shape)}
  };
  const oval=(x,y,w,h,fill,angle=0)=>{
    c.beginPath(); c.ellipse(x,y,w,h,angle,0,Math.PI*2); c.fillStyle=fill; c.fill();
  };
  const jade=c.createRadialGradient(98,68,8,118,109,100);
  jade.addColorStop(0,'#d2fff0'); jade.addColorStop(.42,'#40f5da');
  jade.addColorStop(.8,'#00b8b0'); jade.addColorStop(1,'#316fbb');
  const gold=c.createLinearGradient(0,123,0,236);
  gold.addColorStop(0,'#fffec6'); gold.addColorStop(.36,'#ffc032');
  gold.addColorStop(.68,'#ffeb75'); gold.addColorStop(1,'#ff7619');
  oval(128,120,95,95,'#21496b');
  oval(128,120,89,89,jade);
  paint('M52 98Q63 46 118 40Q77 50 52 98Z','#efffff');
  // The paw print remains legible even in a 54 px inventory row.
  c.save(); c.translate(128,111); c.rotate(-.18);
  for(const [offset,ink] of [[5,'#067d8d'],[0,'#fffcd3']]) {
    c.save(); c.translate(0,offset);
    paint('M-34 23Q-17-9 0-9Q17-9 34 23C44 53 13 40 0 39C-13 40-44 53-34 23',ink);
    for(const sign of [-1,1]) {
      oval(17*sign,-31,12,16,ink,sign*.22);
      oval(43*sign,-10,10,14,ink,sign*.48);
    }
    c.restore();
  }
  c.restore();
  for(const sign of [-1,1]) {
    c.save(); c.translate(128,0); c.scale(sign,1);
    paint('M2 205Q40 178 109 125Q113 207 16 218Z',gold,'#9f4d20');
    paint('M0 215Q53 182 112 194Q55 243 0 218Z',gold,'#9f4d20');
    paint('M6 220Q67 216 65 153Q34 161 6 220Z',gold,'#9f4d20');
    paint('M26 195 56 163Q52 180 26 195Z','#fffcbd');
    c.restore();
  }
  paint('M128 164Q183 203 128 239Q73 203 128 164Z',gold,'#9f4d20');
  paint('M128 183 142 202 128 221 114 202Z','#ff648d','#ad3442',3);
  for(const [x,y,s] of [[48,57,.92],[204,40,.74],[229,91,.56]]) {
    c.save(); c.translate(x,y); c.scale(s,s);
    paint('M0-29Q3-2 23 0Q3 3 0 28Q-3 3-23 0Q-3-2 0-29Z','#ffffd2','#e79321');
    c.restore();
  }
  return cv;
}

function egg(id,portrait,rare) {
  const palette={
    '01':['#e5ffac','#89d232','#47841b'],'02':['#ffff94','#ffc639','#c67110'],
    '03':['#ffea9e','#f18120','#932131'],'04':['#ff9686','#d3415a','#792142'],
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
function portrait(id,level) {
  const master=createCanvas(640,640), c=master.getContext('2d');
  new PetPainter(c,id,level).draw(0,true);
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

export async function buildPets(output) {
  for(const dir of ['pet','market']) await mkdir(path.join(output,dir),{recursive:true});
  // Clean retired overlays and spell icons from incremental builds, too.
  for(const name of await readdir(path.join(output,'pet'))) {
    if(/^(?:0[1-6](?:-[23])?-(?:bell|cape|scarf)|03-skill[123])\.webp$/.test(name)) {
      await unlink(path.join(output,'pet',name));
    }
  }
  const save=async(name,cv)=>{
    const file=path.join(output,name+'.webp'), tmp=file+'.'+process.pid+'.tmp';
    await writeFile(tmp,await cv.encode('webp',94));
    await rename(tmp,file);
  };
  const prev=globalThis.Path2D;
  try {
    globalThis.Path2D=Path2D;
    await save('market/pet-pill',petPill());
    for(const id of ['01','02','03','04','05','06']) {
      const bare=portrait(id,1);
      await save('pet/'+id,bare);
      await save('pet/'+id+'-2',portrait(id,20));
      await save('pet/'+id+'-3',portrait(id,40));
      await save('market/egg'+id,egg(id,bare,false));
      await save('market/egg'+id+'-4',egg(id,bare,true));
    }
  } finally {
    if(prev===undefined) delete globalThis.Path2D; else globalThis.Path2D=prev;
  }
}
