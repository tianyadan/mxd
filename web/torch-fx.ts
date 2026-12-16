import { effectScale, prefs } from './preferences';
import { flightRibbon, type ProjectileStyle, type RibbonPool } from './projectile';
import { branchFrame } from './flight-fx';
import type { Bullet, ShotSkill } from '../assets/scripts/online/arena';
import { torchFlame } from './torch-flame';

type Canvas=CanvasRenderingContext2D;
type Ribbon=ReturnType<typeof flightRibbon>;
const {sin,cos,PI}=Math;
const tau=2*PI;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const ease=(v:number)=>1-(1-clamp(v))**3;
const colors=['#ff2745','#ffcb12','#27e672','#00baff','#9543ff'];
const clouds=[
  ['#e5215b','#ff518a','#ffd6db'], ['#e3580a','#ffab15','#fff4a2'],
  ['#f38908','#ffe920','#fffddb'], ['#00a778','#60fb62','#fffec2'],
  ['#087fd7','#14f9e7','#e1fffe'], ['#9a25cf','#fd5cdb','#ffdff9'],
] as const;

function haze(c:Canvas,x:number,y:number,r:number,color:string) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}

function spark(c:Canvas,x:number,y:number,r:number,angle:number) {
  c.save();
  c.translate(x,y);c.rotate(angle);
  c.fillStyle='#ff9827';
  c.beginPath();c.moveTo(-r*.39,0);
  c.quadraticCurveTo(0,-r*.22,0,-r);
  c.quadraticCurveTo(.06*r,-r*.3,r*.39,0);
  c.quadraticCurveTo(0,r*.26,0,r*.85);
  c.quadraticCurveTo(0,r*.29,-r*.39,0);c.fill();
  c.beginPath();c.moveTo(-.15*r,0);c.lineTo(0,-.8*r);
  c.lineTo(.15*r,0);c.lineTo(0,.55*r);c.closePath();
  c.fillStyle='#fffde5';c.fill();
  c.restore();
}

function ring(c:Canvas,x:number,y:number,r:number,index:number,angle:number) {
  const color=colors[index%5]!;
  c.save();c.translate(x,y);c.rotate(angle);c.scale(r,r*(.75+.15*sin(angle)));
  c.beginPath();c.arc(0,0,1,0,tau);
  c.lineWidth=.37;c.strokeStyle='#441a50a8';c.stroke();
  c.lineWidth=.254;c.strokeStyle=color;c.stroke();
  c.beginPath();c.arc(0,0,.985,3.18,4.82);
  c.lineWidth=.107;c.strokeStyle='#ffffeb';c.stroke();
  c.restore();
}

function model(c:Canvas,img:HTMLImageElement) {
  if(img.naturalWidth) {
    c.drawImage(img,-.17857,-.5,.35714,1);
  } else {
    // The earliest animation frame may precede decode of the sprite.
    c.beginPath();c.moveTo(-.091,-.48);c.lineTo(.091,-.48);
    c.lineTo(.055,.48);c.lineTo(-.055,.48);c.closePath();
    c.fillStyle='#e62439';c.fill();
    c.strokeStyle='#48132a';c.lineWidth=.023;c.stroke();
    c.fillStyle='#fff3ff';c.fillRect(-.09,-.48,.18,.042);
    c.fillRect(-.064,.186,.128,.086);c.fillRect(-.045,-.425,.017,.6);
  }
}

export function litTorch(c:Canvas,img:HTMLImageElement,size:number,ms:number,charge:number,reduced:boolean) {
  c.save();
  c.rotate(47*PI/180);
  c.scale(size/480,size/480);
  const time=reduced?0:ms;
  c.translate(0,68);c.save();c.scale(448,448);
  model(c,img);
  c.restore();c.translate(0,-211);
  torchFlame(c,136,time*.008+.34,charge);
  if(!reduced){
    for(let i=0;i<5;i++){
      const u=(time/620+i*.618)%1;
      spark(c,(i%2?1:-1)*(34+u*43)+sin(i*36+u*5)*12,-u*(142+62*charge),
        (7+i+charge*7)*sin(u*PI),u*.72);
    }
    if(charge){
      for(let i=0;i<5;i++){
        const a=i*tau/5+time*.004;
        ring(c,cos(a)*(143-65*charge),sin(a)*(143-65*charge)-57,14+charge*14,i,a);
      }
    }
  }
  c.restore();
}

