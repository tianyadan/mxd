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
  disc(c,0,0,2.2,ink);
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

// An incandescent stem unfurls into a scalloped cloud. Keep the stem at
// contact while the cap rises and the outer shock follows the actual cut.
function cloud(c:Canvas,t:number) {
  c.save();
  const rise=.18+.82*(1-(1-t)**4);
  c.scale(rise,rise);
  c.lineJoin='round';
  const fire=enamel(c,-78,0,'#ff5b1a','#ffb626','#fff7a2','#fffce9');
  plate(c,'M-54 1Q-7 -17 -33 -55L-52 -79H52L30 -54Q8 -21 54 1Z',fire,3,'#fc6d21');
  plate(c,'M-24 0Q-9 -11 -18 -43L-8 -34L-4 -62L4 -31L15 -39Q8 -16 22 0Z','#fff');
  c.translate(0,-53-32*t);
  c.scale(1+.22*t,1);
  const flame=enamel(c,-63,20,'#fffb95','#ffbd2c','#ff6f13','#dc3030','#931537');
  plate(c,'M-8 12Q-25 27 -46 13C-96 19 -103 -30 -66 -36Q-56 -57 -32 -50Q-2 -79 27 -54Q59 -63 66 -34C103 -25 90 16 57 10Q36 31 15 12Z',flame,3.4,'#ffe994');
  plate(c,'M-81 -14Q-78 -35 -55 -28Q-50 -46 -25 -39Q-9 -66 24 -47Q51 -54 59 -23Q76 -23 79 -9Q64 -21 47 -14Q38 -42 15 -32Q-8 -45 -19 -28Q-45 -38 -50 -13Q-66 -24 -81 -14Z','#fff9a2');
  plate(c,'M-62 4Q-38 9 -40 -10Q-20 4 -8 -16Q10 4 26 -10Q37 7 54 -3Q40 20 20 2Q4 17 -16 5Q-32 19 -44 6Z','#ff9935');
  ring(c,0,-9,108,15,-.09,'#ffed4caa',6);
  ring(c,0,-9,108,15,-.09,'#fffde0',2);
  c.restore();
}

function burst(c:Canvas,t:number,big:boolean,reduced:boolean) {
  c.globalAlpha*=Math.min(1,(1-t)*2);
  const u=reduced?.42:t;
  const r=(big?111:56)*(.32+.68*Math.sqrt(u));
  haze(c,0,0,r*1.5,'#ff6515');
  ring(c,0,0,r,r*.88,0,'#ff803b',8*(1-u));
  ring(c,0,0,r,r*.88,0,'#ffffb7',3*(1-u));
  if(big && !reduced) cloud(c,u);
  if(!reduced) {
    const count=Math.ceil((big?28:13)*effectScale());
    for(let i=0;i<count;i++) {
      const a=i*2*PI/count+.22*sin(i*19),d=r*(.74+i%5*.2);
      const x=d*cos(a),y=d*sin(a)-d*u*.35;
      glint(c,x,y,(6+i%5)*(1-u),i%3?'#ffde56':beam);
      glint(c,x,y,(3+i%3)*(1-u),'#fff');
    }
  }
  const core=r*(.82-u*.63);
  haze(c,0,0,core*1.8,'#fff98a');
  disc(c,0,0,core*.68,'#fffcd8');
  glint(c,0,0,core,'white');
}

export function nukeVolley(c:Canvas,pool:RibbonPool,bullets:Bullet[],elapsed:number,flightMs:number,reduced:boolean,split:boolean) {
  const last=bullets.at(-1)!.delay;
  for(const b of bullets) {
    const frame=branchFrame(b,elapsed,flightMs,last,shell);
    if(!frame)continue;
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
      // The server can omit a crater for protected footing, and only one
      // branch in a fork or repeat can carry the large nuclear cut.
      const pit=b.crater && b.crater.r>=150 ? b.crater : undefined;
      if(pit) {
        const r=pit.r*(reduced?1:Math.sqrt(Math.min(1,t*2.2)));
        c.save();
        c.globalAlpha*=1-t;
        ring(c,pit.x,pit.y,r,r,0,'#ff751bd9',12);
        ring(c,pit.x,pit.y,r,r,0,'#fffdd4',4);
        c.restore();
      }
      c.translate(end.x,end.y);
      burst(c,t,!!pit,reduced);
    }
    c.restore();
  }
}
