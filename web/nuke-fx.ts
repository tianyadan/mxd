import type { Bullet } from '../assets/scripts/online/arena';
import { branchFrame } from './flight-fx';
import { disc, glint, haze, ring } from './festival-paint';
import { effectScale, prefs } from './preferences';
import { flightRibbon, type RibbonPool } from './projectile';

type Canvas = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const {sin,cos,PI}=Math;
const ink='#241732', beam='#59fffc', shell={radius:24,length:195};
const paths=new Map<string,Path2D>();

function plate(c:Canvas,d:string,fill:Paint,width=0,edge:Paint=ink) {
  let path=paths.get(d);
  if(!path) { path=new Path2D(d); paths.set(d,path); }
  c.fillStyle=fill;c.fill(path);
  if(width) { c.lineWidth=width;c.strokeStyle=edge;c.stroke(path); }
}
function enamel(c:Canvas,top:number,bottom:number,...colors:string[]) {
  const g=c.createLinearGradient(0,top,0,bottom);
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
  return g;
}

// The same dark-on-gold trefoil sits in the missile and the high-arc badge.
export function nukeSeal(c:Canvas) {
  disc(c,0,0,15,ink);
  disc(c,0,0,13.5,enamel(c,-14,14,'#fffdda','#ffed56','#ffad19'));
  ring(c,0,0,12.6,12.6,0,'#fff8b8',1);
  trefoil(c,ink);
}

function trefoil(c:Canvas,color:string) {
  disc(c,0,0,2.2,color);
  c.beginPath();
  for(let i=0;i<3;i++) {
    const a=i*2*PI/3;
    c.moveTo(3.8*cos(a),3.8*sin(a));
    c.arc(0,0,10.85,a,a-PI/3,true);
    c.arc(0,0,3.8,a-PI/3,a);
    c.closePath();
  }
  c.fill();
}

// The palm and flight share a model. The fins sweep back around a crystal
// nozzle and the heavier nose follows the path tangent, even on the descent.
export function warhead(c:Canvas,angle:number,split:boolean,size=1,age?:number) {
  c.save();
  const scale=size*(split?.77:1);
  c.rotate(angle);
  c.scale(scale,scale);
  c.lineJoin='round';
  const gold=enamel(c,-17,17,'#ffe27c','#fffcc7','#ffbf29','#a44510','#ffd563');
  const teal=enamel(c,-17,17,'#36a3b8','#92fff9','#19cacb','#086383','#133360','#29bcd0');
  const ruby=enamel(c,-16,17,'#d11945','#ff9780','#ff462e','#c4183d','#77163e','#f3413d');
  if(age!==undefined) {
    const flicker=sin(age*.042);
    haze(c,-27,0,48,beam);
    c.save();
    c.translate(-31,0);c.scale(1+.16*flicker,1-.08*flicker);
    plate(c,'M1 -8Q-14 -15 -35 -4L-21 -4L-47 0L-20 4L-32 6Q-13 12 1 8Z','#11e6ff',1.3,'#baffff');
    plate(c,'M0 -7L-19 -4L-14 -3L-39 0L-14 3L-24 4L0 7Z','#ffffad');
    plate(c,'M0 -5L-24 0L0 5Z','#fff');
    c.restore();
  }
  // Red swept fins, bevelled brass edges and inlaid teal vents.
  for(const side of [-1,1]) {
    c.save();c.scale(1,side);
    plate(c,'M-28 -7L-38 -25Q-18 -25 -6 -10Z',gold,2.2);
    plate(c,'M-28 -9L-35 -22Q-20 -21 -12 -12Z','#bd1237');
    plate(c,'M-35 -22Q-26 -21 -16 -16L-31 -16Z','#ff6549');
    c.restore();
  }
  plate(c,'M-33 -10L-21 -8V8L-33 10Z',teal,2.2);
  plate(c,'M-32 -9H-29V9H-32Z',gold);
  plate(c,'M-26 -11Q-7 -22 18 -15Q30 -13 41 0Q30 13 18 15Q-7 22 -26 11Z',teal,2.4);
  plate(c,'M-23 -10Q-10 -17 18 -13L18 -10Q-6 -14 -23 -7Z','#d9fff9');
  plate(c,'M-24 -8L-15 -11L-20 0L-15 11L-24 8L-28 0Z',gold,1.5);
  plate(c,'M-31 0L-21 -4L-14 0L-21 4Z','#fe4835',1.3);
  plate(c,'M-30 0L-21 -3L-17 0Z','#fff19d');
  plate(c,'M13 -16C27 -15 38 -6 42 0C38 6 27 15 13 16Q21 0 13 -16Z',ruby,2);
  plate(c,'M10 -16L16 -16Q24 0 16 16L10 16Q18 0 10 -16Z',gold,1.4);
  plate(c,'M20 -13Q31 -10 38 -2Q28 -7 21 -6Z','#ffd3b7');
  plate(c,'M22 10L36 4Q29 11 21 13Z','#ff7347');
  nukeSeal(c);
  glint(c,26,-9,age===undefined ? 3 : 3.7+sin(age*.016),'white');
  c.restore();
}