// The release wreath separates into individual drifting rings even after
// the leading torch has passed its highest point.
function releaseRings(c:Canvas,x:number,y:number,age:number,r:number) {
  const t=age/470;
  c.save();c.globalAlpha*=Math.min(1,(1-t)*1.7);
  for(let i=0;i<10;i++){
    const a=i*tau/10+t*.6, d=r*(.99+(i%2?2.55:3.7)*ease(t));
    ring(c,x+d*cos(a),y+d*sin(a)-t*r,r*(.72-.48*t),i,a);
  }
  c.restore();
}

// Resample the visible path by arc length. Rings are emitted at fixed
// positions along the curve, so dense samples at the apex never pile up.
function wake(c:Canvas,points:Ribbon,fx:ProjectileStyle,travel:number,phase:number) {
  const {radius:r,length}=fx;
  const first=points[0]!,last=points[points.length-1]!;
  const gradient=c.createLinearGradient(first.x,first.y,last.x,last.y);
  gradient.addColorStop(0,'#8dfffba6');gradient.addColorStop(1,'#81fff500');
  c.lineWidth=r*.42;c.strokeStyle=gradient;c.beginPath();
  for(const q of points)c.lineTo(q.x,q.y);
  c.stroke();
  const spacing=length/(9+11*effectScale());
  let i=1;
  const alpha=c.globalAlpha;
  for(let d=travel%spacing;d<length;d+=spacing){
    const w=1-d/length;
    while(i<points.length && points[i]!.weight>w)i++;
    if(i===points.length)break;
    const a=points[i-1]!,b=points[i]!;
    const u=(a.weight-w)/(a.weight-b.weight);
    const n=Math.round((travel-d)/spacing);
    const angle=n*2.4+phase*.24;
    const drift=sin(angle)*(1.33-w)*r*1.46;
    const x=a.x+(b.x-a.x)*u+b.nx*drift;
    const y=a.y+(b.y-a.y)*u+b.ny*drift;
    c.globalAlpha=alpha*Math.min(1,1.45*w);
    ring(c,x,y,r*(.18+w*.49)*(n%3===0?.63:1),n,angle);
    if(n%3===1 && effectScale()>.5)ring(c,x-b.nx*drift*1.65,y-b.ny*drift*1.65,r*.24,n+2,angle+.7);
  }
  c.globalAlpha=alpha;
}

// Two tapered, independently lit wakes follow the opposite ends of the
// whirling model. Layer short white and amber slivers over longer cyan arcs.
function gust(c:Canvas,col:string,phase:number){
  const width=.11+.018*sin(phase*1.8);
  c.save();
  const g=c.createLinearGradient(-.39,.28,0,-.51);
  g.addColorStop(0,'#18cec700');g.addColorStop(.6,'#1deedbbc');
  g.addColorStop(.91,col);g.addColorStop(1,'#fffad7');
  c.fillStyle=g;
  c.beginPath();c.moveTo(.07,-.47);
  c.bezierCurveTo(-.31,-.73,-.82,-.17,-.27,.39);
  c.bezierCurveTo(-.53,.03,-.35,-.48+width,.06,-.38);
  c.closePath();c.fill();
  for(let i=0;i<4;i++){
    c.rotate(.055*(1+sin(phase+i)));
    const r=.453+i*.041,end=-1.5-.085*i,start=end-1.6-.4*cos(phase+2*i);
    c.fillStyle=['#21fff6ad','#ffffffd9','#fffccaee','#57fff9c2'][i]!;
    c.beginPath();c.arc(0,0,r,start,end);
    c.quadraticCurveTo(-r*.85,-r*.87,r*cos(start),r*sin(start));c.fill();
  }
  c.restore();
}

