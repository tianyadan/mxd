import type { DuelMap, Solid, XY } from '../assets/scripts/online/duel-shapes';

type Canvas = CanvasRenderingContext2D;
type Ink = string | CanvasGradient;
const tau = Math.PI*2;
const iron = '#49233b';
const gilt = ['#fff7b4','#ffc64c','#dc7621','#ffe897','#a93b15'];
const copper = ['#ffe797','#e98839','#92342c','#512037','#c5733a'];
const jade = ['#e2ffff','#7ff2ff','#1798c9','#164288','#271a61'];

// Local paint coordinates are measured from the clipped solid's upper left.
// Axles and sails use the first edge as a tangent so paint rotates with it.
export class Painter {
  constructor(readonly c:Canvas) {}
  grad(x:number,y:number,X:number,Y:number,colors:string[]) {
    const g=this.c.createLinearGradient(x,y,X,Y);
    colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));
    return g;
  }
  band(y:number,h:number,colors:string[]) { return this.grad(0,y,0,y+h,colors); }
  radial(x:number,y:number,r:number,colors:string[]) {
    const g=this.c.createRadialGradient(x,y,0,x,y,r);
    colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));
    return g;
  }
  end(fill?:Ink,stroke?:Ink,width=2) {
    const c=this.c;
    if(fill){c.fillStyle=fill;c.fill();}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
  }
  oval(x:number,y:number,rx:number,ry:number,fill?:Ink,stroke?:Ink,width=2) {
    this.c.beginPath();this.c.ellipse(x,y,rx,ry,0,0,tau);this.end(fill,stroke,width);
  }
  ring(x:number,y:number,r:number,fill?:Ink,stroke?:Ink,width=2) {
    this.oval(x,y,r,r,fill,stroke,width);
  }
  rect(x:number,y:number,w:number,h:number,fill:Ink,r=0,stroke?:Ink,width=2) {
    const c=this.c;
    c.beginPath();if(r>0)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);
    this.end(fill,stroke,width);
  }
  path(values:number[],fill?:Ink,stroke?:Ink,width=2) {
    const c=this.c;c.beginPath();
    for(let i=0;i<values.length;i+=2)c.lineTo(values[i]!,values[i+1]!);
    if(fill)c.closePath();
    this.end(fill,stroke,width);
  }
  line(values:number[],stroke:Ink,width=2) {this.path(values,undefined,stroke,width);}
  glint(x:number,y:number,r:number,color='#fffcd5') {
    this.path([x-r,y,x-r*.2,y-r*.2,x,y-r*1.26,x+r*.2,y-r*.2,x+r,y,x+r*.2,y+r*.2,x,y+r*1.26,x-r*.2,y+r*.2],color);
  }
  bolt(x:number,y:number,r=4) {
    this.ring(x,y,r,this.band(y-r,r*2,gilt),iron,1.4);
    this.ring(x-r*.24,y-r*.48,r*.3,'#fffce5');
  }
  gem(x:number,y:number,r:number,tints=jade) {
    this.ring(x,y,r,this.band(y-r,r*2,gilt),iron,Math.max(1.6,r*.08));
    const tint=this.radial(x-r*.23,y-r*.4,r*1.3,tints);
    this.ring(x,y,r*.8,tint,iron,r*.09);
    this.oval(x-r*.13,y-r*.46,r*.34,r*.16,'#ffffffbf');
    this.glint(x+r*.42,y-r*.33,r*.18);
  }
}

