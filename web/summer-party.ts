import { FrameGate, qualityScale } from './preferences';
import { canvasImage } from './scene-load';

import {drawFriends} from './friends-render';
export {drawFriends,gesture,type Friend} from './friends-render';

export async function startFriends(canvas:HTMLCanvasElement){
  const sheet=canvasImage('summer-friends');
  await sheet.decode();
  if(!canvas.isConnected)return;
  const c=canvas.getContext('2d')!;
  const density=Math.min(1.5,qualityScale(),devicePixelRatio || 1);
  canvas.width=Math.round(800*density);
  canvas.height=Math.round(560*density);
  c.scale(canvas.width/800,canvas.height/560);
  c.imageSmoothingQuality='high';
  const gate=new FrameGate();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start=performance.now();
  const step=(now:number)=>{
    if(!canvas.isConnected)return;
    if(!reduced)requestAnimationFrame(step);
    if(gate.due(now,30))drawFriends(c,sheet,now-start);
  };
  step(start);
}
