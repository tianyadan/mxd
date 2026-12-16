import { createCanvas, loadImage } from '@napi-rs/canvas';
import { mkdir, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';

// Keep the inventory palette. The silhouettes also differ in small battle sprites.
const ranks=[
  ['sun','#ea7205','#ffcb33','#fffbaf',4],
  ['purple','#5c21b6','#b757fe','#fff0ff',6],
  ['red','#b6162b','#ff4540','#ffef99',8],
  ['gold','#cb620b','#ffae00','#fffda0',12],
];
function wheel(shade,mid,light,count){
  const rays=Array.from({length:count},(_,i)=>`<g transform="rotate(${i*360/count})">
    <path d="M-11-118 L0-151 11-118 0-108Z" fill="${mid}" stroke="${shade}" stroke-width="2"/>
    <path d="M0-155 Q3-131 18-123 Q3-122 0-105 Q-3-122-18-123 Q-3-131 0-155" fill="#fffefe" stroke="${light}" stroke-width="2"/>
    <path d="M-24-106 L0-99 24-106 0-91Z" fill="${light}"/>
    <g transform="rotate(${180/count})"><circle cy="-121" r="7" fill="${light}" stroke="${mid}" stroke-width="3"/>
    <circle cy="-121" r="3.5" fill="white"/></g>
    ${count===12?'<path d="M-23-118 Q-20-145-10-154 L-10-136Z M23-118 Q20-145 10-154 L10-136Z" fill="#fff384" stroke="#ee8a00" stroke-width="1.6"/>':''}
  </g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="-168 -168 336 336">
  <defs><radialGradient id="glow">
    <stop stop-color="${light}" stop-opacity=".06"/><stop offset=".53" stop-color="${light}" stop-opacity=".18"/>
    <stop offset=".68" stop-color="${mid}" stop-opacity=".85"/><stop offset=".75" stop-color="${light}" stop-opacity=".7"/>
    <stop offset=".82" stop-color="${mid}" stop-opacity=".32"/><stop offset="1" stop-color="${mid}" stop-opacity="0"/>
  </radialGradient></defs>
  <circle r="167" fill="url(#glow)"/>
  <g fill="none" stroke="${mid}">
    <circle r="119" stroke="${shade}" stroke-width="9"/><circle r="119" stroke-width="6"/>
    <circle r="118" stroke="${light}" stroke-width="4"/><circle r="127" stroke="white" stroke-width="1.8"/>
    <circle r="106" stroke-width="6"/><circle r="106" stroke="white" stroke-width="2"/>
    <circle r="96" stroke="${light}" stroke-width="3" stroke-dasharray="4 8.06"/>
  </g>${rays}</svg>`;
}

export async function buildHalos(output) {
  const folder=path.join(output,'vfx');
  await mkdir(folder,{recursive:true});
  for(const [key,...rank] of ranks) {
    const art=await loadImage(Buffer.from(wheel(...rank)));
    const canvas=createCanvas(480,480);
    canvas.getContext('2d').drawImage(art,0,0);
    const dest=path.join(folder,'halo-'+key+'.webp');
    const temp=dest+'.'+process.pid+'.tmp';
    await writeFile(temp,await canvas.encode('webp',95));
    await rename(temp,dest);
  }
}
