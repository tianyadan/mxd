import { finisher, type Player } from '../assets/scripts/online/arena';
import { trials } from '../assets/scripts/online/protocol';
import { weapons } from '../assets/scripts/online/progression-data';
import { presetLook } from '../assets/scripts/online/look';
import { drawAvatar } from './avatar';
import { artKey, palette, relicMotifs } from './projectile';
import { festival, festivalHalo } from './festival-fx';
import { cloudWreath, litTorch } from './torch-fx';

type Canvas = CanvasRenderingContext2D;
type ImageSource = (key:string)=>HTMLImageElement;
type CutIn = (c:Canvas, p:Player, t:number, get:ImageSource, reduced:boolean)=>void;
const tau=2*Math.PI;
const bound=(n:number)=>Math.max(0,Math.min(n,1));
const ease=(n:number)=>1-Math.pow(1-bound(n),3);

function light(c:Canvas,x:number,y:number,r:number,color:string) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;
  c.fillRect(x-r,y-r,r*2,r*2);
}

function sparkle(c:Canvas,x:number,y:number,r:number) {
  c.fillStyle='#fffaad';
  c.beginPath();
  c.moveTo(x,y-r*2);
  c.quadraticCurveTo(x,y,x+r,y);
  c.quadraticCurveTo(x,y,x,y+r*2);
  c.quadraticCurveTo(x,y,x-r,y);
  c.quadraticCurveTo(x,y,x,y-r*2);
  c.fill();
}

// World-space flame stays behind the avatar so faces and clothes remain legible.
export function rageAura(c:Canvas,x:number,y:number,ms:number) {
  c.save();
  c.translate(x,y);
  const f=ms/230;
  light(c,0,-63,117+7*Math.sin(f),'#fff36beb');
  const flame=c.createLinearGradient(0,-146,0,0);
  flame.addColorStop(0,'#ff8d0d35');
  flame.addColorStop(.46,'#ff5405da');
  flame.addColorStop(.82,'#ffcf23ef');
  flame.addColorStop(1,'#ffffae');
  c.fillStyle=flame;
  for(let i=-4;i<=4;i++) {
    const base=i*14, sway=Math.sin(f*2+i*4)*10;
    const h=114-7*Math.abs(i)+23*Math.cos(f*1.7+i*5);
    c.beginPath(); c.moveTo(base-5,-2);
    c.bezierCurveTo(base-35,-h*.46,base+sway-6,-h*.55,base+sway*1.5,-h);
    c.bezierCurveTo(base+sway+5,-h*.58,base+27,-h*.36,base+6,-2);
    c.fill();
  }
  c.strokeStyle='#fff59f'; c.lineWidth=2.2;
  c.beginPath(); c.ellipse(0,-6,79,11,0,0,tau); c.stroke();
  c.globalCompositeOperation='lighter';
  for(let i=0;i<13;i++) {
    const v=(ms/920+i*.618)%1;
    c.globalAlpha=Math.sin(v*Math.PI);
    sparkle(c,Math.sin(i*45+v)*75,-6-v*139,i%3+2);
  }
  c.restore();
}

function halo(c:Canvas,x:number,y:number,t:number) {
  c.save();
  c.translate(x,y);
  light(c,0,0,354,'#fff1a1ee');
  c.rotate(t*.56);
  c.strokeStyle='#fffbbe';
  c.shadowColor='#ffaa12';c.shadowBlur=9;
  for(const r of [230,238,257]) {
    c.lineWidth=r===238?4:1.5;
    c.beginPath(); c.arc(0,0,r,0,tau); c.stroke();
  }
  for(let i=0;i<12;i++) {
    c.rotate(tau/12);
    c.fillStyle='#fff6b8';
    c.beginPath();
    c.moveTo(0,-218); c.lineTo(8,-242); c.lineTo(0,i%3?-267:-291); c.lineTo(-8,-242);
    c.closePath(); c.fill();
    c.lineWidth=1.5;
    c.beginPath(); c.arc(0,0,248,.08,.44); c.stroke();
  }
  c.restore();
}

