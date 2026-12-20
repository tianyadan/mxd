import { ground, type Direction, type Player, type Point, type Shot } from '../assets/scripts/online/arena';
import { flightProgress } from '../assets/scripts/online/flight-clock';
import { petPosition } from './pet-art';
import { flightRibbon, RibbonPool } from './projectile';
import { prefs } from './preferences';

// Two small charms climb either side of the fighter. The centre stays clear
// for the face, aiming fan and weapon. Coordinates are relative to the feet.
interface Charm {
  edge:string; fill:string; glow:string;
  shape:string; detail:string;
}
const charms:Record<string,Charm>={
  '01':{ // Moss shield
    edge:'#28532b',fill:'#79d642',glow:'#dbff71',
    shape:'M0 -11 Q5 -7 10 -7 Q11 6 0 12 Q-11 6 -10 -7 Q-5 -7 0 -11Z',
    detail:'M0 6 L0 0 Q-7 0 -7 -5 Q0 -5 0 0 M0 2 Q0 -5 6 -5 Q6 2 0 2',
  },
  '02':{ // Firefly star
    edge:'#af4a0e',fill:'#ffb61d',glow:'#fff178',
    shape:'M0 -12 L4 -4 12 -3 6 3 7 11 0 7 -7 11 -6 3 -12 -3 -4 -4Z',
    detail:'M-5 -1 L-2 -2 0 -6 M0 -2 L2 0 0 3 -2 0Z',
  },
  '03':{ // Golden circlet
    edge:'#ae390d',fill:'#ffbc23',glow:'#fff690',
    shape:'M-12 2Q-12 -10 -5 -5L0 0L5 -5Q12 -10 12 2L10 8H-10Z',
    detail:'M-9 1Q-7 -3 -5 1T0 0Q3 4 5 1T9 1M-7 5H7',
  },
  '04':{ // Nest armour
    edge:'#532550',fill:'#cc425a',glow:'#ffae59',
    shape:'M0 -12 L10 -6 10 6 0 12 -10 6 -10 -6Z',
    detail:'M0 -7 L6 -3 6 3 0 7 -6 3 -6 -3Z M-6 -3 L0 0 6 -3 M0 0 V7',
  },
  '05':{ // Tide bubbles
    edge:'#1453b4',fill:'#38d5ff',glow:'#c3fdff',
    shape:'M9 2 A9 9 0 1 1 -9 2 A9 9 0 1 1 9 2 M13 -9 A3 3 0 1 1 7 -9 A3 3 0 1 1 13 -9',
    detail:'M-6 2 Q-6 -3 -1 -4 M1 8 Q5 7 6 4',
  },
  '06':{ // Rooster feather
    edge:'#b6420c',fill:'#ff8521',glow:'#ffdf69',
    shape:'M-6 8 Q-10 2 -7 -4 L-4 -2 -5 -7 Q-1 -12 9 -13 L9 -4 5 -2 9 -2 Q6 8 -6 8Z',
    detail:'M-9 12 Q-1 0 5 -8 M-2 3 L3 2',
  },
};

const paths=new Map<string,Path2D>();
function path(data:string) {
  let p=paths.get(data);
  if(!p) { p=new Path2D(data); paths.set(data,p); }
  return p;
}
const sparkle='M0 -6 Q1 -1 5 0 Q1 1 0 6 Q-1 1 -5 0 Q-1 -1 0 -6Z';
const ring='M1 0 A1 1 0 1 1 -1 0 A1 1 0 1 1 1 0';

