import type { Look } from '../assets/scripts/online/look';
import type { AvatarOptions, AvatarExpression } from './avatar';
import layout from './medic-layout.json';
import { medicProneMotion } from './medic-prone-motion';

export const medicModelKey='medic-modular';
export function usesMedicModel(o:Look) {
  return o.hat==='08' && o.top==='08' && o.bottom==='08' && o.shoes==='08' &&
    o.frontHair==='01' && o.backHair==='01' && o.hairColor==='04' &&
    o.faceType==='02' && o.skin==='01' && !o.dress && !o.coat && !o.back && !o.glasses && !o.face;
}
export type MedicParts={
  hat?:boolean; glasses?:boolean; coat?:boolean; shirt?:boolean;
  hairBack?:boolean; hairFront?:boolean; fringe?:'reference'|'alternate';
  brows?:boolean; eyes?:boolean; mouth?:boolean;
  expression?:'neutral'|'blink'|'smile';
};
type Part=keyof typeof layout;
export function medicDrawList(s:MedicParts={}):Part[] {
  const order:Part[]=[];
  if(s.hairBack!==false)order.push('hairBack');
  order.push('shoeL','shoeR','pantsL','pantsR','inner');
  if(s.shirt!==false)order.push('shirt','sleeveL','sleeveR');
  order.push('handL','handR','charm');
  if(s.coat!==false)order.push('coat');
  order.push('head');
  if(s.brows!==false)order.push('brows');
  if(s.eyes!==false)order.push(s.expression==='blink'?'eyesClosed':'eyesOpen');
  if(s.mouth!==false)order.push(s.expression==='smile'?'mouthSmile':'mouth');
  if(s.hairFront!==false)order.push(s.fringe==='alternate'?'fringeAlt':'hairFront');
  if(s.glasses!==false)order.push('glasses');
  if(s.hat!==false)order.push('hat');
  return order;
}
type Motion=AvatarOptions & { action?:AvatarExpression };
const unit=(v=0)=>Math.min(1,Math.max(0,v));
const headParts=new Set<Part>(['hairBack','head','brows','eyesOpen','eyesClosed','mouth','mouthSmile','hairFront','fringeAlt','glasses','hat']);
const leftLeg=new Set<Part>(['pantsL','shoeL']),rightLeg=new Set<Part>(['pantsR','shoeR']);
const joints={
  head:[202,295],leftLeg:[191,371],rightLeg:[211,369],
  leftArm:[179,311],rightArm:[228,313],coat:[179,308],charm:[223,362],torso:[203,367],
} as const;
const proneHeadParts:Partial<Record<Part,Part>>={
  hairBack:'proneHairBack',head:'proneHead',brows:'proneBrows',
  eyesOpen:'proneEyesOpen',eyesClosed:'proneEyesClosed',
  mouth:'proneMouth',mouthSmile:'proneMouthSmile',
  hairFront:'proneHairFront',fringeAlt:'proneHairFront',
  glasses:'proneGlasses',hat:'proneHat',
};

// Cosmetics switch textures rather than rerendering the whole portrait.
// The dedicated pivots are still used for the standing, face and combat views.
export function paintMedicModel(c:CanvasRenderingContext2D,image:CanvasImageSource,opts:Motion) {
  const t=opts.time??0,p=opts.pose??'stand',charge=unit(opts.charge),fire=unit(opts.fire),hurt=unit(opts.hurt);
  const step=opts.walk===undefined?0:Math.sin(opts.walk*2*Math.PI);
  const wave=opts.action==='wave'?Math.sin(Math.PI*Math.min(1,(t%1600)/1000)):0;
  const expression=opts.action==='blink'?'blink':opts.action==='victory'?'smile':'neutral';
  const order=medicDrawList({expression,...opts.medicParts});
  const scale=Math.min(opts.height/(p==='face'?325:p==='prone'?378:455),(opts.width??Infinity)/(p==='prone'?598:315));
  const draw=(part:Part,pivot:readonly [number,number],rot=0,bob=0)=>{
    const [u,v,w,h,x,y]=layout[part] as [number,number,number,number,number,number];
    const [px,py]=pivot;
    c.save(); c.translate(px,py+bob); c.rotate(rot);
    c.drawImage(image,u,v,w,h,x-px,y-py,w,h);
    c.restore();
  };
  c.save();c.translate(opts.x,opts.y);c.scale(opts.right===false?-scale:scale,scale);
  if(p==='face') {
    c.translate(-224,-309);
    for(const part of order) if(headParts.has(part))draw(part,joints.head);
    c.restore();return;
  }
  if(p==='prone') {
    // Pose-specific art pins the elbows and belly to a common ground plane.
    // The head uses a three-quarter view towards the character’s forward side,
    // independent of the aim angle. The outer transform mirrors both together.
    c.translate(-299,-378);
    const posed=(part:Part)=>{
      const [u,v,w,h,x,y,dw,dh]=layout[part] as [number,number,number,number,number,number,number,number];
      c.drawImage(image,u,v,w,h,x,y,dw,dh);
    };
    const motion=medicProneMotion(opts);
    const rotatePart=(part:Part,x:number,y:number,j:{x:number;y:number;angle:number},reach=1)=>{
      c.save();
      c.translate(x+j.x,y+j.y);
      c.rotate(j.angle);
      if(reach!==1)c.scale(reach,1);
      c.translate(-x,-y);
      posed(part);
      c.restore();
    };
    if(motion){
      // The legs share a hip but push off on opposite beats. The far arm
      // braces the chest while the near arm reaches and releases.
      rotatePart('proneFarLeg',145,306,motion.farLeg);
      rotatePart('proneNearLeg',148,307,motion.nearLeg);
      rotatePart('proneHip',223,317,motion.hip);
      rotatePart('proneFarArm',385,317,motion.farArm);
      rotatePart('proneTorso',320,322,motion.torso);
      if(opts.medicParts?.coat!==false) rotatePart('proneCoat',272,324,motion.coat);
      rotatePart(motion.release?'proneReleaseArm':'proneNearArm',337,328,motion.nearArm,motion.release?1.14:1);
    }else{
      posed('proneLegs');
      posed('proneTorso');
      if(opts.medicParts?.coat!==false) posed('proneCoat');
      posed('proneForearms');
    }
    // Sample the overlapping face cutouts without filtering their transparent
    // seams. Otherwise low-alpha edges leave dark borders across the cheeks.
    c.save();
    if(motion) c.translate(motion.head.x,motion.head.y);
    c.imageSmoothingEnabled=false;
    for(const part of order) {
      const front=proneHeadParts[part];
      if(front) posed(front);
    }
    c.restore();
    c.restore();return;
  }
  c.translate(-215,-467);
  for(const part of order){
    if(headParts.has(part))draw(part,joints.head,-.025*charge+.03*fire+.015*step);
    else if(leftLeg.has(part))draw(part,joints.leftLeg,.085*step);
    else if(rightLeg.has(part))draw(part,joints.rightLeg,-.085*step);
    else if(part==='sleeveL'||part==='handL')draw(part,joints.leftArm,-.11*charge+.10*wave);
    else if(part==='sleeveR'||part==='handR')draw(part,joints.rightArm,-.13*charge-.34*wave);
    else if(part==='coat')draw(part,joints.coat,-.04*step-.028*wave);
    else if(part==='charm')draw(part,joints.charm,.11*step-.07*charge);
    else draw(part,joints.torso,0,-.8*Math.abs(step)-1.2*hurt);
  }
  c.restore();
}
