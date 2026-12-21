import type { DuelMap, Solid } from '../assets/scripts/online/duel-shapes';
import { Painter } from './duel-early-art';

type Canvas=CanvasRenderingContext2D;
const tau=Math.PI*2;
const ink='#452038';
const gilt=['#fffcc1','#ffdf52','#dc7516','#ffcb59','#9d361e'];
const jade=['#efffff','#94ffdb','#12c4b8','#156a8e','#202457'];
const rose=['#fff0e4','#ff8fb6','#f53583','#8e175e','#540c47'];
const scarlet=['#ffd489','#ff6940','#b61328','#5c1033','#ff7f33'];
const china=['#ffffff','#f0f6ff','#afccec','#7769ac','#333968'];
const bronze=['#ffdc87','#c77835','#884332','#56202f','#311337'];
const azure=['#edfffc','#89faff','#249adf','#2255ae','#251c61'];
const iron=['#fffacd','#92c6d9','#504367','#312742','#846074'];

function petals(p:Painter,x:number,y:number,r:number,pink=false) {
  const c=p.c,n=pink?5:9;
  c.save();c.translate(x,y);c.scale(r/20,r/20);
  const colors=pink?['#fff6ea','#ffc3ce','#ff6395']:['#fff','#fffabc','#ffd675'];
  for(let i=0;i<n;i++) {
    c.rotate(tau/n);
    p.oval(0,-11,pink?9:6,10,p.band(-21,20,colors),pink?'#b83567':'#bf5419',1.2);
    p.line([0,-6,0,-13],'#ffffffc9',1.5);
  }
  p.ring(0,0,6,p.band(-6,13,gilt),ink,1.4);
  p.ring(-1,-2,2,'#fffee2');
  c.restore();
}

function leaf(p:Painter,x:number,y:number,angle:number,r:number,colors:string[]) {
  const c=p.c;
  c.save();c.translate(x,y);c.rotate(angle);c.scale(r/30,r/30);
  c.beginPath();c.moveTo(0,0);
  c.quadraticCurveTo(-17,-18,0,-32);c.quadraticCurveTo(17,-18,0,0);
  p.end(p.band(-32,32,colors),'#291c3d96',1.7);
  p.line([0,-1,0,-27],'#ffffb9ac',1.5);
  c.restore();
}