// The burning heads trace mint vortices. Small coils stay on the real path
// instead of orbiting empty space when a volley curves back in the wind.
function flamePath(c:Canvas,points:Ribbon,fx:ProjectileStyle,spin:number,branch:number) {
  const r=fx.radius, head=points[0]!, tail=points[points.length-1]!;
  const grad=c.createLinearGradient(tail.x,tail.y,head.x,head.y);
  grad.addColorStop(0,'#1cff9900');
  grad.addColorStop(.24,'#068f5c83');
  grad.addColorStop(.76,'#1ffbd9bc');
  grad.addColorStop(1,'#fff7a0');
  c.beginPath();
  for(const side of [-1,1]) {
    for(let k=0;k<points.length;k++) {
      const q=points[side<0?k:points.length-1-k]!;
      const width=r*q.weight*(1.24*side+sin(spin*1.2-9*q.weight)*.37);
      c.lineTo(q.x+q.nx*width,q.y+q.ny*width);
    }
  }
  c.fillStyle=grad;c.fill();
  const n=3+Math.round(6*effectScale());
  const alpha=c.globalAlpha;
  let cursor=1;
  for(let i=0;i<n;i++) {
    const w=1-(i+.55)/n;
    while(cursor<points.length && points[cursor]!.weight>w)cursor++;
    if(cursor>=points.length)break;
    const a=points[cursor-1]!,b=points[cursor]!;
    const u=(a.weight-w)/(a.weight-b.weight);
    const angle=spin*1.46+w*10+branch*2.1;
    const s=r*(.7+.32*w);
    const x=a.x+(b.x-a.x)*u,y=a.y+(b.y-a.y)*u;
    c.globalAlpha=alpha*Math.min(1,1.64*w);
    c.save();c.translate(x,y);c.rotate(Math.atan2(-b.nx,b.ny));
    for(const side of [-1,1]){
      const color=side===-1?'#ffba27':'#1ad957';
      const segment=angle+(side<0?PI:0);
      c.beginPath();c.ellipse(0,0,s*.52,s*1.29,.28,segment,segment+PI*1.36);
      c.strokeStyle='#295534c4';c.lineWidth=r*.19;c.stroke();
      c.strokeStyle=color;c.lineWidth=r*.115;c.stroke();
      c.beginPath();c.ellipse(0,0,s*.52,s*1.29,.28,segment+.16,segment+1.18);
      c.strokeStyle='#ffffbb';c.lineWidth=r*.06;c.stroke();
    }
    c.restore();
  }
  c.globalAlpha=alpha;
}

// A golden curl with a jade underside chases the two ends of the torch.
function emberScroll(c:Canvas,spin:number) {
  const d=.59+.018*sin(spin*1.6);
  const g=c.createLinearGradient(-.56,0,.21,-.53);
  g.addColorStop(0,'#2effb600');g.addColorStop(.56,'#44ffcc');
  g.addColorStop(.9,'#fff3a2');g.addColorStop(1,'#ffab0a');
  c.beginPath();
  c.moveTo(-.57,.27);c.bezierCurveTo(-.83,-.16,-.31,-.8,.21,-d);
  c.bezierCurveTo(.48,-.45,.14,-.23,.09,-.42);
  c.bezierCurveTo(.16,-.35,.28,-.48,.15,-.51);
  c.bezierCurveTo(-.24,-.62,-.62,-.15,-.57,.27);
  c.fillStyle=g;c.fill();
  c.beginPath();c.arc(0,0,d+.053,3.55,4.83);
  c.lineWidth=.027;c.strokeStyle='#ffffc6';c.stroke();
  spark(c,.19,-d,.135,spin*.44);
}

