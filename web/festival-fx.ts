import { effectScale } from './preferences';
import { kilnBurst, kilnFlight, kilnRelease } from './kiln-fx';
import { broomFlight, broomImpact } from './broom-fx';
import { bubble, disc, festivalMote, glint, haze, parcel, ring, star, sweep, sweets } from './festival-paint';
import { furyLaunch, furyFlight, furyImpact, furyTrace } from './festival-fury';
import { festivalMotifs, type FestivalMotif, type ProjectileStyle, type RelicMotif,
  type flightRibbon } from './projectile';

export { festivalMote };

type Canvas=CanvasRenderingContext2D;
type Ribbon=ReturnType<typeof flightRibbon>;
type Paint=Pick<ProjectileStyle,'light'|'shade'|'accent'>;
const {sin,cos,PI}=Math;
const turn=PI*2;
const unit=(x:number)=>Math.max(0,Math.min(1,x));
const ease=(t:number)=>1-(1-unit(t))**3;
const motifs=new Set<RelicMotif>(Object.values(festivalMotifs));
export function festival(m:RelicMotif|undefined):m is FestivalMotif {
  return !!m && motifs.has(m);
}

export function festivalRelease(c:Canvas,m:FestivalMotif,paint:Paint,r:number,t:number,ultimate=false) {
  if(m==='kiln')return kilnRelease(c,paint,r,t,ultimate);
  if(ultimate)furyLaunch(c,m,paint,r,t);
  const d=r*(.18+1.85*ease(t));
  c.save();c.globalAlpha*=1-t*t;
  haze(c,0,0,r*1.98*(1-t),paint.light);
  ring(c,0,0,d*.46,d,0,paint.light,4*(1-t));
  ring(c,0,0,d*.46,d,0,'white',1.3*(1-t));
  const count=5+Math.round(4*effectScale());
  for(let i=0;i<count;i++){
    const a=i*turn/count+t*.8;
    festivalMote(c,m,d*.46*cos(a),d*sin(a),r*.38*(1-t*.5),a,i,i%2?paint.accent:paint.light);
  }
  c.restore();
}

// Follow the real curve using its normals. The double helix and the
// satellite spacing use arc-length weights even around a slow apex.
function wake(c:Canvas,m:Exclude<FestivalMotif,'comet'>,points:Ribbon,fx:ProjectileStyle,spin:number,ultimate:boolean) {
  const {light,shade,accent,radius:r,tier}=fx;
  const head=points[0]!, tail=points[points.length-1]!;
  const band=(width:number,offset:number,from:string,to:string,twist=0)=>{
    const gradient=c.createLinearGradient(tail.x,tail.y,head.x,head.y);
    gradient.addColorStop(0,from+'00');
    gradient.addColorStop(.4,from+'99');gradient.addColorStop(1,to);
    c.beginPath();
    for(let side=-1;side<=1;side+=2){
      for(let i=0;i<points.length;i++){
        const q=points[side===1?points.length-1-i:i]!;
        const wobble=twist ? sin(q.weight*twist-spin)*(1.36-q.weight) : 1;
        const off=(width*side*q.weight+offset*wobble)*r;
        c.lineTo(q.x+q.nx*off,q.y+q.ny*off);
      }
    }
    c.closePath();c.fillStyle=gradient;c.fill();
  };
  const narrow=m==='scalpel';
  band(narrow ? .46 : 1.12,0,shade,light+'d8');
  band(narrow ? .085 : .19,0,light,'#fffffd');
  switch(m){
    case 'bloom':
      band(.16,.87,'#0eb875','#ffffea',12);
      band(.12,-.87,'#eca326','#fff8be',12);
      break;
    case 'kiln':
      for(const side of [-1,1]){
        band(.18,side*.62,shade,accent);
        band(.056,side*.57,accent,'#fff9b6');
        if(ultimate)band(.21,side*1.24,'#ff4015',light,9);
      }
      break;
    case 'bubble':
      band(.23,.94,'#ffc14c','#ffe6a0',7);
      band(.22,-.94,'#ff7cd9','#fff6e5',7);
      break;
    case 'porcelain':
      band(.38,1.03,shade,'#83fbff',12);
      band(.14,1.03,light,'#ffffff',12);
      band(.16,-.78,accent,light,9);
      break;
    case 'scalpel':
      band(.06,-.42,accent,'#ffffff');band(.043,.32,light,light);break;
    case 'orchard':
      band(.23,-1.1,'#91e031','#fbff98',6);
      band(.16,1.03,'#ff902e','#ffe452',6);break;
    case 'gale':
      for(const side of [-1,1]){
        band(.22,side*1.31,accent,light,10);
        band(.064,side*1.47,light,'#ffffff',10);
      }
      break;
  }
  if(ultimate && m!=='kiln')furyTrace(c,m,points,fx,spin);
  if(tier>=5 || ultimate){
    band(.08,1.4,accent,'#fff8ab',5);
    band(.07,-1.4,light,'#ffffff',5);
  }

  const n=4+Math.round((4+tier)*effectScale());
  const alpha=c.globalAlpha;
  let cursor=1;
  for(let i=0;i<n;i++){
    const u=1-(i+.7)/n;
    while(cursor<points.length && points[cursor]!.weight>u) cursor++;
    if(cursor===points.length)break;
    const a=points[cursor-1]!,b=points[cursor]!,t=(a.weight-u)/(a.weight-b.weight);
    const d=r*(sin(i*2.41+spin*.64)*(2-u)-(m==='bubble' ? .86*(1-u) : 0));
    const x=a.x+(b.x-a.x)*t+b.nx*d,y=a.y+(b.y-a.y)*t+b.ny*d;
    c.globalAlpha=alpha*unit(u*2.7);
    const size=r*(.16+.26*u)*(.89+.17*sin(i*2.6));
    if(i%3===2)glint(c,x,y,size,'#fffcec');
    else festivalMote(c,m,x,y,size,.5*sin(i*4.1+spin),i,i%2?light:accent);
  }
  c.globalAlpha=alpha;
}

