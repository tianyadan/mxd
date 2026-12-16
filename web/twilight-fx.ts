import type { Arena, Point, Target } from '../assets/scripts/online/arena';
import { twilight } from '../assets/scripts/online/arena-data';

type Ctx=CanvasRenderingContext2D;
const {sin,cos,PI}=Math, tau=PI*2;
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
function glow(c:Ctx,x:number,y:number,r:number,light:string) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,light);g.addColorStop(1,light.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function gem(c:Ctx,x:number,y:number,w:number,h:number,fill:string,edge='') {
  c.beginPath();c.moveTo(x,y-h);c.lineTo(x+w,y);c.lineTo(x,y+h);c.lineTo(x-w,y);c.closePath();
  c.fillStyle=fill;c.fill();
  if(edge){c.strokeStyle=edge;c.stroke();}
}
function loop(c:Ctx,x:number,y:number,w:number,h:number,color:string,line=2) {
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.strokeStyle=color;c.lineWidth=line;c.stroke();
}
function crescent(c:Ctx,x:number,y:number,r:number,color:string) {
  c.save();c.translate(x,y);c.rotate(-.48);c.scale(r,r);
  c.beginPath();c.moveTo(.4,-.92);
  c.bezierCurveTo(-1.4,-.99,-1.42,1.3,.65,.9);
  c.bezierCurveTo(-.38,.64,-.45,-.6,.4,-.92);
  c.fillStyle=color;c.fill();c.restore();
}
function feather(c:Ctx,x:number,y:number,angle:number,len:number) {
  c.save();c.translate(x,y);c.rotate(angle);c.scale(len,len);
  const g=c.createLinearGradient(0,-.8,0,.45);
  g.addColorStop(0,'#725dfc');g.addColorStop(.54,'#74e9ff');g.addColorStop(1,'#fffdd7');
  c.beginPath();c.moveTo(0,.52);c.quadraticCurveTo(-.46,.13,.04,-.62);
  c.lineTo(.12,-.29);c.lineTo(.04,-.1);c.lineTo(.16,-.19);
  c.quadraticCurveTo(.21,.18,0,.52);c.fillStyle=g;c.fill();
  c.lineWidth=.023;c.strokeStyle='#defaff';c.stroke();
  c.beginPath();c.moveTo(.01,-.42);c.quadraticCurveTo(-.11,0,.04,.6);c.stroke();c.restore();
}

// Like ordinary mechanisms, every painted target sits at its collision centre.
export function twilightSeal(c:Ctx,a:Arena,t:Target,now:number,reduced:boolean) {
  const scene=twilight(a);
  if(!scene||t.id==='ridge') return false;
  const time=reduced?0:now/650, r=t.radius;
  const hot=scene==='briar'||scene==='dragon' && t.id!=='ember';
  const gold=t.lit?'#fff8a4':'#c3c2ef';
  const color=hot?'#ff5a30':scene==='owl'?'#88dcff':'#5effca';
  c.save();c.translate(t.x,t.y+sin(time)*2);c.scale(r/45,r/45);c.lineJoin='round';
  if(t.lit) glow(c,0,0,71,color+'da');
  c.beginPath();c.arc(0,0,33,0,tau);c.fillStyle=hot?'#54132d':'#162858';c.fill();
  loop(c,0,0,34,34,'#582343',7);loop(c,0,0,34,34,gold,3);loop(c,0,0,29,29,color+'8f',1.5);
  if(!t.lit) c.globalAlpha*=.69;
  if(scene==='firefly') {
    // Hinged lantern cage, bright wick and a swarm that leads to the next light.
    for(const side of [-1,1]) {
      c.beginPath();c.moveTo(9*side,-17);c.quadraticCurveTo(27*side,1,10*side,17);
      c.strokeStyle=gold;c.lineWidth=3;c.stroke();
      gem(c,0,side*18,14,5,gold);
    }
    glow(c,0,0,24,color);gem(c,0,0,7,13,'#fbffba');
    if(t.lit) for(let i=0;i<10;i++) {
      const x=sin(time+i*2.4)*(39+i%4*4),y=cos(2*time+i*3.5)*34;
      glow(c,x,y,9,'#efff09');gem(c,x,y,2,3,'#ffffff');
    }
  } else if(hot) {
    for(let i=0;i<7;i++){
      c.save();c.rotate(tau*i/7+.09*sin(time));
      c.beginPath();c.moveTo(3,-12);c.quadraticCurveTo(15,-29,-6,-41);
      c.quadraticCurveTo(2,-27,-11,-19);c.fillStyle='#a43447';c.fill();
      c.strokeStyle='#ffb854';c.lineWidth=1.6;c.stroke();c.restore();
    }
    gem(c,0,0,16,23,'#db1651','#ffe698');
    gem(c,0,0,11,18,'#ff812a');gem(c,0,0,5,13,'#fffbb7');
  } else if(t.id==='ember') {
    c.beginPath();c.moveTo(0,-22);c.bezierCurveTo(-52,33,52,33,0,-22);
    c.fillStyle=color;c.fill();c.strokeStyle='#eaffff';c.lineWidth=2;c.stroke();
    loop(c,0,17,23,6,'#b5fbff',1.6);gem(c,-6,4,3,7,'white');
  } else if(t.id.startsWith('lunar')) {
    if(t.id==='lunar2') c.scale(-1,1);
    crescent(c,-1,1,22,gold);gem(c,8,-7,5,11,color);
  } else {
    c.rotate(.14*sin(time*2));
    const brass=c.createLinearGradient(-18,0,18,0);
    brass.addColorStop(0,'#cd613b');brass.addColorStop(.45,gold);brass.addColorStop(1,'#da8d3a');
    gem(c,0,17,5,6,gold);
    c.beginPath();c.moveTo(-19,13);c.bezierCurveTo(-7,6,-20,-17,0,-17);
    c.bezierCurveTo(20,-17,7,6,19,13);c.closePath();c.fillStyle=brass;c.fill();c.strokeStyle=gold;c.stroke();
    if(t.id==='dusk') crescent(c,0,-1,9,'#602997');
    else gem(c,0,-1,6,10,'#bd4845');
  }
  c.restore();return true;
}

// Hits, area marks and full-party attacks have distinct silhouettes.
// All effects follow the authoritative attack cue, including compressed replays.
export function twilightSpell(c:Ctx,key:string,at:Point,t:number,reduced:boolean,spell?:string) {
  const owl=key==='03-owl',u=clamp((t-.18)/.69),land=clamp((u-.56)*2.4);
  const light=owl?'#a8fbff':'#ffdc55', bright=owl?'#8077ff':'#ff4712';
  c.save();c.translate(at.x,at.y+43);c.lineCap='round';
  c.globalAlpha*=Math.min(1,t*6,(1-t)*6);
  const r=40+land*39;
  glow(c,0,-18,88,bright+'88');loop(c,0,-2,r,13,bright,5);loop(c,0,-2,r,13,light,2);
  if(owl) {
    if(spell==='午夜鸣钟'||spell==='月影缚足') {
      const clock=spell==='午夜鸣钟';
      for(let i=0;i<3;i++) loop(c,0,-50-i*27,24+u*49,10+u*7,i%2?bright:light,3);
      c.save();c.translate(0,-112);c.rotate((reduced?0:1-u)*2.1);
      loop(c,0,0,56,56,'#fff4ac');
      for(let i=0;i<12;i++) {c.rotate(PI/6);gem(c,0,-49,2,6,light);}
      if(clock) {
        c.beginPath();c.moveTo(0,-37);c.lineTo(0,0);c.lineTo(23,-11);
        c.lineWidth=4;c.strokeStyle='#fff6b6';c.stroke();
      } else crescent(c,0,0,35,'#fff6b6');
      c.restore();
    } else if(spell==='掠影钩爪') {
      for(const dx of [-28,0,28]) {
        c.beginPath();c.moveTo(dx+67,-156);c.quadraticCurveTo(dx+28,-50,dx-53,-4);
        c.lineWidth=11;c.strokeStyle=bright;c.stroke();c.lineWidth=4;c.strokeStyle=light;c.stroke();
      }
    } else for(let i=-2;i<=2;i++) {
      const v=reduced?1:clamp(u*1.62-Math.abs(i)*.14);
      const d=spell==='逆风追羽'?-1:1;
      const x=i*29+d*70*(1-v),y=-26-218*(1-v*v)-Math.abs(i)*7;
      glow(c,x,y,29,'#46baff88');feather(c,x,y,d*.43+i*.06,i?54:89);
    }
  } else {
    if(spell==='棘尾横扫') {
      for(const off of [-13,0,13]) {
        c.beginPath();c.ellipse(24,-43+off,122,37,-.28,-.7,.3+u*3.65);
        c.lineWidth=off?3:9;c.strokeStyle=off?light:bright;c.stroke();
      }
    } else {
      const drop=spell==='熔核坠击',breath=spell==='焚林龙息';
      if(drop && reduced) {
        glow(c,0,-38,74,'#ffaa29');gem(c,0,-40,30,40,'#b7230c','#ffd475');
        gem(c,0,-40,13,28,'#ffffaf');
      }
      for(let i=-3;i<=3;i++){
        const x=22*i,y=breath?177:spell==='灼心脉冲'?130:89;
        const height=y*(1-.12*Math.abs(i))*(drop?land:clamp(u*1.7));
        c.save();c.translate(x,0);c.rotate(i*.09);
        for(let j=0;j<3;j++) {
          const h=height*(1-j*.21),w=24-7*j,flame=sin(i*2+(reduced?0:12*t))*18;
          c.beginPath();c.moveTo(-w,0);c.quadraticCurveTo(-w,-h*.52,flame,-h);
          c.bezierCurveTo(flame-12,-h*.54,w*1.5,-h*.68,w,0);
          c.fillStyle=['#e12611bb','#ff8315','#fff787'][j]!;c.fill();
        }
        c.restore();
      }
    }
  }
  if(!reduced) for(let i=0;i<16;i++) {
    const x=cos(i*2.4)*land*110,y=-15-sin(land*2.1)*(46+i%5*19);
    gem(c,x,y,1+i%3,4+i%6,i%3?light:'#ffffff');
  }
  c.restore();
}

// The release originates at the animated beak or muzzle. Project a feather
// fan or expanding flame front toward the announced landing point. Changing
// the camera or the replay speed never moves that point.
export function twilightCast(c:Ctx,key:string,from:Point,to:Point,t:number,spell:string|undefined) {
  const owl=key==='03-owl';
  const breath=spell==='焚林龙息', pulse=spell==='灼心脉冲';
  const dx=to.x-from.x,dy=to.y-from.y,len=Math.hypot(dx,dy);
  if(len<72) return;
  const u=clamp((t-.18)/.58), wave=clamp((t-.28)/.36), fade=clamp((1-t)*5);
  c.save();c.translate(from.x,from.y);c.rotate(Math.atan2(dy,dx));
  c.globalAlpha*=fade*clamp(t*6);
  glow(c,0,0,40+20*sin(t*PI),owl?'#b2f1ff':'#ff8414');
  if((owl && (spell==='午夜鸣钟'||spell==='月影缚足')) || pulse) {
    for(let i=0;i<4;i++) {
      const v=clamp((t-.15-i*.07)*1.66);
      if(!v||v===1) continue;
      const x=v*len, h=38+76*sin(v*PI),color=owl?'#9efaff':'#ff8132';
      loop(c,x,0,h*.26,h,owl?'#6873f9aa':'#d9281599',11);
      loop(c,x,0,h*.26,h,color,3);
      for(let j=0;j<6;j++) {
        const a=j*PI/3+v*5;
        gem(c,x+.26*h*cos(a),h*sin(a),5,9,'#fff6bb');
      }
    }
  } else if(owl) {
    for(let i=-2;i<=2;i++) {
      const v=clamp((t-.23-.025*Math.abs(i))*2.25);
      if(!v||v===1) continue;
      const altitude=spell==='掠影钩爪'?i*25:(i+3)*40;
      const offset=(q:number)=>-altitude*Math.sign(dx)*sin(q*PI);
      const x=v*len,y=offset(v);
      c.beginPath();
      for(let j=0;j<=12;j++) {
        const q=clamp(v-.017*(12-j));
        c.lineTo(q*len,offset(q));
      }
      c.lineWidth=8;c.strokeStyle='#6c43e57a';c.stroke();
      c.lineWidth=2;c.strokeStyle='#9afffd';c.stroke();
      glow(c,x,y,24,'#53f4ffcb');
      feather(c,x,y,-PI/2+Math.atan2(-altitude*Math.sign(dx)*PI*cos(v*PI),len),74);
    }
  } else if(breath) {
    const reach=len*wave;
    for(let j=0;j<4;j++){
      c.beginPath();
      for(const side of [-1,1]) for(let k=0;k<=44;k++) {
        const q=(side<0?k:44-k)/44;
        const body=(7+q*65)*(1-j*.245);
        const edge=body*(.8+.18*sin(q*43-t*32+j)+.14*cos(q*85-t*47));
        c.lineTo(q*reach,side*edge+9*q*sin(q*24-t*28));
      }
      c.closePath();c.fillStyle=['#ae182db0','#ff490ded','#ffb715','#fff6ac'][j]!;c.fill();
    }
    for(let i=0;i<40;i++) {
      const q=(i*.618+t*2.5)%1;
      const x=q*reach,y=(sin(i*5+t*7)*57+cos(i*2.4)*40)*q;
      gem(c,x,y,3+i%9,2+i%3,i%2?'#fff27f':'#ff6913');
    }
  } else if(spell==='熔核坠击' && u<1) {
    const x=len*u,y=-Math.sign(dx)*222*sin(u*PI);
    for(let i=10;i>=0;i--) {
      const q=clamp(u-i*.012);
      glow(c,len*q,-Math.sign(dx)*222*sin(q*PI),38-i*2,'#ff7229b5');
    }
    gem(c,x,y,33,23,'#da2016','#ffe75c');gem(c,x,y,20,13,'#ffcf54');
  }
  c.restore();
}
