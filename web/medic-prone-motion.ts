import type { AvatarOptions } from './avatar';

type Joint = { x:number; y:number; angle:number };
type MotionInput = Pick<AvatarOptions,'walk'|'charge'|'fire'|'hurt'|'aim'|'guard'>;

const unit=(v=0)=>Math.min(1,Math.max(0,v));
const joint=(x=0,y=0,angle=0):Joint=>({x,y,angle});
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;

function throwFrame(progress:number) {
  // The incoming battle pulse decays from one to zero. Anticipation,
  // extension, recoil and recovery all use the existing render clock.
  const frames=[
    [0, -11, -8, .12],
    [.19, 6, -5, -.39],
    [.36, 5, -2, -.28],
    [.66, -8, -2, .13],
    [1, 0, 0, 0],
  ] as const;
  for(let i=1;i<frames.length;i++){
    const a=frames[i-1]!,b=frames[i]!;
    if(progress>b[0])continue;
    const t=(progress-a[0])/(b[0]-a[0]),s=t*t*(3-2*t);
    return joint(mix(a[1],b[1],s),mix(a[2],b[2],s),mix(a[3],b[3],s));
  }
  return joint();
}

export function medicProneMotion(o:MotionInput) {
  const walk=unit(o.walk), charge=unit(o.charge), fire=unit(o.fire), hit=unit(o.hurt);
  const moving=o.walk!==undefined&&walk>0&&walk<1;
  if(!moving&&!charge&&!fire&&!hit)return undefined;
  const gain=moving?Math.sin(Math.PI*walk)**.65:0;
  const stride=Math.sin(walk*Math.PI*4)*gain;
  const liftA=Math.max(0,stride),liftB=Math.max(0,-stride);
  const beat=Math.abs(stride);
  const aim=unit(o.aim),guard=unit(o.guard);
  const progress=1-fire;
  const throwing=fire>0, raised=throwing&&progress>=.08&&progress<=.43;
  const recoil=throwing?Math.sin(Math.PI*progress)*fire:0;
  const armed=throwing?0:charge;
  const weight=joint(stride*4-armed*6-recoil*7-hit*5,-beat*3-armed*4-recoil*5+hit*2);
  const brace=joint(-stride*8+armed*2-recoil, -liftB*7-guard*2, stride*.13-armed*.08);
  const near=throwing?throwFrame(progress):joint(stride*12-armed*10,-liftA*13-armed*7,-stride*.17+armed*(.1-.2*aim));
  if(throwing){near.angle-=recoil*aim*.18;}
  return {
    head:joint(weight.x*.74,weight.y*.75),
    hip:joint(stride*4, -beat*1.4),
    torso:joint(weight.x,weight.y,-stride*.045+armed*.055-recoil*.06-hit*.05),
    coat:joint(stride*7-armed*3-recoil*5,-beat*3-armed*2,recoil*.11-stride*.095),
    nearLeg:joint(stride*5,-liftB*4,.45*stride+armed*.06-recoil*.13),
    farLeg:joint(-stride*5,-liftA*5,-.36*stride-armed*.08+recoil*.1),
    nearArm:near,farArm:brace,release:raised,
  };
}
