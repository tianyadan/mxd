import type { DuelMap, Solid } from '../assets/scripts/online/duel-shapes';
import { Painter } from './duel-early-art';

const ink='#331936',gold=['#fffbad','#ffbf36','#cc5320','#ffe477','#a84222'];
const pearl=['#ecd8cc','#fffde2','#fff2de','#dbb8a1','#935e6b'];
const teal=['#c2ffff','#3aead0','#1192a4','#155579','#252145'];
const fire=['#fff491','#ff793b','#c62536','#720e38'];
const midnight=['#76edff','#4968db','#421985','#191448'];
const tau=Math.PI*2;

function bank(p:Painter,map:DuelMap,solid:Solid,surface:(x:number)=>number,rng:()=>number) {
  const c=p.c,[cap,,deep,accent]=map.colors;
  const course=(dy:number,width:number,color:string)=>{
    p.line(solid.points.slice(0,solid.rim).flatMap(([x,y])=>[x,y+dy]),color,width);
  };
  if(map.id==='32'||map.id==='36') {
    course(62,62,'#150d36b0');course(57,57,deep);course(57,54,cap);
    course(57,48,'#b46c48');course(57,43,deep);course(57,2,accent);
  }
  if(map.id==='35') {
    course(74,14,'#200f3e94');course(72,9,'#a74d2b');course(70,3,'#ffe596');
  }
  for(let x=32;x<map.width;x+=map.id==='34'?154:111) {
    const y=surface(x);
    c.save();c.translate(x,y);c.rotate(Math.atan2(surface(x+8)-surface(x-8),16));
    switch(map.id) {
      case '32':
        p.path([-55,57,-23,37,23,37,55,57,23,77,-23,77],p.band(38,39,pearl),ink);
        p.path([-35,57,0,34,35,57,0,80],p.band(34,45,teal),ink);
        for(let i=0;i<6;i++)p.oval(11*Math.cos(i*tau/6),57+11*Math.sin(i*tau/6),5,5,cap);
        p.bolt(0,57,7);break;
      case '33':
        for(let i=0;i<4;i++){
          const u=i*22,v=45+Math.round(50*rng());
          p.path([u-15,v-5,u-7,v-16,u+12,v-7,u+16,v+4,u-10,v+18],p.band(v-10,26,['#f39542','#ac3624','#5e2442']),deep,1);
          p.line([u-14,v-5,u-7,v-15,u+11,v-6],cap,1.5);
        }
        if(x%2===0) p.gem(0,35,9,teal);
        break;
      case '34':
        c.translate(0,62+48*rng());
        for(let i=0;i<6;i++){
          c.rotate(tau/6);
          p.line([0,0,0,-32],cap,4);
          p.line([-9,-25,0,-15,9,-25],cap,3);
        }
        p.gem(0,0,13,midnight);break;
      case '35':
        for(let i=0;i<4;i++)p.line([i*6-9,84,i*6-9,126-5*Math.abs(i-1)],i%2?'#ffb33d':'#dc392c',4);
        p.path([0,43,28,71,0,99,-28,71],p.band(43,56,fire),ink);
        p.path([0,50,21,71,0,92,-21,71],deep,accent);
        p.gem(0,71,12,fire);break;
      case '36':
        p.oval(0,57,55,17,undefined,'#ffac36',2);
        p.path([-36,57,-10,47,0,24,10,47,36,57,10,67,0,90,-10,67],p.band(24,66,gold),ink);
        p.gem(0,57,16,midnight);p.bolt(48,57,5);break;
    }
    c.restore();
  }
  p.rect(0,418,map.width,134,p.band(418,134,['#0b072900','#17103740','#0c0928e9']));
}

