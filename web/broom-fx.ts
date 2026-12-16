import { disc, glint, haze } from './festival-paint';
import { effectScale } from './preferences';
import type { ProjectileStyle, flightRibbon } from './projectile';

type Canvas=CanvasRenderingContext2D;
type Ribbon=ReturnType<typeof flightRibbon>;
const {sin,cos,PI}=Math;
const turn=2*PI;
const unit=(v:number)=>Math.min(1,Math.max(0,v));
const ease=(v:number)=>1-(1-unit(v))**3;

function stroke(c:Canvas,color:string,width:number) {
  c.strokeStyle=color;
  c.lineWidth=width;
  c.stroke();
}

// A gold bevel, five alternating facets and a white glint keep the star
// legible against the white centre of the spell. All sizes are radii.
function jewel(c:Canvas,x:number,y:number,r:number,angle:number,stone?:ProjectileStyle) {
  if(r<=0)return;
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.scale(r,r);
  c.lineJoin='round';
  c.beginPath();
  for(let i=0;i<10;i++) {
    const a=i*PI/5, d=i%2 ? .49 : 1;
    c.lineTo(d*sin(a),-d*cos(a));
  }
  c.closePath();
  stroke(c,'#fffde6',.22);
  stroke(c,'#c96028',.14);
  const gold=c.createLinearGradient(0,-1,0,.9);
  gold.addColorStop(0,'#fffdec');
  gold.addColorStop(.45,'#ffef74');
  gold.addColorStop(1,'#ff8717');
  c.fillStyle=gold;c.fill();
  for(let i=0;i<5;i++) {
    c.beginPath();c.moveTo(0,0);c.lineTo(0,-1);c.lineTo(.286,-.395);
    c.fillStyle=i<2?'#ffb224':'#fffddb';c.fill();
    c.rotate(turn/5);
  }
  if(stone) {
    c.beginPath();
    for(let i=0;i<10;i++) {
      const a=i*PI/5,d=i%2 ? .325 : .63;
      c.lineTo(d*sin(a),-d*cos(a));
    }
    c.closePath();
    const gem=c.createLinearGradient(-.15,-.56,.1,.56);
    gem.addColorStop(0,'#fffafd');gem.addColorStop(.34,stone.light);
    gem.addColorStop(.71,stone.shade);gem.addColorStop(1,'#2a1952');
    c.fillStyle=gem;c.fill();
    stroke(c,'#fff8b9',.055);
    for(let i=0;i<5;i++) {
      c.beginPath();c.moveTo(0,-.6);c.lineTo(.19,-.25);c.lineTo(0,0);
      c.fillStyle='#fffdec95';c.fill();
      c.rotate(turn/5);
    }
  }
  glint(c,-.16,-.18,.19,'white');
  c.restore();
}

// Re-sample by arc length, including sparse replay paths. The same moving
// ribbons run into the actual contact point for the last fraction of a beat.
export function broomWake(c:Canvas,points:Ribbon,fx:ProjectileStyle,age:number,branch:number,
  ultimate:boolean,fade=1) {
  if(points.length<2)return;
  const {shade,accent,light,radius:r}=fx;
  const head=points[0]!, end=points[points.length-1]!;
  const count=14+Math.round(20*effectScale());
  const phase=age*.009+branch*turn/3;
  const span=1-end.weight;
  const intensity=unit(span*2)*fade*(branch ? .81 : 1);
  if(intensity<=0)return;
  c.save();
  c.globalAlpha*=intensity;

  // Strands start in the brush. Their undulation travels backwards.
  function band(width:number,offset:number,amplitude:number,shift:number,back:string,front:string) {
    const ink=c.createLinearGradient(end.x,end.y,head.x,head.y);
    ink.addColorStop(0,back+'00');ink.addColorStop(.34,back+'af');
    ink.addColorStop(.67,front);ink.addColorStop(1,front.slice(0,7)+'00');
    c.beginPath();
    let segment=1;
    for(let i=0;i<=2*count+1;i++) {
      const side=i>count ? -1 : 1;
      const u=(side===1 ? i : 2*count+1-i)/count;
      const w=1-u*span;
      if(side>0)while(segment<points.length-1 && points[segment]!.weight>w)segment++;
      else while(segment>1 && points[segment-1]!.weight<w)segment--;
      const a=points[segment-1]!, b=points[segment]!, f=(a.weight-w)/(a.weight-b.weight);
      const wave=sin(u*span*8-phase+shift);
      const d=(offset+amplitude*wave)*sin(PI*u*.74)*intensity;
      const k=r*(d+side*width*(.78+.47*wave)*(1-u*u));
      c.lineTo(a.x+(b.x-a.x)*f+b.nx*k,a.y+(b.y-a.y)*f+b.ny*k);
    }
    c.closePath();c.fillStyle=ink;c.fill();
  }
  band(1.48,0,.24,0,'#7334ee',shade+'b8');
  band(.85,0,.25,0,'#bc48ff',light);
  band(.47,0,.31,.5,'#4a48ef','#fceaff');
  band(.11,.04,.36,.5,light,'#fffbd8');
  band(.14,.59,.52,1,accent,'#fff3ac');
  band(.09,-.63,.56,4,'#3ddaff','#b7fff8');
  if(ultimate) {
    band(.125,1.18,.56,2.2,'#ff66be','#ffb6fc');
    band(.095,-1.15,.62,-1,'#ffb320','#fff3b8');
  }
  const alpha=c.globalAlpha;
  const n=6+Math.round((ultimate?26:17)*effectScale());
  for(let i=0;i<n;i++) {
    // Time and distance give each particle a stable position across replay seeks.
    const u=(i*.618+age*(.0011+(i%3)*.00017))%1;
    if(u>=span)continue;
    let j=1;
    while(j<points.length-1 && points[j]!.weight>1-u)j++;
    const a=points[j-1]!,b=points[j]!,v=(a.weight-1+u)/(a.weight-b.weight);
    const offset=r*(.45+1.55*u)*sin(i*2.64+phase*.31);
    const x=a.x+(b.x-a.x)*v+offset*b.nx,y=a.y+(b.y-a.y)*v+offset*b.ny;
    c.globalAlpha=alpha*sin(PI*u/span);
    const s=r*(.16+.13*sin(i*3.8+phase*1.6));
    if(i%8===0)jewel(c,x,y,s*1.15,i+phase*.35);
    else if(i%3===1)glint(c,x,y,s,'#fff9cd');
    else disc(c,x,y,.045*r,i%2?'#ffda60':'#dcffff');
  }
  c.restore();
}