// The repeating ornament follows the bank even on a slope. Individual
// emblems sit at staggered depths instead of tiling through the whole cliff.
function frieze(p:Painter,map:DuelMap,solid:Solid,surface:(x:number)=>number,rng:()=>number) {
  const c=p.c,[cap,,deep,accent]=map.colors;
  const rim=solid.points.slice(0,solid.rim);
  const band=(dy:number,color:string,width:number)=>{
    p.line(rim.flatMap(([x,y])=>[x,y+dy]),color,width);
  };
  const organic=['22','24','28','30'].includes(map.id);
  if(!organic) {
    band(76,'#100b34a4',27);band(74,deep,23);band(74,cap,17);band(74,deep,12);
    band(74,accent,3);band(64,'#fff6d7',1.6);
  }
  for(let x=17;x<map.width+50;x+=organic?88+rng()*34:114) {
    const y=surface(x);
    c.save();c.translate(x,y);
    c.rotate(Math.atan2(surface(x+14)-surface(x-14),28));
    switch(map.id) {
      case '22':
        for(let i=0;i<3;i++) {
          const cx=i*21,cy=32+10*i+15*rng();
          const hex=Array.from({length:6},(_,j)=>[cx+16*Math.cos(j*tau/6),cy+16*Math.sin(j*tau/6)]).flat();
          p.path(hex,p.band(cy-15,32,['#8e2916','#ed7d07','#ffd42f']),'#ffce59',3);
          p.oval(cx-4,cy-5,6,3,'#fff5c693');
        }
        petals(p,4,22,10);break;
      case '23':
        p.ring(0,74,22,p.band(52,44,bronze),ink);
        p.ring(0,74,17,p.band(57,36,azure),cap,2);
        for(const d of [-1,1]){
          c.save();c.scale(d,1);
          p.line([0,63,0,85,10,78],'white',2.5);
          p.line([10,82,10,77,6,77],'white',2);
          c.restore();
        }
        p.ring(0,65,3,deep,'white',1.6);break;
      case '24':
        for(let i=-1;i<=1;i++) {
          const dx=i*16;
          p.line([0,15,dx,62+i*10],cap,2);
          for(let n=0;n<5;n++) {
            const sign=n%2?1:-1;
            const u=dx*n/5,v=21+n*7;
            leaf(p,u,v,Math.PI-sign*.72,17,gilt);
          }
        }
        break;
      case '25':
        p.line([-48,66,-36,43,-24,54,0,31,24,54,36,43,48,66],deep,6);
        p.line([-48,66,-36,43,-24,54,0,31,24,54,36,43,48,66],cap,2);
        for(let i=-2;i<=2;i++) leaf(p,0,79,i*.68,20,scarlet);
        p.bolt(0,79,6);break;
      case '26':
        p.path([-42,74,0,44,42,74,0,104],p.band(42,66,jade),deep,3);
        p.path([-35,74,0,51,35,74,0,97],deep,cap,2);
        p.gem(0,74,15,jade);break;
      case '27':
        for(let n=-2;n<=2;n++) {
          p.rect(n*18-7,63,13,24,p.band(63,24,bronze),2,ink);
          p.bolt(n*18,71,3);
        }
        p.gem(0,74,14);break;
      case '28':
        for(let i=0;i<3;i++) {
          const u=i*24,v=28+rng()*74;
          p.path([u-15,v,u-6,v-11,u+8,v-8,u+19,v+12,u+5,v+24,u-14,v+10],p.band(v-12,36,iron),deep,2);
          p.line([u-12,v,u-5,v-6,u+8,v-5],accent,2);
        }
        break;
      case '29':
        for(let i=0;i<5;i++) for(const dir of [-1,1]) leaf(p,i*9*dir,72-i*i*.6,dir*.8,19,gilt);
        p.gem(0,73,13,rose);break;
      case '30':
        for(let i=-2;i<=2;i++) leaf(p,0,86,Math.PI+i*.43,20+18*rng(),jade);
        p.gem(0,84,12+rng()*6,china);break;
      case '31':
        p.path([-39,74,0,40,39,74,0,108],p.band(40,68,rose),deep,3);
        petals(p,0,74,24,true);
        for(const dx of [-36,36])p.bolt(dx,74);
    }
    c.restore();
  }
  c.fillStyle=p.band(425,127,['#16113300','#21163e63','#0b0d28ed']);
  c.fillRect(0,425,map.width,130);
}

function hive(p:Painter) {
  const c=p.c;
  for(let i=0;i<6;i++) {
    const w=[44,69,89,102,112,111][i]!, y=16+i*31;
    const g=p.band(y-19,48,['#fffdb4','#ffce30','#ec8c15','#a8441a','#642339']);
    p.rect(-w,y-20,w*2,49,g,24,ink,3);
    p.oval(-w*.61,y-10,w*.17,3,'#fff8b4');
    for(let j=-w+19;j<w-12;j+=13) {
      p.line([j,y+15,j+4,y+9],'#7b310f80',2);
    }
  }
  p.oval(0,143,39,47,p.band(98,93,gilt),ink,3);
  p.oval(0,147,31,41,p.band(113,76,['#371335','#7e2f14','#ffc818']),ink,3);
  p.rect(-32,89,64,11,p.band(89,11,bronze),5,ink);
  leaf(p,-8,89,-1,40,jade);leaf(p,5,85,.81,44,jade);
  petals(p,0,74,24);
  for(const x of [-61,60]) {
    c.save();c.translate(x,126);c.rotate(x*.006);
    p.oval(-8,-8,8,14,'#eeffff',ink);
    p.oval(7,-9,9,13,'#b3f4ff',ink);
    p.oval(0,4,17,12,p.band(-8,26,gilt),ink,2);
    p.line([-3,-6,-2,14],ink,5);
    p.ring(9,2,2.5,ink);p.ring(-12,2,2,ink);
    c.restore();
  }
  p.glint(-41,25,8);
}

function lighthouse(p:Painter) {
  for(let y=118;y<247;y+=51) {
    p.path([-62,y,62,y-24,62,y+3,-62,y+27],p.grad(-51,0,49,0,scarlet),ink);
  }
  p.rect(-59,90,118,17,p.band(90,17,bronze),3,ink);
  p.rect(-45,41,90,48,p.radial(1,61,48,['#fff','#fff567','#ffab25','#de2e2a']),6,ink,3);
  for(const x of [-32,-17,17,32])p.rect(x-2,42,4,50,ink);
  p.rect(-52,30,104,13,p.band(30,13,gilt),4,ink);
  p.path([-49,30,0,-3,49,30],p.band(4,26,azure),ink);
  p.gem(0,15,10);
  for(const y of [130,180])p.gem(0,y,12,azure);
  p.rect(-20,213,40,45,p.band(209,42,azure),17,ink,3);
  p.rect(-71,238,142,26,p.band(237,26,iron),5,ink,3);
  p.glint(-10,55,13);
}

