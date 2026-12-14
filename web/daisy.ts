import type { Pose } from './avatar-art';
import type { ImageLookup } from './wardrobe-art';
import { daisyId } from '../assets/scripts/online/fashion';
import type { Look } from '../assets/scripts/online/look';

export function daisyLayers(o:Look) {
  if (o.frontHair!==daisyId || o.backHair!==daisyId || o.faceType!==daisyId) return;
  return {
    face:'portraits-'+daisyId+'-'+o.skin, blink:'portraits-blink-'+daisyId+'-'+o.skin,
    smile:'portraits-aim-'+daisyId+'-'+o.skin,
    fringe:'bangs-'+daisyId+'-'+o.hairColor, tail:'rear-'+daisyId+'-'+o.hairColor,
  };
}

type Ctx=CanvasRenderingContext2D;
type Style=NonNullable<ReturnType<typeof daisyLayers>>;

// The original head has a level fringe. Undo the female base rig's setup
// angle while keeping the animated tilt. The face origin is the chin.
export const daisyScale=(pose:Pose)=>pose==='stand' ? .69 : pose==='prone' ? .51 : .485;
export function daisyHead(c:Ctx,pose:Pose) {
  c.rotate(-Math.PI/18);
  const k=daisyScale(pose);
  c.scale(k,k);
}
export function drawDaisyLayer(c:Ctx,layers:Style,pose:Pose,slot:string,attachment:string,image:ImageLookup) {
  if(slot==='curlR') {
    const tail=image(layers.tail);
    const scale=daisyScale(pose);
    c.scale(scale,scale);
    if(tail) c.drawImage(tail,-126,-153,378,624);
  } else if(slot==='portrait'||slot==='lids') {
    daisyHead(c,pose);
    const face=image(slot==='portrait'?layers.face:attachment==='happy'?layers.smile:layers.blink);
    const fringe=image(layers.fringe);
    if(face) c.drawImage(face,-146,-395,364,405);
    if(fringe) c.drawImage(fringe,-217,-470,490,518);
  } else if(slot!=='curlL') return false;
  return true;
}

// The extra row of the school uniform sheet has the satchel, legs and
// near shoe. The hand with the book and the folded sleeve stay on arm bones.
export function uniformSlot(c:Ctx,slot:string,shirt:CanvasImageSource|undefined,
  skirt:CanvasImageSource|undefined,shoes:CanvasImageSource|undefined) {
  if(shirt && slot==='top') {
    c.drawImage(shirt,4,4,310,163,-58,-42,116,skirt?68:54);
    // Keep both ends of the leather strap on the shoulder when the arm rises.
    c.beginPath();
    c.moveTo(34,46);c.lineTo(25,-22);c.quadraticCurveTo(29,-37,37,-20);c.lineTo(59,42);
    c.strokeStyle='#201c20';c.lineWidth=9;c.stroke();
    c.strokeStyle='#383136';c.lineWidth=5;c.stroke();
    c.drawImage(shirt,4,788,155,114,20,32,59,60);
  } else if(skirt && slot==='bottom') {
    c.drawImage(skirt,4,164,310,200,-58,shirt?23:-1,116,shirt?63:87);
  } else if(shirt && slot==='armL') {
    c.rotate(-13*Math.PI/180);
    c.drawImage(shirt,322,4,120,264,-78,-2,88,120);
  } else if(shirt && slot==='armR') {
    c.rotate(12*Math.PI/180);
    c.drawImage(shirt,450,4,120,264,-19,-22,49,69);
  } else if(shirt && slot==='greeting') {
    c.rotate(.34);
    c.drawImage(shirt,580,217,228,228,-7,-97,83,113);
  } else if(shirt && slot==='palm') {
    // The alternate sleeve includes the open palm.
  } else if (shoes && slot==='legL') {
    c.drawImage(shoes,168,690,130,213,-35,8,50,85);
  } else if(shoes && slot==='legR') {
    c.drawImage(shoes,302,690,114,213,-12,7,37,86);
  } else if(shoes && slot==='bootL') {
    c.drawImage(shoes,419,690,121,136,-38,85,32,36);
  } else if(shoes && slot==='bootR') {
    c.drawImage(shoes,581,4,164,200,-20,85,32,35);
  } else return false;
  return true;
}