export function festivalFlight(c:Canvas,m:FestivalMotif,points:Ribbon,fx:ProjectileStyle,
  age:number,branch:number,ultimate:boolean,reduced:boolean,img:HTMLImageElement,untilImpact=Infinity) {
  if(m==='comet')return broomFlight(c,points,fx,age,branch,ultimate,reduced,img,untilImpact);
  const {x,y,nx,ny}=points[0]!;
  const r=fx.radius*(ultimate?1.15:1), spin=reduced?0:age*.008+branch*1.8;
  if(points.length>1)wake(c,m,points,fx,spin,ultimate);
  c.translate(x,y);
  const tangent=Math.atan2(-nx,ny);
  haze(c,0,0,r*2.45,fx.light+'b0');
  if(m==='kiln')return kilnFlight(c,fx,r,spin,ny<0,ultimate,img);
  if(ultimate)furyFlight(c,m,fx,r,tangent,spin);
  if(m==='gale' || m==='scalpel'){
    c.save();c.rotate(tangent);
    if(m==='gale'){
      for(let i=0;i<3;i++)sweep(c,r*(1.48+i*.14),r*.28,spin*2+i*turn/3,i%2?fx.light:'#faffdb');
    }else{
      for(const side of [-1,1]){
        const stretch=1.36;
        c.fillStyle=side===1?fx.accent:fx.light;
        c.beginPath();c.moveTo(-r*stretch,side*r*.66);c.lineTo(0,side*r*.28);
        c.lineTo(r*1.5,0);c.lineTo(0,side*r*.46);c.fill();
      }
    }
    c.restore();
  }
  if(!ultimate && fx.tier>=3){
    const n=2;
    for(let i=0;i<n;i++){
      const angle=spin+i*turn/n;
      festivalMote(c,m,cos(angle)*r*1.67,sin(angle)*r*1.34,r*.33,angle,i,fx.accent);
    }
  }
  if(m==='scalpel')c.rotate(tangent);
  else if(m==='gale')c.rotate(spin*2.45);
  else c.rotate(.23*sin(spin));
  if(img.naturalWidth){
    const width=m==='scalpel'?3.95:2.68;
    const k=width*r/Math.max(img.naturalWidth,img.naturalHeight);
    c.drawImage(img,-img.naturalWidth*k/2,-img.naturalHeight*k/2,img.naturalWidth*k,img.naturalHeight*k);
  }else{
    disc(c,0,0,r,fx.shade);ring(c,0,0,r,r,0,fx.light,1.5);
    festivalMote(c,m,0,0,r*.8,0,m==='bubble'?3:0,fx.accent);
  }
}

