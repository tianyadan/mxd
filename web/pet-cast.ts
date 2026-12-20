import type { Point } from '../assets/scripts/online/arena';
import type { SproutSkill } from '../assets/scripts/online/sprout';

// Two small charms climb either side of the fighter. The centre stays clear
// for the face, aiming fan and weapon. Coordinates are relative to the feet.
interface Charm {
  edge:string; fill:string; glow:string;
  shape:string; detail:string;
}
const attacks={
  leaf:{edge:'#116841',fill:'#90ef45',glow:'#faff84',
    shape:'M-17 5Q-10 -14 19 -5Q8 10 -17 5Z',detail:'M-14 4Q-6 -2 10 -3'},
  dew:{edge:'#1669aa',fill:'#2bd6ff',glow:'#beffff',
    shape:'M-20 0Q2 -10 8 -9Q22 0 8 9Q2 10 -20 0Z',detail:'M-7 -2Q6 -8 9 -4'},
  bloom:{edge:'#ac2e60',fill:'#ff81a8',glow:'#ffefad',
    shape:'M-13 0Q0 -16 14 -6L10 0L14 6Q0 16 -13 0Z',detail:'M-8 0L5 -3'},
};

const charms:Record<string,Charm>={
  ...attacks,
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
  '03':{ // Spring rain
    edge:'#077446',fill:'#13d78d',glow:'#95ffe0',
    shape:'M-4 -7 Q-12 -7 -12 -13 Q-5 -13 -4 -7 M3 -7 Q4 -14 12 -14 Q12 -7 3 -7 M-4 -7 H4 V-3 H10 V5 H4 V11 H-4 V5 H-10 V-3 H-4Z',
    detail:'M0 -4 V7 M-6 1 H6',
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

export interface PetStrike { skill:SproutSkill; from:Point; to:Point; start:number }

export function drawPetStrike(c:CanvasRenderingContext2D,fx:PetStrike,now:number,reduced:boolean) {
  const age=(now-fx.start)/820;
  if(age<0 || age>=1) return;
  const {skill,from,to}=fx, style=attacks[skill];
  const dx=to.x-from.x,dy=to.y-from.y;
  const arc=Math.min(Math.max(28,Math.abs(dx)*.12),130);
  const drop=(u:number)=>from.y+dy*u-arc*4*u*(1-u);
  const paint=(x:number,y:number,angle:number,size:number)=>{
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    c.scale(size,size);
    c.lineWidth=3;
    c.strokeStyle=style.edge;
    c.stroke(path(style.shape));
    c.fillStyle=style.fill;
    c.fill(path(style.shape));
    c.lineWidth=1.8;
    c.strokeStyle='#fffbd2';
    c.stroke(path(style.detail));
    c.restore();
  };
  c.save();
  c.lineJoin=c.lineCap='round';
  c.globalAlpha*=Math.min(1,age*14,(1-age)*4);
  if(!reduced && age<.52) {
    const u=Math.min(1,age/.34);
    c.save();
    c.globalAlpha*=Math.min(1,(.52-age)*6);
    c.beginPath();
    for(let j=0;j<=20;j++) {
      const t=Math.max(0,u-(20-j)*.021);
      c.lineTo(from.x+dx*t,drop(t));
    }
    for(const [width,color] of [[12,style.fill+'55'],[5,style.fill],[2,'#fffce7']] as const) {
      c.lineWidth=width;
      c.strokeStyle=color;
      c.stroke();
    }
    for(let i=0;i<3;i++) {
      const t=u-i*.066;
      if(t>0) paint(from.x+dx*t,drop(t)+7*Math.sin(i*2),Math.atan2(dy-arc*4*(1-2*t),dx),1.3-i*.27);
    }
    c.restore();
  }
  if(reduced || age>.3) {
    const u=reduced ? .35 : (age-.3)/.7;
    const spread=1-(1-u)**3;
    c.translate(to.x,to.y);
    const halo=c.createRadialGradient(0,0,0,0,0,68);
    halo.addColorStop(0,'#fffde1');
    halo.addColorStop(.36,style.glow+'bd');
    halo.addColorStop(1,style.fill+'00');
    c.fillStyle=halo;
    c.beginPath();c.arc(0,0,68,0,Math.PI*2);c.fill();
    if(skill==='bloom') {
      for(const side of [-1,1]) {
        c.save();
        c.scale(side*spread,spread);
        c.fillStyle='#79d54d';
        c.strokeStyle='#215e31';
        c.lineWidth=2.4;
        const thorn=path('M-6 36Q73 13 30 -49Q62 -22 56 2L70 -5L54 13Q46 35 3 42Z');
        c.fill(thorn);c.stroke(thorn);
        c.restore();
      }
    }
    const count=skill==='bloom'?10:6;
    for(let i=0;i<count;i++) {
      const angle=i*Math.PI*2/count+u*(skill==='leaf'?2:.6);
      const radius=(42+i%2*16)*spread;
      paint(Math.cos(angle)*radius,Math.sin(angle)*radius,angle+(skill==='leaf'?1.1:0),1.2-.6*u);
    }
    c.fillStyle='#ffffd6';
    c.scale(5-3*u,5-3*u);
    c.fill(path(sparkle));
  }
  c.restore();
}