// Lay the taper on the actual guided path so sharp turns don't detach it.
function wake(c:Canvas,points:ReturnType<typeof flightRibbon>,age:number,split:boolean) {
  if(points.length<2)return;
  const width=split?7:10;
  for(const [spread,color] of [[1.35,'#046dac88'],[1,'#2cfcfba8'],[.5,'#ffffd8']] as const) {
    c.beginPath();
    for(const side of [1,-1]) for(let i=0;i<points.length;i++) {
      const p=points[side>0?i:points.length-1-i]!;
      const w=side*spread*width*p.weight*(1+.16*sin(p.weight*18+age*.026));
      c.lineTo(p.x+p.nx*w,p.y+p.ny*w);
    }
    c.fillStyle=color;c.fill();
  }
  const count=Math.ceil(12*effectScale());
  for(let i=0;i<count;i++) {
    const t=(age/490+i/count)%1, p=points[Math.floor(t*points.length)]!;
    const d=(i%2?-1:1)*(width+t*(9+i%4*4));
    glint(c,p.x+p.nx*d,p.y+p.ny*d,(2+i%3)*sin(t*PI),i%3?'#fff599':beam);
  }
}

// The column stays rooted at the contact while the cap rises, rolls out and
// cools. A narrow, tilted pressure wave passes behind and in front of it.
function cloud(c:Canvas,t:number) {
  const lift=1-(1-t)**5, h=24+90*lift+52*t;
  c.save();
  c.lineJoin='round';
  c.scale(.22+.78*lift,h/142);
  const stem=enamel(c,-142,0,'#a22640','#ff5925','#ffb623','#fff49c','#fffbdc');
  plate(c,'M-87 3Q-40 -14 -52 -57L-37 -43Q-17 -81 -75 -128L-6 -146L67 -134Q23 -94 35 -59L47 -76Q31 -21 90 2Z',stem,4,'#ab2442');
  plate(c,'M-72 1Q-35 -12 -39 -41L-27 -29Q-11 -51 -36 -110Q-4 -92 0 -123Q8 -92 34 -113L16 -59L30 -67Q15 -31 61 2Z','#ffec4b');
  plate(c,'M-54 1Q-20 -12 -26 -32L-15 -24L-4 -91L7 -46L16 -58Q10 -14 48 0Z','#fffef1');
  c.restore();

  c.save();
  c.translate(0,-h);
  c.scale(.16+.73*lift+.24*t,.28+.72*lift);
  c.lineJoin='round';
  const radius=134+52*t, tilt=-.17+.16*t;
  ring(c,0,11,radius,25,tilt,'#0f6384aa',7);
  ring(c,0,11,radius,25,tilt,'#aaffff',3);
  const heat=enamel(c,-77,39,'#ffffc8','#ffd327','#ff8031','#ea3531','#a11a45','#571635');
  const outline='M-104 -27Q-103 -57 -68 -56Q-52 -77 -27 -68Q-3 -88 28 -71Q63 -79 77 -52Q109 -54 111 -25C150 -13 138 35 104 31Q88 55 58 39Q26 53 8 36Q-20 60 -44 37Q-81 51 -94 30C-131 41 -149 -17 -104 -27Z';
  plate(c,outline,heat,8,'#812142');
  plate(c,outline,heat,3,'#fff1a5');
  // Broken ridges and curling highlights keep the crown legible at phone size.
  plate(c,'M-121 -2Q-117 -20 -94 -21Q-88 -52 -60 -45Q-46 -68 -21 -57Q0 -75 28 -58Q56 -66 71 -40Q100 -44 103 -17Q121 -14 123 3Q110 -11 89 0Q84 -29 58 -24Q42 -40 27 -31Q0 -49 -22 -32Q-46 -42 -58 -21Q-88 -29 -86 -1Q-104 -11 -121 -2Z','#fff990');
  plate(c,'M-106 16Q-92 26 -79 14Q-69 30 -53 21Q-73 20 -67 4Q-54 -7 -42 8Q-40 27 -16 20Q6 35 27 16Q53 21 52 2Q77 -12 78 9Q74 21 64 16Q81 33 91 12Q107 22 121 6Q110 29 94 24Q77 43 56 26Q32 43 9 26Q-13 44 -37 25Q-72 42 -83 24Q-98 28 -106 16Z','#ff8327');
  plate(c,'M-82 -27Q-74 -43 -52 -36Q-36 -58 -16 -42Q-36 -47 -46 -25Q-64 -38 -82 -27ZM21 -46Q46 -62 62 -35Q42 -49 21 -46Z','#fffef1');
  // Echo the projectile's radiation symbol in the incandescent centre.
  c.save();
  c.translate(0,-12);c.scale(2.4,2.4);
  disc(c,0,0,12.9,'#ffba29');
  ring(c,0,0,12.8,12.8,0,'#fff5aa',1);
  trefoil(c,'#8b233b');
  c.restore();
  c.rotate(tilt);
  c.scale(radius/160,1);
  plate(c,'M-160 11Q-156 30 -63 32Q88 42 160 11Q153 40 12 42Q-151 41 -160 11Z','#44e7ed',2,'#109dbb');
  plate(c,'M-159 13Q-120 51 116 29Q57 43 -57 38Q-150 33 -159 13Z','#fff');
  glint(c,117,29,9,'#fff');
  c.restore();
}