function title(c:Canvas,p:Player,t:number) {
  const family=finisher(p.weapon);
  const weapon=trials.find(w=>w.id===p.trial)?.name ?? weapons.find(w=>w.id===p.weapon)?.name ?? '苔光';
  c.save();
  c.translate(818+216*(1-ease((t-.18)/.25)),575);
  c.rotate(-.064);
  c.globalAlpha*=ease((t-.17)*7);
  const bar=c.createLinearGradient(-424,0,424,0);
  bar.addColorStop(0,'#1e143000');bar.addColorStop(.4,'#291020dc');bar.addColorStop(.66,'#562129dc');bar.addColorStop(1,'#58202200');
  c.fillStyle=bar;c.fillRect(-424,-53,848,114);
  c.fillStyle='#ffd47a';c.fillRect(-242,46,484,2);
  sparkle(c,-245,47,6);sparkle(c,245,47,6);
  c.textAlign='center'; c.textBaseline='middle';c.lineJoin='round';
  c.font='900 26px system-ui,sans-serif';
  c.strokeStyle='#321523';c.lineWidth=5;c.fillStyle='#fff8df';
  const label=weapon+'   ✦   '+(family.fork?'三叉':'单发')+'必杀';
  c.strokeText(label,0,81);c.fillText(label,0,81);
  c.transform(1,0,-.18,1,0,0);
  c.font='1000 98px system-ui,sans-serif';
  const ink=c.createLinearGradient(0,-58,0,34);
  ink.addColorStop(0,'white');ink.addColorStop(.35,'#ffffc9');ink.addColorStop(.57,'#ffde51');ink.addColorStop(1,'#ff8a15');
  c.strokeStyle='#521128';c.lineWidth=16;c.strokeText(family.name,0,-8);
  c.strokeStyle='#b8380c';c.lineWidth=8;c.strokeText(family.name,0,-12);
  c.fillStyle=ink;c.fillText(family.name,0,-12);
  sparkle(c,-149,-56,14);sparkle(c,121,21,11);
  c.restore();
}

const dawn:CutIn=(c,p,t,get,reduced)=>{
  const zoom=1+.053*t;
  const bg=get('stage/fury-dawn');
  c.fillStyle='#10283a'; c.fillRect(0,0,1280,720);
  if(bg.naturalWidth) c.drawImage(bg,640-640*zoom,360-360*zoom,1280*zoom,720*zoom);
  const shade=c.createLinearGradient(0,240,0,720);
  shade.addColorStop(0,'#0d222200');shade.addColorStop(1,'#040b2bd9');
  c.fillStyle=shade;c.fillRect(0,240,1280,480);
  const enter=ease(t/.31), launch=Math.pow(bound((t-.82)/.18),2);
  const x=324-366*(1-enter)+t*21;
  light(c,x,336,368,'#f4fbadec');
  c.save();
  c.translate(x,665);
  c.scale(1+.06*t,1+.06*t);
  drawAvatar(c,p.look??presetLook(p.outfit),{x:0,y:0,height:592,pose:'stand',right:true,
    time:reduced?0:1700*t,charge:enter*(1-launch),fire:launch});
  c.restore();
  const rise=ease((t-.055)/.3);
  const wx=839+325*(1-rise)+launch*352, wy=286+77*(1-rise)-launch*190;
  const motif=relicMotifs[p.weapon];
  if (!p.trial && festival(motif)) {
    const [light,shade,accent]=palette(p.weapon,p.form);
    c.save();c.translate(wx,wy);
    festivalHalo(c,motif,{light,shade,accent},t);
    c.restore();
  } else halo(c,wx,wy,t);
  const image=get(p.trial?'relic/'+p.trial:'weapon/'+artKey(p));
  if(p.weapon==='11' && !p.trial) {
    c.save();
    c.translate(wx,wy);
    c.rotate((rise-1)*.74+launch*.41-.24);
    cloudWreath(c,223,.09+t*.81,t*1.8);
    litTorch(c,get('vfx/'+artKey(p)),(392+35*t)*(.42+.58*rise+.15*launch),t*1720,.45*rise,reduced);
    c.restore();
  } else if(image.naturalWidth) {
    const size=(435+21*Math.sin(t*6)+24*t)*(.42+.58*rise+.15*launch);
    const ratio=size/Math.max(image.naturalWidth,image.naturalHeight);
    const w=image.naturalWidth*ratio,h=image.naturalHeight*ratio;
    c.save();
    c.translate(wx,wy);
    c.rotate((rise-1)*.68+.05*Math.sin(t*7)+launch*.31);
    c.shadowColor='#ff8f0a';c.shadowBlur=23;c.shadowOffsetY=6;
    c.drawImage(image,-w/2,-h/2,w,h);
    c.restore();
  }
  c.save();
  c.globalCompositeOperation='lighter';
  for(let i=0;i<46;i++) {
    const u=(i*.618+t*(1+i%3)*.39)%1;
    const x=u*1640-180, y=(i*251)%970-100-u*176;
    if(i%3===0) {
      c.lineWidth=i%4+1;c.strokeStyle='#ffc64889';c.beginPath();c.moveTo(x,y);
      c.lineTo(x-120,y+18);c.stroke();
    } else sparkle(c,x,y,2+5*Math.sin(u*Math.PI));
  }
  c.restore();
  title(c,p,t);
};

// Only timed presentation belongs here. Skins cannot change turn time or shot data.
const cutIns = new Map<string,CutIn>([['dawn',dawn]]);
export function paintUltimate(canvas:HTMLCanvasElement,p:Player,t:number,get:ImageSource,reduced:boolean) {
  const c=canvas.getContext('2d')!;
  c.clearRect(0,0,canvas.width,canvas.height);
  const paint=cutIns.get(p.ultimateSkin??'dawn')??dawn;
  canvas.style.opacity=String(Math.min(bound(t*10),bound((1-t)*8)));
  paint(c,p,reduced ? .6 : t,get,reduced);
}
