import { twilightSpell } from './twilight-fx';
import { ground } from '../assets/scripts/online/arena-aim';
import { closeRange } from '../assets/scripts/online/arena-enemies';
import type { Point } from '../assets/scripts/online/arena';

type Ctx = CanvasRenderingContext2D;
const { cos, sin, PI } = Math;
const tau=PI*2;
const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const palette:Record<string,string[]>={
  '01':['#1f8149','#aff749','#ff81a3'],
  '02':['#a42a1d','#ff7941','#ffd353'],
  '03-owl':['#30235c','#77cee9','#ffe184'],
  '03-dragon':['#621333','#ff6727','#ffd34c'],
  '03':['#64342b','#dd6122','#ffca32'],
  '04':['#9f5128','#fdb733','#ffef9a'],
  '05':['#155cc0','#61ebff','#e5fbff'],
};
export const hasBossFrames=(family:string)=>Array.isArray(palette[family]);
export const bossFrames=(family:string)=>hasBossFrames(family)?
  ['move','attack','hit'].map(pose=>'boss/'+family+'-'+pose):[];

function ellipse(c:Ctx,x:number,y:number,w:number,h:number,color:string,outline='') {
  c.beginPath(); c.ellipse(x,y,w,h,0,0,tau);
  c.fillStyle=color;c.fill();
  if(outline){c.strokeStyle=outline;c.stroke();}
}

export function dangerZone(c:Ctx,x:number,pulse:number,urgent:boolean) {
  c.save();
  c.translate(x,ground);
  const r=closeRange;
  const fill=c.createLinearGradient(0,-65,0,8);
  fill.addColorStop(0,'#f8301700');
  fill.addColorStop(1,urgent?'#f02016af':'#ef351844');
  c.fillStyle=fill;c.fillRect(-r,-65,r*2,72);
  c.lineWidth=urgent?4:2.5;
  ellipse(c,0,-1,r,16,urgent?'#ff48227e':'#ff260f27','#b32919');
  c.setLineDash([16,5]);c.lineDashOffset=pulse*5;
  c.strokeStyle='#ffcf83';c.lineWidth=2;c.stroke(); c.setLineDash([]);
  for(const d of [-1,1]){
    c.save();c.translate(r*d,0);
    c.lineWidth=3;c.strokeStyle='#fff0bd';c.fillStyle='#ec3920';
    c.beginPath();c.moveTo(-3,1);c.lineTo(-3,-28);c.lineTo(3,-28);c.lineTo(3,1);c.fill();c.stroke();
    c.translate(0,-36+pulse*3);c.rotate(PI/4);
    c.beginPath();c.roundRect(-12,-12,24,24,5);c.fill();c.stroke();
    c.rotate(-PI/4);c.fillStyle='white'; c.textAlign='center';c.font='bold 20px sans-serif';c.fillText('!',0,7);
    c.restore();
  }
  c.restore();
}

// The enemy has a fixed foothold. Approach, release and recovery are local
// to its animation. The collision center and the warning ring never drift.
export function bossPose(key:string,t:number) {
  const approach=sin(PI*clamp(t/.85));
  const lift=sin(PI*clamp((t-.09)/.51));
  switch(key) {
    case '01': return {stride:22*approach, height:23*lift};
    case '02': return {stride:33*approach, height:58*sin(PI*clamp(t/.44))};
    case '03-owl': return {stride:55*approach,height:64*lift};
    case '03-dragon': return {stride:38*approach,height:19*lift};
    case '03': return {stride:16*approach, height:9*lift};
    case '04': return {stride:30*approach, height:20*lift};
    case '05': return {stride:52*approach, height:65*lift};
    default:return {stride:0,height:0};
  }
}

