import type { GachaDraw } from '../assets/scripts/online/farm';
import { gameAudio } from './game-audio';
import { gachaTiming } from './game-cues';
import { qualityScale } from './preferences';

type Paint=CanvasRenderingContext2D;
type Bounds=Pick<DOMRect,'x'|'y'|'width'|'height'>;
const tau=Math.PI*2;
const unit=(v:number)=>Math.max(0,Math.min(1,v));
const ease=(t:number)=>t*(2-t);
function stops(gradient:CanvasGradient,...colors:string[]) {
  colors.forEach((v,i)=>gradient.addColorStop(i/(colors.length-1),v));
  return gradient;
}
function oval(c:Paint,x:number,y:number,w:number,h:number,fill:string|CanvasGradient) {
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=fill;c.fill();
}
function glow(c:Paint,x:number,y:number,r:number,color:string) {
  oval(c,x,y,r,r,stops(c.createRadialGradient(x,y,0,x,y,r),color,color+'72',color+'00'));
}

// The exposed upper shells in farm/machine.webp, in the painting's 800 × 1268
// coordinates. Sample only up to the band, where adjoining capsules overlap.
// Each lower shell continues the colours visible just below its band.
const shells=[
  {x:426,y:551,r:76,tilt:.11,cap:'#f35153',base:['#ef536c','#c52b55','#851f52']},
  {x:270,y:533,r:74,tilt:.20,cap:'#ffca0f',base:['#ff98ad','#ed638c','#973770']},
  {x:566,y:749,r:74,tilt:.02,cap:'#4aa9ed',base:['#b785ed','#8559b5','#573888']},
  {x:577,y:577,r:74,tilt:-.18,cap:'#b968eb',base:['#ad71d3','#8a4ca5','#553260']},
  {x:151,y:632,r:79,tilt:-.36,cap:'#42ced5',base:['#c4e7fa','#83bde7','#565896']},
  {x:654,y:654,r:75,tilt:-.06,cap:'#89da97',base:['#ff8d9b','#db567a','#9a3358']},
];

// Paint once per colour per spin. The same texture is used under the glass,
// at the outlet, in the air and on both sides of the split.
function paintShell(machine:HTMLImageElement,index:number) {
  const shell=shells[index]!,gold=index===0;
  const sprite=machine.ownerDocument.createElement('canvas');
  sprite.width=sprite.height=320;
  const c=sprite.getContext('2d')!;
  c.translate(160,160);c.scale(1.56,1.56);
  oval(c,0,0,100,100,stops(c.createRadialGradient(-30,0,10,-16,16,103),...shell.base));
  c.save();
  c.beginPath();c.arc(0,0,100,Math.PI,tau);c.clip();
  if(machine.naturalWidth) {
    const {x,y,r,tilt}=shell;
    c.rotate(-tilt);
    c.drawImage(machine,x-r,y-r,r*2,r*2,-100,-100,200,200);
  } else {
    oval(c,0,0,100,100,shell.cap);
    oval(c,-36,-68,14,8,'#fff');
  }
  c.restore();
  // Translucent reflected light around the enamel and a brushed metal seam.
  oval(c,0,0,100,100,stops(c.createRadialGradient(0,0,76,0,0,100),'#fff0','#fff1','#fff5','#6e2b5559'));
  c.strokeStyle='#66264688';c.lineWidth=1.4;c.stroke();
  const band=stops(c.createLinearGradient(-100,0,100,0),...(gold?
    ['#ffd679','#eb9429','#fff2ae','#ffc04b','#f8ac33','#d47620','#ffdf8a']:
    ['#ffeed7','#e7c7ca','#fffdf0','#f2dfde','#e2c7c2','#cc9e9f','#fff3df']));
  c.beginPath();c.moveTo(-100,-12);c.quadraticCurveTo(0,-5,100,-12);
  c.lineTo(100,9);c.quadraticCurveTo(0,17,-100,9);c.closePath();
  c.strokeStyle='#69183b60';c.lineWidth=6;c.stroke();
  c.fillStyle=band;c.fill();c.strokeStyle='#fff3b2';c.lineWidth=1.3;c.stroke();
  c.beginPath();c.moveTo(-100,-11);c.quadraticCurveTo(0,-4,100,-11);
  c.strokeStyle='#fffdee';c.lineWidth=2;c.stroke();
  return sprite;
}

// Back to front, matched to the resting positions under the glass.
const dome=[
  [266,312,69,3],[406,297,72,1],[551,326,75,0],[323,379,75,5],[453,393,76,1],
  [608,418,77,4],[215,421,75,1],[355,462,76,2],[512,481,76,5],[129,506,80,0],
  [670,507,76,1],[270,534,76,1],[426,551,78,0],[578,582,77,3],[151,632,81,4],
  [333,648,78,3],[493,660,81,1],[654,654,77,5],[567,748,78,2],[247,711,86,0],
] as const;