function brushFallback(c:Canvas,fx:ProjectileStyle) {
  c.lineCap='round';
  c.beginPath();c.moveTo(-.21,0);c.bezierCurveTo(.6,-.32,1.3,.12,2.13,0);
  stroke(c,'#371549',.36);stroke(c,'#ffd46b',.21);stroke(c,'#fff6c2',.065);
  const tuft=c.createLinearGradient(-2.8,0,0,0);
  tuft.addColorStop(0,'#76e8ff');tuft.addColorStop(.48,fx.light);tuft.addColorStop(1,fx.shade);
  for(let i=-2;i<=2;i++){
    const y=i*.34;
    c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-.82,y-.56,-1.85,y-.36,-2.62+Math.abs(y),y+.11);
    c.bezierCurveTo(-1.96,y-.12,-1.05,y+.69,0,0);
    c.fillStyle=tuft;c.fill();stroke(c,'#fff1d1',.045);
  }
  jewel(c,0,0,.46,.27);
}

// The front star compresses against the handle just before impact. A shot
// leaving the map has no closing cue. The replay clock controls all motion.
export function broomFlight(c:Canvas,points:Ribbon,fx:ProjectileStyle,age:number,branch:number,
  ultimate:boolean,reduced:boolean,img:HTMLImageElement,untilImpact:number) {
  if(!reduced)broomWake(c,points,fx,age,branch,ultimate);
  const {x,y,nx,ny}=points[0]!;
  const phase=reduced ? 0 : age*.008+branch*turn/3;
  const charge=reduced ? 0 : unit(1-untilImpact/155)**2;
  const radius=fx.radius*(ultimate?1.12:1)*(branch ? .85 : 1)*(1-charge*.19);
  c.save();
  c.translate(x,y);
  c.rotate(Math.atan2(-nx,ny));
  c.scale(radius,ny<0 ? -radius : radius);
  // Bring the leading star onto the exact impact sample before the flash.
  c.translate(-.4-2*charge,0);
  haze(c,-.8,0,2.47,fx.shade+'cb');
  haze(c,1.94,0,1.64+charge,'#ffda6caf');
  if(ultimate) {
    // The far half of a crescent and two satellites sweep behind the bristles.
    c.save();
    c.rotate(-.2+.12*sin(phase));
    c.beginPath();c.moveTo(1.6,-1.27);
    c.bezierCurveTo(3.22,-1.12,3.3,1.04,.45,1.5);
    c.bezierCurveTo(3.85,1.27,3.78,-1.35,1.6,-1.27);
    c.fillStyle='#ffda63';c.fill();stroke(c,'#fff9cd',.05);
    if(!branch)for(const side of [-1,1]) {
      const u=phase+side*PI/2;
      jewel(c,-.8+.95*sin(u),side*(1.29+.23*cos(u)),.26,u*.46);
    }
    c.restore();
  }
  if(img.naturalWidth && img.naturalHeight) {
    const h=5.62*img.naturalHeight/img.naturalWidth;
    c.drawImage(img,-2.81,-h/2,5.62,h);
  } else brushFallback(c,fx);
  const size=(ultimate ? .54 : .42)+.045*sin(phase*2.25)+charge*.37;
  haze(c,2.4,0,size*1.9,'#ffdb49');
  jewel(c,2.4,0,size,.24+.13*sin(phase));
  glint(c,2.21,-.24,size*.55,'white');
  if(charge) {
    c.globalAlpha*=charge;
    glint(c,2.4,0,1.8,'#fffdde');
  }
  c.restore();
}