// A riveted casing with a second illuminated ring behind the radial cogs.
function gear(b:Painter,size:number,blue:boolean) {
  const c=b.c,r=size/2;c.translate(r,r);c.scale(r/70,r/70);
  const face=b.band(-70,140,blue?['#75f4ff','#1c7d9c','#213758','#151937']:copper);
  b.ring(0,0,73,face);
  b.ring(0,0,63,b.band(-65,130,gilt),iron,3);
  b.ring(0,0,54,b.band(-55,110,['#2b1437','#562238','#ab4e27']),iron,3);
  for(let i=0;i<12;i++) {
    c.save();c.rotate(i*tau/12);
    b.rect(-7,-61,14,24,b.grad(-7,0,7,0,gilt),3,iron,2.1);
    b.bolt(0,-57,3.7);
    c.restore();
  }
  b.ring(0,0,42,b.band(-40,80,blue?jade:gilt),iron,3);
  b.ring(0,0,34,face,iron,2);
  for(let i=0;i<8;i++){
    const a=(i+.5)*tau/8;
    b.bolt(Math.cos(a)*29,Math.sin(a)*29,3.2);
  }
  b.gem(0,0,23,blue?jade:['#fffbd3','#ffaf2e','#ff5728','#9e1717']);
  b.glint(-41,-43,10);
}

function beam(b:Painter,points:XY[],x:number,y:number,part:string) {
  const [u,v]=points[0]!,[U,V]=points[1]!;
  const length=Math.hypot(U-u,V-v),c=b.c;
  c.translate(u-x,v-y);c.rotate(Math.atan2(V-v,U-u));
  if(part==='tendril') {
    b.rect(0,0,length,18,b.band(0,18,['#5fd5ff','#fffdff','#cb79ea','#7b2894']));
    for(let i=0;i<length;i+=19)b.ring(i,9,6,b.band(3,12,['#ff94d5','#fff5e2','#9743ab']),'#ad2875',1.5);
  }else if(part==='sail'){
    b.rect(-1,0,158,42,b.band(0,40,['#fff598','#fffac5','#fffef6','#f1b559']));
    b.path([51,10,154,10,154,37,51,23],'#fffcde');
    for(let i=0;i<5;i++){
      const n=54+20*i;
      b.rect(n,6,10,35,b.band(6,33,['#ffc260','#ed5e2d','#b53d26']));
      b.line([n+2,7,n+2,37],'#ffe38a',1.3);
    }
    b.line([50,22,157,37],'#bd5e29',3);
    b.rect(-1,0,156,10,b.band(0,10,copper),0,iron);
    for(const n of [54,104,144])b.bolt(n,5,3);
  }else if(part==='chain'){
    const count=Math.round(length/46);
    b.rect(-1,-1,length+2,38,b.band(0,36,['#4e2133','#2e152d','#1f1634','#654137']));
    for(let j=0;j<=count;j++){
      const k=j*length/count;
      b.rect(k-26,2,52,32,b.band(2,31,copper),12,iron,3);
      b.rect(k-17,10,34,16,b.band(10,16,['#190d2a','#381831','#904535']),8,'#532939');
      b.rect(k-33,11,25,14,b.band(10,16,gilt),5,iron);
      b.line([k-13,5,k+12,5],'#ffeaaf',2);
      b.bolt(k-21,18,3);
    }
  }else if(part==='walkway'){
    b.rect(0,0,length,30,'#521c1b');
    for(let j=0;j<length;j+=17) {
      b.rect(j,0,17,28,b.band(0,28,['#ffda72','#bd6730','#84451e','#57332b']),3,'#52262a');
      b.line([j+4,5,j+4,12],'#ffed9d',2);
      b.bolt(j+8,18,3);
    }
  }else{
    const h=part==='orbit'?16:30;
    b.rect(-1,-3,length+3,h+7,b.band(0,h,part==='shaft'?copper:gilt));
    b.line([1,7,length,7],iron,3);
    for(let k=0;k<length;k+=23)b.bolt(k+8,7,3);
    if(part==='orbit')b.line([3,11,length-3,11],'#fff4a4',2);
  }
}

