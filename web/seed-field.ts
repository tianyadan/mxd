import type { Arena, Target } from '../assets/scripts/online/arena';
import { ground } from '../assets/scripts/online/arena-aim';
import { canalCapacity, dewGoal, watchGoal, lampCapacity, windGate } from '../assets/scripts/online/first-seed';

type Ctx=CanvasRenderingContext2D;
const tau=2*Math.PI;
function disk(c:Ctx,x:number,y:number,w:number,h:number,fill:string|CanvasGradient,rim?:string,line=2) {
  c.beginPath(); c.ellipse(x,y,w,h,0,0,tau);
  c.fillStyle=fill;c.fill();
  if(rim){ c.strokeStyle=rim;c.lineWidth=line;c.stroke(); }
}
function gold(c:Ctx,r:number) {
  const g=c.createLinearGradient(0,-r,0,r);
  ['#fffada','#ffe264','#ce7021','#ffce5a'].forEach((v,i)=>g.addColorStop(i/3,v));
  return g;
}
function drop(c:Ctx,r:number,lit:boolean) {
  c.save();c.scale(r,r);
  c.beginPath();c.moveTo(0,-1.32);c.bezierCurveTo(-.15,-.86,-.84,-.31,-.84,.16);
  c.arc(0,.16,.84,Math.PI,0,true);c.bezierCurveTo(.84,-.31,.15,-.86,0,-1.32);
  const g=c.createLinearGradient(0,-1,0,1);
  g.addColorStop(0,lit?'#ffffef':'#41606a');g.addColorStop(.55,lit?'#1ceaff':'#284054');g.addColorStop(1,lit?'#1267d6':'#223545');
  c.fillStyle=g;c.fill();c.strokeStyle=lit?'#e1fffa':'#8bb7a3';c.lineWidth=.1;c.stroke();
  if(lit) disk(c,-.34,.03,.14,.22,'white');
  c.restore();
}
function petals(c:Ctx,n:number,r:number,fill:string,outline:string) {
  c.save();
  for(let i=0;i<n;i++) {
    c.rotate(tau/n);
    disk(c,0,-r*.6,r*.24,r*.46,fill,outline,1.5);
    disk(c,-r*.07,-r*.78,r*.05,r*.14,'#ffffffb0');
  }
  c.restore();
}

function moon(c:Ctx,r:number) {
  c.save();c.scale(r,r);
  c.beginPath();c.moveTo(.3,-.96);
  c.bezierCurveTo(-.52,-.41,.1,.66,.98,.17);
  c.bezierCurveTo(.64,1.66,-1.12,1.02,-.99,-.09);
  c.bezierCurveTo(-.92,-.82,-.28,-1.13,.3,-.96);
  c.fillStyle='#fff8a9';c.fill();c.restore();
}

function night(c:Ctx,a:Arena,ms:number) {
  const sky=c.createLinearGradient(0,0,0,710);
  sky.addColorStop(0,'#050e40ed');sky.addColorStop(.6,'#202470b8');sky.addColorStop(1,'#070a2b98');
  c.fillStyle=sky;c.fillRect(0,0,a.width,720);
  c.save();c.translate(815,205);
  c.shadowColor='#ffeda3';c.shadowBlur=25;moon(c,36);c.restore();
  for(let i=0;i<110;i++) {
    const pulse=1+Math.sin(i+ms/840);
    const x=(i*127)%a.width+6*Math.cos(i+ms/600);
    const y=90+(i*137)%415+6*pulse;
    disk(c,x,y,4*pulse,4*pulse,'#ffea8a31');
    disk(c,x,y,1.3*pulse,1.3*pulse,y>300?'#fff7a1':'#fff');
  }
}

function lantern(c:Ctx,fire:number,ms:number) {
  c.save();
  const glow=c.createRadialGradient(0,0,9,0,0,84);
  glow.addColorStop(0,'#ffc458bf');glow.addColorStop(1,'#ffc13a00');
  disk(c,0,0,84,84,glow);
  petals(c,8,46,fire>2?'#ad5592':'#e94841','#4a1d43');
  disk(c,0,0,32,34,'#7e3026','#ffe397',3);
  disk(c,0,3,19,23,'#ff920d','#ffe65d');
  c.rotate(.1*Math.sin(ms/190));
  c.beginPath();c.moveTo(-12,6);c.bezierCurveTo(-13,-5,3,-11,-1,-23);
  c.bezierCurveTo(16,-11,19,11,5,16);c.bezierCurveTo(-1,19,-11,17,-12,6);
  c.fillStyle='#fff9bd';c.fill();
  c.restore();
  for(let i=0;i<lampCapacity;i++)
    disk(c,12*(i-2.5),51,5,5,i<fire?'#ffe955':'#382447','#ffa255',1.5);
}