function tumble(c:Paint,machine:Bounds,skins:HTMLCanvasElement[],t:number) {
  const force=unit(t/165)*unit((1060-t)/330);
  if(!force) return;
  c.save();
  c.translate(machine.x,machine.y);c.scale(machine.width/800,machine.height/1268);
  // Stay behind the glass rim and the foreground crank.
  c.beginPath();c.moveTo(134,778);c.bezierCurveTo(-98,510,105,215,400,215);
  c.bezierCurveTo(695,215,898,510,666,778);c.lineTo(514,778);
  c.bezierCurveTo(466,684,337,684,288,778);c.closePath();c.clip();
  c.globalAlpha=force;
  dome.forEach(([x,y,r,id],i)=>{
    const a=t*.013+i*2.4;
    c.save();
    c.translate(x+force*29*Math.cos(a),y+force*(15-83*Math.abs(Math.sin(a*.63))));
    c.rotate(shells[id]!.tilt+force*Math.sin(a*.64)*1.25);
    c.drawImage(skins[id]!,-r,-r,r*2,r*2);
    c.restore();
  });
  const glass=stops(c.createRadialGradient(400,537,265,400,537,359),'#fff0','#fff1','#fff8');
  c.fillStyle=glass;c.fillRect(30,215,740,563);
  c.translate(224,283);c.rotate(-.65);oval(c,0,0,52,14,'#fffffff0');oval(c,-118,7,35,11,'#fff9');
  c.restore();
}

function sparkle(c:Paint,x:number,y:number,r:number,angle:number,fill:string) {
  c.save();c.translate(x,y);c.rotate(angle);c.scale(r*.72,r);c.beginPath();c.moveTo(0,-1);
  for(let i=0;i<4;i++) {
    c.quadraticCurveTo(.11,-.11,1,0);
    c.rotate(Math.PI/2);
  }
  c.fillStyle=fill;c.fill();c.restore();
}

function split(c:Paint,skin:HTMLCanvasElement,side:number,open:number,single:boolean) {
  c.save();
  const drift=single?(side<0?153:99):44;
  c.translate(side*drift*open,side*(side<0?114:88)*open+23*open*open);
  c.rotate(side*open*.82);
  const d=102-35*open*open;
  c.scale(d/102,d/102);
  c.drawImage(skin,0,side<0?0:160,320,160,-102,side<0?-102:0,204,102);
  // The projected mouth widens as each half rolls away from the prize.
  const depth=30*open;
  oval(c,0,0,100,depth,'#fff4b6');
  oval(c,0,0,94,depth*.83,stops(c.createLinearGradient(0,-depth*side,0,depth*side),'#842e24','#e67b25','#fff8b7'));
  oval(c,-5,-side*3,82,depth*.65,'#ffeb8caa');
  c.restore();
}

interface Landing {
  x:number;y:number;size:number;rare:boolean;image:HTMLImageElement;
}

function launch(c:Paint,skin:HTMLCanvasElement,aura:HTMLImageElement,from:Bounds,target:Landing,t:number,i:number,single:boolean) {
  // Send the farthest capsule first so they fan out without overtaking.
  // Array index still controls both the reward position and the opening beat.
  const column=i%5,order=single?0:i-column+(4-column);
  const age=t-gachaTiming.eject-order*gachaTiming.step;
  if(age<=0) return;
  const roll=single?82:24,duration=675-order*14;
  const flight=unit((age-roll)/(duration-roll)),land=ease(flight);
  const release=t-gachaTiming.open-i*24;
  const pop=unit(release/460),open=ease(pop);
  const charge=unit((release+160)/160)*(1-pop);
  const r=single?101:41;
  const px=from.x+from.width*.5,py=from.y+from.height*.839;
  const x=px+(target.x-px)*land;
  const rebound=Math.sin(Math.PI*unit((age-duration)/152))*12;
  const peak=single?128:114-column*6;
  const y=py+(target.y+r*.48-py)*flight-4*peak*flight*(1-flight)-rebound;
  const size=unit(age/roll)*(from.width*.093*(1-land)+r*land);
  const tilt=(i%2===0?1:-1)*(.12+.068*Math.sin(release*.054)*charge)+tau*land;
  c.save();c.translate(x,y);
  c.scale(size/100,size/100);
  if((single||target.rare)&&aura.naturalWidth) {
    const heat=unit((release+325)/310),fade=unit((745-release)/245);
    const d=(single?167:144)*(1+.22*Math.sin(Math.PI*pop)-.21*pop);
    c.save();
    c.globalAlpha=heat*fade;
    c.translate(0,-48*pop);
    c.rotate(t*.00063);
    c.drawImage(aura,-d,-d,d*2,d*2);
    c.restore();
  }
  if(flight>0&&flight<1) {
    // A short wake follows the tangent of each ballistic arc.
    c.save();c.rotate(Math.atan2(y-py,x-px));c.globalAlpha=Math.sin(Math.PI*flight)*.76;
    oval(c,-85,0,157,39,stops(c.createLinearGradient(-240,0,35,0),'#ffb20400','#ffbd35','#ffffdc'));
    sparkle(c,-181,32,17,.3,'white');
    c.restore();
  }
  if(pop<1) {
    c.save();
    c.globalAlpha=unit((flight-.75)*4)*(1-ease(pop))*.63;
    c.translate(0,109+rebound);c.scale(1,.18);
    oval(c,0,0,99,99,stops(c.createRadialGradient(0,0,0,0,0,99),'#6c483cb0','#75513760','#b67c1a00'));
    c.restore();
    c.save();c.rotate(tilt);
    c.globalAlpha*=unit((1-pop)*1.95);
    if(pop===0) c.drawImage(skin,-102,-102,204,204);
    else {
      split(c,skin,-1,open,single);split(c,skin,1,open,single);
    }
    if(charge) {
      c.globalAlpha*=charge;
      c.save();c.scale(1,.16+open*.67);
      glow(c,0,0,168,'#ffdf69');
      oval(c,0,0,119,11,'#ffffe6');
      c.restore();
      sparkle(c,charge*196-98,0,21,.25,'#fff');
      sparkle(c,72,0,9,-.33,'#fff');
    }
    c.restore();
  }
  if(release>0) {
    const burst=unit(release/650),fade=Math.sin(burst*Math.PI);
    c.save();c.globalAlpha*=fade;
    glow(c,0,-48,175,target.rare?'#ffd321':'#ffdf71');
    for(let j=0;j<(single?19:8);j++) {
      const angle=j*2.4+i*.71,reach=(113+j%4*29)*ease(burst)*(single?1:.74);
      const sx=Math.cos(angle)*reach,sy=Math.sin(angle)*reach-48+60*burst*burst;
      sparkle(c,sx,sy,j%3===1?16:9,angle+burst,j%2?'#fff':'#f59e15');
    }
    c.restore();
    const progress=ease(unit((release-24)/236));
    const bounce=Math.sin(Math.PI*pop);
    const width=target.size/r*100*(progress+.28*bounce);
    const dy=-48*progress-25*bounce;
    if(target.image.naturalWidth) {
      c.save();c.translate(0,dy);c.rotate(-.12*bounce);
      c.shadowColor='#a5642857';c.shadowBlur=6;c.shadowOffsetY=8;
      c.drawImage(target.image,-width/2,-width/2,width,width);
      c.restore();
    } else sparkle(c,0,dy,width*.45,0,'#fffceb');
  }
  c.restore();
}

