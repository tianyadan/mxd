import { mapleId } from '../assets/scripts/online/fashion';
import { isDefaultId } from '../assets/scripts/online/look';
import type { pronePose } from './prone';

type Ctx=CanvasRenderingContext2D;
type Sheet=CanvasImageSource | undefined;
type Box=[number,number,number,number];

// Shared by the atlas builder and the runtime. The hands stay attached to
// their sleeves and each shoe stays attached to its own shin.
export const cutouts:Record<'chest'|'hem'|'armL'|'armR'|'legL'|'legR',Box>={
  chest:[0,0,180,180],hem:[0,184,180,112],
  armL:[184,0,142,250],armR:[330,0,142,250],
  legL:[480,0,100,210],legR:[590,0,100,210],
};
export const articulated=(id:string)=>isDefaultId(id)||id===mapleId;

export function basicSlot(c:Ctx,slot:string,girl:boolean,upper:Sheet,lower:Sheet,boots:Sheet,letter:boolean) {
  const waist=girl?349:373;
  if(upper && slot==='top') {
    c.drawImage(upper,...cutouts.chest,-44,298-waist,88,108);
  } else if(lower && slot==='bottom') {
    c.drawImage(lower,...cutouts.hem,girl?-54:-45,382-waist,girl?108:90,girl?62:58);
  } else if(boots && (slot==='bootL'||slot==='bootR')) {
    const right=slot==='bootR';
    c.drawImage(boots,...(right?cutouts.legR:cutouts.legL),right?-14:-35,9,49,116);
  } else if(boots && (slot==='legL'||slot==='legR')) {
    // Ankles and socks are already part of the boot slots.
  } else if(upper && (slot==='armL'||slot==='armR'||slot==='greeting')) {
    const right=slot==='armR';
    c.rotate((right?1:-1)*(girl?.25:.17));
    if(right) c.drawImage(upper,...cutouts.armR,-19,-11,letter?43:52,125);
    else if(letter) c.drawImage(upper,...cutouts.armL,-24,-10,42,124);
    else if(girl) c.drawImage(upper,...cutouts.armL,-42,-34,60,86);
    else c.drawImage(upper,...cutouts.armL,-58,-30,78,86);
  } else if(!(upper && slot==='palm')) return false;
  return true;
}

// The near arm separates at the shoulder during a throw. The far palm
// remains planted. Deform each section about its actual point of contact.
export function basicProne(c:Ctx,sheet:CanvasImageSource,p:ReturnType<typeof pronePose>,release:number) {
  c.save();
  c.translate(40,248);
  c.scale(.47,.47);
  const knee=225+p.kneeX;
  c.save();
  c.translate(knee,209+p.kneeY);
  c.rotate(p.heel);
  c.drawImage(sheet,0,400,243,274,-225,-209,243,274);
  c.restore();
  c.save();
  c.translate(knee,0);
  c.transform(1-p.kneeX/310,-p.kneeY/310,0,1,0,p.kneeY);
  c.drawImage(sheet,222,555,211,119,-3,155,211,119);
  c.drawImage(sheet,269,400,164,155,44,0,164,155);
  c.restore();
  c.save();
  c.translate(421,244);
  c.transform(1,-p.shoulder/280,0,1,0,0);
  c.drawImage(sheet,421,400,459,274,0,-244,459,274);
  c.restore();
  c.save();
  c.translate(594,119-p.shoulder*.65);
  c.rotate(.008*p.hand-.006*p.raise);
  c.globalAlpha*=1-release;
  c.drawImage(sheet,188,258,252,136,-73,16,252,136);
  c.restore();
  c.restore();
}