function bulwark(b:Painter,w:number,h:number) {
  b.rect(0,0,w,h,b.band(0,h,['#a35637','#6b2633','#441f32','#201935']));
  for(let j=0;j<w;j+=106) {
    b.rect(j+4,8,100,h-20,b.grad(j,0,j+104,0,copper),12,iron,3);
    b.rect(j+15,34,76,50,b.band(34,50,['#56202a','#3d2535','#c3662a']),9,iron,3);
    for(const x of [j+17,j+89])for(const y of [26,88])b.bolt(x,y,4);
    b.gem(j+53,56,20);
    for(const y of [43,55,67])for(const x of [j+18,j+75])b.rect(x,y,13,4,'#291634',2);
  }
  b.rect(0,h-13,w,11,b.band(h-13,11,copper),0,iron);
  b.rect(0,1,w,19,b.band(0,20,gilt),0,iron,3);
  for(let j=0;j<w;j+=31) {
    b.rect(j,2,5,15,'#75302a');
    b.bolt(j+15,10,3.5);
  }
}

function shutters(b:Painter,x:number,y:number,w:number,h:number) {
  const c=b.c;
  b.rect(x,y,w,h,b.band(y,h,['#6a2a24','#e58947','#f8bf5c']),w*.48,iron,3);
  b.rect(x+5,y+4,w-10,h-10,b.band(y,h,['#ed6a24','#ffdb32','#fffec5']),w*.33,iron);
  c.save();c.globalAlpha=.8;
  b.line([x+5,y+h*.51,x+w-5,y+h*.51],iron,2);
  b.line([x+w*.5,y+6,x+w*.5,y+h-6],iron,3);c.restore();
  b.rect(x-2,y+h-6,w+4,7,b.band(y+h-6,7,copper),2,iron);
}

function terrace(b:Painter,w:number,h:number,carriage:boolean) {
  b.rect(0,0,w,h,b.band(0,h,carriage?['#71243e','#cf3342','#7c2a39']:['#ffeac3','#fbaf6d','#c36a36']));
  for(let k=carriage?23:56;k<w-51;k+=76) {
    if(!carriage)b.line([k,40,k+65,h-1,k+65,41],'#872d28',7);
    b.rect(k,35,10,h-30,b.grad(k,0,k+10,0,copper),0,iron);
    shutters(b,k+20,35,38,48);
  }
  if(carriage){
    b.rect(0,0,w,25,b.band(0,25,['#ffde9b','#d93a47','#821f45']),3,iron);
    for(let k=14;k<w;k+=29)b.bolt(k,13,4);
    b.rect(0,h-16,w,17,b.band(h-16,17,['#fff092','#dc6732','#802332']),3,iron);
    for(let k=22;k<w;k+=32)b.oval(k,h-7,8,5,'#8f2938');
  }else{
    for(let j=2;j>=0;j--){
      for(let k=-20+(j%2)*16;k<w;k+=32) {
        const y=j*12-6;
        b.rect(k,y,32,21,b.grad(k,y,k+13,y+23,['#ffe292','#ef7846','#bc292e']),6,'#892035',1.6);
        b.line([k+6,y+13,k+16,y+13],'#ffdd9c',2);
      }
    }
  }
}

function tower(b:Painter,w:number,h:number) {
  b.rect(0,0,w,h,b.grad(0,0,w,0,['#9c3f2d','#fda457','#fddc8f','#eb9543','#a14430']));
  for(let k=1;k<h;k+=16)for(let j=k%32>16?-13:0;j<w;j+=28)
    b.rect(j,k,26,14,k%3?'#ffc2854a':'#9c372a53',2,'#90452b66',1);
  shutters(b,w*.5-22,53,44,52);
  b.rect(0,113,w,13,b.band(113,13,copper),2,iron);
  for(let i=0;i<5;i++){
    const x=i*31+15;
    b.bolt(x,119);
    b.line([x,127,x+3,h],iron,4);
  }
  shutters(b,w*.5-29,137,58,76);
  b.rect(0,h-16,w,16,b.band(h-16,16,copper),2,iron);
}
function roof(b:Painter,w:number,h:number) {
  b.rect(0,0,w,h,b.grad(0,0,w,h,['#ffd274','#fd6225','#a82535','#4e1c40']));
  for(let i=0;i<6;i++){
    const x=(i+.5)*w/6;
    b.line([w/2,2,x,h],'#792530',4);
    b.line([w/2,2,x-4,h],'#ff9558',1.7);
  }
  b.rect(0,h-18,w,18,b.band(h-18,18,copper),0,iron);
  for(let i=12;i<w;i+=23)b.bolt(i,h-9);
  b.gem(w/2,24,14);
}