// Each theme has a large-scale gesture. It frames the weapon in the
// cut-in, then opens around the actual point of contact in the arena.
function flourish(c:Canvas,m:FestivalMotif,paint:Paint,r:number,t:number,ultimate:boolean) {
  const {light,accent,shade}=paint;
  const open=ease(t*2.5), spin=t*turn;
  switch(m){
    case 'bloom': {
      // Two layers of petals unfurl out of a single jade seed at contact.
      const count=ultimate ? 9 : 6;
      c.rotate(t*.37);
      for(const inner of [false,true]) {
        c.rotate(PI/count);
        const height=r*(inner?.62:1.06)*ease(2.7*t);
        for(let i=0;i<count;i++) {
          c.rotate(turn/count);
          c.save(); c.scale(height,height);
          const gradient=c.createLinearGradient(0,0,0,-1);
          gradient.addColorStop(0,shade);
          gradient.addColorStop(.7,inner?'#fff3aa':light);
          gradient.addColorStop(1,inner?'#ffffff':'#ffffd5');
          c.beginPath(); c.moveTo(0,0);
          c.bezierCurveTo(-.18,-.25,-.33,-.93,0,-1);
          c.bezierCurveTo(.33,-.93,.18,-.25,0,0);
          c.fillStyle=gradient; c.fill();
          c.lineWidth=.018; c.strokeStyle=inner?'#eab437':'#fffbd1'; c.stroke();
          glint(c,0,-.83,.11,'#fff');
          c.restore();
        }
      }
      break;
    }
    case 'kiln':kilnBurst(c,paint,r,t,ultimate);break;
    case 'bubble': {
      // Confetti streamers curl off the popping rim.
      for(let i=0;i<8;i++){
        const a=i*turn/8;
        c.save();c.rotate(a+t*.6);
        const d=r*(.63+.26*sin(i*5.3))*open;
        c.lineWidth=r*.035;c.strokeStyle=sweets[i%5]!;
        c.beginPath();c.moveTo(0,0);
        for(let k=1;k<=12;k++) c.lineTo(k*d/12,r*.06*sin(.93*k+spin));
        c.stroke();
        c.translate(d,0);c.rotate(-a-t*.6);
        const size=(.115+.08*(i%2))*r;
        c.scale(size,size);
        if(ultimate && i%2)parcel(c,sweets[i%5]!);
        bubble(c);c.restore();
      }
      break;
    }
    case 'porcelain': {
      // Twin breaking crests with a violet underside and pale foam.
      if(ultimate){
        c.save();c.translate(0,r*.07);c.scale(r*open,r*open);
        c.fillStyle='#b3ffffcf';
        c.beginPath();c.moveTo(-.31,0);
        c.bezierCurveTo(-.15,-.29,-.24,-.82,0,-1.36);
        c.bezierCurveTo(-.035,-.7,.17,-.55,.32,0);
        c.fill();
        for(let i=0;i<8;i++){
          const u=(i*.618+t*1.21)%1;
          const x=(i%2?1:-1)*(.1+u*.42);
          disc(c,x,-u*1.26,.09*(1-u),'#edffff');
        }
        c.restore();
      }
      ring(c,0,0,r*open,r*.18*open,0,'#b0feff',r*.033);
      for(const side of [-1,1]){
        c.save();c.scale(side*r*open,r*open);
        for(let i=0;i<(ultimate?3:2);i++){
          const g=c.createLinearGradient(0,0,.46,-.73);
          g.addColorStop(0,shade+'00');g.addColorStop(.38,'#4556ce');
          g.addColorStop(.83,'#48e6ff');g.addColorStop(1,'#eeffff');
          c.beginPath();c.moveTo(0,.1);
          c.bezierCurveTo(.51,.22,.47,-.67,1.04,-.45);
          c.bezierCurveTo(.91,-.97,.48,-.74,.42,-.47);
          c.bezierCurveTo(.35,-.16,.24,-.04,0,.1);c.fillStyle=g;c.fill();
          c.beginPath();c.moveTo(.32,-.25);
          c.bezierCurveTo(.5,-.67,.69,-.92,1.02,-.46);
          c.quadraticCurveTo(.81,-.64,.64,-.5);
          c.quadraticCurveTo(.78,-.72,.32,-.25);
          c.fillStyle='#e5ffff';c.fill();
          c.lineWidth=.013;c.strokeStyle='#acfaff';
          c.beginPath();c.moveTo(.09,-.008);
          c.bezierCurveTo(.69,-.065,.42,-.88,.89,-.58);c.stroke();
          disc(c,.71,-.77,.036,'#fff');disc(c,.85,-.76,.022,'#c5ffff');
          c.rotate(-.51+.1*sin(spin));c.scale(.79,.79);
        }
        c.restore();
      }
      break;
    }
    case 'scalpel': {
      // Crossed slashes appear in sequence with a star at their intersection.
      const n=ultimate?5:2;
      for(let i=0;i<n;i++){
        const u=unit(t*1.8-i*.087);
        if(!u || u===1) continue;
        c.save();c.rotate(-.8+i*1.33);
        const k=r*ease(u*3);
        c.scale(k,k*(1-u));
        for(const color of [shade+'c0',light,'#ffffff']){
          c.beginPath();c.moveTo(-1.32,.19);c.quadraticCurveTo(0,-.32,1.32,-.12);
          c.quadraticCurveTo(0,-.08,-1.32,.19);c.fillStyle=color;c.fill();
          c.scale(1,.66);
        }
        c.restore();
      }
      break;
    }
    case 'orchard': {
      const n=ultimate?3:2;
      for(let i=0;i<n;i++){
        const angle=i*PI/n+t*.77, radius=r*open*(.88+.07*i);
        c.save();c.rotate(angle);
        ring(c,0,0,radius,radius*.32,0,i===1?accent:'#fff6ab',r*.023);
        for(const side of [-1,1]){
          const a=spin*1.2+i*PI/3;
          const x=side*radius*cos(a),y=side*radius*.32*sin(a);
          haze(c,x,y,r*.3,'#fff67fb2');
          festivalMote(c,m,x,y,r*(.164+.032*sin(a)*side),-angle+t,i+side+1,accent);
        }
        c.restore();
      }
      break;
    }
    case 'gale': {
      // Offset stacked wind rings make a funnel climbing away from the ground.
      const layers=ultimate?6:4;
      if(ultimate){
        const height=r*open;
        const wind=c.createLinearGradient(0,-height,0,0);
        wind.addColorStop(0,light+'00');wind.addColorStop(.43,light+'8f');
        wind.addColorStop(.67,accent+'80');wind.addColorStop(1,light+'12');
        c.fillStyle=wind;c.beginPath();c.moveTo(-height*.22,0);
        c.quadraticCurveTo(-height*.3,-height*.68,-height,-height);
        c.lineTo(height,-height);c.quadraticCurveTo(height*.3,-height*.68,height*.22,0);
        c.fill();
      }
      for(let i=0;i<layers;i++){
        const q=i/(layers-1);
        c.save();c.translate(.18*r*q*sin(i+spin),-r*q*open);
        c.rotate(-.14);c.scale(1,.284);
        const d=(.38+q*.56)*r*open;
        ring(c,0,0,d,d,0,light+'8d',r*.065);
        ring(c,0,0,d*.62,d*.61,0,'#fffde478',r*.019);
        sweep(c,d,r*.36,-spin*1.35+i,i%2?accent:'#ffffff');
        sweep(c,d*.94,r*.15,-spin*1.35+i+PI,light);
        c.restore();
      }
      break;
    }
    case 'comet': {
      // A falling meteor leaves a short-lived five-point constellation.
      const size=r*open;
      c.save();c.rotate(-.31+t*.78);
      for(let i=0;i<5;i++){
        c.rotate(turn/5);
        sweep(c,size,r*.23,-t*3,light+'78');
        c.beginPath();c.moveTo(0,-size);c.lineTo(size*sin(turn/5),-size*cos(turn/5));
        c.lineWidth=r*.012;c.strokeStyle='#fff0b8';c.stroke();
        c.save();c.translate(0,-size);c.rotate(spin*.63);
        star(c,r*.138,'#fff6b4','#e89639');c.restore();
      }
      if(ultimate){
        for(let i=0;i<4;i++){
          const u=(i*.25+t*1.37)%1;
          const x=(u-.56)*r*2.1,y=(.48-u)*r*2+(i-1.5)*r*.3;
          c.save();c.translate(x,y);c.globalAlpha*=sin(u*PI);
          c.beginPath();c.moveTo(0,.05*r);c.lineTo(-.65*r,.53*r);c.lineTo(-.03*r,-.03*r);
          c.fillStyle='#fff7c28f';c.fill();
          star(c,r*.105,'#f7ebff',light);c.restore();
        }
        star(c,size*.52,'#ffd557','#ac6fd8');
      }
      c.restore();
      break;
    }
  }
}