function tail(p:Painter) {
  const c=p.c;
  for(const dir of [-1,1]) {
    c.save();c.scale(dir,1);
    p.path([0,64,35,33,82,26,151,14,178,-1,170,29,131,59,71,69,33,83,0,127],
      p.band(7,120,azure),'#234374',3);
    for(let i=0;i<8;i++) {
      const x=21+i*17,y=68-5*i;
      p.oval(x,y-14,4+i%3,1.5+i%3,'#ceffffc9');
      p.line([14,139,x,y+7,x+14,y+1],'#d1faff79',1.4);
    }
    p.line([8,63,34,40,110,26,157,16],'#f5ffff',3);
    for(let i=0;i<4;i++)p.ring(10+i*7,142-i*4,3,'#ddffff');
    c.restore();
  }
  p.gem(0,103,19,jade);
}

function wheel(p:Painter,r:number,drum:boolean) {
  const c=p.c;
  c.save();c.translate(0,r);c.scale(r/100,r/100);
  p.ring(0,0,102,p.band(-100,200,drum?scarlet:bronze));
  p.ring(0,0,88,p.band(-88,176,drum?gilt:jade),ink,5);
  p.ring(0,0,78,p.band(-78,156,drum?['#ffedbf','#fff7ea','#f5a754']:['#288e9c','#643331','#1e153b']),ink,3);
  const n=drum?32:16;
  for(let i=0;i<n;i++) {
    c.rotate(tau/n);
    if(!drum) {
      p.rect(-7,-78,14,71,p.grad(-7,0,7,0,bronze),3,ink,2);
      p.rect(-15,-98,30,18,p.band(-98,18,bronze),3,ink,2);
      p.line([-14,-95,13,-95],'#ffe28d',1.4);
      p.oval(11,-68,2,4,'#acffffbf');
    }
    p.bolt(0,-86,3.6);
  }
  if(drum) {
    p.ring(0,0,62,'#f7db96',ink,2);
    p.ring(0,0,57,'#8b1b25',ink,2);
    for(let i=0;i<3;i++) {
      c.rotate(tau/3);
      c.beginPath();c.moveTo(0,-50);c.bezierCurveTo(42,-54,45,5,15,3);
      c.bezierCurveTo(-12,1,9,-39,-32,-31);c.quadraticCurveTo(-18,-48,0,-50);
      p.end(p.band(-50,48,gilt),ink);
      p.ring(20,-16,6,'#c53032');
    }
    p.glint(-39,-49,9);
  } else {
    p.ring(0,0,43,undefined,ink,8);p.ring(0,0,43,undefined,'#f4b141',4);
    p.ring(0,0,28,p.band(-28,56,bronze),ink,3);
  }
  c.restore();
}

function dragon(p:Painter) {
  const c=p.c;
  c.translate(-100,0);
  // Swept horns, a flame-shaped mane and scales along the curled neck.
  p.path([12,-3,41,4,87,57,85,87,44,79],p.band(0,98,gilt),ink,3);
  for(let i=0;i<3;i++){
    const y=41+i*28;
    p.path([-8,y,57,y+14,78,y+36,54,y+57],p.band(y,54,jade),ink,2);
    p.line([8,y+7,46,y+24,66,y+42],'#fffdaa',3);
  }
  p.line([15,1,44,44,66,53],'#fffdd5',5);
  p.path([47,69,96,48,128,62,163,94,171,112,148,121,95,113,65,102],p.band(55,70,jade),ink,3);
  p.path([63,47,74,16,87,51,133,57,118,73,87,75],p.band(25,56,gilt),ink,3);
  p.path([77,82,126,78,111,95,96,95],'#fffddd',ink,3);
  p.oval(110,86,6,8,'#e52b20',ink,2);
  p.ring(108,83,3,'white');p.oval(155,96,6,3,ink);
  p.path([111,118,119,139,131,121],'#fffbcb',ink);
  p.line([102,144,153,141,162,129],gilt[0]!,4);
  for(let i=0;i<7;i++) {
    const u=92-21*Math.sin(i*.65),v=144+i*14;
    p.path([u-27,v-15,u,v-7,u+16,v-26,u+14,v+1,u,v+13,u-24,v+5],
      p.band(v-16,32,jade),'#163b52',2.5);
    p.line([u-20,v-5,u,v+1,u+10,v-9],'#ffffac',2.4);
  }
  p.gem(72,104,14,jade);
  p.line([40,246,55,224,163,226,185,241],ink,11);
  p.line([40,246,55,224,163,226,185,241],'#ffde50',6);
}