function ice(b:Painter,w:number,h:number,points:XY[],x:number,y:number) {
  const top=points[0]![0]-x, left=points[6]![0]-x, right=points[1]![0]-x;
  b.rect(0,0,w,h,b.band(0,h,['#ffffff','#abfff9','#23dcf5','#178fd9','#345ed2']));
  b.path([left,h*.3,top,0,w*.48,h*.46,w*.35,h],'#fafcff80','#f8ffff',2);
  b.path([right,h*.31,w,h*.85,w*.46,h,w*.48,h*.46],'#2374c185');
  b.path([0,h*.84,w*.35,h,w*.47,h*.48],'#2753b197');
  b.path([left,h*.3,w*.48,h*.46,right,h*.31,top,0],'#afffff93','#d8ffff',1.6);
  b.path([0,h*.54,w,h*.21,w,h*.39,0,h*.71],'#e0ffff59');
  b.line([w*.47,h*.89,w*.48,h*.46,right,h*.31],'#f7ffff',2.5);
  b.glint(w*.47,h*.46,w*.125);
  for(let j=0;j<7;j++){
    b.ring(w*(.2+j*5%7*.08),h*(.8-j*.05),1+j%3,'#effffe');
  }
}

function capArt(b:Painter,w:number,h:number,part:string) {
  const t=h-21;
  const hues=part==='dotCap' ? ['#fff383','#ff734a','#ed3442','#9f194e'] :
    part==='jadeCap'?['#f8fbff','#47ffe8','#00b8cd','#254996']:['#fff0ff','#fa85ed','#ab58fa','#4931aa'];
  b.rect(0,0,w,h,b.radial(w*.43,0,w*.49,hues));
  const c=b.c;
  b.oval(w*.5,t+8,w*.51,22,b.band(t-17,32,['#501741','#da6080','#ffd188','#ffeec6']),'#84224c',2);
  for(let i=0;i<17;i++) {
    const u=(i-8)/8;
    b.line([w*.5,t+15,w*(.5+u*.51),t-12+u*u*17],'#982e5499',1.5);
  }
  b.oval(w*.5,t+14,w*.19,7,'#ffebb2','#bb5171',1.5);
  b.oval(w*.5,t+9,w*.52,24,undefined,'#f5ffc3',4);
  for(let i=0;i<7;i++) {
    c.save();
    const u=(i-3)/3;
    c.translate(w*(.5+u*.4),t*(.26+u*u*.28));
    c.rotate(u*.65);
    const r=w*(i%2===0?.043:.027);
    b.oval(0,0,r,r*.7,'#fffbcb');
    b.oval(-3,-3,r*.6,r*.34,'#fff');
    b.ring(r*1.5,3,r*.29,'#ffffcfb8');
    c.restore();
  }
  b.oval(w*.53,4,w*.18,8,'#ffffff5e');
  b.glint(w*.35,t*.52,w*.047);
}