function leaf(c:Ctx,x:number,y:number,r:number,turn:number,fill:string){
  c.save();c.translate(x,y);c.rotate(turn);c.scale(r,r);
  c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-1,-.9,0,-1.8);c.quadraticCurveTo(.9,-.8,0,0);
  c.fillStyle=fill;c.fill(); c.lineWidth=.06;c.strokeStyle='#60282787';c.stroke();
  c.beginPath();c.moveTo(0,0);c.lineTo(0,-1.25);c.strokeStyle='#ffffb4';c.stroke();c.restore();
}
function branch(c:Ctx,x:number,grow:number,d:number,maple:boolean,phase:number) {
  c.save();c.translate(x,0);c.scale(d*grow,grow);
  const bark=maple?'#66341b':'#115c3b', edge=maple?'#b5652c':'#6ec32c';
  c.lineCap='round';
  const bend=15*sin(phase);
  const stem=()=>{
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(30,-26,-58,-54,4+bend,-94);
    if(maple){ c.moveTo(-8,-56);c.lineTo(-32,-78);c.lineTo(-30,-101); }
  };
  for(const [w,color] of [[maple?27:14,bark],[maple?21:9,edge],[3,maple?'#ffc854':'#d9fa65']] as const){
    stem();c.lineWidth=w;c.strokeStyle=color;c.stroke();c.translate(-1,0);
  }
  leaf(c,0,-26,17,1.1,maple?'#fa5521':'#a7de2d');
  leaf(c,-11,-51,20,-1.03,maple?'#ff962c':'#41bc54');
  leaf(c,2+bend,-90,17,.32,maple?'#df241b':'#a8ef5a');
  if(!maple){
    c.translate(4+bend,-98); c.rotate(phase);
    c.lineWidth=2;
    for(let j=0;j<5;j++){c.rotate(tau/5);ellipse(c,0,-11,9,12,'#ff92ac','#fff7db');}
    ellipse(c,0,0,8,8,'#ffd332','#c54120');
  }
  c.restore();
}
function mushroom(c:Ctx,x:number,u:number,d:number){
  c.save();c.translate(x,-5-34*sin(PI*u));c.rotate(.12*d);
  c.lineWidth=3;ellipse(c,0,-19,16,21,'#fff2af','#833123');
  const red=c.createLinearGradient(0,-73,0,-19);
  red.addColorStop(0,'#ffb23a');red.addColorStop(.53,'#ff3326');red.addColorStop(1,'#95102c');
  c.beginPath(); c.moveTo(-35,-28);c.bezierCurveTo(-30,-81,28,-81,35,-28);
  c.quadraticCurveTo(0,-15,-35,-28);c.fillStyle=red;c.fill();c.stroke();
  ellipse(c,-12,-53,9,6,'#fffcd7');ellipse(c,16,-41,7,8,'#fff7cd');
  for(const k of [-1,1])ellipse(c,k*6,-14,2.4,5,'#6e3218');
  c.restore();
}
function gear(c:Ctx,x:number,y:number,r:number,spin:number){
  c.save();c.translate(x,y);c.rotate(spin);
  c.beginPath();
  for(let i=0;i<40;i++){
    const a=i*tau/40,k=i%4<2?r:r*.77;
    c.lineTo(k*cos(a),k*sin(a));
  }
  c.closePath();c.moveTo(.41*r,0);c.arc(0,0,.41*r,0,tau);
  c.fillStyle='#ffc94a';c.lineWidth=3;c.strokeStyle='#99401d';c.fill('evenodd');c.stroke();
  c.beginPath();c.arc(0,0,.61*r,0,tau);c.strokeStyle='#fffaab';c.stroke();c.restore();
}
function ice(c:Ctx,x:number,h:number,r:number,turn:number){
  c.save();c.translate(x,h);c.rotate(turn);
  c.beginPath();c.moveTo(0,-r*2);c.lineTo(-r,-r*.48);c.lineTo(0,1.8*r);c.lineTo(r,-.48*r);c.closePath();
  c.lineWidth=3;c.fillStyle='#37ceff';c.strokeStyle='#e8feff';c.fill();c.stroke();
  c.beginPath();c.moveTo(-r,-r*.48);c.lineTo(0,1.8*r);c.lineTo(0,-r*.8);c.fillStyle='#4264ec';c.fill();
  c.beginPath();c.moveTo(0,-2*r);c.lineTo(0,-r*.8);c.lineTo(r,-.48*r);c.fillStyle='white';c.fill();c.restore();
}

// Paint the anticipation before the impact so the target can be read under
// an enemy sprite. All measurements are in arena space, including the cart.
export function bossSpell(c:Ctx,key:string,at:Point,t:number,reduced:boolean,execution=false,spell?:string) {
  if(key==='03-owl'||key==='03-dragon') return twilightSpell(c,key,at,t,reduced,execution?undefined:spell);
  const [dark,bright,light]=palette[key]??['#761b58','#ff6726','#ffe26b'];
  const u=clamp((t-.25)/.65);
  const force=reduced ? .85 : sin(PI*clamp((t-.1)/.94));
  const reach=execution?closeRange:72;
  c.save(); c.translate(at.x,at.y+43);
  c.globalAlpha*=Math.min(1,force*3);
  c.lineWidth=3;
  ellipse(c,0,0,reach,14,execution?'#e327117d':'#fff7c461',dark);
  c.setLineDash([14,8]);c.lineDashOffset=-t*76;c.strokeStyle=execution?'#ffe484':bright!;c.stroke();c.setLineDash([]);
  if(u>0){
    const peak=reduced?1:Math.min(1,u*3);
    for(const i of [-1,1,0]){
      const v=clamp((u-Math.abs(i)*.11)*1.25), x=i*reach*.72;
      if(!v)continue;
      if(key==='01'||key==='03') branch(c,x,clamp(v*2.1)*(.65+.45*(1-Math.abs(i))),i||1,key==='03',v*4+i);
      else if(key==='02') mushroom(c,x,v,i);
      else if(key==='04'){
        gear(c,x+sin(7*v)*23,-v*(i?91:143),i?17:27,v*6+i);
        for(let j=0;j<3;j++){
          c.beginPath();c.ellipse(x,-j*25-17,25+j*9,10,-.18,v*8+j,v*8+j+PI*1.6);
          c.lineWidth=5-j;c.strokeStyle=j%2?'#fffad5':'#ffb522';c.stroke();
        }
      } else ice(c,x,-33-(reduced?0:215*(1-v)**2),i?16:23,-i*.32);
    }
    if(!reduced) for(let j=0;j<12;j++){
      const angle=j*2.4,x=cos(angle)*reach*u*1.45,y=-12-(60+42*sin(angle))*sin(PI*u);
      leaf(c,x,y,5*peak,angle+t*5,(j%2?light:bright)!);
    }
  }
  c.restore();
}
