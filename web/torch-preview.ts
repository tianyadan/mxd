import { comboAngles, shotPattern, type Bullet, type ShotSkill } from '../assets/scripts/online/arena';
import { BattleArt } from './battle-art';
import { FrameGate, qualityScale } from './preferences';
import { impactMs, projectileStyle } from './projectile';
import { canvasImage } from './scene-load';

const width=462, height=236, flight=1380, distance=640;

// The book has no actors or damage. Compress a full throw into the page by
// tracking the centre branch, then pulling back to frame all three blooms.
export function previewTorch(canvas:HTMLCanvasElement, form:number, skill:ShotSkill, effect?:string) {
  const c=canvas.getContext('2d');
  if(!c) return;
  const scale=qualityScale();
  canvas.width=Math.round(width*scale);
  canvas.height=Math.round(height*scale);
  c.scale(scale,scale);
  const actor={weapon:'11',form,effect};
  const angles=comboAngles(actor.weapon,45,shotPattern(actor.weapon,skill));
  const split=angles.length>1;
  const fx=projectileStyle(actor,split);
  const flying=Math.min(1.32,26/fx.radius);
  const launch=Math.min(flying,20/fx.radius);
  const landing=Math.min(flying,(split?69:83)/fx.bloom);
  const bullets:Bullet[]=angles.map(angle=>{
    const spread=Math.sign(45-angle);
    const path=Array.from({length:81},(_,i)=>{
      const t=i/80;
      return {
        x:t*(distance+spread*1.48*fx.bloom),
        y:height/2+12*(1-t)-(33-spread*20)*4*t*(1-t),
      };
    });
    return {angle,delay:0,hit:'',damage:0,path};
  });

  const images=new Map<string,HTMLImageElement>();
  const image=(key:string)=>{
    if(!images.has(key)) images.set(key,canvasImage(key));
    return images.get(key)!;
  };
  image(fx.image);
  if(fx.motif==='torch') image('vfx/torch-embers');
  const art=new BattleArt(c,image);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gate=new FrameGate();
  const start=performance.now();
  let frame=0;
  const draw=(now:number)=>{
    if(!canvas.isConnected) return;
    if(!reduced) {
      frame=requestAnimationFrame(draw);
      if(!gate.due(now)) return;
    }
    const ms=reduced?flight+310:(now-start)%(flight+impactMs);
    const t=Math.min(1,ms/flight);
    const zoom=flying+(landing-flying)*t*t+(launch-flying)*Math.max(0,1-3*t);
    c.clearRect(0,0,width,height);
    c.save();
    c.translate(78+(width/2-78)*Math.sin(t*Math.PI/2),height/2);
    c.scale(zoom,zoom);
    c.translate(-distance*t,-height/2);
    art.volley(actor,bullets,ms,flight,reduced,skill);
    c.restore();
  };
  draw(start);
  if(reduced) for(const sprite of images.values()) {
    if(!sprite.complete) sprite.addEventListener('load',redraw,{once:true});
  }
  function redraw(){draw(start);}
  return ()=>{
    cancelAnimationFrame(frame);
    for(const sprite of images.values()) sprite.removeEventListener('load',redraw);
  };
}
