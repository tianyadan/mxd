import type { Look } from '../assets/scripts/online/look';
import { recoveryMs, windupMs } from '../assets/scripts/online/flight-clock';
import type { Pose } from './avatar-art';
import { paintMapleGesture } from './maple-lobby';

export const mapleLook = (look:Pick<Look,'top'|'bottom'|'shoes'|'dress'|'coat'>) =>
  look.top==='37' && look.bottom==='37' && look.shoes==='37' && !look.dress && !look.coat;

// The original animation includes all the visible parts baked into the frames.
export const useMaplePainting = (o:Look) => mapleLook(o) &&
  o.frontHair==='37' && o.backHair==='37' && o.faceType==='37' && o.hat==='37' &&
  !o.hideHat && o.hairColor==='01' && o.skin==='01' && (!o.glasses || o.hideGlasses) && !o.face && (!o.back || o.hideBack);

export const mapleKey = (pose:Pose,action?:string) =>
  'maple-'+(pose==='stand' && (!action || ['idle','blink','victory','maple-letter'].includes(action))?'lobby':pose);

// Isolate the offering pose below the chin. The letter, fingers and cuffs are
// drawn together, so no arm passes through the blazer when changing hairstyle.
export function drawLetter(c:CanvasRenderingContext2D,texture:CanvasImageSource) {
  c.save();
  c.beginPath();
  c.moveTo(96,328); c.lineTo(138,317); c.lineTo(186,317); c.lineTo(200,325);
  c.lineTo(202,343); c.lineTo(227,366); c.lineTo(231,546); c.lineTo(89,546);
  c.closePath(); c.clip();
  c.drawImage(texture,0,0,400,546);
  c.restore();
}

// Only sample the hand-painted poses; match the existing view clock at release.
export function mapleMotion(walk:number|undefined, castMs:number|undefined) {
  if (castMs!==undefined && castMs>=-windupMs && castMs<recoveryMs)
    return castMs < -110 ? 5 : castMs < 0 ? 6 : castMs < 64 ? 7 : 8;
  if (walk===undefined || !Number.isFinite(walk) || walk<=.08 || walk>=.92) return 0;
  return 1+Math.min(3,Math.floor((walk-.08)/.21));
}

// Cosmetic grip on the two painted anticipation poses only. Fade this offset
// back to the game's original handoff position before its existing t=0.
export function mapleHeldPoint(t:number, ball:{x:number;y:number}, scale:number) {
  if (t>=0) return ball;
  const frame=mapleMotion(undefined,t);
  if (frame!==5 && frame!==6) return ball;
  const [x,y]=frame===5?[-21,-64]:[58,-72]; // relative to the prone canvas ground anchor
  const a=Math.min(1,-t/45);
  const smooth=a*a*(3-2*a);
  return {x:ball.x+(x*scale-ball.x)*smooth,y:ball.y+(y*scale-ball.y)*smooth};
}
const size={stand:[400,546],face:[358,358],prone:[598,378]} as const;
interface Visual {
  x:number; y:number; height:number; width?:number; pose?:Pose; right?:boolean;
  walk?:number; cast?:{t?:number}; action?:string; time?:number;
}

export function paintMaple(c:CanvasRenderingContext2D,texture:CanvasImageSource|undefined,o:Visual) {
  if(!texture) return false;
  const pose=o.pose??'stand',[w,h]=size[pose];
  const scale=Math.min(o.height/h,(o.width??Infinity)/w);
  c.save();
  c.translate(o.x,o.y);
  c.scale(o.right===false?-scale:scale,scale);
  const mapped=(frame:number)=>c.drawImage(texture,frame%3*w,Math.floor(frame/3)*h,w,h,-w/2,-h,w,h);
  if(pose==='prone') {
    mapped(mapleMotion(o.walk,o.cast?.t));
  } else if(pose==='stand') {
    c.translate(-w/2,-h);
    if(!paintMapleGesture(c,texture,o.action,o.time)) c.drawImage(texture,0,0,w,h);
  } else {
    c.drawImage(texture,-w/2,-h,w,h);
  }
  c.restore();
  return true;
}
