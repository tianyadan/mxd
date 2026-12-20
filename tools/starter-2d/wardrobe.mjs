import { buildBasics } from './basics.mjs';
import { buildSalon } from './salon.mjs';
import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas';
import { require } from 'tsx/cjs/api';
import { copyFile, mkdir, readFile, readdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { daisyId, sorbetId, summerIds, starIds, mapleId }=require('../../assets/scripts/online/fashion.ts',import.meta.url);
const { outfits }=require('../../assets/scripts/online/progression-data.ts',import.meta.url);
const { defaultLook, genderForSet, presetLook, starterLook, unequipStyle, wearClothes }=require('../../assets/scripts/online/look.ts',import.meta.url);
const { regions, faces, fitting, textile, additionalTextures }=require('../../web/wardrobe-art.ts',import.meta.url);
const { artwork, clothingTexture }=require('../../web/avatar-art.ts',import.meta.url);
const { keysFor, paintAvatar }=require('../../web/avatar.ts',import.meta.url);
const { StarterRig }=require('../../web/starter-2d.ts',import.meta.url);
const root=fileURLToPath(new URL('../../art-source/wardrobe/',import.meta.url));
const levels=['01','02','03','04','05','06'];

function canvas(width,height=width) {
  const c=createCanvas(width,height).getContext('2d');
  c.imageSmoothingQuality='high';
  return c;
}

async function write(c,...paths) {
  const bytes=await c.canvas.encode('webp',95);
  await Promise.all(paths.map(file=>writeFile(file,bytes)));
}

// The cool ink on the two shared salon heads doubles as the dye mask.
// Leave peach skin, highlights and the eyes unchanged.
const dyeTable={
  '01':[120,60,32], '02':[128,75,159], '03':[211,133,62],
  '04':[188,180,201], '05':[72,133,192], '06':[88,42,102],
};
function tint(c,w,h,style,dye) {
  const img=c.getImageData(0,0,w,h), p=img.data;
  const target=dyeTable[dye];
  const [, , ,lx,ly,rx,ry]=faces[style];
  const eye=(x,y,u,v)=>((x-u)/34)**2+((y-v)/26)**2<1;
  for (let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const i=(y*w+x)*4;
    if(!p[i+3] || eye(x,y,lx,ly) || eye(x,y,rx,ry)) continue;
    const a=Math.min(1,Math.max(0,(p[i+2]-p[i+1]+2)/15));
    if(!a) continue;
    const t=(p[i]*.3+p[i+1]*.45+p[i+2]*.25)/255;
    const mid=style==='02'?.62:.32;
    for(let k=0;k<3;k++) {
      const v=target[k];
      const next=t<mid ? v*t/mid : v+(255-v)*(t-mid)/(1-mid);
      p[i+k]+=a*(next-p[i+k]);
    }
  }
  c.putImageData(img,0,0);
}

// Blink swaps a small painted eyelid patch. The surrounding fringe and
// eyebrows stay at their original coordinates as the head tilts.
function eyelids(c,style) {
  const [,,,x,y,u,v]=faces[style];
  for(const [cx,cy,width,dir] of [[x,y,33,-1],[u,v,42,1]]) {
    c.save();
    c.translate(cx,cy);
    c.rotate(-.12);
    c.scale(dir*width/40,1);
    const g=c.createLinearGradient(0,-35,0,29);
    g.addColorStop(0,'#f7c4af');g.addColorStop(.6,'#ffe3d4');g.addColorStop(1,'#ffe4d5');
    c.fillStyle=g;
    c.beginPath();c.ellipse(0,0,43,34,0,0,Math.PI*2);c.fill();
    c.fillStyle='#582d33';
    c.beginPath();c.moveTo(-32,1);c.quadraticCurveTo(0,14,31,1);c.lineTo(38,-4);
    c.lineTo(35,3);c.lineTo(41,0);c.quadraticCurveTo(15,23,-21,9);c.closePath();c.fill();
    c.restore();
  }
}

async function heads(file) {
  for(const id of levels) {
    const img=await loadImage(path.join(root,id+'-head.webp'));
    const {width:w,height:h}=img;
    for(const dye of +id<=2 ? levels : [id]) {
      const c=canvas(w*2,h);
      c.drawImage(img,0,0);
      if(dye!==(id==='01'?'05':id)) tint(c,w,h,id,dye);
      c.translate(w,0);
      eyelids(c,id);
      await write(c,file('salon-'+id+'-'+dye));
    }
  }
}

async function icons(id,sheet,file) {
  const tile=(ctx,key,...dest)=>ctx.drawImage(sheet,...regions[key],...dest);
  const school=id===daisyId;
  const rainbow=id===sorbetId;
  const hatHeight={
    [starIds.prince]:271, [starIds.singer]:584,
    [summerIds.berry]:139, [summerIds.spring]:102, [summerIds.dragon]:249, [summerIds.kitty]:198,
  };
  const hat=canvas(332,hatHeight[id]??(rainbow?163:school?449:285));
  tile(hat,'hat',0,0,332,hat.canvas.height);
  if(id===summerIds.spring) {
    // Tint through the lenses while leaving their amber rim opaque.
    const lens=hat.getImageData(0,0,332,hat.canvas.height);
    const p=lens.data;
    for(let i=0;i<p.length;i+=4) if(p[i+2]>p[i]+20) p[i+3]*=.42;
    hat.putImageData(lens,0,0);
  }
  await write(hat,file('hats-'+id));
  if (id==='00') return;
  const full=canvas(212);
  if(rainbow) {
    tile(full,'bottom',18,88,166,108);
    // The sailor collar and puff sleeves share pixels with the neck and arms.
    full.save();
    full.clip(new Path2D('M47 14H85L100 35L115 14H153V104H47Z'));
    tile(full,'top',47,7,106,97);
    full.restore();
    for (const side of [-1,1]) {
      full.save();
      full.translate(100,0);full.scale(side,1);
      full.clip(new Path2D('M-78 15H-32V76L-52 63L-68 48H-78Z'));
      full.drawImage(sheet,390,4,48,134,-74,18,43,60);
      full.restore();
    }
    full.drawImage(sheet,4,694,248,288,132,89,69,80);
  } else if(school) {
    // Mirror the straight sleeve instead of the raised fist holding the bag.
    for (const side of [-1,1]) {
      full.save();
      full.translate(106,0);full.scale(side,1);
      full.clip(new Path2D('M-100 20H-29V126L-72 124L-96 106Z'));
      full.drawImage(sheet,378,4,64,166,-96,22,67,104);
      full.restore();
    }
    tile(full,'body',32,10,148,188);
    full.drawImage(sheet,4,690,155,212,138,44,62,109);
  } else if ([summerIds.berry,summerIds.dragon,summerIds.kitty].includes(id)) {
    // These torso paintings already include their short sleeves.
    tile(full,'body',18,6,176,198);
  } else {
    // Pose the sleeves at the shoulders, behind the bodice. Crop at the
    // cuffs, before the hands that share these atlas regions in battle.
    const narrow=['04','06','17','18','19','20','21','22','23','24','25','26',starIds.singer].includes(id);
    const shoulder=narrow?50:68;
    const cuff=({'18':134,[summerIds.spring]:179,[starIds.prince]:148,[starIds.singer]:167})[id] ?? 205;
    for(const [part,side] of [['left',-1],['right',1]]) {
      const [x,y,w]=regions[part];
      full.drawImage(sheet,x,y,w,cuff,106+side*shoulder-30,18,60,cuff*.55);
    }
    tile(full,'body',36,6,140,197);
    if(id==='02') await write(full,file('clothing-02-light'));
    if(levels.includes(id)) full.drawImage(await loadImage(file('coat-'+id)),34,9,144,67);
  }
  await write(full,file('clothing-'+id));
  // Saved stage poses can still use a separate skirt or pair of trousers.
  const hem=canvas(192);
  tile(hem,'bottom',6,33,180,124);
  await write(hem,file('bottom-'+id));
  if(id!=='01'){
    const shoes=canvas(192);
    if(rainbow) {
      for(const [x,y,angle] of [[132,94,-.14],[60,104,.08]]) {
        shoes.save();
        shoes.translate(x,y);shoes.rotate(angle);
        shoes.drawImage(sheet,536,805,124,277,-29,-72,58,128);
        shoes.restore();
      }
    } else if(school) {
      tile(shoes,'boot',90,39,94,104);
      shoes.drawImage(sheet,419,690,121,136,9,47,94,106);
    } else {
      tile(shoes,'boot',89,22,99,136);
      tile(shoes,'boot',8,35,99,136);
    }
    await write(shoes,file('boots-'+id));
  }
}

export async function buildWardrobe(out) {
  const art=path.join(out,'game-art');
  const file=key=>path.join(art,'doll',key+'.webp');
  const copy=(name,dest)=>copyFile(path.join(root,name+'.webp'),dest);
  await Promise.all(['dock','doll','hero','costume'].map(d=>mkdir(path.join(art,d),{recursive:true})));
  for (const pose of ['stand','lobby','face','prone']) await copy('maple-letter/maple-'+pose,file('maple-'+pose));
  for (const dir of ['costume','hero']) await copy('maple-letter/maple-stand',path.join(art,dir,mapleId+'.webp'));
  await copy('garden',path.join(art,'dock','garden.webp'));
  await copy('guide',path.join(art,'dock','collection.webp'));
  await copy('sketch',path.join(art,'dock','sketch.webp'));
  for(const id of levels) for(const part of ['back','coat']) await copy(part+'-'+id,file(part+'-'+id));
  await heads(file);
  await buildSalon(file,dyeTable);
  await buildBasics(file,dyeTable);
  await copy('00',file(textile('00')));
  for(const {id} of outfits) {
    if (id===mapleId) continue; // Authored whole outfit uses its own pose atlas.
    // Both legacy thumbnails are superseded by the one clothing icon.
    await Promise.all(['top-','dress-'].map(prefix=>rm(file(prefix+id),{force:true})));
    await copy(id,file(textile(id)));
    await icons(id,await loadImage(file(textile(id))),file);
  }
  const rigs={}, shared=new Map();
  for(const gender of ['male','female']) {
    const key='starter-2d-'+gender;
    const json=file(key).replace(/\.webp$/,'.json');
    rigs[gender]=new StarterRig(JSON.parse(await readFile(json,'utf8')));
    shared.set(key,await loadImage(file(key)));
  }
  // Supply the actual Spine runtime and the same assets the browser will
  // decode. Grids, loot cards and mail all reuse these baked stand poses.
  async function thumbnail(look,names) {
    const layers=artwork(look,'stand'), fit=fitting(look,'stand');
    const imgs=new Map(shared);
    for(const key of new Set([layers.coat,layers.hat,...additionalTextures(fit,'stand')])) {
      if(key) imgs.set(key,await loadImage(file(key)));
    }
    const c=canvas(320,437);
    paintAvatar(c,look,layers,{x:160,y:437,height:437},(ctx,key,...rect)=>ctx.drawImage(imgs.get(key),...rect),
      {rig:rigs[fit.suit],image:key=>imgs.get(key)});
    await write(c,...names.map(n=>path.join(art,n+'.webp')));
  }
  for(const {id} of outfits) if(id!==mapleId) await thumbnail(presetLook(id),['costume/'+id,'hero/'+id]);
  for(const gender of ['male','female']) await thumbnail(starterLook(gender),['costume/'+gender]);

  // A whole-outfit thumbnail can hide missing layers until a player mixes
  // two looks. Validate the same keys the mirror and combat preloaders use.
  const files=new Set(await readdir(path.join(art,'doll')));
  for(const gender of ['male','female']) {
    const base=defaultLook(gender);
    const looks=[base,starterLook(gender),...outfits.filter(o=>genderForSet(o.id)===gender).map(o=>presetLook(o.id))];
    if(gender==='female') looks.push({...starterLook(gender),top:'02',bottom:'02'});
    for(const look of looks) {
      const key=clothingTexture(look);
      if(!files.has(key+'.webp')) throw Error('缺少衣服缩略图 '+key);
    }
    const check=look=>{
      for(const pose of ['stand','face','prone']) {
        for(const key of keysFor(artwork(look,pose),look,pose)) {
          if(!files.has(key+'.webp')) throw Error('缺少换装资源 '+key+' ('+pose+')');
        }
      }
    };
    for(const look of looks) {
      for(const garment of looks) check(wearClothes(look,garment));
      for(const part of ['hair','faceType','hat']) check(unequipStyle(look,gender,part));
    }
  }
}

if(process.argv[1]===fileURLToPath(import.meta.url)) await buildWardrobe(path.resolve('dist'));
