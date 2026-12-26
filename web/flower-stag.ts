import { ground } from '../assets/scripts/online/arena-aim';
import type { Arena, Point, Target } from '../assets/scripts/online/arena';
import type { ArtCue } from './battle-art';
import { drawStag, stagMotion } from './flower-stag-rig.mjs';
import { bossSpell } from './boss-fx';

type Ctx=CanvasRenderingContext2D;
const { PI, sin, cos, min, max }=Math;
const TAU=2*PI;
const unit=(n:number)=>max(0,min(1,n));

function light(c:Ctx,x:number,y:number,r:number,color='#73ffe1') {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#fffedb');
  g.addColorStop(.36,color+'a6');
  g.addColorStop(1,color+'00');
  c.fillStyle=g;
  c.fillRect(x-r,y-r,r*2,r*2);
}

function star(c:Ctx,x:number,y:number,r:number) {
  c.save();c.translate(x,y);c.scale(r,r);
  c.fillStyle='#fffad1';
  c.beginPath();
  c.moveTo(0,-1.36);
  c.quadraticCurveTo(.09,-.11,1,0);
  c.quadraticCurveTo(.09,.11,0,1.36);
  c.quadraticCurveTo(-.09,.11,-1,0);
  c.quadraticCurveTo(-.09,-.11,0,-1.36);
  c.fill();c.restore();
}

function seal(c:Ctx,x:number,y:number,r:number,spin:number,channel:boolean) {
  c.save();c.translate(x,y);
  c.rotate(spin);c.scale(r,r);
  c.beginPath();c.arc(0,0,.84,0,TAU);
  c.fillStyle=channel?'#672c2088':'#003f4a87';c.fill();
  c.strokeStyle=channel?'#ffbc36':'#61f6cb';
  c.fillStyle=channel?'#fb924736':'#8ffcc832';
  c.lineWidth=.039;
  c.beginPath();c.arc(0,0,.85,0,TAU);c.fill();c.stroke();
  c.strokeStyle='#fffcbd';
  c.lineWidth=.024;
  for(let i=0;i<8;i++) {
    c.rotate(PI/4);
    c.beginPath();c.moveTo(0,-.15);c.bezierCurveTo(.26,-.48,.25,-.72,0,-1);
    c.bezierCurveTo(-.25,-.72,-.26,-.48,0,-.15);
    c.fill();c.stroke();
    star(c,0,-.9,.075);
  }
  c.restore();
}

// Weapon/19-06 is painted diagonally. Both the cast arc and the particles
// originate from the jewel after floating, aiming, rotation and mirroring.
function staff(c:Ctx,sprite:HTMLImageElement,pose:ReturnType<typeof stagMotion>,
  mirror:number,channel:boolean,reduced:boolean) {
  const {breath,dx,dy,strike,wound,staffCharge,fall,clock}=pose;
  const charge=reduced?0:staffCharge;
  const angle=-1.16+.06*breath+.47*charge-strike*.88+wound*.32;
  const x=-137+dx*.4,y=-100+dy*.5+6*breath-charge*23+(reduced?0:fall*80);
  const from={x:mirror*(x+57*(cos(angle)+sin(angle))),y:y+57*(sin(angle)-cos(angle))};
  if(channel||charge>.2) {
    seal(c,from.x*mirror,from.y,34+charge*35,clock*.68,channel);
    light(c,from.x*mirror,from.y,45+charge*24,channel?'#ffb843':'#80ffe4');
  }
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.beginPath(); c.ellipse(0,0,26,7,-angle+.2,0,TAU);
  c.lineWidth=3;c.strokeStyle='#184f45';c.stroke();
  c.lineWidth=1.6;c.strokeStyle='#ffed9a';c.stroke();
  if(sprite.naturalWidth) c.drawImage(sprite,-42,-108,150,150);
  const spin=clock*4;
  star(c,26*cos(spin-angle),7*sin(spin-angle),5);
  star(c,57,-57,6+2.8*breath+9*charge);
  c.restore();
  return from;
}

function bolt(c:Ctx,from:Point,to:Point,t:number,bloom:boolean) {
  const k=unit((t-.27)/.43);
  if(k<=0 || k>=1) return;
  const height=bloom?175:74;
  const point=(u:number)=>({
    x:from.x+(to.x-from.x)*u,
    y:from.y+(to.y-from.y)*u-4*u*(1-u)*height,
  });
  const head=point(k);
  const trail=c.createLinearGradient(head.x,head.y,from.x,from.y);
  trail.addColorStop(0,bloom?'#ffe474':'#73ffe8');
  trail.addColorStop(.3,'#c0ffe900');
  for(const side of [-1,1,0]) {
    c.beginPath();
    for(let i=0;i<=26;i++) {
      const p=point(max(0,k-.011*i));
      c.lineTo(p.x,p.y+side*12*sin(i*.34));
      if(side===1&&i%5===2) star(c,p.x,p.y-12*sin(i*.8),7-.22*i);
    }
    c.strokeStyle=trail;c.lineWidth=side?3:9;c.stroke();
  }
  light(c,head.x,head.y,37,bloom?'#ffc044':'#5cffc7');
  if(bloom) seal(c,head.x,head.y,26,k*PI,true);
  else {
    const prev=point(k-.01);
    c.save();c.translate(head.x,head.y);c.rotate(Math.atan2(head.y-prev.y,head.x-prev.x));
    c.beginPath();c.moveTo(24,0);c.lineTo(-18,-10);c.lineTo(-7,0);c.lineTo(-18,10);c.closePath();
    c.fillStyle='#4ae4c2';c.fill();c.lineWidth=2.5;c.strokeStyle='#fff8b2';c.stroke();
    c.restore();
  }
}

