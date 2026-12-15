import type { FestivalMotif, ProjectileStyle, flightRibbon } from './projectile';
import { bubble, disc, feather, glint, harvest, haze, parcel, ring, star, sweep, sweets } from './festival-paint';
import { effectScale } from './preferences';

type Canvas=CanvasRenderingContext2D;
type Paint=Pick<ProjectileStyle,'light'|'shade'|'accent'>;
type Ribbon=ReturnType<typeof flightRibbon>;
const {sin,cos,PI}=Math;
const tau=2*PI;
const unit=(t:number)=>Math.min(1,Math.max(0,t));
const out=(t:number)=>1-(1-unit(t))**3;

function gradient(c:Canvas,x:number,y:number,...colors:string[]) {
  const g=c.createLinearGradient(-x,-y,x,y);
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
  return g;
}
function edge(c:Canvas,color:string,width:number) {
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function enamel(c:Canvas,fill:string|CanvasGradient,outline:string,width:number) {
  c.closePath();c.fillStyle=fill;c.fill();edge(c,outline,width);
}
function leaf(c:Canvas) {
  c.beginPath();c.moveTo(-.89,0);
  c.bezierCurveTo(-.31,-.73,.28,-.28,1,0);
  c.bezierCurveTo(.27,.47,-.39,.66,-.89,0);
  enamel(c,gradient(c,0,.41,'#dfff63','#87df2d','#209964'),'#458937',.086);
  c.beginPath();c.moveTo(-1,.07);c.quadraticCurveTo(-.31,-.12,.6,.04);edge(c,'#fff9ab',.087);
}
function cross(c:Canvas,color:string) {
  c.beginPath();
  for(let i=0;i<4;i++){
    c.lineTo(-.33,-.33);c.lineTo(-.33,-1);c.lineTo(.33,-1);c.rotate(PI/2);
  }
  enamel(c,color,'#e3ffff',.115);
}
function crescent(c:Canvas) {
  c.beginPath();c.moveTo(.16,-1);
  c.bezierCurveTo(-1.42,-.91,-1.28,1.33,.64,.84);
  c.bezierCurveTo(-.33,.76,-.58,-.51,.16,-1);
  enamel(c,gradient(c,0,1,'#fffbd9','#ffcc51','#ffa73c'),'#fff9b2',.072);
  c.beginPath();c.moveTo(-.02,-.83);
  c.quadraticCurveTo(-.84,-.56,-.69,.27);edge(c,'#fffefa',.093);
  glint(c,-.52,-.34,.22,'#fffef8');
}

// Brush strokes in a blue-and-white ceramic style. The spine and divided
// tail swing together, even when the animal turns at the top of its leap.
function koi(c:Canvas,phase:number) {
  c.save();c.scale(1,.95);
  const flick=.32*sin(phase);
  c.save();c.translate(-.5,.06);c.rotate(flick*1.25);
  for(const side of [-1,1]) {
    c.save();c.scale(1,side);
    c.beginPath();c.moveTo(.13,.02);c.quadraticCurveTo(-.13,-.44,-.64,-.5);
    c.quadraticCurveTo(-.33,.02,.08,.04);
    enamel(c,'#ff8548','#fff3c5',.063);c.restore();
  }
  c.restore();
  c.beginPath();c.moveTo(-.63,.1+flick);
  c.bezierCurveTo(-.21,-.36,.51,-.59,.85,-.1);
  c.bezierCurveTo(1.1,.36,.3,.57,-.27,.18+flick);
  enamel(c,gradient(c,0,.43,'#ffffff','#ffefba','#ffa33b'),'#fffce3',.068);
  disc(c,.49,-.13,.18,'#ee4e1a');
  disc(c,.12,-.15,.147,'#f97819');
  disc(c,-.06,-.1,.083,'#ff8818');
  disc(c,.66,.008,.074,'#2a1c48');disc(c,.68,-.02,.029,'#fff');
  c.beginPath();c.moveTo(.29,.07);c.quadraticCurveTo(.14,.41,-.21,.52+flick*.3);
  c.quadraticCurveTo(-.17,.17,.29,.07);enamel(c,'#ff7020','#fff4bb',.05);
  c.restore();
}

// A fan opens from its brass pivot. Long primary quills carry the blue
// eye spots; the second row of smaller quills covers their roots.
function plume(c:Canvas,paint:Paint,phase:number) {
  for(let i=0;i<6;i++){
    c.save();c.rotate(i*.167+phase);
    c.scale(1-i*.088,1-i*.051);
    c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(.33,-.08,.47,-.18,1.01,-.61);
    c.quadraticCurveTo(.96,-.34,.78,-.22);
    c.lineTo(.69,-.2);c.lineTo(.75,-.17);
    c.quadraticCurveTo(.57,-.01,0,0);
    const quill=c.createLinearGradient(.21,-.05,1,-.41);
    quill.addColorStop(0,paint.shade);quill.addColorStop(.34,paint.light);
    quill.addColorStop(.77,paint.shade);quill.addColorStop(1,'#99fff1');
    enamel(c,quill,'#f7ffdd',.015);
    c.beginPath();c.moveTo(.06,-.005);c.quadraticCurveTo(.63,-.14,1,-.6);
    edge(c,'#fff5ab',.016);
    if(i<3) {
      disc(c,.808,-.35,.057,'#ffb21e');disc(c,.808,-.35,.033,paint.shade);
      disc(c,.823,-.368,.013,'#fff');
    }
    c.restore();
  }
}

export function furyLaunch(c:Canvas,m:FestivalMotif,fx:Paint,r:number,t:number) {
  const d=r*(1.4+1.74*out(t));
  c.save();c.scale(d,d);
  c.globalAlpha*=unit((1-t)*1.75);
  c.lineJoin='round';c.lineCap='round';
  switch(m) {
    case 'bubble':
      for(let i=0;i<5;i++){
        c.save();c.rotate(i*tau/5+t);
        c.beginPath();c.moveTo(0,0);
        c.bezierCurveTo(-.2,-.7,-.63,-1.15,-.17,-1.08);
        c.bezierCurveTo(.08,-1.02,.11,-.39,0,0);
        enamel(c,sweets[i]+'ee','#fffada',.037);c.restore();
      }
      break;
    case 'porcelain':
      c.scale(.65,1);
      for(let i=0;i<3;i++) {
        c.save();c.rotate(i*tau/3+t*2.8);
        sweep(c,1,.48,0,'#1272ca');sweep(c,.98,.27,0,'#44ffff');
        c.translate(0,-.82);c.scale(.32,.32);koi(c,t*7);
        c.restore();
      }
      break;
    case 'scalpel':
      c.rotate(PI*.25);
      for(let i=0;i<4;i++) {
        c.rotate(PI*.5);
        c.beginPath();c.moveTo(.04,-.13);c.lineTo(1.23,0);c.lineTo(.04,.13);
        enamel(c,'#44f6d9','#f2ffff',.043);
      }
      break;
    case 'orchard':
      for(let i=0;i<8;i++) {
        c.save();c.rotate(i*tau/8+t*.44);c.translate(.78,0);
        c.rotate(.6);c.scale(.46,.51);leaf(c);c.restore();
      }
      break;
    case 'gale':
      for(const side of [-1,1]) {
        c.save();c.scale(-1,side);c.rotate(-.38-.72*t);plume(c,fx,0);c.restore();
      }
      break;
    case 'comet':
      c.rotate(t*1.25-.35);crescent(c);
      c.translate(.55,-.48);star(c,.38,'#fffbb1','#fc976a');
      break;
  }
  c.restore();
}

// Sample the same polyline as the projectile. Every theme has an independent
// signature along the curve, including near a nearly stationary apex.
export function furyTrace(c:Canvas,m:FestivalMotif,points:Ribbon,fx:ProjectileStyle,spin:number) {
  const r=fx.radius;
  const count=14+Math.round(25*effectScale());
  const alpha=c.globalAlpha;
  const path=(strand:number)=>{
    let cursor=1;
    c.beginPath();
    for(let i=0;i<=count;i++) {
      const w=1-i/count;
      while(cursor<points.length && points[cursor]!.weight>w)cursor++;
      if(cursor>=points.length)break;
      const a=points[cursor-1]!,b=points[cursor]!;
      const t=(a.weight-w)/(a.weight-b.weight);
      let d=0;
      switch(m) {
        case 'bubble': d=(strand-2)*.32*w+sin(w*9-spin)*.91;break;
        case 'porcelain': d=strand*(.94+.5*sin(w*15-spin))*w;break;
        case 'scalpel':{
          const k=(w*2.2-spin*.16+99)%1;
          const peak=(v:number)=>Math.max(0,1-Math.abs(k-v)*16);
          d=(peak(.28)*.4-peak(.4)*1.4+peak(.51)*.88-peak(.74)*.24)*w;
          break;
        }
        case 'orchard':d=sin(w*8+spin)*.67;break;
        case 'gale':d=(strand*.92+sin(spin+w*10+strand))*w;break;
        case 'comet':d=strand*(1-w)*1.45;break;
      }
      const x=a.x+(b.x-a.x)*t+b.nx*d*r, y=a.y+(b.y-a.y)*t+b.ny*d*r;
      c.lineTo(x,y);
    }
  };
  c.save();c.lineCap='round';c.lineJoin='round';
  const h=points[0]!,e=points[points.length-1]!;
  const line=(strand:number,color:string,width:number) => {
    const g=c.createLinearGradient(h.x,h.y,e.x,e.y);
    g.addColorStop(0,color);g.addColorStop(.62,color+'ce');g.addColorStop(1,color+'00');
    path(strand);c.strokeStyle=g;c.lineWidth=r*width;c.stroke();
  };
  switch(m) {
    case 'bubble':
      sweets.forEach((col,i)=>line(i,col,.28));break;
    case 'porcelain':
      line(1,'#04a9d4',.46);line(-1,'#9efffc',.25);line(1,'#ffffff',.12);break;
    case 'scalpel':
      line(0,'#069d85',.23);line(0,'#aeffcc',.14);line(0,'#ffffff',.057);break;
    case 'orchard':
      line(0,'#137146',.17);line(0,'#efff70',.08);break;
    case 'gale':
      line(1,'#76feca',.22);line(-1,'#fff9bc',.15);break;
    case 'comet':
      line(0,'#5a28c8',1.03);line(-1,'#fc8fff',.29);line(1,'#ffdd57',.27);
      line(0,'#fff6b7',.057);break;
  }
  if(m==='scalpel'||m==='bubble') {c.restore();return}
  const n=3+Math.round(4*effectScale());
  let cursor=1;
  for(let i=0;i<n;i++){
    const w=1-(i+.54)/n;
    while(cursor<points.length && points[cursor]!.weight>w)cursor++;
    if(cursor>=points.length)break;
    const a=points[cursor-1]!,b=points[cursor]!;
    const t=(a.weight-w)/(a.weight-b.weight);
    const side=i%2?1:-1;
    const d=m==='orchard'?sin(w*8+spin)*.67:side*(1.37-w)*sin(i*3.8+spin*.5);
    const x=a.x+(b.x-a.x)*t+b.nx*r*d,y=a.y+(b.y-a.y)*t+b.ny*r*d;
    c.save();c.globalAlpha=alpha*unit(w*2);
    c.translate(x,y);c.rotate(Math.atan2(-b.nx,b.ny));
    const size=r*(.18+.39*w);
    c.scale(size,size*side);
    if(m==='orchard') {c.rotate(1.95);c.translate(.7,0);leaf(c)}
    else if(m==='porcelain') {
      ring(c,0,0,.58,1.4,.2,'#cffbff',.12);disc(c,-.38,-1.39,.2,'#fff');
    }else if(m==='gale') {
      c.rotate(.53);feather(c,fx.light);
    }else {
      c.rotate(spin+i);star(c,.66,'#fff4a6','#fb9d59');
    }
    c.restore();
  }
  c.restore();
}

// The existing tier-specific sprite is the core of the projectile. Draw
// ornaments about its actual centre, rotating only aerodynamic parts.
export function furyFlight(c:Canvas,m:FestivalMotif,fx:Paint,r:number,tangent:number,spin:number) {
  c.save();c.scale(r,r);c.lineJoin='round';c.lineCap='round';
  switch(m) {
    case 'bubble':
      c.save();c.scale(1.58,1.58);bubble(c);c.restore();
      for(let i=0;i<3;i++) {
        const a=i*tau/3+spin;
        c.save();c.translate(cos(a)*1.75,sin(a)*1.54);
        c.scale(.48,.48);c.rotate(a*.4);
        parcel(c,sweets[i+1]!);bubble(c);c.restore();
      }
      break;
    case 'porcelain':
      c.rotate(tangent);
      for(let i=0;i<2;i++) {
        c.rotate(PI);
        sweep(c,1.69,.69,spin,'#0077d4');
        sweep(c,1.72,.41,spin,'#77f8ff');
        sweep(c,1.76,.13,spin,'#edfffd');
        c.save();c.rotate(spin);c.translate(0,-1.58);
        c.scale(.82,.82);koi(c,spin*2.5);c.restore();
      }
      break;
    case 'scalpel':
      c.rotate(tangent);
      for(const side of [-1,1]) {
        c.save();c.scale(1,side);
        const d=.97+.22*cos(spin*1.82);
        c.translate(-.43,d);
        c.beginPath();c.moveTo(-1.42,.15);c.lineTo(-.24,-.21);
        c.lineTo(1.91,-.51);c.quadraticCurveTo(1.12,.25,.32,.32);
        enamel(c,gradient(c,0,.35,'#448db7','#adffff','#faffff'),'#21769b',.056);
        c.beginPath();c.moveTo(-.7,.05);c.lineTo(1.8,-.45);edge(c,'white',.098);
        disc(c,-.48,.04,.32,'#146e94');c.translate(-.48,.04);c.scale(.21,.21);
        cross(c,'#76fff7');c.restore();
      }
      break;
    case 'orchard':
      for(const side of [-1,1]) {
        const a=spin*1.67+side*1.3;
        c.save();c.rotate(.64*side);
        ring(c,0,0,2.14,.95,0,'#fffbae',.089);
        c.translate(cos(a)*2.13,sin(a)*.95);
        c.rotate(-side*.64);c.scale(.55,.55);
        harvest(c,side>0?1:0);c.restore();
      }
      break;
    case 'gale':
      c.rotate(tangent);
      for(const side of [-1,1]) {
        c.save();c.scale(-1,side);
        c.scale(1.9,1.9);plume(c,fx,.65+.18*sin(spin*2));c.restore();
      }
      break;
    case 'comet':
      c.rotate(tangent);
      c.save();c.rotate(-.38+.32*sin(spin));c.scale(1.7,1.7);crescent(c);c.restore();
      for(const side of [-1,1]){
        c.save();c.translate(.82,side*(1.16+.21*sin(spin)));c.rotate(spin*side);
        star(c,.47,'#fff7c6','#ffa832');c.restore();
      }
      break;
  }
  c.restore();
}

// The reward boxes drift under tiny scalloped parachutes while ribbons fall.
function giftRain(c:Canvas,t:number,branch:number) {
  // Keep the biggest canopy in the middle when the three bursts overlap.
  const n=branch?2:effectScale()>.5?5:3;
  for(let i=0;i<n;i++) {
    const u=unit(1.14*t-i%3*.066);
    if(!u)continue;
    const col=sweets[(i+branch*2)%5]!;
    const x=(i/(n-1)-.5)*(branch?.67:1.56)*out(u*2.4);
    const y=-(1.08-Math.abs(x)*.5)*out(u*2.6)+u*u*.86;
    c.save();c.translate(x,y);c.rotate(sin(u*7+i*2)*.25);
    const size=.13*(i===(n-1)/2?1.34:1)*out(u*3.3);
    c.scale(size,size);
    c.beginPath();
    for(const dx of [-1.21,0,1.21]) {c.moveTo(dx,-1.51);c.lineTo(dx*.48,-.39)}
    edge(c,'#fffaf0',.105);
    c.beginPath();c.arc(0,-1.56,1.28,PI,tau);
    for(let j=1;j>=-1;j--)c.quadraticCurveTo(j*.855,-.98,j*.855-.43,-1.56);
    enamel(c,col,'#fff9d9',.104);
    c.beginPath();c.moveTo(-.42,-1.56);c.quadraticCurveTo(-.33,-2.78,0,-2.78);
    c.quadraticCurveTo(.34,-2.78,.42,-1.56);c.quadraticCurveTo(0,-1.08,-.42,-1.56);
    c.fillStyle='#fff7ba';c.fill();
    parcel(c,sweets[(i+2)%5]!);c.restore();
  }
  for(let i=0;i<Math.round((branch?10:24)*effectScale());i++) {
    const u=unit(1.17*t-.032*(i%6)),a=i*2.4;
    c.save();c.translate(cos(a)*out(3*u),-.2-(1+sin(a)*.58)*out(3*u)+1.18*u*u);
    c.rotate(u*9+i);c.fillStyle=sweets[i%5]!;c.fillRect(-.02,-.05,.04*sin(16*u+i),.1);c.restore();
  }
}

function koiLeap(c:Canvas,t:number) {
  const u=unit(t*1.34), h=4*u*(1-u);
  for(const side of [-1,1]) {
    c.save();c.scale(side,1);
    for(let j=0;j<3;j++) {
      const k=unit(u-.047*j);
      const lift=4*k*(1-k), x=.73*k+.12;
      c.beginPath();c.moveTo(.09,0);
      c.quadraticCurveTo(.27+j*.06,-lift*.9,x,-lift*1.18);
      edge(c,'#46edffd7',.069*(1-j*.19));
      edge(c,'#ebfff6',.028);
      const d=(u-k)*.41;
      disc(c,x-.12-j*.09,-lift*1.3,d,'#fff');
    }
    c.translate(.17+u*.76,-1.06*h);c.rotate(Math.atan2(2*u-1,.24));
    const size=.33*sin(PI*u);
    c.scale(size,size);koi(c,t*20);
    c.restore();
  }
  const spread=unit((t-.59)/.41);
  c.save();c.globalAlpha*=sin(PI*spread);
  for(const side of [-1,1])ring(c,side*.85,0,spread*.42,.11*spread,0,'#dcffff',.043);
  c.restore();
}

function pulseSigil(c:Canvas,t:number,fx:Paint) {
  const d=out(t*5);
  c.save();c.rotate(t*.88-.25);c.scale(d,d);
  const r=.53+.16*sin(t*PI);
  for(let i=0;i<6;i++) {
    c.rotate(tau/6);
    c.beginPath();c.moveTo(-.26*r,-r*.88);c.lineTo(.52*r,-r*.88);c.lineTo(.69*r,-.59*r);
    edge(c,fx.shade,.061);edge(c,'#aeffff',.027);
    disc(c,.52*r,-.88*r,.045,'#fff');
  }
  c.restore();
  // A bright pulse follows the cut, swelling once before the emblem fades.
  c.save();
  c.globalAlpha*=unit((t-.14)*6);
  const size=.31*d*(1+.3*sin(t*PI*3));
  c.scale(size,size);
  cross(c,'#088a98');
  c.scale(.69,.69);cross(c,'#dfffff');
  c.restore();
  if(t<.27)return;
  const reveal=out((t-.27)*2.72);
  c.save();c.scale(reveal,.91);
  c.beginPath();c.moveTo(-1.37,.04);
  for(const [x,y] of [[-.86,.04],[-.74,-.13],[-.63,.04],[-.37,.04],[-.18,.23],
    [.02,-.56],[.16,.41],[.29,.04],[.57,.04],[.64,-.085],[.75,.04],[1.24,.04]] as const)c.lineTo(x,y);
  edge(c,'#027979',.083);edge(c,'#26ffb9',.058);edge(c,'#ffffff',.029);
  glint(c,1.24,.04,.12,'#fff9c0');
  c.restore();
}

function harvestTree(c:Canvas,t:number) {
  const height=out(t*3.07);
  c.save();c.scale(height,height);
  c.beginPath();c.moveTo(-.19,.04);
  c.quadraticCurveTo(.01,-.14,-.06,-.56);
  c.lineTo(.015,-.8);c.quadraticCurveTo(.09,-.16,.24,.04);
  enamel(c,gradient(c,.18,0,'#7c3728','#d07236','#ffdf72'),'#ffdf72',.021);
  for(let i=0;i<7;i++) {
    const x=(i-3)*.16,y=-1.12+Math.abs(i-3)*.115;
    c.beginPath();c.moveTo(-.012,-.26);c.quadraticCurveTo(x*.77,-.57,x,y);
    edge(c,'#cc7a3a',.051);
    const b=.31*out((t-.05-i%3*.021)*4.9);
    if(b<=0)continue;
    const canopy=c.createRadialGradient(x-b*.35,y-b*.65,0,x,y,b);
    canopy.addColorStop(0,'#f5ff96');canopy.addColorStop(.69,'#abd52a');canopy.addColorStop(1,'#63ab26');
    disc(c,x,y,b,'#418628');disc(c,x,y-.048,b,canopy);
  }
  const count=5+Math.round(9*effectScale());
  for(let i=0;i<count;i++) {
    const x=.58*sin(i*4.49),y=-.87-.36*cos(i*8.14)+Math.abs(x)*.17;
    const d=.117*out((t-.09)*4.4);
    if(d<=0)continue;
    c.save();c.translate(x,y);c.rotate(i*1.48+.56*sin(t*12+i));
    c.scale(d,d*.88);leaf(c);
    if(i%3===1)glint(c,-.42,-.21,.45,'white');
    c.restore();
  }
  for(let i=0;i<10;i++) {
    const u=unit((t-.42-(i%4)*.065)*2.7);
    const x=(i%5-2)*.26+.086*sin(i*1.63);
    const y=-1.19+Math.floor(i/5)*.28+Math.abs(x)*.31;
    c.save();c.translate(x+u*.39*Math.sign(x),y+(1-u)*u*(-.63)+u*u*1.07);
    const size=(.111+.037*u)*out((t-.11)*5);
    c.scale(size,size);c.rotate(i*.27-1+u*3);harvest(c,i);c.restore();
  }
  c.restore();
}

function phoenix(c:Canvas,t:number,fx:Paint) {
  c.save();c.translate(.12*sin(7*t)*t,-out(3*t)*.73-t*.31);
  const open=out(3.2*t);
  c.scale(open,open);
  // Three swaying tail feathers tether the bird to the moving funnel.
  for(let i=-1;i<=1;i++) {
    const sway=.15*sin(10*t+i), y=.77-.13*Math.abs(i);
    c.beginPath();c.moveTo(-.12,.03);
    c.bezierCurveTo(-.09,.31,sway+i*.12,.32,.27*i+sway,y);
    c.quadraticCurveTo(.27*i+sway,.56,.1,.09);
    enamel(c,gradient(c,0,.53,fx.light,fx.shade,fx.accent),'#fffeda',.018);
  }
  for(const side of [-1,1]) {
    c.save();c.scale(side,1);
    plume(c,fx,-.08+.26*cos(t*tau*1.14));
    c.restore();
  }
  haze(c,0,0,.41,'#fcff95');
  c.beginPath();c.moveTo(-.23,-.03);
  c.quadraticCurveTo(-.2,.08,-.02,.43);c.quadraticCurveTo(.12,.26,.14,.07);
  c.lineTo(.09,-.2);c.lineTo(.27,-.19);c.lineTo(.08,-.31);
  c.lineTo(-.17,-.33);c.quadraticCurveTo(-.12,-.19,-.23,-.03);
  enamel(c,gradient(c,0,.36,'#fffff0','#ffd555','#ff9839'),'#ffecaa',.02);
  c.beginPath();c.moveTo(.09,-.2);c.lineTo(.26,-.19);c.lineTo(.09,-.29);
  enamel(c,'#f2802f','#ffab32',.014);
  for(let i=0;i<3;i++){
    c.beginPath();c.moveTo(-.163+.033*i,-.057+i*.083);
    c.quadraticCurveTo(-.09,.143+i*.071,.086,-.063+i*.071);
    edge(c,i===0?'#e7802b':'#fff5aa',.029);
  }
  disc(c,.004,-.241,.051,fx.shade);disc(c,.02,-.251,.019,'white');
  for(let i=0;i<3;i++){
    c.save();c.translate(-.12,-.28);c.rotate(-.34*i-.09);
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-.16,.05,-.22,-.21);
    c.quadraticCurveTo(-.12,-.11,0,-.07);enamel(c,fx.light,'#fafda2',.019);c.restore();
  }
  c.restore();
}