// Ejected sparks follow short ballistic arcs. Use a stable angle per impact
// so a replay is deterministic and three simultaneous fans don't line up.
function ejecta(c:Canvas,t:number,phase:number,split:boolean) {
  const count=Math.ceil((split?16:24)*effectScale());
  const speed=1-(1-t)**3, prev=Math.max(0,t-.09);
  const trail=1-(1-prev)**3;
  for(let i=0;i<count;i++) {
    const a=PI*(1+(i+.5)/count)+.12*sin(i*13+phase);
    const d=125+62*(1+sin(i*7.81+phase));
    const x=d*cos(a),y=d*sin(a);
    const headX=x*speed,headY=y*speed+135*t*t;
    const tailX=x*trail,tailY=y*trail+135*prev*prev;
    const width=1+(1-t)*(2+i%4);
    c.strokeStyle=i%4?'#ff7031':'#2de5ed';
    c.lineWidth=width;c.lineCap='round';
    c.beginPath();c.moveTo(tailX,tailY);c.lineTo(headX,headY);c.stroke();
    c.lineWidth=width*.43;c.strokeStyle='#fffbb5';c.stroke();
    glint(c,headX,headY,width*1.6,'#fffed3');
  }
}

function burst(c:Canvas,t:number,big:boolean,reduced:boolean,split:boolean,phase:number) {
  const u=reduced?.45:t;
  const size=big?(split?.84:1):.41;
  c.scale(size,size);
  c.globalAlpha*=Math.min(1,(1-t)*2.25);
  const wave=1-(1-u)**4;
  haze(c,0,-46,110+103*wave,'#ff7310b8');
  if(!reduced) ejecta(c,u,phase,split);
  cloud(c,u);
  // A pair of breaking waves at the foot of the fire column.
  for(const side of [-1,1]) {
    c.save();
    c.scale(side*(.28+.77*wave),.2+sin(PI*u));
    plate(c,'M12 3Q66 -9 59 -53Q76 -44 74 -25L106 -56L95 -25Q109 -33 130 -30L105 -12L159 -7Q120 18 12 3Z','#ff731c',2,'#ef4234');
    plate(c,'M22 3Q54 -3 69 -23L65 -12L92 -32L82 -14L112 -22L99 -8L138 -5Q95 10 22 3Z','#ffec45');
    plate(c,'M18 3L77 -8L69 -2L104 -1Q50 10 18 3Z','#fffde5');
    c.restore();
  }
  // A sheet of compressed air races along the ground. Only the server's
  // crater gets a circular outline; protected footing still has a small burst.
  c.save();
  c.scale(1,.19);
  const r=53+174*wave;
  ring(c,0,0,r,r,0,'#ff792bba',22*(1-u));
  ring(c,0,0,r,r,0,'#fffead',9*(1-u));
  haze(c,0,0,r,'#fff599');
  c.restore();
  const core=15+66*(1-Math.min(1,u*1.8))**2;
  haze(c,0,0,core*1.8,'#ffdc35');
  disc(c,0,0,core*.65,'#fffcb8');
  if(!reduced) {
    glint(c,0,0,core,'#fff');
    c.scale(3,.37);
    glint(c,0,0,core,'#fff');
  }
}

export function nukeVolley(c:Canvas,pool:RibbonPool,bullets:Bullet[],elapsed:number,flightMs:number,reduced:boolean,split:boolean) {
  const last=bullets.at(-1)!.delay;
  // Draw old clouds first, then new contacts and finally live missiles.
  // Branch order in the replay is fixed regardless of arrival time.
  const frames=[];
  for(const b of bullets) {
    const frame=branchFrame(b,elapsed,flightMs,last,shell);
    if(frame) frames.push({b,frame});
  }
  frames.sort((a,b)=>b.frame.after-a.frame.after);
  for(const {b,frame} of frames) {
    const {end,age,after,duration,progress}=frame;
    c.save();
    if(after<0) {
      const length=!reduced && prefs.trails ? shell.length*(split?.8:1) : 0;
      const points=flightRibbon(b.path,progress,length,pool);
      const head=points[0]!;
      wake(c,points,age,split);
      c.translate(head.x,head.y);
      warhead(c,Math.atan2(-head.nx,head.ny),split,1,reduced?undefined:age);
    } else {
      const t=after/duration;
      const pit=b.crater && b.crater.r>=150 ? b.crater : undefined;
      if(pit) {
        const r=pit.r*(reduced?1:1-.72*(1-Math.min(1,t*3))**3);
        c.save();
        c.globalAlpha*=.72*(1-t);
        ring(c,pit.x,pit.y,r,r,0,'#ff751bd9',12);
        ring(c,pit.x,pit.y,r,r,0,'#fffdd4',4);
        c.restore();
      }
      c.translate(end.x,end.y);
      burst(c,t,!!pit,reduced,split,end.x+end.y);
    }
    c.restore();
  }
}