// Curled brush strokes taper into a star at their leading edge. Rotation
// happens in the tilted plane of the galaxy so the tips pass behind its core.
function galaxy(c:Canvas,fx:ProjectileStyle,t:number,branch:number,ultimate:boolean) {
  const d=ease((t-.044)*3.8)*(1+.17*t);
  if(!d || t>=.89)return;
  c.save();
  c.globalAlpha*=unit((.89-t)*3);
  c.rotate(-.28+.2*sin(branch*2.4)+t*.29);
  c.scale(d,d*(.56+.13*sin(t*PI)));
  c.rotate(3.8*ease(t*1.22)+branch*1.8);
  const arms=ultimate?3:2;
  for(let i=0;i<arms;i++) {
    c.rotate(turn/arms);
    const tip=i===0 ? '#7ffdfd' : i===1 ? '#ff97f6' : '#ffc940';
    const ink=c.createLinearGradient(-.55,-.68,.46,.24);
    ink.addColorStop(0,tip+'2b');ink.addColorStop(.33,tip+'cd');
    ink.addColorStop(.56,fx.shade);ink.addColorStop(.92,fx.light+'9f');
    c.beginPath();c.moveTo(-1.16,.16);
    c.bezierCurveTo(-1.1,-1.16,.78,-1.37,.81,-.47);
    c.bezierCurveTo(.88,.37,-.74,.33,-.02,-.14);
    c.bezierCurveTo(.51,-.8,-.71,-1.24,-1.16,.16);
    c.fillStyle=ink;c.fill();
    c.beginPath();c.moveTo(-1.12,-.05);
    c.bezierCurveTo(-.7,-1.35,.84,-.96,.76,-.45);
    c.bezierCurveTo(.72,-.08,.3,.12,-.04,.05);
    c.bezierCurveTo(.78,-.05,.88,-.95,.02,-.91);
    c.quadraticCurveTo(-.79,-.94,-1.12,-.05);
    c.fillStyle=tip;c.fill();
    c.beginPath();c.moveTo(-1,-.34);
    c.bezierCurveTo(-.39,-1.49,1.12,-.85,.61,-.18);
    stroke(c,'#fffce9',.017);
    c.beginPath();c.moveTo(-.86,-.73);
    c.quadraticCurveTo(-.34,-1.27,.41,-1.06);
    stroke(c,tip,.016);
    haze(c,.67,-.28,.28,tip);
    glint(c,.67,-.28,.096,'white');
  }
  c.restore();
}

function shock(c:Canvas,fx:ProjectileStyle,u:number,flat:boolean) {
  if(u<=0||u>=1)return;
  c.save();
  c.globalAlpha*=(1-u)**1.2;
  const r=(flat?1.34:1.14)*ease(u);
  if(flat)c.scale(1,.28);
  const edge=c.createRadialGradient(0,0,0,0,0,r);
  edge.addColorStop(0,'#7236f000');edge.addColorStop(.65,fx.shade+'22');
  edge.addColorStop(.94,fx.light+'b8');edge.addColorStop(1,'#fff6c0');
  disc(c,0,0,r,edge);
  stroke(c,'#fffde4',flat ? .05 : .018);
  c.beginPath();c.arc(0,0,r*1.06,0,turn);
  stroke(c,fx.accent,flat ? .026 : .013);
  c.restore();
}

function scatter(c:Canvas,fx:ProjectileStyle,t:number,branch:number,ultimate:boolean) {
  const n=8+Math.round((branch?11:ultimate?37:24)*effectScale());
  const alpha=c.globalAlpha;
  for(let i=0;i<n;i++) {
    // Fixed offsets survive replay seeks and dropped frames.
    const u=unit((t-.043-.045*(i%5))*1.36);
    if(!u || u>=1)continue;
    const a=2.4*(i%7===0 ? i/7 : i)+.42*branch+.39*u;
    const k=ease(1.65*u)*(.68+.51*(.5+.5*sin(i*5.2)))+.27*u;
    const dx=cos(a),dy=sin(a);
    const x=k*dx,y=k*dy*.78-u*.91+.77*u*u;
    const tint=i%3===0 ? '#78ffff' : i%3===1 ? fx.light : '#ffdf72';
    c.globalAlpha=alpha*unit((1-u)*3.1);
    if(u<.35) {
      const length=.44*(1-u/.35);
      c.beginPath();c.moveTo(x,y);c.lineTo(x-length*dx,y-length*dy);
      stroke(c,tint,.025*(1-u/.35));
    }
    const size=(.065+.04*sin(i+u*16))*sin(PI*u)**.55;
    if(i%7===0)jewel(c,x,y,.105*sin(PI*u)**.55,a+u*4);
    else if(i%3===0) {
      haze(c,x,y,size*1.9,tint);
      glint(c,x,y,size,'white');
    } else disc(c,x,y,.007+.012*sin(PI*u),i%2?tint:'#fff7dc');
  }
  c.globalAlpha=alpha;
}