function flyTorch(c:Canvas,points:Ribbon,fx:ProjectileStyle,age:number,
                         travel:number,branch:number,spinSign:number,reduced:boolean,ultimate:boolean){
  const {x,y,nx,ny}=points[0]!;
  const phase=reduced?0:age*.0116;
  if(points.length>1 && !reduced){
    if(ultimate) flamePath(c,points,fx,phase,branch);
    wake(c,points,fx,travel,phase);
  }
  c.translate(x,y);
  const length=fx.radius*(ultimate?2.72:2.45)+23;
  c.scale(length,length);
  // Follow the current tangent while retaining the original spin direction.
  // Wind can reverse horizontal motion without reversing the accumulated spin.
  const angle=PI/2+Math.atan2(-nx,ny)+spinSign*phase+(branch===0?0:branch===1?-.29:.29);
  c.rotate(angle);
  if(ultimate){
    haze(c,0,0,.81,'#0dfccbce');
    c.beginPath();c.arc(0,0,.54,0,tau);
    c.strokeStyle='#75ffe74f';c.lineWidth=.17;c.stroke();
  }
  haze(c,0,0,.72,fx.light+'80');
  for(let side=0;side<2;side++){
    c.save();
    if(side)c.rotate(PI);
    if(spinSign<0)c.scale(-1,1);
    if(!reduced && fx.tier>=4){
      c.save();c.globalAlpha*=.42;c.scale(1.21,1.21);c.rotate(-.25);
      gust(c,fx.accent,phase+side);c.restore();
    }
    gust(c,side?'#62fff5':fx.light,phase+side);
    if(ultimate)emberScroll(c,phase);
    if(!reduced){
      for(let i=0;i<4;i++){
        const p=(phase*.21+i*.25)%1;
        c.rotate(-.33-p*.3);
        spark(c,0,-.57-.056*sin(phase+i*3),.072*sin(p*PI),PI*.5);
      }
    }
    c.restore();
  }
  return {x,y,angle,length,phase};
}

// The dim trailing end of each cloud leads into an illuminated curl.
// Local radial coordinates let the same wreath frame the cut-in and the hit.
function cloud(c:Canvas,index:number){
  const [base,mid,light]=clouds[index%clouds.length]!;
  const g=c.createLinearGradient(-1.9,.52,.1,-.59);
  g.addColorStop(0,base+'00');g.addColorStop(.41,base);
  g.addColorStop(.76,mid);g.addColorStop(1,light);
  c.fillStyle=g;
  c.beginPath();c.moveTo(-2.36,.62);
  c.bezierCurveTo(-1.34,.56,-1.1,-.65,-.26,-.81);
  c.bezierCurveTo(.64,-.96,1.06,.03,.44,.52);
  c.bezierCurveTo(-.06,.92,-.77,.35,-.36,-.11);
  c.bezierCurveTo(-.13,-.36,.21,-.17,.15,.04);
  c.bezierCurveTo(.02,-.14,-.24,.1,-.04,.23);
  c.bezierCurveTo(.26,.41,.57,-.1,.16,-.35);
  c.bezierCurveTo(-.54,-.76,-.67,.93,-2.36,.62);c.fill();
  c.beginPath();c.moveTo(-1.76,.3);
  c.bezierCurveTo(-1.21,.16,-.88,-1.18,.22,-.73);
  c.bezierCurveTo(-.59,-.89,-.85,.21,-1.76,.3);c.fillStyle=light+'bc';c.fill();
  c.beginPath();c.moveTo(-.21,-.37);
  c.bezierCurveTo(.28,-.67,.75,.21,.02,.33);
  c.bezierCurveTo(.45,.05,.22,-.38,-.21,-.37);c.fillStyle='#fffdddba';c.fill();
}