function airship(p:Painter) {
  const c=p.c;
  p.oval(0,88,115,91,p.band(0,128,['#fffdd6','#ff6b32','#94162b']),ink,2);
  for(const d of [-1,1]) {
    c.save();c.scale(d,1);
    c.beginPath();c.moveTo(8,-4);
    c.bezierCurveTo(75,10,77,81,70,110);c.lineTo(109,102);
    c.bezierCurveTo(103,38,73,3,22,-4);c.closePath();
    p.end(p.band(0,100,china),ink,2);
    p.line([1,1,36,24,52,63,53,126],'#ffeecd',4);
    c.restore();
  }
  p.path([-136,112,-87,82,0,75,87,82,136,112,105,153,-105,153],p.band(75,60,azure),ink,4);
  p.path([-168,111,-88,129,0,144,88,129,168,111,119,211,-119,211],p.band(120,93,bronze),ink,4);
  p.line([-166,114,-53,139,53,139,166,114],'#ffdf4d',8);
  for(let i=-3;i<=3;i++) {
    p.gem(i*31,101+i*i*.65,12);
    p.bolt(i*31,187-i*i*2);
  }
  p.path([-14,0,14,0,22,76,-22,76],p.grad(-20,0,20,0,gilt),ink);
  p.gem(0,49,22);
  p.glint(-60,26,11);
}

function furnace(p:Painter,w:number,h:number) {
  const r=w/2;
  p.rect(-r,-2,w,h+4,p.grad(-r,0,r,0,iron));
  for(const y of [14,h-19]) {
    p.rect(-r,y-9,w,20,p.band(y-9,20,bronze),4,ink,2);
    for(let i=-4;i<=4;i++)p.bolt(i*17,y);
  }
  p.oval(0,12,r-4,13,p.band(0,27,['#ffffbf','#fff60d','#f8390a']),ink,2);
  for(const [x,v] of [[-50,38],[-29,58],[38,35],[46,61],[55,27]] as const) {
    p.rect(x,13,10,v,p.band(12,v,['#fff92b','#ffbd04','#fc3b0b']),5);
    p.line([x+3,18,x+3,v+5],'#fffb8b',2);
  }
  p.gem(0,61,27,scarlet);
  p.path([-12,65,-10,50,-6,57,1,42,11,60,8,72,0,79,-7,73],'#ffffab',ink,1.5);
}

function lyreArm(p:Painter) {
  const c=p.c;
  c.translate(-88,0);
  p.line([2,5,47,33,58,67,57,120,88,171,155,210],ink,22);
  p.line([2,5,47,33,58,67,57,120,88,171,155,210],'#fff494',15);
  p.line([2,5,47,33,58,67,57,120,88,171,155,210],'#e98b23',6);
  for(let i=0;i<6;i++) {
    const v=58+i*21,u=57+Math.max(0,i-3)*11;
    leaf(p,u,v,-.78,33,china);
    p.gem(u,v,7,rose);
  }
  p.gem(48,33,18,azure);
  p.glint(33,20,10);
}

function anemone(p:Painter,rng:()=>number) {
  for(const d of [-1,1]) {
    p.c.save();p.c.scale(d,1);
    for(let i=0;i<3;i++) {
      const x=119-i*28,y=133+i*19;
      p.oval(x-22,y,29,46,p.band(y-44,90,i%2?rose:jade),ink,2);
      for(let k=0;k<6;k++)p.ring(x-41+29*rng(),y-27+45*rng(),2+3*rng(),'#fff9eab8');
    }
    p.c.restore();
  }
  p.oval(0,54,23,62,p.band(0,106,jade),ink,3);
  p.gem(0,21,19,rose);
  p.oval(0,126,58,57,p.radial(-15,102,88,china),'#662471',4);
  p.oval(-18,97,15,8,'#fff');p.glint(29,108,11);
  for(let i=-2;i<=2;i++)leaf(p,0,229,i*.49,76,rose);
  p.gem(0,193,14,jade);
}