export function drawPetCast(c:CanvasRenderingContext2D,id:string,x:number,y:number,t:number,reduced:boolean) {
  if(!Object.prototype.hasOwnProperty.call(charms,id)||!(t>0&&t<1)) return;
  const charm=charms[id]!;
  const u=reduced ? .45 : t, bloom=Math.sin(Math.PI*u);
  c.save();
  c.translate(x,y);
  c.globalAlpha*=Math.min(1,t*7,(1-t)*4);
  c.lineJoin='round';
  c.lineCap='round';
  c.save();
  c.translate(0,-7);
  c.scale(46+17*bloom,8+2*bloom);
  const halo=c.createRadialGradient(0,0,.53,0,0,1);
  halo.addColorStop(0,charm.glow+'00');
  halo.addColorStop(.69,charm.glow+'77');
  halo.addColorStop(.78,'#fffcead9');
  halo.addColorStop(.88,charm.fill+'aa');
  halo.addColorStop(1,charm.fill+'00');
  c.fillStyle=halo;
  c.fill(path(ring));
  c.restore();
  for(const side of [-1,1]) {
    c.save();
    c.scale(side,1);
    const dx=52+14*bloom;
    const dy=-20-61*u;
    // A trail of smaller sparks follows the crest of each cast.
    for(let i=1;i<=3;i++) {
      c.save();
      const f=u-i*.13;
      c.translate(51+14*Math.sin(Math.PI*Math.max(0,f))+5*Math.sin(i*4),Math.min(-6,dy+i*14));
      c.scale(1-i*.15,1-i*.15);
      c.globalAlpha*=Math.min(1,Math.max(0,f*9));
      c.lineWidth=2;
      c.strokeStyle=charm.edge;
      c.stroke(path(sparkle));
      c.fillStyle=charm.glow;
      c.fill(path(sparkle));
      c.restore();
    }
    c.translate(dx,dy);
    c.rotate((u-.5)*.6);
    const size=.74+.3*bloom;
    c.scale(size,size);
    c.lineWidth=4;
    c.strokeStyle='#fffce5';
    c.stroke(path(charm.shape));
    c.fillStyle=charm.fill;
    c.fill(path(charm.shape));
    c.lineWidth=1.7;
    c.strokeStyle=charm.edge;
    c.stroke(path(charm.shape));
    c.strokeStyle='#ffffdf';
    c.lineWidth=2.2;
    c.stroke(path(charm.detail));
    c.restore();
  }
  c.restore();
}

export interface PetStrike { owner:Player; from:Point; to:Point; start:number; impact:number }
const ribbon=new RibbonPool();
const tau=Math.PI*2;

function flyingPet(c:CanvasRenderingContext2D,art:HTMLImageElement,id:string,dir:Direction,
  points:Point[],angle:number,size:number,reduced:boolean) {
  const {x,y}=points[0]!, style=charms[id]??charms['03']!;
  c.save();
  if(!reduced && prefs.trails && points.length>1) {
    c.lineCap='round';
    const end=points.at(-1)!;
    const gradient=c.createLinearGradient(x,y,end.x,end.y);
    gradient.addColorStop(0,'#ffffdc');
    gradient.addColorStop(.4,style.glow);
    gradient.addColorStop(1,style.fill+'00');
    c.strokeStyle=gradient;
    for(let i=1;i<points.length;i++) {
      const a=points[i-1]!,b=points[i]!;
      c.beginPath();
      c.moveTo(a.x,a.y);
      c.lineTo(b.x,b.y);
      c.lineWidth=size*.42*(1-i/(points.length+1));
      c.stroke();
    }
  }
  c.translate(x,y);
  c.scale(dir,1);
  if(!reduced) c.rotate(angle);
  const aura=c.createRadialGradient(0,0,0,0,0,size*.72);
  aura.addColorStop(0,'#fffef3');
  aura.addColorStop(.65,style.glow+'ce');
  aura.addColorStop(1,style.fill+'00');
  c.fillStyle=aura;
  c.beginPath(); c.arc(0,0,size*.72,0,tau); c.fill();
  c.strokeStyle='#ffffd8';
  c.lineWidth=3;
  c.beginPath(); c.arc(0,0,size*.52,-1.23,1.23); c.stroke();
  if(art.naturalWidth) c.drawImage(art,-size/2,-size/2,size,size);
  c.restore();
}