// Three descending comets break into a crescent on the centre branch.
function procession(c:Canvas,t:number,branch:number) {
  const alpha=c.globalAlpha;
  for(let i=branch?1:0;i<(branch?2:3);i++) {
    const u=unit((t-i*.086-.043)*2.45);
    if(!u||u>=1)continue;
    const x=(i-1)*.58+(1-u)*.83;
    const y=-1.44+u*1.43+i*.036;
    c.globalAlpha=alpha*sin(PI*u);
    const streak=c.createLinearGradient(x,y,x+.37,y-.64);
    streak.addColorStop(0,'#fffec8');streak.addColorStop(.3,i%2?'#ff9af8':'#78ffff');
    streak.addColorStop(1,'#7950ff00');
    c.fillStyle=streak;
    c.beginPath();c.moveTo(x-.08,y-.04);c.lineTo(x+.5,y-.91);c.lineTo(x+.08,y+.04);c.fill();
    haze(c,x,y,.23,'#ffbb5f');
    jewel(c,x,y,.12,u*2);
  }
  c.globalAlpha=alpha;
  const size=.62*ease((t-.12)*4)*unit((.84-t)*4);
  if(branch || !size)return;
  c.save();
  c.rotate(-.48+.74*t);
  c.scale(size,size);
  c.beginPath();
  c.moveTo(.31,-1.03);
  c.bezierCurveTo(-1.26,-1.05,-1.41,1.05,.34,.88);
  c.bezierCurveTo(-.59,.57,-.57,-.68,.31,-1.03);
  const surface=c.createLinearGradient(0,-1,0,.8);
  surface.addColorStop(0,'#fffcd0');surface.addColorStop(.46,'#ffcc3f');
  surface.addColorStop(.8,'#f27a1a');surface.addColorStop(1,'#ffda5c');
  c.fillStyle=surface;c.fill();stroke(c,'#743674',.08);stroke(c,'#fff5c5',.042);
  c.beginPath();c.moveTo(-.64,-.15);c.quadraticCurveTo(-.58,-.64,-.12,-.84);
  stroke(c,'#fffde4',.055);
  glint(c,-.62,-.35,.18,'white');
  c.restore();
}

export function broomImpact(c:Canvas,fx:ProjectileStyle,progress:number,branch:number,ultimate:boolean,reduced:boolean) {
  const t=reduced ? .36 : progress;
  const scale=ultimate ? (branch ? .84 : 1.03) : .93;
  const r=fx.bloom*(reduced ? .72 : scale);
  c.save();
  c.scale(r,r);
  c.globalAlpha*=unit((1-t)*4);
  const flash=unit(1-t/.28);
  const open=ease(t*4.5);
  const fade=unit((.82-t)*2.8);
  c.save();
  c.globalAlpha*=unit((.89-t)*3);
  haze(c,0,0,.42+open*.93,'#211162ed');
  haze(c,0,0,.23+open*.85,fx.shade+'dd');
  c.restore();
  shock(c,fx,(t-.03)*1.86,false);
  shock(c,fx,(t-.07)*1.53,true);
  if(fx.tier>=5 || ultimate)shock(c,fx,(t-.265)*1.78,true);
  galaxy(c,fx,t,branch,ultimate);
  if(ultimate)procession(c,t,branch);
  scatter(c,fx,t,branch,ultimate);
  // The point of collision stays bright as the spiral opens and fades.
  const core=.07+.32*open*fade+.15*flash;
  haze(c,0,0,core*1.8,'#ffbd54');
  haze(c,0,0,core*1.21,'#fffde1');
  if(flash) {
    c.save();
    c.globalAlpha*=flash;
    c.rotate(.27);
    glint(c,0,0,.88*flash,'#fff8cc');
    c.rotate(PI/4);
    glint(c,0,0,.66*flash,'#fff');
    c.restore();
  }
  if(ultimate || fx.tier>=4)jewel(c,ultimate && !branch ? .13*fade : 0,0,core*.89,.55*t-.29,fx);
  else glint(c,0,0,core*.43,'white');
  c.restore();
}