export function animateDraw(root:HTMLElement,draw:GachaDraw,done:()=>void) {
  const view=root.ownerDocument.defaultView!;
  const canvas=root.querySelector<HTMLCanvasElement>('.fm-lottery canvas')!;
  const machine=root.querySelector<HTMLImageElement>('.fm-device img')!;
  const backdrop=root.querySelector<HTMLElement>('.fm-show')!;
  const aura=backdrop.querySelector('img')!;
  const box=canvas.getBoundingClientRect();
  const width=canvas.clientWidth,height=canvas.clientHeight;
  const quality=qualityScale();
  canvas.width=quality*width;canvas.height=quality*height;
  const c=canvas.getContext('2d');
  c?.scale(quality,quality);
  // Reserve the actual result layout while it is hidden. This also preloads
  // each reward, and the last animated frame lines up with the result grid.
  function local(image:HTMLImageElement) {
    const rect=image.getBoundingClientRect(),scale=width/box.width;
    return {x:(rect.x-box.x)*scale,y:(rect.y-box.y)*scale,width:rect.width*scale,height:rect.height*scale};
  }
  const machineBox=local(machine);
  const targets=Array.from(root.querySelectorAll<HTMLImageElement>('.fm-result .fm-prize img'),image=>{
    const {x,y,width,height}=local(image);
    return {image,x:x+width/2,y:y+height/2,size:width,rare:image.parentElement!.hasAttribute('data-rare')};
  });
  const skins=c?shells.map((_,i)=>paintShell(machine,i)):[];
  const count=draw.rewards.length;
  const stopSound=gameAudio.gacha(count);
  // Let the last ten-pull land and the glow decay after the shared audio cue.
  const start=view.performance.now(),end=gachaTiming.end+320;
  let frame=0;
  const update=(now:number)=>{
    const t=now-start;
    if(!c||t>=end) return done();
    const light=unit((end-t)/295);
    if(light<1) backdrop.style.opacity=String(light);
    c.clearRect(0,0,width,height);
    // Small drifting glints behind the prizes, away from the controls.
    for(let i=0;i<36;i++) {
      const phase=t*.004+i*1.9;
      c.globalAlpha=light*(.55+.45*Math.sin(phase));
      sparkle(c,452+i*89%505,91+(i*187+390-t*.044)%384,3+i%7,phase*.13,i%3?'#ffef96':'#fff');
    }
    c.globalAlpha=1;
    tumble(c,machineBox,skins,t);
    targets.forEach((target,i)=>{
      const id=target.rare?0:1+i%(skins.length-1);
      launch(c,skins[id]!,aura,machineBox,target,t,i,count===1);
    });
    frame=view.requestAnimationFrame(update);
  };
  frame=view.requestAnimationFrame(update);
  return ()=>{view.cancelAnimationFrame(frame);stopSound?.()};
}