function spell(c:Ctx,a:Arena,boss:Target,cue:ArtCue,from:Point,reduced:boolean) {
  const to=cue.to,t=unit(cue.t);
  if(cue.proximity) {
    bossSpell(c,'01',{x:boss.x,y:ground-44},t,reduced,true);
    return;
  }
  if(!to) return;
  const bloom=!!(cue.party||cue.spell?.includes('万花'));
  const branch=cue.spell?.includes('飞枝') || cue.spell?.includes('藤圈');
  const targets=bloom?a.players.filter(p=>p.hp).map(p=>({x:p.x,y:ground-48})):[to];
  for(const at of targets) {
    if(!reduced) bolt(c,from,at,t,bloom);
    const v=unit((t-.63)/.37);
    if(branch) bossSpell(c,'01',at,unit((t-.43)/.57),reduced);
    if(v<=0) continue;
    c.save();c.globalAlpha*=min(1,(1-v)*5);
    const r=reduced?58:36+v*(bloom?66:36);
    if(!branch) seal(c,at.x,at.y,r,reduced?0:v*1.5,bloom);
    light(c,at.x,at.y,r,bloom?'#ffb33e':'#74ffcb');
    if(!reduced) for(let i=0;i<14;i++) {
      const theta=i*2.4;
      const x=at.x+(r+i*2)*cos(theta),y=at.y+(r+i*2)*sin(theta)-42*v;
      if(i%3===0) star(c,x,y,10);
      else {
        c.beginPath();c.ellipse(x,y,4,11,theta+v*4,0,TAU);
        c.fillStyle=i%2?'#fff8c0':'#47d296';c.fill();
        c.lineWidth=1.3;c.strokeStyle='#874f2599';c.stroke();
      }
    }
    c.restore();
  }
}

export function flowerStag(c:Ctx,load:(id:string)=>HTMLImageElement,a:Arena,boss:Target,
  cue:ArtCue,now:number,reduced:boolean) {
  const attacking=cue.kind==='attack'||cue.kind==='cast';
  const focus=attacking?cue.to:a.players.find(p=>p.id===a.active);
  const mirror=focus && focus.x>boss.x?-1:1;
  const pose=stagMotion(mirror<0 && cue.walkBy ? {...cue,walkBy:-cue.walkBy}:cue,now,reduced);
  const sheet=load('boss/01-rig');
  const {fall,clock,breath,wound}=pose;
  const channel=!!cue.spell?.includes('万花');
  c.save();
  c.globalAlpha*=1-fall;
  c.translate(boss.x,ground); c.scale(mirror,1);
  c.fillStyle='#3712166b';
  c.beginPath();c.ellipse(0,0,112,13,0,0,TAU);c.fill();
  if(channel || boss.guarded || cue.kind==='phase') {
    c.save();c.globalAlpha*=.78;
    seal(c,0,-129,144+4*breath,-clock*.32,channel);
    c.restore();
  }
  c.save(); c.scale(.47,.47);
  let head={x:0,y:-557};
  if(sheet.naturalWidth) head=drawStag(c,sheet,pose,reduced);
  else {
    const image=load('boss/01');
    if(image.naturalWidth)c.drawImage(image,-275,-598,690,606);
  }
  c.restore();
  if(!reduced) {
    for(let i=0;i<12;i++) {
      const u=(clock*.32+i*.38)%1;
      const x=sin(i*2.41+u)*154,y=-u*254;
      star(c,x,y,(a.phase===3?7:4)*sin(PI*u));
    }
    if(wound>0) light(c,-32,-132,wound*105,'#ff7642');
  }
  if(cue.kind==='interrupt') for(let i=0;i<3;i++) {
    const turn=clock*4+i*TAU/3;
    star(c,-40+65*cos(turn),-236+12*sin(turn),15);
  }
  const from=staff(c,load('weapon/19-06'),pose,mirror,channel,reduced);
  c.restore();
  if(attacking) spell(c,a,boss,cue,{x:boss.x+from.x,y:ground+from.y},reduced);
  if(cue.kind!=='dead') return {x:boss.x+mirror*.47*head.x,y:ground+.47*head.y};
}
