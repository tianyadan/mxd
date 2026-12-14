import { designs, sorbetId } from '../assets/scripts/online/fashion';
import type { Look } from '../assets/scripts/online/look';
import type { Pose } from './avatar-art';
import type { ImageLookup } from './wardrobe-art';

type Ctx = CanvasRenderingContext2D;
type Box = [number,number,number,number];

// Coordinates use the chin as the origin. Keep the hair pivot in head
// space so the braid swings at its tie instead of orbiting the neck.
export function salonLayers(o:Look) {
  const id=o.frontHair;
  if(!designs[id]?.salon || o.backHair!==id || o.faceType!==id) return;
  const images={
    face:'portraits-'+id+'-'+o.skin, blink:'portraits-blink-'+id+'-'+o.skin,
    smile:'portraits-aim-'+id+'-'+o.skin,
    fringe:'bangs-'+id+'-'+o.hairColor, tail:'rear-'+id+'-'+o.hairColor,
  };
  return { id, images };
}

type Style=NonNullable<ReturnType<typeof salonLayers>>;
export function salonScale(style:Style,pose:Pose) {
  if(style.id===sorbetId) return pose==='stand' ? .615 : pose==='prone' ? .475 : .49;
  return pose==='stand' ? .69 : pose==='prone' ? .51 : .485;
}

export function salonHead(c:Ctx,style:Style,pose:Pose) {
  c.rotate(-Math.PI/18);
  const k=salonScale(style,pose);
  c.scale(k,k);
}

export function drawSalonLayer(c:Ctx,style:Style,pose:Pose,slot:string,attachment:string,image:ImageLookup) {
  const layers=style.images;
  const braid=style.id===sorbetId;
  if(slot==='curlR') {
    const tail=image(layers.tail);
    const k=salonScale(style,pose);
    c.scale(k,k);
    // In the side view the braid rests behind the shoulder. Leave
    // enough room below the chin for both the portrait and the prone pose.
    const height=pose==='stand' ? 663 : pose==='face' ? 586 : 553;
    const bounds:Box=braid ? [-403,-421,574,height] : [-126,-153,378,624];
    if(tail) c.drawImage(tail,...bounds);
  } else if(slot==='portrait'||slot==='lids') {
    salonHead(c,style,pose);
    const face=image(slot==='portrait'?layers.face:attachment==='happy'?layers.smile:layers.blink);
    const fringe=image(layers.fringe);
    const skinBox:Box=braid ? [-147,-443,415,454] : [-146,-395,364,405];
    const hairBox:Box=braid ? [-244,-521,604,617] : [-217,-470,490,518];
    if(face) c.drawImage(face,...skinBox);
    if(fringe) c.drawImage(fringe,...hairBox);
  } else if(slot!=='curlL') return false;
  return true;
}
