import { createCanvas, loadImage } from '@napi-rs/canvas';
import { mkdir, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { require as loadTs } from 'tsx/cjs/api';
const { torchFlame } = loadTs('../web/torch-flame.ts',import.meta.url);

const source = new URL('../art-source/weapon/torch.png',import.meta.url);

// Six orthographic renders share one registration point. Keep the spinning
// sprite upright and bare. The diagonal equipment icon has an idle flame.
function bake(sheet, column, moving) {
  const body=createCanvas(320,960);
  const b=body.getContext('2d');
  const draw=(x,y)=>b.drawImage(sheet,column*320,0,320,960,x,y,320,960);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    const stroke=moving?10:5;
    draw(stroke*Math.cos(a),stroke*Math.sin(a));
  }
  b.globalCompositeOperation='source-in';
  b.fillStyle='#411531';
  b.fillRect(0,0,320,960);
  b.globalCompositeOperation='source-over';
  draw(0,0);
  if (moving) {
    const item=createCanvas(160,448);
    const c=item.getContext('2d');
    c.imageSmoothingQuality='high';
    c.drawImage(body,0,32,320,896,0,0,160,448);
    return item;
  }
  const item=createCanvas(480,480);
  const c=item.getContext('2d');
  c.imageSmoothingQuality='high';
  c.translate(240,240);
  c.rotate(47*Math.PI/180);
  c.translate(0,-143);
  c.drawImage(body,0,32,320,896,-80,-13,160,448);
  torchFlame(c,136,.34,0);
  return item;
}

export async function buildTorch(output){
  const changed=Math.max(...await Promise.all([source,new URL(import.meta.url),new URL('../web/torch-flame.ts',import.meta.url)]
    .map(async url=>(await stat(url)).mtimeMs)));
  let sheet;
  for(const folder of ['weapon','vfx']){
    const dest=path.join(output,folder);
    await mkdir(dest,{recursive:true});
    for(let col=0;col<6;col++){
      const file=path.join(dest,'11-0'+(col+1)+'.webp');
      const previous=await stat(file).catch(e=>{if(e.code!=='ENOENT') throw e;});
      if(previous && previous.mtimeMs>=changed)continue;
      sheet??=await loadImage(source);
      if(sheet.width!==1920||sheet.height!==960)throw Error('Unexpected torch sheet dimensions');
      const temp=file+'.'+process.pid+'.tmp';
      await writeFile(temp,await bake(sheet,col,folder==='vfx').encode('webp',95));
      await rename(temp,file);
    }
  }
}