export function festivalImpact(c:Canvas,m:FestivalMotif,fx:ProjectileStyle,progress:number,branch:number,
  ultimate:boolean,reduced:boolean) {
  if(m==='comet')return broomImpact(c,fx,progress,branch,ultimate,reduced);
  const t=reduced ? .36 : progress, r=fx.bloom*(reduced ? .78 : ultimate ? 1.08 : .9);
  c.globalAlpha*=unit((1-t)*3.2);
  const wave=r*ease(t*2);
  haze(c,0,0,r*1.32,fx.shade+'c8');
  haze(c,0,0,wave+.15*r,fx.light+'cf');
  if(fx.tier>=5 && t>.27){
    const echo=(t-.27)/.73;
    if(m==='kiln') {
      const d=r*(.28+.69*ease(echo));
      c.strokeStyle='#fff1ae9c';c.lineWidth=r*.043*(1-echo);c.strokeRect(-d,-d,2*d,2*d);
    } else ring(c,0,0,r*(.27+ease(echo)),r*(.27+ease(echo)),0,'#fff1ae9c',r*.043*(1-echo));
  }
  c.save();
  if(m!=='gale' && m!=='porcelain' && m!=='kiln')c.rotate(branch*.32);
  flourish(c,m,fx,r,t,ultimate);
  c.restore();
  const n=Math.round((8+fx.tier+(ultimate?4:0))*effectScale());
  for(let i=0;i<n;i++){
    const u=unit(t*1.27-i%3*.076), a=turn*i/n+.29*sin(i+branch)+.24*u;
    const d=r*ease(u)*(.88+.27*sin(i*4.82));
    const x=cos(a)*d,y=sin(a)*d*.72+r*(m==='bubble'?-u*.62:u*u*.51-u*.67);
    const size=(.085+.064*(i%2))*r*sin(PI*u);
    if(i%3===1 || (i%2===0 && m==='orchard'))glint(c,x,y,size*.79,'#fffbdc');
    else festivalMote(c,m,x,y,size,a+u*4.22,i,i%2?fx.light:fx.accent);
  }
  if(ultimate && m!=='kiln')furyImpact(c,m,fx,r,t,branch);
  const core=r*(.08+.42*(1-t)**2);
  haze(c,0,0,core*1.73,'#ffffdd');
  glint(c,0,0,core,'#ffffff');
  if(ultimate && !reduced){
    const count=Math.round(23*effectScale());
    c.beginPath();
    for(let i=0;i<count;i++){
      const a=i*turn/count;
      const d=r*(.89+.29*sin(8.78*i))*ease(t*1.67);
      const l=r*(1-t)*(.16+.054*cos(i*4.23));
      c.moveTo(cos(a)*d,sin(a)*d);
      c.lineTo(cos(a)*(d+l),sin(a)*(d+l));
    }
    c.lineWidth=r*.012;c.strokeStyle='#fff7adab';c.stroke();
  }
}

export function festivalHalo(c:Canvas,m:FestivalMotif,fx:Paint,t:number){
  const size=227*(.65+.35*ease(t*3));
  haze(c,0,0,size*1.5,fx.shade+'e0');
  ring(c,0,0,size,size,0,fx.light,5);
  ring(c,0,0,size+9,size+9,0,'#fffcdf',1.75);
  c.save();
  c.globalAlpha*=.88;
  if(m==='gale'||m==='porcelain') c.translate(0,size*.5);
  flourish(c,m,fx,size,.16+t*.52,true);
  c.restore();
  const n=6+Math.round(effectScale()*5);
  for(let i=0;i<n;i++){
    const a=i*turn/n+t*1.75,d=size+26+12*sin(i*7+t*6);
    festivalMote(c,m,d*cos(a),d*sin(a),18+6*sin(a*3),.47*sin(i+t*5),i,i%2?fx.light:fx.accent);
  }
}