function trunk(b:Painter,w:number,h:number) {
  b.rect(0,0,w,h,b.grad(0,0,w,0,['#b34276','#efac98','#fffbd3','#fdd896','#b85565']));
  for(let i=0;i<6;i++){
    const x=w*(.15+i*.14);
    b.line([x,0,w/2+(x-w/2)*.5,h*.48,x,h],'#a55c6733',6);
  }
  b.rect(0,0,w,h*.6,b.band(0,h*.6,['#6d213f','#c4706980','#a3555c00']));
  b.oval(w*.41,h*.54,w*.045,h*.11,'#75203d');
  b.oval(w*.59,h*.54,w*.045,h*.11,'#75203d');
  b.oval(w*.32,h*.66,w*.055,h*.036,'#f45e62b3');
  b.oval(w*.68,h*.66,w*.055,h*.036,'#f45e62b3');
  b.line([w*.46,h*.65,w*.5,h*.68,w*.54,h*.65],'#75203d',2.7);
}

function treehouse(b:Painter,w:number,h:number) {
  b.rect(0,0,w,h,b.grad(0,0,w,0,['#431931','#7a3f25','#cf8b44','#834129','#50213a']));
  for(let j=-4;j<=4;j++){
    const x=w*.5+j*17;
    b.line([x,0,x-6,53,x+6,114,w*.5+j*33,h],'#693127',5);
    b.line([x-5,0,x-11,53,x+1,114,w*.5+j*33-6,h],'#ffc56c70',2);
  }
  shutters(b,w/2-27,65,54,86);
  b.rect(w*.18,136,w*.64,14,b.band(136,14,copper),4,iron,3);
  for(let i=0;i<5;i++)b.bolt(w*.5+34*(i-2),143,4);
  for(const sign of [-1,1]){
    const x=w*.5+sign*56;
    shutters(b,x-14,46,28,50);
    for(let j=0;j<6;j++)b.oval(x+8*Math.cos(j*2),91+j*8,10,6,b.band(85+j*8,12,['#ecfb4f','#42a432','#2c6427']),'#4f351c',1.4);
  }
}

function leaves(b:Painter,w:number,h:number) {
  b.rect(0,0,w,h,b.band(0,h,['#f0ff93','#a5d91a','#169454','#1d5538']));
  for(let i=3;i>=0;i--){
    for(let k=0;k<10;k++){
      const c=b.c;
      const x=(w/9)*k+((i%2)*16);
      const y=16+i*19+Math.abs(x-w*.5)*.17;
      c.save();c.translate(x,y);c.rotate((x-w*.5)/180);
      b.path([0,-32,18,-12,14,6,0,16,-14,6,-18,-12],b.band(-25,43,['#338944','#87c723','#e1ec40']),'#325422',1.4);
      b.line([0,-13,0,11],'#fffca2',1.5);
      c.restore();
    }
  }
}

function heart(b:Painter,w:number) {
  const c=b.c;c.translate(w/2,w/2);
  b.ring(0,0,39,b.band(-38,76,gilt),iron,3);
  b.ring(0,0,31,b.band(-32,64,['#7d2d2f','#441929']),iron);
  c.beginPath();c.moveTo(0,-12);
  c.bezierCurveTo(-17,-41,-48,-9,0,23);c.bezierCurveTo(48,-9,17,-41,0,-12);
  b.end(b.radial(-9,-16,38,['#fffca8','#ff9420','#f93836','#9d1e49']),'#fff4ac',3);
  b.glint(-10,-11,7);
}

function igloo(b:Painter,w:number,h:number) {
  b.rect(0,0,w,h,b.grad(0,0,w,h,['#fefeff','#affdfe','#479be6','#0046a0']));
  for(let y=-6,i=0;y<h;y+=17,i++){
    for(let x=i%2?-13:0;x<w;x+=35) {
      b.rect(x,y,35,17,b.band(y,17,['#f9feffbd','#e7ffff4f','#5789e26d']),4,'#25559f79',1.5);
    }
  }
  b.rect(w*.5-35,h-62,70,109,b.band(h-62,62,['#fff','#41b6ff','#a1faff']),32,'#144e8e',3);
  b.rect(w*.5-23,h-51,46,90,b.band(h-48,44,['#270f42','#af4560','#ffb053']),20,'#193b82');
  b.glint(w*.3,h*.28,11);
}