export function cloudWreath(c:Canvas,r:number,t:number,offset:number){
  for(let i=0;i<6;i++){
    const u=clamp((t-.038*(i%3))/.94);
    if(!u)continue;
    const a=offset+i*tau/6+u*1.23+.13*sin(i*4.1+u*4);
    const distance=r*(.19+.58*ease(u)+.17*u+.072*sin(i*5.6+u*3));
    const scale=r*(.17+.26*ease(u))*(1+.15*cos(i*12+u*6));
    c.save();
    c.globalAlpha*=clamp(7*u)*clamp((1-u)*2.35);
    c.rotate(a);c.translate(0,-distance);c.scale(scale,scale);
    c.rotate(-.72+u*.79+.19*cos(i*1.73));
    haze(c,0,0,1.73,clouds[i]![1]+'b7');
    cloud(c,i);
    if(effectScale()>.4){
      c.translate(-.84,-.12);c.scale(.51,.51);c.rotate(-.55);cloud(c,i);
    }
    c.restore();
  }
}

// The first pulse opens at the point of contact. The colourful aftercloud
// climbs above it so a hit on the ground can show the whole curling crest.
function risingClouds(c:Canvas,r:number,t:number,branch:number) {
  const open=ease(t*2.2);
  c.save();
  c.globalAlpha*=clamp((1-t)*3.4);
  c.translate(0,-r*.52*open);
  const count=!branch && effectScale()>.5?10:6;
  for(let i=0;i<count;i++) {
    const u=clamp(t-(i%3)*.041);
    if(!u)continue;
    const a=i*tau/count+.47*branch+u*.68;
    const d=r*ease(u*2)*(.85+.1*cos(i*7+u*4));
    const x=cos(a)*d, y=sin(a)*.76*d;
    const index=(i+branch*2)%6;
    const size=r*(.27+.21*ease(u*3))*(1+.17*cos(i*12+u*6));
    c.save();c.translate(x,y);
    c.globalAlpha*=clamp(u*9);
    haze(c,0,0,size*1.94,clouds[index]![1]+'e2');
    c.rotate(a+u*1.05);c.scale(size,size);
    cloud(c,index);
    c.restore();
  }
  const hot=r*(.35+.62*open)*(1-t);
  haze(c,0,0,hot*1.53,'#ff6308df');
  haze(c,0,0,hot,'#ffff86f3');
  c.restore();
}

function kindle(c:Canvas,x:number,y:number,r:number,t:number) {
  c.save();c.translate(x,y);
  c.globalAlpha*=clamp((1-t)*2.2);
  haze(c,0,0,r*4*(1-t),'#f0ffa7');
  for(let i=0;i<5;i++) {
    c.save();
    c.rotate(tau*(i/5+t*.24));
    c.translate(0,-r*(.9+2.69*ease(t)));
    c.scale(r*.82,r*.82);
    cloud(c,i);
    spark(c,.31,.1,.69,t);
    c.restore();
  }
  c.restore();
}

