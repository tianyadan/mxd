// Local coordinates measured from each joint on a 600-unit board. The art
// builder and runtime share this hierarchy so the portrait always matches.
import type { ArtCue } from './battle-art';

export const stagParts = {
  // source left/top, width/height, local left/top
  antlers:[4,4,538,194,-182,-173],
  face:[550,4,268,190,-145,-100],
  ear:[822,4,154,100,-20,-86],
  eye:[822,108,95,83,-46,-44],
  shut:[926,110,88,62,-46,-30],
  body:[4,202,384,224,-155,-118],
  mane:[392,202,292,263,-135,-102],
  tail:[687,202,331,264,-35,-140],
  cape:[4,432,346,218,-30,-85],
  thigh:[360,470,126,158,-58,-56],
  leg:[495,470,90,130,-46,-20],
  hoof:[592,470,91,61,-56,-18],
  drop:[695,470,82,124,-41,-20],
} as const;

const {PI,cos,sin,max,min,hypot,atan2}=Math;
const unit=(u:number)=>min(1,max(0,u));
const rise=(t:number,a:number,b:number)=>{
  const k=unit((t-a)/(b-a));
  return k*k*(3-2*k);
};
const swell=(t:number,a:number,b:number,d:number)=>rise(t,a,b)*(1-rise(t,b,d));

// Four legs driven by world-space hoof targets. During a planted half of the
// trot the hoof travels against the actor's interpolated map displacement.
export function stagMotion(cue:ArtCue,now:number,reduced:boolean) {
  const {kind}=cue,t=unit(cue.t);
  const clock=reduced?0:now*.001;
  const move=kind==='move'&&!reduced;
  const hit=kind==='hit'||kind==='interrupt';
  const cast=kind==='attack'||kind==='cast';
  const dying=kind==='dead';
  const channel=cue.spell?.includes('万花') || cue.party;
  const walk=move ? (cue.walkBy ?? -95)/.47 : 0;
  const steps=max(1,Math.round(Math.abs(walk)/185));
  const cycle=move?t*steps*PI*2:0;
  const breath=sin(clock*2.8);
  const warn=kind==='warn'? (channel?.78:.28)+.075*breath:0;
  const rear=reduced?0:kind==='phase'||kind==='summon'?sin(t*PI):cast?swell(t,0,.29,.57):warn;
  const strike=cast&&!reduced?swell(t,.27,.54,1):0;
  const wound=reduced?0:hit?swell(t,0,.24,1):cue.recoil??0;
  const fall=dying?rise(t,0,.88):0;
  const bounce=move?10*sin(cycle)**2:0;
  const dx=reduced?0:rear*11-strike*26+wound*36;
  const dy=reduced?0:-rear*26+strike*12+wound*6+fall*85-bounce-3*breath;
  const pitch=reduced?0:rear*.22-strike*.13+wound*.12-fall*.28;
  const nod=reduced?0:breath*.028+rear*.12-strike*.2-wound*.19-fall*.33;
  const staffCharge=rear+strike*.4;
  const blink=hit || dying || (!reduced && clock%4.3>4.16);
  return {clock,cycle,walk,steps,breath,dx,dy,pitch,nod,rear,strike,wound,fall,blink,staffCharge};
}
export function drawStag(c:CanvasRenderingContext2D,sheet:CanvasImageSource,
  pose:ReturnType<typeof stagMotion>,reduced=false) {
  const {clock,breath,dx,dy,pitch,nod,rear,strike,wound,fall,blink,cycle,walk,steps}=pose;
  function part(name:keyof typeof stagParts,x=0,y=0,rotation=0,w=1,h=w) {
    const [sx,sy,sw,sh,l,top]=stagParts[name];
    c.save(); c.translate(x,y); c.rotate(rotation); c.scale(w,h);
    c.drawImage(sheet,sx,sy,sw,sh,l,top,sw,sh);
    c.restore();
  }
  const absolute=(x:number,y:number)=>({
    x:dx+cos(pitch)*x-sin(pitch)*y,
    y:dy-228+sin(pitch)*x+cos(pitch)*y,
  });
  function limb(front:boolean,far:boolean) {
    const x=(front?-76:112)-(far?48:0);
    const hip=absolute(x,38);
    const phase=(cycle/(2*PI)+(front===far?0:.5))%1;
    const stride=walk/steps;
    const up=max(0,sin(phase*2*PI));
    // A complete stride starts and ends at the neutral stance. Planted
    // hooves stay fixed in world space, with diagonal pairs alternating.
    const travel=(phase<.5?rise(phase,0,.5)-phase:1-phase)-(front===far?0:.5);
    const raise=front&&!reduced?(rear*(far?60:90)+strike*(far?25:5)):0;
    const footX=x+(front?-22:20)+travel*stride-raise*.46+(front?-1:1)*(reduced?0:fall*47);
    const footY=-(far?48:36)-up*48-raise;
    const ax=footX-hip.x,ay=footY-hip.y;
    const knee=atan2(ay,ax)+(front?1:-1)*Math.acos(min(1,hypot(ax,ay)/(front?150:161)));
    const kx=hip.x+cos(knee)*76,ky=hip.y+sin(knee)*76;
    part('thigh',hip.x,hip.y,knee-PI/2,front?.8:1,1);
    part('leg',kx,ky,atan2(ky-footY,kx-footX)+PI/2,front?.92:1,hypot(kx-footX,ky-footY)/80);
    part('hoof',footX,footY,-.24*up-.008*raise,far?.94:1);
  }
  limb(false,true);
  limb(true,true);
  limb(false,false);
  limb(true,false);
  c.save();
  c.translate(dx,dy-228);c.rotate(pitch);
  part('tail',157,-26,-.18+.11*sin(clock*3.5)+.19*strike-.26*rear,.85);
  part('body');
  part('cape',-55,-70,.035*breath-.09*strike+.06*wound);
  part('mane',-71,-32,nod*.34);
  part('drop',-115,75,-nod*1.3-.085*sin(clock*3.7),.68);
  c.translate(-79,-134); c.rotate(nod);
  part('ear',-83,-17,-.24,-.62,.71);
  part('ear',47,-18,.39+.07*sin(clock*3.9)+.22*wound,.94);
  part('antlers',-8,-50);
  part('face');
  part(blink?'shut':'eye',-8,-2,0);
  c.restore();
  return absolute(-87,-323);
}