function trunk(p:Painter) {
  for(let i=-4;i<=4;i++) {
    p.line([i*29,178,i*14,145,i*9,103,i*11,45,i*29,18],ink,7);
    p.line([i*29,178,i*14,145,i*9,103,i*11,45,i*29,18],'#e58d58',2);
  }
  for(let i=0;i<2;i++) {
    const y=100+i*11;
    p.line([-64,y-14,-32,y,18,y+8,64,y-3],ink,13);
    p.line([-64,y-14,-32,y,18,y+8,64,y-3],'#ffd865',8);
  }
  for(const x of [-32,32]) {
    p.path([x-6,108,x+4,108,x+9,124,x+2,123,x+9,138,x,139,x-7,121,x-1,122],
      '#fff7dc',ink,1.5);
  }
  p.gem(0,111,18,rose);
}

function lantern(p:Painter) {
  p.rect(-46,56,92,66,p.radial(0,92,48,['#fff','#ffed88','#ff841c','#cb2053']),7,ink,4);
  for(const x of [-29,-15,15,29])p.line([x,59,x,122],ink,3);
  p.rect(-60,111,120,13,p.band(111,13,gilt),3,ink,3);
  p.rect(-24,125,48,50,p.grad(-24,0,24,0,iron),4,ink,2);
  p.rect(-64,168,128,28,p.band(168,28,iron),7,ink,3);
  p.path([-78,39,-28,27,0,-1,28,27,78,39,57,60,-57,60],p.band(17,46,scarlet),ink,3);
  p.line([-69,48,-34,49,0,39,34,49,69,48],'#ffde74',5);
  p.gem(0,18,12,rose);
  p.glint(0,84,14);
}

// Each beam is painted along its own local supporting edge. The first
// edge retains its original tangent after reflecting the right side.
function beam(p:Painter,solid:Solid) {
  const [[x,y],[u,v],[s,t]]=solid.points as [[number,number],[number,number],[number,number]];
  const w=Math.hypot(u-x,v-y),h=Math.hypot(s-u,t-v);
  const c=p.c;
  c.translate(x,y);c.rotate(Math.atan2(v-y,u-x));
  if((u-x)*(t-v)-(v-y)*(s-u)<0)c.scale(1,-1);
  p.rect(-1,-1,w+2,h+2,p.band(0,h,solid.part==='hammer'?iron:solid.part==='string'?gilt:bronze));
  if(h<10)return;
  for(let i=6;i<w;i+=23) {
    p.rect(i,0,5,h,p.band(0,h,gilt));
    p.bolt(i+2.5,h/2,2.8);
  }
  if(solid.part==='hammer') {
    p.rect(31,0,w-62,h,p.band(0,h,bronze),3,ink);
    p.gem(w/2,h/2,22,scarlet);
  }
}

