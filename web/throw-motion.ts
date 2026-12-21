import type { Point, Shot } from '../assets/scripts/online/arena';
import { recoveryMs, windupMs } from '../assets/scripts/online/flight-clock';
import { designs } from '../assets/scripts/online/fashion';
import { defaultIds, isDefaultId, type Look } from '../assets/scripts/online/look';
import { skin, sleeves } from './prone';

function ease(t:number, from:number, to:number) {
  const v=Math.max(0,Math.min(1,(t-from)/(to-from)));
  return v*v*(3-2*v);
}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;

// Positive X is the shooter's facing direction, Y is measured from the feet.
// Use the centre branch for the hand. All three projectiles split at release.
export function throwFrame(shot:Shot, elapsed:number, feet:Point) {
  if (elapsed<0) return;
  const index=shot.bullets.findIndex(b=>elapsed<b.delay+recoveryMs);
  if (index<0) return;
  const bullet=shot.bullets[index]!, origin=bullet.path[0];
  const t=elapsed-bullet.delay;
  if (!origin || t < -windupMs) return;
  const angle=bullet.angle*Math.PI/180;
  const draw=ease(t,-windupMs,-110);
  const drive=ease(t,-110,16);
  const coil=draw*(1-drive), extend=drive*(1-ease(t,32,recoveryMs));
  const recoil=ease(t,0,42)*(1-ease(t,42,recoveryMs));
  const effort=.62+.38*shot.power/100;
  const x=shot.direction*(origin.x-feet.x), y=origin.y-feet.y;
  // Sweep under the chin, turning the wrist up along the outgoing tangent.
  // The final Bezier handle lies on the actual launch angle.
  const u=Math.min(1,Math.max(0,(t+110)/110)), v=1-u;
  const backX=-10-23*effort*draw, backY=-14-12*draw;
  const dx=Math.cos(angle), dy=-Math.sin(angle);
  const ball={
    x:v*v*v*backX + 3*v*v*u*(-14) + 3*v*u*u*(x-14*dx) + u*u*u*x,
    y:v*v*v*backY + 3*v*v*u*(-8) + 3*v*u*u*(y-14*dy) + u*u*u*y,
  };
  const settle=ease(t,38,recoveryMs), follow=ease(t,0,38);
  const wrist={
    x:mix(ball.x-2-8*u*dx-4*u+follow*dx*5,-2,settle),
    y:mix(ball.y+10-6*u*dy+follow*(2+5*dy),-6,settle),
  };
  const open=ease(t,-16,26)*(1-ease(t,58,recoveryMs));
  return {bullet,skill:shot.skill,nuke:!!shot.soul?.nuke,split:shot.bullets[index+1]?.delay===bullet.delay,
    t,coil:coil*effort,extend,recoil:recoil*effort,ball,wrist,open,
    show:ease(t,-windupMs,-windupMs+52)*(1-ease(t,118,recoveryMs)),
    size:(.48+.52*u**4)*ease(t,-windupMs,-124)};
}
export type ThrowFrame=NonNullable<ReturnType<typeof throwFrame>>;

// The far hand supports the body. Bend the near elbow below the line from
// shoulder to wrist and unfold the fingers as the projectile leaves the palm.
export function throwArm(c:CanvasRenderingContext2D, look:Look, f:ThrowFrame) {
  const [light,mid,shadow,ink]=skin[+look.skin-1]!;
  const id=look.dress||look.top;
  const tee=isDefaultId(id);
  const [rim,cloth,seam]=tee ? (id===defaultIds.male
    ? ['#9fbfff','#476dc7','#263d7b'] as const : ['#ffbbc1','#fa7c85','#ac404b'] as const)
    : designs[id]?.dyes??sleeves[+id]??sleeves[0]!;
  const shoulder={x:-15-3*f.coil+4*f.extend,y:-13-3*f.coil-4*f.extend};
  const {wrist,open}=f;
  const dx=wrist.x-shoulder.x, dy=wrist.y-shoulder.y;
  const d=Math.max(.01,Math.hypot(dx,dy));
  const bend=Math.sqrt(Math.max(0,16*16-d*d/4));
  const elbow={
    x:shoulder.x+dx*.5-bend*dy/d,
    y:Math.min(-6,shoulder.y+dy*.5+bend*dx/d),
  };
  const stroke=(a:Point,b:Point,width:number,color:string)=>{
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  };
  const band=(a:Point,b:Point,width:number,edge:string,base:string,shine:string)=>{
    stroke(a,b,width+1.6,edge);stroke(a,b,width,base);
    stroke({x:a.x,y:a.y-width*.23},{x:b.x,y:b.y-width*.23},width*.38,shine);
  };
  c.save();
  c.globalAlpha*=f.show;
  c.lineCap='round';
  if(tee) band(shoulder,elbow,8,ink,mid,light);
  const sleeve=tee ? {x:mix(shoulder.x,elbow.x,.54),y:mix(shoulder.y,elbow.y,.54)} : elbow;
  band(shoulder,sleeve,11,seam,cloth,rim);
  // A puffed shoulder and sewn trim follow the upper arm, not the hand.
  const puff=c.createRadialGradient(shoulder.x-2,shoulder.y-3,1,shoulder.x,shoulder.y,7);
  puff.addColorStop(0,rim);puff.addColorStop(.55,cloth);puff.addColorStop(1,seam);
  c.beginPath();c.arc(shoulder.x,shoulder.y,6.7,0,Math.PI*2);
  c.fillStyle=puff;c.fill();
  band(elbow,wrist,7.4,ink,mid,light);
  if(!tee) {
    const cuff={x:mix(elbow.x,wrist.x,.42),y:mix(elbow.y,wrist.y,.42)};
    band(elbow,cuff,10.5,seam,cloth,rim);
    c.save();
    c.translate(cuff.x,cuff.y);
    c.rotate(Math.atan2(wrist.y-elbow.y,wrist.x-elbow.x));
    stroke({x:0,y:-4},{x:0,y:4},2.2,'#a65420');
    stroke({x:0,y:-4},{x:0,y:3.5},1.35,'#ffdf67');
    c.restore();
  }
  c.translate(wrist.x,wrist.y);
  c.rotate(-.24*f.coil-.38*f.extend+.39*open);
  const palm=c.createRadialGradient(-1,-4,1,0,-2,6);
  palm.addColorStop(0,light);palm.addColorStop(.62,mid);palm.addColorStop(1,shadow);
  c.beginPath();c.ellipse(0,-2,6.2,5,.2,0,Math.PI*2);
  c.fillStyle=palm;c.fill();
  c.strokeStyle=ink;c.lineWidth=.85;c.stroke();
  for(let i=0;i<3;i++) {
    const from={x:1+i*.85,y:-4+i*2.1};
    const tip={x:3.8+i*.65+open*(3.5-i*.45),y:-7+i*2.45+open*(i*1.65-2)};
    band(from,tip,2.65,shadow,mid,light);
  }
  band({x:-3,y:-3},{x:-3-2.3*open,y:-6.6-2*open},3.4,shadow,mid,light);
  c.restore();
}