function burst(c:CanvasRenderingContext2D,id:string,point:Point,t:number,reduced:boolean) {
  if(t<0 || t>=1) return;
  const style=charms[id]??charms['03']!;
  const spread=reduced?.5:1-(1-t)**3;
  c.save();
  c.translate(point.x,point.y);
  c.globalAlpha*=1-t;
  const radius=20+62*spread;
  const aura=c.createRadialGradient(0,0,0,0,0,radius);
  aura.addColorStop(0,'#fffde1');
  aura.addColorStop(.38,style.glow+'bd');
  aura.addColorStop(1,style.fill+'00');
  c.fillStyle=aura;
  c.beginPath(); c.arc(0,0,radius,0,tau); c.fill();
  c.lineWidth=5*(1-t);
  c.strokeStyle='#fffeca';
  c.beginPath(); c.arc(0,0,radius*.71,0,tau); c.stroke();
  c.fillStyle=style.glow;
  c.strokeStyle=style.edge;
  c.lineWidth=1.5;
  for(let i=0;i<10;i++) {
    c.rotate(tau/10);
    const distance=radius*(i%2===0?1.1:.72);
    c.save();
    c.translate(0,distance);
    c.scale(1.4,1.4);
    c.stroke(path(sparkle));
    c.fill(path(sparkle));
    c.restore();
  }
  c.restore();
}

// Wind-up joins the companion's idle position to the exact launch sample.
// In flight, the sprite, its trail, camera, and map all use the same clock.
export function drawPetShell(c:CanvasRenderingContext2D,owner:Player,shot:Shot,art:HTMLImageElement,
  elapsed:number,fallback:number,width:number,reduced:boolean) {
  const b=shot.bullets[0]!, age=elapsed-b.delay, duration=b.flightMs??fallback;
  if(age>=duration) {
    if(!b.offMap) burst(c,owner.pet,b.path.at(-1)!,(age-duration)/440,reduced);
    return;
  }
  const dir=shot.direction;
  if(age<0) {
    const start=petPosition(owner.x,owner.y??ground,dir,width),to=b.path[0]!;
    const t=reduced?1:elapsed/b.delay;
    const pos={x:start.x+(to.x-start.x)*t,y:start.y+(to.y-start.y)*t*t};
    flyingPet(c,art,owner.pet,dir,[pos],0,74-22*t,reduced);
    return;
  }
  const t=flightProgress(b,age,fallback);
  const points=flightRibbon(b.path,t,154,ribbon);
  const tilt=Math.atan2(-points[0]!.nx,Math.abs(points[0]!.ny))*.47;
  flyingPet(c,art,owner.pet,dir,points,tilt,52+16*Math.min(1,age/85),reduced);
}

export function drawPetStrike(c:CanvasRenderingContext2D,fx:PetStrike,art:HTMLImageElement,now:number,reduced:boolean) {
  const {owner,start,impact,from,to}=fx;
  if(now<start) return;
  if(now>=impact) return burst(c,owner.pet,to,(now-impact)/360,reduced);
  const dx=to.x-from.x,dy=to.y-from.y,dir=dx<0?-1:1;
  const arc=Math.min(115,32+Math.abs(dx)*.09);
  const t=(now-start)/(impact-start);
  const u=reduced?1:t*t;
  const tail=Math.min(.4,154/Math.max(1,Math.abs(dx)));
  const points:Point[]=[];
  for(let i=0;i<=12;i++) {
    const v=Math.max(0,u-tail*i/12);
    points.push({x:from.x+dx*v,y:from.y+dy*v-arc*4*v*(1-v)});
  }
  const angle=Math.atan2(dy-arc*4*(1-2*u),Math.abs(dx));
  flyingPet(c,art,owner.pet,dir,points,angle*.6,74+9*Math.sin(t*Math.PI),reduced);
}