function jelly(b:Painter,w:number,h:number) {
  const c=b.c;
  b.rect(0,0,w,h,b.radial(w*.5,9,w*.54,['#fffcd6','#ffabc1','#ff6f9f','#b22c83']));
  for(let k=0;k<5;k++){
    const x=w*(.1+.2*k);
    c.beginPath();c.moveTo(w*.5,0);c.quadraticCurveTo(x,26,x,h-7);
    b.end(undefined,'#ffe7c580',6);
    b.ring(x,h-24,12,b.radial(x,h-26,12,['#fffcde','#ffbf71','#ed7068']),'#ffdda6');
    b.ring(x,h-43,5,'#ffffda');
  }
  b.oval(w*.5,15,w*.21,11,'#fffde98b');
  b.oval(w*.5,h-11,w*.52,20,b.band(h-31,33,['#622271','#472e87','#9d86ef']),'#ffcede',6);
  for(let k=0;k<13;k++)b.ring((k+.5)*w/13,h-13-Math.sin(k/12*Math.PI)*8,5,'#96fff8');
  for(const sign of [-1,1]){
    const x=w*.5+sign*28;
    b.oval(x,69,11,15,'#421343');
    b.ring(x-2,63,4,'white');
    b.oval(x+sign*19,77,10,5,'#ffed94');
  }
  b.line([w*.5-10,74,w*.5,81,w*.5+10,74],'#902648',4);
  b.glint(w*.74,35,12);
}

function sphere(b:Painter,w:number,part:string) {
  const r=w*.5,c=b.c;
  c.translate(r,r);
  const colors=part==='pearl'?['#fff','#fff9e0','#ffdaec','#99e9fa','#b684f8','#ee86a1']:
    part==='planet'?['#fffdcb','#ffa03f','#e04236','#a13856','#4b1f47']:
    part==='moon'?['#fffdcf','#b0fdff','#11a3ce','#333b93']:
    ['#ffffd2','#fff479','#ff9737','#f03518','#923782'];
  b.ring(0,0,r+1,b.radial(-r*.24,-r*.49,r*1.5,colors));
  if(part==='planet') {
    c.rotate(-.25);
    for(let j=-3;j<=3;j++){
      const y=j*r*.25;
      c.beginPath();c.moveTo(-r,y);
      c.quadraticCurveTo(0,y+r*.39,r,y);
      b.end(undefined,j%2?'#fff19887':'#7a193153',j%2?10:5);
    }
    b.oval(0,r*.16,r*1.28,r*.16,undefined,'#490f3b',15);
    b.oval(0,r*.16,r*1.28,r*.16,undefined,'#fff09b',10);
    b.oval(0,r*.16,r*1.28,r*.16,undefined,'#ed9b47',4);
  }
  if(part==='sun'){
    for(let j=0;j<16;j++){
      c.rotate(tau/16);
      b.path([-11,-r*.58,0,-r*.92,11,-r*.58,0,-r*.46],b.band(-r,-r*.5,gilt),'#9f4223',2);
      b.bolt(0,-r*.73);
    }
    b.ring(0,0,r*.59,b.band(-r*.6,r*1.2,gilt),iron,3);
    b.gem(0,0,r*.49,['#fff8bb','#ffb210','#f75108','#b61637']);
    b.glint(0,0,39);
  }
  b.ring(0,0,r-3,undefined,'#fff2b4',2);
  b.oval(-r*.33,-r*.46,r*.27,r*.14,'#ffffffe0');
  b.glint(r*.52,-r*.44,r*.18);
}