function bloomTorch(c:Canvas,sheet:HTMLImageElement,fx:ProjectileStyle,ms:number,duration:number,
                           branch:number,ultimate:boolean,reduced:boolean){
  const r=fx.bloom*(reduced ? .75 : 1),t=reduced ? .29 : ms/duration;
  c.save();
  if(ultimate)risingClouds(c,r,t,branch);
  c.rotate(branch*.87);
  haze(c,0,0,r*1.15,'#ff7b0d'+Math.round(205*(1-t)**2).toString(16).padStart(2,'0'));
  if(sheet.naturalWidth){
    // Blended adjacent atlas frames hide stepping at 60 Hz.
    const frame=t*15;
    const i=Math.floor(frame);
    const size=r*2.22;
    for(let j=i;j<=Math.min(15,i+1);j++){
      c.save();
      c.globalAlpha*=j===i?1-(frame-i)**2:frame-i;
      c.drawImage(sheet,j%4*192,Math.floor(j/4)*192,192,192,-size/2,-size/2,size,size);
      c.restore();
    }
  }else{
    haze(c,0,0,r*ease(.09+t*2.8),'#ff6414eb');
  }
  if(!reduced){
    const n=Math.ceil((16+fx.tier)*effectScale());
    for(let i=0;i<n;i++){
      const u=clamp(t*1.24-(i%4)*.041);
      const a=tau*i/n+sin(i*31)*.27+.17*t;
      const d=r*ease(u)*(.76+.44*cos(i*2.2));
      spark(c,cos(a)*d,sin(a)*d+r*.42*u*u,r*(.065+.07*(i%3))*sin(u*PI)*(1-u),a-PI/2);
    }
  }
  if(ultimate && t>.07)cloudWreath(c,r,(t-.07)/.93,-.46+branch*.51);
  if(fx.tier>=5 && !reduced && t>.32){
    const u=(t-.32)/.68;
    c.save();c.globalAlpha*=sin(u*PI)*(1-u);
    c.beginPath();c.arc(0,0,r*(.2+.89*ease(u)),0,tau);
    c.lineWidth=r*.028;c.strokeStyle='#fff298';c.stroke();
    c.restore();
  }
  c.globalAlpha*=clamp((.77-t)*2.4);
  const core=r*(.09+.53*sin(clamp(t*1.69)*PI));
  haze(c,0,0,core,'#ffffaa');
  c.fillStyle='#fffacd';
  c.beginPath();
  for(let i=0;i<36;i++){
    const a=tau*i/36;
    const reach=i%2?.18:.46+.36*cos(i*5.8);
    c.lineTo(core*reach*cos(a),core*reach*sin(a));
  }
  c.closePath();c.fill();
  haze(c,0,0,core*.55,'#ffffff');
  c.restore();
}

// Draw *all* wind and ribbons before the models. Close shots can cross,
// particularly near the boss. The last wake must not cover the lead torch.
export function torchVolley(c:Canvas, image:(key:string)=>HTMLImageElement, pool:RibbonPool, fx:ProjectileStyle,
                            bullets:Bullet[], elapsed:number, flightMs:number, reduced:boolean, skill:ShotSkill){
  const ultimate=skill==='ultimate';
  const models:ReturnType<typeof flyTorch>[]=[];
  const split=bullets.length>1 && bullets[0]!.delay===bullets[1]!.delay;
  const last=bullets[bullets.length-1]!.delay;
  for(const [index,b] of bullets.entries()){
    const {path,delay}=b;
    const branch=split?index%3:0;
    const frame=branchFrame(b,elapsed,flightMs,last,fx);
    if(!frame)continue;
    const {end,age,after,duration,progress}=frame;
    c.save();
    if(after<0){
      if(!reduced && age<470 && !branch){
        if(ultimate)kindle(c,path[0]!.x,path[0]!.y,fx.radius,age/470);
        releaseRings(c,path[0]!.x,path[0]!.y,age,fx.radius);
      }
      const points=flightRibbon(path,progress,prefs.trails&&!reduced?fx.length:0,pool);
      const cursor=progress*(path.length-1);
      let travel=0;
      for(let j=0;points.length>1 && j<cursor;j++){
        const a=path[j]!,next=path[j+1]!;
        travel+=Math.hypot(next.x-a.x,next.y-a.y)*Math.min(1,cursor-j);
      }
      const spinSign=path.length>1 && path[1]!.x<path[0]!.x ? -1 : 1;
      models.push(flyTorch(c,points,fx,age,travel,branch,spinSign,reduced,ultimate));
    }else{
      c.translate(end.x,end.y);
      if(delay<last)c.globalAlpha*=clamp((duration-after)/110);
      bloomTorch(c,image('vfx/torch-embers'),fx,after,duration,branch,ultimate,reduced);
    }
    c.restore();
  }
  for(const pose of models){
    c.save();
    c.translate(pose.x,pose.y);c.scale(pose.length,pose.length);c.rotate(pose.angle);
    model(c,image(fx.image));
    haze(c,0,-.465,.17,'#ceffffe8');
    if(ultimate) {
      c.translate(0,-.46);c.rotate(-.38);
      torchFlame(c,.285,pose.phase,.65);
    }
    c.restore();
  }
}
