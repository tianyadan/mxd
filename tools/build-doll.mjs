import { fitFace } from './starter-2d/face-fit.mjs';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const num = i => String(i).padStart(2, '0');
const skin = [[1,1,1],[1,.93,.87],[.98,.86,.78],[.91,.77,.65],[.78,.60,.51],[.62,.44,.41]];
// Recolour the skin wash, keeping ink, cloth details and catchlights intact.
function tone(p, i, shade, face) {
  if (!shade) return;
  const r = p[i], g = p[i+1], b = p[i+2];
  if (!face && (r < 177 || g < 105 || r-g < 9 || g-b < 2 || g-b > 65 || r-g > 85)) return;
  for (let j=0; j<3; j++) p[i+j] *= skin[shade][j];
}
export async function buildDoll(source, target, timestamp, modified, sprite, dyes) {
  const time = Math.max(timestamp, await modified(fileURLToPath(import.meta.url)));
  const faceTime=Math.max(...await Promise.all(['./starter-2d/face-fit.mjs','../art-source/wardrobe/27-head.webp','../art-source/wardrobe/28-head.webp']
    .map(name=>modified(fileURLToPath(new URL(name,import.meta.url))))));
  await mkdir(target, {recursive:true});
  async function sheet(name, items) {
    const input = path.join(source, name + '.png');
    const stamp = Math.max(time, await modified(input));
    let board;
    for (const [key,box,paint] of items) {
      let cut;
      for(let n=0;n<(paint ? 6 : 1);n++) {
        const filename = path.join(target, key + (paint ? '-'+num(n+1) : '') + '.webp');
        if (await modified(filename) >= (paint==='portrait'?Math.max(stamp,faceTime):stamp)) continue;
        board ??= await loadImage(input);
        cut ??= sprite(board,{box},false);
        const w = Math.min(cut.width, key.startsWith('face-') ? 160 : key.startsWith('low') ? 630 : 420);
        const c = createCanvas(w, Math.round(cut.height*w/cut.width));
        const ctx = c.getContext('2d');
        ctx.drawImage(cut,0,0,w,c.height);
        const bitmap = ctx.getImageData(0,0,w,c.height);
        const p=bitmap.data;
        for (let i=0;i<p.length;i+=4) {
          if (p[i+3]<45) { p[i+3]=0; continue; }
          if (paint==='portrait' && n) {
            // Tint the warm skin wash. Exclude the whites, lashes and saturated irises.
            const r=p[i], g=p[i+1], b=p[i+2];
            if (r>145 && r>g && g>=b && g-b<65 && r-g<108) tone(p,i,n,true);
          }
          if (paint==='skin' || paint==='face') tone(p,i,n,paint==='face');
          if (paint==='hair' && n) {
            const t = Math.min(4, (p[i]*.35+p[i+1]*.55+p[i+2]*.1)/57);
            const k = Math.min(3,Math.floor(t));
            for (let ch=0;ch<3;ch++) p[i+ch]=dyes[n][k][ch]*(1-t+k)+dyes[n][k+1][ch]*(t-k);
          }
        }
        ctx.putImageData(bitmap,0,0);
        const tmp=filename+'.'+process.pid+'.tmp';
        const output=paint==='portrait'?(await fitFace(ctx,key.slice(-2),skin[n])).canvas:c;
        await writeFile(tmp,await output.encode('webp',92));
        await rename(tmp,filename);
      }
    }
  }
  const six=[0,1,2,3,4,5];
  await sheet('hair',[
    ['bangs-00',[13,6,601,604],'hair'],['rear-00',[640,9,600,553],'hair'],
    ['clothing-00',[10,648,601,575]],['boots-00',[673,745,530,362]],
  ]);
  await sheet('marks',six.map(i=>['face-'+num(i+1),[418*(i%3),i<3?140:638,418,465]]));
  for (const variant of ['portraits','portraits-aim','portraits-blink']) {
    await sheet(variant,six.map(i=>[variant+'-'+num(i+1),[512*(i%3),i<3?0:512,512,512],'portrait']));
  }
  await sheet('extras',['coat','boots','back','glasses'].flatMap((key,row)=>
    six.map(i=>[key+'-'+num(i+1),[256*i+3,256*row+6,250,244]])));
  await sheet('body',six.map(i=>['stand-'+num(i),[512*(i%2),512*Math.floor(i/2),512,512],'skin']));
  await sheet('ground',six.map(i=>['low-'+num(i),[768*(i%2),341*Math.floor(i/2),768,341],'skin']));
  await sheet('star',[
    ['stand-06',[55,426,300,451],'skin'],['low-06',[7,974,403,219],'skin'],
  ]);
  await sheet('arms',[
    ['wave',[864,5,340,322],'skin'],['reach',[866,956,358,290],'skin'],
  ]);
}
