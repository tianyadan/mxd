import type { Look } from '../assets/scripts/online/look';
import type { AvatarOptions, AvatarExpression } from './avatar';

export const medicModelKey='medic-v2';
export function usesMedicModel(o:Look) {
  return o.hat==='08' && o.top==='08' && o.bottom==='08' && o.shoes==='08' &&
    o.frontHair==='01' && o.backHair==='01' && o.hairColor==='04' &&
    o.faceType==='02' && o.skin==='01' && !o.hideHat &&
    !o.dress && !o.coat && !o.back && !o.glasses && !o.face;
}

// Each region has its own source bounds, rest position and pivot. All seven
// painted parts share the same reference coordinate system, not the starter rig.
const layers={
  head:[3,3,296,280,79,32,200,296],
  torso:[315,3,86,76,154,296,202,365],
  coat:[315,113,55,97,113,331,164,312],
  arm:[388,113,27,57,223,310,230,313],
  legNear:[315,260,35,91,167,372,192,370],
  legFar:[380,260,24,95,201,372,210,369],
  charm:[452,113,34,42,223,367,224,363],
} as const;
type Part=keyof typeof layers;
type Motion=AvatarOptions & {action?:AvatarExpression};
const unit=(v=0)=>Math.min(Math.max(v,0),1);
export function paintMedicModel(c:CanvasRenderingContext2D,image:CanvasImageSource,opts:Motion) {
  const pose=opts.pose??'stand', time=opts.time??0;
  const step=opts.walk===undefined?0:Math.sin(opts.walk*2*Math.PI);
  const charge=unit(opts.charge), fire=unit(opts.fire), hurt=unit(opts.hurt);
  const wave=opts.action==='wave' ? Math.sin(Math.PI*Math.min(1,(time%1600)/1000)) : 0;
  const size=pose==='face'?324:pose==='prone'?450:455;
  const k=Math.min(opts.height/size,(opts.width??Infinity)/(pose==='prone'?540:316));
  const draw=(part:Part,turn=0,dx=0,dy=0)=>{
    const [u,v,w,h,x,y,px,py]=layers[part];
    c.save(); c.translate(px+dx,py+dy); c.rotate(turn);
    c.drawImage(image,u,v,w,h,x-px,y-py,w,h);c.restore();
  };
  c.save();
  c.translate(opts.x,opts.y);
  c.scale(opts.right===false?-k:k,k);
  if(pose==='face') {c.translate(-227,-311);draw('head');c.restore();return;}
  if(pose==='prone') {
    c.translate(-26,-102);c.rotate(1.24+.06*charge);
    c.translate(-202,-365);
    draw('legFar',.21);draw('legNear',-.08);
    draw('coat',.13);draw('torso');draw('charm',-.23);
    draw('arm',-.16-charge*.12);draw('head',-1.03-.08*unit(opts.aim));
    c.restore();return;
  }
  c.translate(-215,-467);
  if(!step && !charge && !wave && !fire && !hurt) {
    c.drawImage(image,3,452,296,438,78,31-.7*Math.sin(time/430),296,438);
    c.restore();return;
  }
  draw('legFar',-.085*step);draw('legNear',.085*step);
  c.save();
  c.translate(201,362-2*Math.abs(step));
  c.rotate(.035*charge-.07*fire-.06*hurt);
  c.translate(-201,-362);
  draw('coat',-.021*step); draw('torso'); draw('charm',.12*step-.07*charge);
  draw('arm',-.14*charge-.35*wave); draw('head',-.033*charge+.025*fire,0,-.6*Math.sin(time/430));
  c.restore();c.restore();
}
