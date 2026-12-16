import { comboAngles, shotPattern, type Bullet, type ShotSkill } from '../assets/scripts/online/arena';
import { BattleArt } from './battle-art';
import { FrameGate, qualityScale } from './preferences';
import { impactMs, projectileStyle } from './projectile';
import { drawBlessing, drawHealNumber } from './healing';
import { canvasImage } from './scene-load';

const width=462, height=236, flight=1380, distance=640;

// The book has no actors or damage. Compress a full throw into the page by
// tracking the centre branch, then pulling back to frame all three blooms.
type Preview = { weapon:string; form:number; mode:'basic'|'ultimate'|'fork'; effect?:string } | { heal:number };
export function previewWeapon(canvas:HTMLCanvasElement, entry:Preview) {
  const c=canvas.getContext('2d');
  if(!c) return;
  const scale=qualityScale();
  canvas.width=Math.round(width*scale);
  canvas.height=Math.round(height*scale);
  c.scale(scale,scale);
  const images=new Map<string,HTMLImageElement>();
  const image=(key:string)=>{
    if(!images.has(key)) images.set(key,canvasImage(key));
    return images.get(key)!;
  };
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let paint:(ms:number)=>void;
  if('heal' in entry) {
    const angel=image('offhand/03');
    paint=ms=>{
      const phase=reduced ? .48 : ms/(flight+impactMs);
      c.translate(width/2,height-30);
      c.scale(1.48,1.48);
      drawBlessing(c,angel,0,0,0,phase,reduced);
      drawHealNumber(c,'+'+entry.heal,0,-31,phase,reduced);
    };
  } else {
    const {weapon,form,mode,effect}=entry;
    const actor={weapon,form,effect};
    const skill:ShotSkill=mode==='ultimate'?'ultimate':'basic';
    const combo=mode==='fork'?{fork:true,boost:0,extra:0 as const}:undefined;
    const angles=comboAngles(actor.weapon,45,shotPattern(actor.weapon,skill,combo));
    const split=angles.length>1;
    const fx=projectileStyle(actor,split);
    // Give the wider painted brushes a clear silhouette on the guide page.
    const brushes=fx.motif==='comet';
    const flying=Math.min(1.32,26/fx.radius);
    const launch=Math.min(flying,20/fx.radius);
    const landing=Math.min(flying,(split?69:83)/fx.bloom);
    const bullets:Bullet[]=angles.map(angle=>{
      const spread=Math.sign(45-angle);
      const path=Array.from({length:81},(_,i)=>{
        const t=i/80;
        return {
          x:t*(distance+spread*(brushes?1.8:1.48)*fx.bloom),
          y:height/2+12*(1-t)-(33-spread*(brushes?39:20))*4*t*(1-t),
        };
      });
      return {angle,delay:0,hit:'',damage:0,path};
    });

    image(fx.image);
    if(fx.motif==='torch') image('vfx/torch-embers');
    const art=new BattleArt(c,image);
    paint=ms=>{
      const t=Math.min(1,ms/flight);
      const zoom=flying+(landing-flying)*t*t+(launch-flying)*Math.max(0,1-3*t);
      c.translate(78+(width/2-78)*Math.sin(t*Math.PI/2),height/2);
      c.scale(zoom,zoom);
      c.translate(-distance*t,-height/2);
      art.volley(actor,bullets,ms,flight,reduced,skill);
    };
  }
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
    c.clearRect(0,0,width,height);
    c.save();
    paint(ms);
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