function campanile(p:Painter) {
  // Match the shear in the collision outline. Narrower arches at each
  // end of a gallery give the shaft a round profile.
  p.c.transform(1,0,.2,1,0,0);
  const marble=p.grad(-73,0,74,0,pearl);
  p.rect(-82,-2,164,353,marble);
  for(let i=0;i<9;i++) {
    const y=i===0?0:i===8?331:44+38*(i-1),h=i===0?44:i===7?59:i===8?17:38;
    const r=i===0?43:i===8?84:70;
    const n=i===0?3:i===7?5:7;
    p.rect(-r-6,y,2*r+12,10,p.band(y,10,pearl),2,'#613941',1.5);
    p.line([-r-2,y+3,r+2,y+3],'#fffff4',2);
    if(i===8) {
      p.rect(-82,y+9,164,8,p.band(y+9,8,pearl));
      break;
    }
    for(let j=0;j<n;j++) {
      const u=r*Math.sin((j/n-.5)*2.58),v=r*Math.sin(((j+1)/n-.5)*2.58);
      const w=v-u-5, left=u+2.5;
      p.rect(left,y+13,w,h-13,p.band(y+12,h-12,i===7?['#3f2733','#68314a','#a35742']:['#492a42','#674779','#d29f8d']),w/2,'#844955',1.3);
      p.rect(left,y+h-5,w,6,'#754554');
      p.rect(u-2.5,y+14,5,h-15,p.grad(u-3,0,u+3,0,pearl));
      p.rect(u-4,y+10,8,4,'#fff7de',1,'#a27369',.9);
      if(i===7&&j===2) {
        p.line([0,y+15,0,y+h],'#281e33',2);
        for(const dx of [-5,5])p.bolt(dx,y+39,2);
      } else if(i===0)p.bolt((u+v)/2,y+29,6);
    }
    p.rect(-r,y+h-3,2*r,3,'#936359');
  }
  p.rect(-70,44,140,287,p.grad(-70,0,70,0,['#fa922a29','#fff9ac16','#e8794111','#3c1a6344']));
  p.glint(-38,87,10);p.glint(29,249,6);
}

function bell(p:Painter) {
  p.rect(-99,0,198,185,p.grad(-83,0,83,0,['#a52c15','#ffe465','#ff9c15','#ab3315','#ffdf5f']));
  p.ring(0,15,11,ink,'#ffed8c',3);
  for(const y of [45,121,136,156]) {
    p.oval(0,y,y>140?95:73,12,p.band(y-4,17,gold),ink,2);
    p.rect(-80,y-15,160,15,p.grad(-83,0,83,0,['#a52c15','#ffe465','#ff9c15','#ab3315','#ffdf5f']));
  }
  p.oval(0,167,86,10,ink);p.gem(0,169,15,teal);
  p.gem(0,87,29,teal);p.glint(-32,57,11);
}

function saguaro(p:Painter) {
  for(const [x,y,w,h] of [[-73,47,31,106],[-22,0,45,199],[44,29,30,100]] as const) {
    const skin=p.grad(x,0,x+w,0,['#237235','#c0ec43','#55b847','#14774e','#104161']);
    p.rect(x-17,y,w+34,h,skin);
    for(let j=1;j<5;j++){
      const u=x+j*w/5;
      p.line([u,y+14,u,y+h],'#164b436e',2);
      for(let k=0;k<h-15;k+=23) {
        const v=y+14+k+j%2*9;
        p.line([u-3,v-4,u,v,u+3,v-5],'#fff6bd',1);
      }
    }
    for(let i=0;i<5;i++)p.ring(x+w/2+Math.cos(i*tau/5)*8,y+10+Math.sin(i*tau/5)*6,6,'#ff5c59','#8d242d',1);
    p.bolt(x+w/2,y+10,6);
  }
}