function column(b:Painter,w:number,h:number,clock:boolean) {
  const tones=clock?gilt:['#64747c','#b1ba7d','#fffac2','#bed499','#5b9187'];
  b.rect(0,0,w,h,b.grad(0,0,w,0,tones));
  for(const k of [-1,0,1]) {
    const x=w*.5+k*w*.18;
    b.rect(x-w*.044,26,w*.088,h-52,b.grad(x-w*.044,0,x+w*.044,0,tones),w*.04,'#2c193783',1.6);
  }
  for(const y of [14,h-14])b.rect(0,y-7,w,14,b.band(y-7,14,clock?copper:gilt),0,iron,2);
  b.gem(w*.5,h*.5,w*.17);
}

function lintel(b:Painter,w:number,h:number,clock:boolean) {
  const tones=clock?gilt:['#f5ef96','#6fbd98','#377a6d','#bcd59e'];
  b.rect(0,0,w,h,b.band(0,h,tones));
  b.rect(0,h*.25,w,h*.5,clock?'#64211c':'#144d58');
  for(let x=4;x<w+14;x+=19) {
    b.path([x,h*.25,x+8,h*.5,x,h*.75,x-8,h*.5],b.band(h*.25,h*.5,gilt),iron,1.4);
  }
  b.line([0,3,w,3],'#fff3b4',2);
}

function glass(b:Painter,w:number,h:number) {
  b.rect(0,0,w,h,b.grad(0,0,w,0,['#abeafa','#046eaf','#08315f','#2199d6','#defff9']));
  b.path([0,24,w,24,w*.52,h*.5,w*.48,h*.5],b.band(24,h*.4,['#ffeabc','#ffb631','#ff671a']),'#fffa92',3);
  b.line([w*.5,h*.42,w*.5,h*.72],'#fff07a',5);
  b.path([0,h-22,w*.5,h*.68,w,h-22,w,h,0,h],b.band(h*.7,h*.31,gilt),'#ffffac',3);
  for(let i=0;i<46;i++){
    const x=(i*17.41)%w,y=36+Math.pow(i*.9,2)%175;
    b.ring(x,y,1.25+i%3*.5,'#fff8a2');
    if(i%8===0)b.glint(x,y,5);
  }
  b.line([16,6,22,38,78,98],'#ffffffac',7);
  b.line([w-76,132,w-21,174,w-14,210],'#ffffffac',7);
}

// Component paint is deliberately bounded by the actual hit contour.
// The compositor removes circular cutouts from all these layers together.
export function earlyArt(c:Canvas,map:DuelMap,solid:Solid,index:number) {
  const {points,part}=solid;
  if(!part)return;
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  c.save();c.translate(x,y);c.lineJoin=c.lineCap='round';
  const b=new Painter(c);
  switch(part){
    case 'sail': case 'tendril': case 'chain': case 'shaft': case 'orbit': case 'walkway':
      beam(b,points,x,y,part);break;
    case 'fort':bulwark(b,w,h);break;
    case 'bronzeGear':case 'blueGear':gear(b,w,part==='blueGear');break;
    case 'carriage':case 'tileRoof':terrace(b,w,h,part==='carriage');break;
    case 'millTower':tower(b,w,h);break;
    case 'millCap':roof(b,w,h);break;
    case 'stalk':trunk(b,w,h);break;
    case 'dotCap':case 'jadeCap':case 'violetCap':capArt(b,w,h,part);break;
    case 'prism':ice(b,w,h,points,x,y);break;
    case 'treehouse':treehouse(b,w,h);break;
    case 'leaves':leaves(b,w,h);break;
    case 'heart':heart(b,w);break;
    case 'jelly':jelly(b,w,h);break;
    case 'igloo':igloo(b,w,h);break;
    case 'planet':case 'moon':case 'pearl':case 'sun':sphere(b,w,part);break;
    case 'lintel':lintel(b,w,h,map.id==='10');break;
    case 'column':column(b,w,h,map.id==='10');break;
    case 'hourglass':glass(b,w,h);break;
    case 'mirror':b.gem(w/2,h/2,w/2);b.glint(w/2,h/2,w*.27);break;
  }
  c.restore();
}
