import { StarterRig } from '../../web/starter-2d';
import type { AvatarExpression } from '../../web/avatar';

const figures=Array.from(document.querySelectorAll('article'));
const choices=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-action]'));
const pause=document.querySelector<HTMLButtonElement>('#pause')!;
const frame=document.querySelector('main')!;
const payload=JSON.parse(document.getElementById('art')!.textContent!);
const players=figures.map((el,i)=>{
  const rig=new StarterRig(payload[i]);
  const image=new Image();
  image.src=payload[i].image;
  const c=el.querySelector('canvas')!.getContext('2d')!;
  c.imageSmoothingQuality='high';
  return {rig,image,c};
});
type Action=AvatarExpression|'prone'|'layers'|'face';
let action:Action='idle', frozen=matchMedia('(prefers-reduced-motion: reduce)').matches;
let elapsed=0, last=0, queued=false;

function render() {
  const pose=action==='prone'||action==='face'?action:'stand';
  const [w,h]=pose==='prone'?[598,378]:pose==='face'?[358,358]:[400,546];
  const motion:AvatarExpression=action==='layers'||action==='prone'||action==='face'?'idle':action;
  const time=motion==='wave'?4800+elapsed%2200:elapsed;
  for (const {rig,image,c} of players) {
    const {width,height}=c.canvas;
    c.clearRect(0,0,width,height);
    if (action==='layers') {
      const factor=Math.min((width-30)/image.width,(height-20)/image.height);
      const a=image.width*factor,b=image.height*factor;
      c.drawImage(image,(width-a)/2,(height-b)/2,a,b);
      continue;
    }
    if (pose==='stand') {
      // Keep the shadow anchored to the soles even when the canvas is letterboxed.
      c.save();
      c.translate(width/2,height*.982);
      c.scale(width*.2,height*.018);
      const shadow=c.createRadialGradient(0,0,0,0,0,1);
      shadow.addColorStop(0,'#7d3d1e70');
      shadow.addColorStop(1,'#7d3d1e00');
      c.fillStyle=shadow;
      c.fillRect(-1,-1,2,2);
      c.restore();
    }
    const k=Math.min(width/w,height/h);
    c.save();
    c.translate((width-w*k)/2,(height-h*k)*.5);
    c.scale(k,k);
    if (pose==='face') {
      c.beginPath();
      c.arc(w/2,h/2,w*.493,0,Math.PI*2);
      c.clip();
    }
    const pulse=Math.sin(elapsed/600)**2;
    rig.draw(c,image,pose,{
      x:w/2,y:h,height:h,action:motion,time,
      charge:action==='charge'?pulse:0,
      hurt:action==='hurt'?Math.max(0,1-elapsed%1750/920):0,
      fire:action==='prone'?Math.max(0,1-((elapsed+1000)%2600)/320):0,
    });
    c.restore();
  }
}
function tick(now:number) {
  queued=false;
  if (frozen || document.hidden || action==='layers') return;
  if (now-last>31) {
    elapsed+=Math.min(100,now-last);
    last=now;
    render();
  }
  next();
}
function next() {
  if (!queued && !frozen && !document.hidden && action!=='layers') {
    queued=true;
    requestAnimationFrame(tick);
  }
}
function start() {
  last=performance.now();
  frame.dataset.mode=action;
  pause.disabled=action==='layers';
  pause.textContent=frozen?'▷ 播放':'Ⅱ 暂停';
  for(const el of choices) el.setAttribute('aria-pressed',String(el.dataset.action===action));
  render();
  next();
}
Promise.all(players.map(({image})=>image.decode())).then(()=>{
  choices.forEach(el=>el.onclick=()=>{
    action=el.dataset.action as Action;
    elapsed=frozen ? ({blink:555,wave:723,hurt:247,charge:950} as Partial<Record<Action,number>>)[action]??0 : 0;
    start();
  });
  pause.onclick=()=>{frozen=!frozen;start();};
  document.querySelectorAll<HTMLButtonElement>('[data-select]').forEach(el=>el.onclick=()=>{
    frame.dataset.selected=el.dataset.select!;
  });
  document.addEventListener('visibilitychange',start);
  start();
  frame.setAttribute('aria-busy','false');
});