function starfall(c:Canvas,t:number,branch:number) {
  const n=3+Math.round(effectScale()*4);
  for(let i=0;i<n;i++) {
    const u=unit((t-i*.047)*1.75);
    if(!u||u===1)continue;
    const x=cos(i*2.41)*.95+(1-u)*.73;
    const y=-1.22+u;
    c.save();c.translate(x,y);c.globalAlpha*=sin(PI*u);
    c.beginPath();c.moveTo(.08,.04);c.lineTo(.61,-.76);c.lineTo(-.08,-.04);
    c.fillStyle=gradient(c,.41,-.53,'#fffbd9','#fff6cd','#c160ff00');c.fill();
    star(c,.124,'#ffe7a1','#ff9d45');c.restore();
  }
  if(branch===0) {
    c.save();c.translate(-.03,-.45*out(4*t));c.rotate(t*.77);
    const s=.7*out(t*3.6);
    c.scale(s,s);crescent(c);c.restore();
  }
}

export function furyImpact(c:Canvas,m:FestivalMotif,fx:Paint,r:number,t:number,branch:number) {
  if(t<=0)return;
  c.save();c.scale(r,r);c.lineCap='round';c.lineJoin='round';
  switch(m) {
    case 'bubble':giftRain(c,t,branch);break;
    case 'porcelain':koiLeap(c,t);break;
    case 'scalpel':pulseSigil(c,t,fx);break;
    case 'orchard':if(!branch)harvestTree(c,t);break;
    case 'gale':phoenix(c,t,fx);break;
    case 'comet':starfall(c,t,branch);break;
  }
  c.restore();
}