// The two wheels actually feed the bed. Their speed and paired water jewels
// identify the favorable current without requiring the player to read color.
export function canal(c:Ctx,a:Arena,ms:number) {
  c.save();
  if(a.watch) night(c,a,ms);
  c.translate(805,ground);
  const goal=dewGoal(a);
  for(let i=0;i<10;i++) {
    c.save();c.translate(85*(i<5?i-5:i-4),-7);c.rotate(.17*Math.sin(i+ms/600));
    disk(c,-6,-4,10,5,'#5a9f44','#386532');
    disk(c,7,-9,7,10,'#9fd751','#386532');
    c.translate(0,-22);
    if(a.watch || Math.abs(i-4.5)<a.progress*5/goal){
      petals(c,5,14,a.watch?'#af98ff':'#ffad85','#a74256');
      disk(c,0,0,5,5,'#ffec89');
    }
    c.restore();
  }
  for(const side of [-1,1]) {
    c.save();c.scale(side,1);
    const fast=(side>0)===(windGate(a)==='east');
    c.globalAlpha=a.watch ? .45 : 1;
    for(const [width,color] of [[21,'#512e28'],[17,'#f4b550'],[12,'#174159'],[7,fast?'#1ce8ef':'#6f9daf']] as const) {
      c.beginPath();c.moveTo(42,-8);c.bezierCurveTo(130,-44,245,-12,272,-108);
      c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    c.setLineDash([9,24]);c.lineDashOffset=ms/(fast?15:36);c.lineWidth=3;c.strokeStyle='#c5fffa';c.stroke();
    c.restore();
  }
  c.translate(0,-146);
  c.fillStyle='#133f3ff0';c.strokeStyle=gold(c,40);c.lineWidth=3;
  c.beginPath();c.roundRect(-93,-35,186,69,20);c.fill();c.stroke();
  if(a.watch) {
    for(let i=0;i<watchGoal;i++) {
      c.save();c.translate((i-1.5)*40,0);
      disk(c,0,0,17,17,i<a.progress?'#ae5527':'#132444',i<a.progress?'#ffd368':'#608daa');
      if(i<a.progress) moon(c,11);
      else { c.globalAlpha=.45;moon(c,9); }
      c.restore();
    }
    c.restore();
    return;
  }
  const spacing=168/goal;
  for(let i=0;i<goal;i++){
    c.save();c.translate((i-(goal-1)/2)*spacing,-9);drop(c,spacing*.48,a.progress>i);c.restore();
  }
  for(let i=0;i<canalCapacity;i++){
    c.beginPath();c.roundRect((i-2)*31-13,13,26,10,3);
    c.fillStyle=i>=a.durability?'#0b2128':a.durability<=2?'#ff6947':'#a3ef6d';c.fill();
  }
  c.restore();
}

export function seedObject(c:Ctx,a:Arena,t:Target,ms:number) {
  if(!a.seedTrial || !['heart','patch','plant','west','east'].includes(t.id)) return false;
  c.save();c.translate(t.x,t.y);
  const r=t.radius, pulse=Math.sin(ms/320);
  if(t.lit) {
    const g=c.createRadialGradient(0,0,10,0,0,r*1.65);
    g.addColorStop(0,'#fff89d');g.addColorStop(1,'#ffe64900');
    disk(c,0,0,r*1.65,r*1.65,g);
  }
  if(t.kind==='ground') {
    disk(c,0,3,r,15,'#532619','#ffdc69',4);
    disk(c,0,0,r*.9,9,t.id==='patch'?'#3adcec':'#b86d3e','#fffac6');
    if(t.id==='patch'){
      c.translate(0,-22);
      disk(c,0,0,26,26,gold(c,26),'#6e3616');
      disk(c,0,0,20,20,'#16795e','#fff4b7');
      if(a.turn===1 || a.watch) {
        disk(c,0,0,20,20,'#482771','#fff1ac');
        if(a.watch) petals(c,6,16,'#9accff','#5789fe');
        else moon(c,14);
      } else for(let i=0;i<2;i++) { c.fillStyle='#ffffcb';c.fillRect(-13,-4,26,8);c.rotate(Math.PI/2); }
    } else {
      for(const side of [-1,1]){
        c.save();c.scale(side,1);c.translate(0,-9);c.rotate(-.65+side*.06*pulse);
        disk(c,22,0,24,11,'#79d43f','#296645');disk(c,22,-4,15,3,'#d6fb75');c.restore();
      }
      disk(c,0,-28+3*pulse,12,16,gold(c,32),'#a55417');
    }
  } else if(t.id==='heart'){
    c.rotate(pulse*.09);
    petals(c,8,46,'#469656','#103d36');c.rotate(.4);
    petals(c,6,35,'#ff9a9e','#922347');
    disk(c,0,0,15,15,gold(c,15),'#fff8c2');
    disk(c,0,0,9+pulse,9+pulse,'#ff5025','#fff9a6');
  } else if(a.watch && (t.id==='west' || t.id==='east')) {
    lantern(c,a.watch[t.id],ms);
  } else {
    const fast=t.id===windGate(a);
    c.save();c.rotate(ms/(fast?800:1950)*(t.id==='east'?1:-1));
    disk(c,0,0,40,40,gold(c,42),'#58291a',4);
    petals(c,10,46,fast?'#55ccab':'#5498b2','#483329');
    c.restore();
    disk(c,0,0,30,30,'#184668','#ffea92',3);
    if(fast) for(const x of [-11,11]) { c.save();c.translate(x,1);drop(c,12,true);c.restore(); }
    else drop(c,16,true);
  }
  c.restore();return true;
}
