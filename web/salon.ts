import { originalHead, paintStarHead } from './star-stage';
import { designs, sorbetId, starIds, summerIds } from '../assets/scripts/online/fashion';
import { defaultIds, isDefaultId, type Look } from '../assets/scripts/online/look';
import type { Pose } from './avatar-art';
import type { ImageLookup } from './wardrobe-art';

type Ctx = CanvasRenderingContext2D;
type Box = [number,number,number,number];

// Each layered cut has a full back layer, including the short cuts on the
// male rig. Use the same jaw-relative boxes with a mixed face or hairstyle.
export const layeredFace:Box=[-102,-249,244,252];
const baseHair={fringe:[-178,-310,392,360] as Box,rear:[-178,-310,392,360] as Box};

// The face turns slightly left. Keep the parting above the eyes, the ends
// outside the lashes and the pigtails inside the 400px standing frame.
export const curls:Record<string,{fringe:Box; rear:Box; prone:Box; face:Box; portraitScale:number}>={
  '02': {fringe:[-161,-281,344,298], rear:[-173,-263,358,437],
    prone:[-140,-258,364,284], face:[-159,-263,324,437], portraitScale:1},
  '04': {fringe:[-161,-278,322,288], rear:[-173,-269,354,309],
    prone:[-167,-265,352,276], face:[-159,-269,324,309], portraitScale:1.04},
  '06': {fringe:[-166,-281,322,286], rear:[-105,-314,301,478],
    prone:[-116,-270,414,306], face:[-105,-305,293,467], portraitScale:.96},
};
export const layeredHair:Record<string,{fringe:Box; rear:Box}>={
  ...curls,
  [defaultIds.male]:baseHair, [defaultIds.female]:baseHair, '37':baseHair,
  [starIds.prince]: {fringe:[-183,-308,338,235], rear:[-146,-275,294,249]},
  [starIds.singer]: {fringe:[-168,-296,334,351], rear:[-154,-329,349,304]},
  [summerIds.berry]: {fringe:[-165,-292,350,260], rear:[-141,-268,313,244]},
  [summerIds.spring]: {fringe:[-153,-296,338,265], rear:[-140,-270,307,244]},
  [summerIds.dragon]: {fringe:[-163,-272,335,264], rear:[-182,-294,387,281]},
  [summerIds.kitty]: {fringe:[-159,-309,332,322], rear:[-188,-269,404,462]},
};

export function rearBox(id:string,pose:Pose):Box|undefined {
  if(id===summerIds.kitty && pose!=='stand') return [-184,-269,389,pose==='prone'?303:360];
  const curl=curls[id];
  if (curl && pose!=='stand') return curl[pose];
  return layeredHair[id]?.rear;
}

// Coordinates use the chin as the origin. Keep the hair pivot in head
// space so the braid swings at its tie instead of orbiting the neck.
export function salonLayers(o:Look) {
  const id=o.frontHair;
  if((!isDefaultId(id) && !designs[id]?.salon) || o.backHair!==id || o.faceType!==id) return;
  const images={
    face:'portraits-'+id+'-'+o.skin, blink:'portraits-blink-'+id+'-'+o.skin,
    smile:'portraits-aim-'+id+'-'+o.skin,
    fringe:'bangs-'+id+'-'+o.hairColor, tail:'rear-'+id+'-'+o.hairColor,
  };
  return { id, images, original:originalHead(o) };
}

type Style=NonNullable<ReturnType<typeof salonLayers>>;
export function salonScale(style:Style,pose:Pose) {
  if(layeredHair[style.id]) {
    if(pose!=='face') return 1;
    return style.id===summerIds.dragon || style.id===summerIds.kitty ? .84 : .94;
  }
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
  const layersBox=layeredHair[style.id];
  if(layersBox && slot.startsWith('curl')) return true;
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
    if(style.original) {
      const head=image(style.original);
      if(head) paintStarHead(c,head,style.id,slot!=='portrait');
      return true;
    }
    const face=image(slot==='portrait'?layers.face:attachment==='happy'?layers.smile:layers.blink);
    const fringe=image(layers.fringe);
    const skinBox:Box=layersBox ? layeredFace : braid ? [-147,-443,415,454] : [-146,-395,364,405];
    const hairBox:Box=layersBox?.fringe ?? (braid ? [-244,-521,604,617] : [-217,-470,490,518]);
    if(face) c.drawImage(face,...skinBox);
    if(fringe) c.drawImage(fringe,...hairBox);
  } else if(slot!=='curlL') return false;
  return true;
}