function sandstone(p:Painter,rng:()=>number) {
  const c=p.c;
  p.rect(-360,0,720,325,p.band(0,329,['#ffcb6e','#ed6c28','#b53824','#81203c','#461641']));
  for(let y=-5;y<328;y+=21+rng()*19) {
    const rim:number[]=[];
    for(let x=-371;x<391;x+=15)rim.push(x,y+4*Math.sin(x/71+y*.03)+rng()*4);
    p.line(rim,'#56163388',14);p.line(rim,'#f480428c',9);p.line(rim,'#ffde7d',1.8);
  }
  for(let i=0;i<48;i++) {
    const x=rng()*682-341,y=rng()*280;
    p.path([x,y,x+22,y-5,x+8,y+74,x-8,y+109],i%3?'#56112835':'#ffdf9655');
    p.line([x+22,y-5,x+8,y+74,x-8,y+109],'#4f223766',1.2);
  }
  // A longhorn carving above the keystone.
  c.translate(0,81);
  for(const sign of [-1,1]) {
    c.save();c.scale(sign,1);
    c.beginPath();c.moveTo(20,9);c.quadraticCurveTo(88,8,111,-46);
    c.quadraticCurveTo(68,-12,25,-19);c.closePath();p.end(p.band(-46,55,pearl),ink,3);
    for(let i=0;i<4;i++)p.line([38+i*6,-17,41+i*6,4-i*2],ink,1);
    c.restore();
  }
  p.path([-32,-28,32,-28,42,-5,33,22,16,32,11,57,-11,57,-16,32,-33,22,-42,-5],
    p.grad(-41,-6,43,14,pearl),ink,3);
  for(const s of [-1,1]) {
    p.path([s*12,14,s*31,-2,s*29,14,s*21,22],ink);
    p.oval(s*5,44,2.7,6,ink);
  }
  p.gem(0,-8,14,teal);p.glint(-10,-16,6);
}

function icePeak(p:Painter,solid:Solid,rng:()=>number) {
  const base=Math.max(...solid.points.map(a=>a[1]));
  const center=solid.points.reduce((a,b)=>a[1]<b[1]?a:b)[0];
  for(let i=1;i<solid.points.length;i++) {
    const [x,y]=solid.points[i-1]!,[u,v]=solid.points[i]!;
    const f=center+(x-center)*.7;
    const colors=i%2?['#eaffff','#83f3ff','#6586fc','#392995']:['#6dbaff','#4384fa','#514bb9','#28176a'];
    const face=p.grad(x,y,f,base,colors);
    p.path([x,y,u,v,center,base],face,face,1);
    p.path([x,y,u,v,x*.3+center*.7,y*.2+base*.8],'#e8ffff47');
    p.path([x,y,u,v,.4*x+.6*u,(y+v)/2+rng()*52],'#faffffee');
    p.line([x,y,center,base],'#bdfcff88',2);
    p.line([x,y,u,v],'#ffffff',9);
  }
  for(let i=0;i<50;i++)p.glint(center+(rng()-.5)*492,base-rng()*284,2+6*rng());
}

function lantern(p:Painter) {
  p.rect(-58,0,116,202,p.grad(-53,0,54,0,fire));
  p.rect(-49,59,98,65,p.radial(0,87,53,['#fff','#ffdb54','#ff5a16','#a71933']),15,ink,3);
  for(const x of [-32,-16,16,32])p.oval(0,90,Math.abs(x),32,undefined,'#77242197',1.4);
  for(const y of [35,123,181])p.rect(-62,y,124,14,p.band(y,14,gold),4,ink);
  p.gem(0,153,15,teal);p.glint(-11,75,9);
}

function pagoda(p:Painter) {
  p.rect(-197,0,394,361,p.grad(-94,0,94,0,fire));
  for(let i=0;i<3;i++) {
    const r=126+i*27,y=i*87;
    const roof=p.band(y+44,49,['#8effcd','#23c1ab','#217786','#123154']);
    const w=r*.54;
    p.rect(-w,y+90,w*2,54,p.band(y+90,54,['#260d33','#a32431','#e04a28']));
    for(let j=-2;j<=2;j++) {
      const x=(w-11)*j*.35,h=i===2?52:31;
      p.rect(x-9,y+106,18,h,p.band(y+104,h,['#ff6612','#fff097','#fff3cc']),4,ink);
      p.line([x,y+106,x,y+106+h],ink);
      p.line([x-9,y+116,x+9,y+116],ink);
    }
    p.path([-r-8,y+59,-r*.65,y+74,0,y+36,r*.65,y+74,r+8,y+59,r-7,y+88,
      r*.62,y+99,-r*.62,y+99,-r+7,y+88],roof,ink,3);
    for(let j=-8;j<=8;j++) {
      const x=j*r/11;
      p.line([x*.29,y+49,x,y+91],'#68ffe59c',2);
      p.bolt(x,y+94,3);
    }
    p.line([-r,y+65,-r*.67,y+76,0,y+40,r*.67,y+76,r,y+65],ink,8);
    p.line([-r,y+65,-r*.67,y+76,0,y+40,r*.67,y+76,r,y+65],'#ffdf5e',4);
    p.gem(0,y+54,13,fire);
  }
  p.rect(-101,314,202,12,p.band(314,12,fire),1,ink);
  p.rect(-149,325,298,38,p.band(325,37,['#d1f8ff','#47496c','#24315c']));
  for(let j=0;j<5;j++)p.rect(-42-j*6,325+j*7,84+j*12,8,p.band(325+j*7,8,pearl),1,ink,1);
  p.bolt(0,12,11);p.glint(-5,6,9);
}