export function frontierArt(c:Canvas,map:DuelMap,solid:Solid,left:number,top:number,w:number,h:number,
  surface:(x:number)=>number,rng:()=>number) {
  const p=new Painter(c),r=w/2;
  if(solid.rim)return frieze(p,map,solid,surface,rng);
  if(solid.points.length===4)return beam(p,solid);
  c.translate(left+r,top);
  if(left+r>map.width/2)c.scale(-1,1);
  const base=(colors:string[])=>p.rect(-r-1,-1,w+2,h+2,p.grad(-r,0,r,0,colors));
  const trim=(y:number,size=12)=>p.rect(-r,y,w,size,p.band(y,size,gilt),2,ink);
  switch(solid.part) {
    case 'wicker':base(gilt);hive(p);break;
    case 'honeyPot':
      base(bronze);trim(4,15);trim(80,10);
      p.oval(0,47,28,24,p.band(23,48,gilt),ink);
      petals(p,0,46,18);
      for(let i=-2;i<=2;i++)p.rect(i*13,12,12,i%2?27:16,p.band(10,27,gilt),6);
      break;
    case 'daisy':base(['#5ca235','#89ef63','#247040']);petals(p,0,r,r-1);break;
    case 'lighthouse':base(china);lighthouse(p);break;
    case 'flukes':base(azure);tail(p);break;
    case 'sheaf':
      base(bronze);
      for(let i=-3;i<=3;i++) {
        p.line([i*18,154,i*6,82,i*18,34],'#ffffa6',4);
        for(let j=0;j<5;j++)leaf(p,i*11,68-j*9,i*.18+(j%2?.62:-.62),26,gilt);
      }
      trim(73,15);p.gem(0,80,14,scarlet);break;
    case 'waterwheel':wheel(p,r,false);break;
    case 'axle':p.gem(0,r,r,jade);break;
    case 'taiko':wheel(p,r,true);break;
    case 'mallet':p.gem(0,r,r,scarlet);break;
    case 'dragon':base(jade);dragon(p);break;
    case 'jadePost':
      base(jade);trim(h-24,13);
      if(h>100) {
        trim(23,16);
        p.path([-23,70,0,42,23,70,0,112],p.band(43,69,gilt),ink,3);
        p.gem(0,72,14,jade);
      }
      break;
    case 'dragonPearl':p.gem(0,r,r,jade);p.glint(0,r,22);break;
    case 'mooring':
      base(iron);trim(13);trim(74,13);p.gem(0,46,17);break;
    case 'wing':
      base(china);
      for(let i=0;i<4;i++){
        p.path([-86+i*4,i*43,27,86+i*15,79,90+i*18,94,127+i*16,0,109+i*20,-76,i*43+38],
          p.band(i*40+27,91,china),ink,2.6);
      }
      p.line([-86,6,-33,72,49,113],ink,15);
      p.line([-86,6,-33,72,49,113],'#ffcf47',10);
      break;
    case 'airship':base(bronze);airship(p);break;
    case 'propeller':
      p.ring(0,r,r,p.band(0,h,iron),ink);
      c.translate(0,r);
      for(let i=0;i<5;i++){
        c.rotate(tau/5);
        p.oval(6,-27,12,21,p.band(-48,42,gilt),ink);
      }
      p.gem(0,0,18);break;
    case 'crucible':furnace(p,w,h);break;
    case 'anvil':
      base(iron);trim(4,13);trim(124);
      p.rect(-210,23,420,29,p.band(23,29,iron),6,ink,3);
      for(let i=-5;i<=5;i++)p.bolt(i*32,37,5);
      p.path([-67,58,-18,58,0,42,18,58,67,58,0,129],p.band(42,87,gilt),ink,4);
      p.gem(0,79,28,scarlet);break;
    case 'marble':
      base(china);trim(27,13);trim(h-28,10);
      for(let i=-2;i<=2;i++)p.rect(i*12-3,56,7,h-98,p.grad(i*12-3,0,i*12+4,0,china),3,ink,1);
      p.gem(0,32,22,rose);break;
    case 'harp':base(gilt);lyreArm(p);break;
    case 'resonator':
      base(china);trim(h-17);
      for(const d of [-1,1])for(let i=0;i<4;i++)leaf(p,d*(24+i*6),77-i*11,d*.64,25,gilt);
      p.gem(0,49,32,rose);p.glint(0,50,13);break;
    case 'jelly':base(rose);anemone(p,rng);break;
    case 'anemone':
      base(rose);
      p.line([-22,21,-16,63,16,105,20,h],'#ffddb3',7);
      p.gem(-21,24,23,jade);
      for(let i=0;i<7;i++)p.ring(-18+i*9,45+i*12,4,'#ffebf8',ink,1.7);
      break;
    case 'sponge':
      base(jade);
      for(let i=-1;i<=1;i++){
        const x=i*39,y=i?63:23;
        p.rect(x-24,y-16,48,h,p.grad(x-24,0,x+24,0,rose),21,ink,3);
        p.oval(x,y,22,12,p.band(y-10,23,gilt),ink,3);
        p.oval(x,y,15,7,'#6a1055');
        for(let j=0;j<9;j++)p.ring(x+rng()*26-13,y+17+rng()*69,2+rng()*4,'#fffad893');
      }
      break;
    case 'shrineLamp':base(iron);lantern(p);break;
    case 'trunk':base(bronze);trunk(p);break;
    case 'blossom':
      base(rose);
      for(let i=0;i<61;i++) {
        const t=i*tau*.618,d=r*Math.sqrt(i/63),v=r+d*Math.sin(t);
        p.ring(d*Math.cos(t),v,12+rng()*8,p.band(v-13,33,rose),'#8f1f6383',1.3);
      }
      for(let i=0;i<13;i++){
        const t=i*tau*.618,d=.83*r*Math.sqrt(i/14);
        petals(p,d*Math.cos(t),r+d*Math.sin(t),9+9*rng(),true);
      }
      break;
  }
}