function orrery(p:Painter,rng:()=>number) {
  const c=p.c;
  c.translate(0,153);
  const brass=p.band(-154,308,gold);
  p.ring(0,0,157,brass);
  p.ring(0,0,144,p.radial(-16,-26,181,['#55e6e9','#3a77b7','#292062','#120f33']),ink,4);
  p.ring(0,0,125,undefined,'#ffcb5e',2);
  for(let i=0;i<60;i++){
    c.rotate(tau/60);
    p.line([0,-143,0,i%5?-133:-121],'#ffe197',i%5?1.5:4);
    if(i%5===0)p.bolt(0,-134,6);
    if(i%2)p.glint(-13,-55-rng()*57,1+4*rng());
  }
  c.rotate(-.42);
  for(const sign of [-1,1]) {
    c.save();c.scale(sign,1);
    p.oval(0,0,127,52,undefined,ink,11);
    p.oval(0,0,127,52,undefined,brass,8);
    p.gem(107,28,18,sign===1?teal:fire);
    c.restore();c.rotate(tau/4);
  }
  for(let i=0;i<12;i++){
    c.rotate(tau/12);
    p.path([-13,-39,0,i%2?-99:-74,13,-39],p.band(-95,58,gold),ink);
  }
  p.gem(0,0,58,['#fffff2','#fff979','#ffab21','#e04a14','#992145']);
  p.glint(-32,-36,14);
}

export function highlandArt(c:CanvasRenderingContext2D,map:DuelMap,solid:Solid,left:number,top:number,
  width:number,height:number,surface:(x:number)=>number,rng:()=>number) {
  const p=new Painter(c);
  if(solid.rim)return bank(p,map,solid,surface,rng);
  if(solid.part==='icePeak'||solid.part==='serac')return icePeak(p,solid,rng);
  const mirror=left>map.width/2;
  c.translate(left+width/2,top);
  if(mirror)c.scale(-1,1);
  switch(solid.part) {
    case 'campanile': {
      const roof=(solid.points[0]![0]+solid.points[solid.points.length-1]![0])/2;
      c.translate((mirror?-1:1)*(roof-left-width/2),0);
      campanile(p);break;
    }
    case 'bell':bell(p);break;
    case 'saguaro':saguaro(p);break;
    case 'sandstone':sandstone(p,rng);break;
    case 'lantern':lantern(p);break;
    case 'pagoda':pagoda(p);break;
    case 'orrery':orrery(p,rng);break;
    case 'scope':
      c.translate(0,height/2);c.rotate(-Math.atan2(101,149));
      p.rect(-94,-31,188,62,p.band(-28,56,midnight));
      for(const x of [-83,-60,17,68,83])p.rect(x-6,-32,12,64,p.band(-32,64,gold),2,ink);
      p.glint(67,-17,9);break;
    case 'hinge':p.gem(0,24,24,teal);break;
    case 'tripod':
    case 'plinth':
      p.rect(-160,-2,320,height+3,p.grad(-width/2,0,width/2,0,['#251332','#94613c','#62364b','#2c1439']));
      for(const y of [67,height-19])p.rect(-160,y,320,17,p.band(y,17,gold),1,ink);
      p.gem(0,height-26,18,midnight);break;
  }
}
