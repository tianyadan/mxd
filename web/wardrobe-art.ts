import { daisyId, sorbetId, summerIds, isSummerSet, isStarSet, starIds } from '../assets/scripts/online/fashion';
import { articulated, basicSlot } from './basic-art';
import { stageCostume } from './star-stage';
import { uniformSlot } from './daisy';
import { salonLayers, drawSalonLayer } from './salon';
import { sorbetSlot } from './sorbet';
import { genderForPart, type Look } from '../assets/scripts/online/look';
import type { Pose } from './avatar-art';
import { starterFit, type StarterFit } from './starter-fit';

// Atlas regions for the illustrated costumes. The seam at 165 is shared
// across all bodices, including the layered dresses. See art-source/wardrobe.
export const regions = {
  body:[4,4,310,360], top:[4,4,310,163], bottom:[4,164,310,200],
  left:[322,4,120,264], right:[450,4,120,264], hat:[4,374,338,310],
  boot:[581,4,164,200], wave:[580,217,228,228], prone:[352,458,512,226],
} as const;
type Area = keyof typeof regions;
type Ctx = CanvasRenderingContext2D;
export type ImageLookup = (key:string) => HTMLImageElement | HTMLCanvasElement | undefined;
export type Fitting = StarterFit & {
  salon?:ReturnType<typeof salonLayers>;
  stage?:string;
  blouse:string; skirt:string; footwear:string; portrait:string;
};
export const textile = (id:string) => 'silk-'+id;
const portraitKey = (style:string,dye:string) => 'salon-'+style+'-'+dye;

// A set and the same items equipped singly must look alike. Use the visible
// slot ids, never a saved preset id, to choose the replacements on the rig.
export function fitting(o:Look,pose:Pose):Fitting | undefined {
  const suit=genderForPart('frontHair',o.frontHair);
  if (!suit) return;
  const girl=suit==='female';
  const basic=girl?'00':'01';
  const top=o.dress||o.top, bottom=o.dress||o.bottom;
  const wardrobe=(id:string)=>id!==basic || (id==='01' && o.coat==='01') ? id : '';
  const blouse=wardrobe(top), skirt=wardrobe(bottom), footwear=o.shoes===basic?'':o.shoes;
  const root=starterFit(o,pose);
  const natural=o.faceType===(girl?'01':'02');
  const regularHair=o.frontHair===o.backHair;
  const paired=girl && ['00','02'].includes(o.frontHair) && ['00','02'].includes(o.backHair);
  const faceFits=+o.frontHair<=2 ? natural : o.faceType===o.frontHair && o.hairColor===o.frontHair;
  const styled=o.skin==='01' && (regularHair||paired) && faceFits;
  const original=!!root?.head;
  const salon=salonLayers(o);
  const portrait=salon ? salon.images.face : styled && !original ? portraitKey(o.frontHair==='00'?'02':o.frontHair,o.hairColor) : '';
  const head=original || !!portrait;
  if (!head && pose==='face') return;
  const body=pose!=='face';
  const mixed=pose==='prone' && (blouse||skirt||footwear);
  if(mixed) return {suit,head,salon,key:'starter-2d-'+suit,top:true,bottom:true,shoes:true,
    blouse:top,skirt:bottom,footwear:o.shoes,portrait};
  return {suit,head,salon,stage:pose==='stand' ? stageCostume(o) : undefined,key:'starter-2d-'+suit,top:body,bottom:body,shoes:body,
    blouse:body?blouse:'',skirt:body?skirt:'',footwear:body?footwear:'',portrait};
}

export function additionalTextures(fit:Fitting,pose:Pose):string[] {
  const keys=fit.salon?.original ? [fit.salon.original] : fit.salon ? Object.values(fit.salon.images) : [fit.portrait];
  if (pose!=='face') {
    for(const id of [fit.blouse,fit.skirt,fit.footwear]) if(id) keys.push(textile(id));
  }
  if (pose==='stand' && fit.stage) keys.push(fit.stage);
  return keys.filter(Boolean);
}

// x offset, top edge, width and height, in the levelled head's space.
// A small mask clips to one temple, while a hood has to clear both ears.
const millinery:Record<string,[number,number,number,number]>={
  '37':[98,-158,41,34],
  '01':[5,-316,251,143], '02':[-8,-350,334,181], '03':[0,-309,270,198],
  '04':[13,-290,165,121], '05':[0,-293,330,228], '06':[1,-323,226,148],
  '07':[-5,-313,269,142], '08':[94,-272,121,123], '09':[-8,-336,356,187],
  '10':[11,-352,212,171], '11':[0,-319,326,213], '12':[0,-327,295,156],
  '13':[4,-338,267,196], '14':[-6,-358,209,190], '15':[0,-304,302,191],
  '16':[0,-353,274,198], '17':[0,-319,364,386], '18':[0,-321,257,158],
  '19':[0,-306,336,201], '20':[0,-312,248,157], '21':[0,-331,303,210],
  '22':[0,-308,289,174], '23':[0,-321,334,157], '24':[0,-317,235,144],
  '25':[0,-305,278,162], '26':[0,-331,259,172], [daisyId]:[83,-252,114,145],
  [sorbetId]:[6,-234,249,121],
  [summerIds.berry]:[-12,-306,258,107], [summerIds.spring]:[-9,-112,221,69],
  [summerIds.dragon]:[9,-268,375,184], [summerIds.kitty]:[7,-284,282,152],
  [starIds.prince]:[48,-266,153,125], [starIds.singer]:[96,-235,88,155],
};
export function hatBox(id:string) {
  const [x,y,w,h]=millinery[id] ?? [0,-300,272,149];
  return [x-w/2,y,w,h] as const;
}

// Hair cards pivot at the chin. Match painted eye positions independently
// of the silhouette. The coordinates are in pixels of each source portrait.
export const faces: Record<string,[chinX:number,chinY:number,scale:number,left:number,ly:number,right:number,ry:number]>={
  '01':[225,397,.695,152,309,271,281], '02':[254,370,.646,193,278,306,263],
  '03':[217,397,.706,149,303,266,276], '04':[249,345,.66,190,254,303,239],
  '05':[217,357,.704,155,264,266,248], '06':[242,363,.655,174,273,290,248],
};
export type Replacement = (ctx:Ctx, slot:string,attachment:string)=>boolean;

// Match the salon's skin swatches on the exposed hands and knees. Cache a
// toned copy per source bitmap so different players can share the same rig.
// Non-default faces and hair stay on the modular portrait layers.
export const skinScale=[[1,1,1],[1,.93,.87],[.98,.86,.78],[.91,.77,.65],[.78,.60,.51],[.62,.44,.41]] as const;
const variants=new WeakMap<HTMLImageElement,Map<string,HTMLCanvasElement>>();
export function garmentImage(source:HTMLImageElement | undefined, key:string, skin:string) {
  const tint=skinScale[Number(skin)-1];
  if (!source || !tint || skin==='01' || !(key.startsWith('silk-') || key.startsWith('starter-2d-'))) return source;
  const found=variants.get(source)?.get(skin);
  if (found) return found;
  const sheet=document.createElement('canvas');
  sheet.width=source.naturalWidth;sheet.height=source.naturalHeight;
  const c=sheet.getContext('2d')!;
  c.drawImage(source,0,0);
  const pixels=c.getImageData(0,0,sheet.width,sheet.height), p=pixels.data;
  const garment=key.startsWith('silk-');
  const separated=garment && articulated(key.slice('silk-'.length));
  const school=key===textile(daisyId);
  const rainbow=key===textile(sorbetId);
  const shortSleeves=key===textile(summerIds.berry) || key===textile(summerIds.kitty);
  const beach=key===textile(summerIds.dragon);
  const sailor=key===textile(summerIds.kitty);
  for(let i=0;i<p.length;i+=4) {
    if(!p[i+3]) continue;
    const r=p[i]!,g=p[i+1]!,b=p[i+2]!;
    if(r<177 || g<106 || r-g<9 || g-b<2 || g-b>45 || r-g>84) continue;
    if (garment) {
      // Exclude the embroidered torso, hat, footwear and most of each sleeve.
      const x=(i/4)%sheet.width, y=Math.floor(i/4/sheet.width);
      if (separated) {
        // Hands and shins sit above the crawling cutout in the new atlas.
        if (y<400 && x<184 && y>24 || y>=400 && x>417 && x<535) continue;
      } else if (shortSleeves || beach) {
        // Exposed wrists, arms and waist, including the area above the
        // inflatable ring. Protect the clips, socks and sheer sleeves.
        if (x<322 && !(beach && y>118 && y<220 || sailor && y>124 && y<180)) continue;
        if (x>=322 && y<458 && (x>=580 ? y<217 : y>270 || y<(shortSleeves?76:176))) continue;
      } else if (rainbow) {
        // Protect the candy clips, pastel bands, bow and teddy bear.
        if (y>=690 ? x<535 : y<458 && (x<322 || (x>579 && y<217) || (x<579 && y>271))) continue;
      } else if (school) {
        // The raised hand and exposed ankle occupy the top row. Leave
        // the book, flower petals and leather bag in their original colours.
        if (y<458 && (x<322 || (x<578 && y>272))) continue;
      } else if(x<322 || y<158 || (x>578 && y<217) || (y>272 && x<580 && y<458)) continue;
    }
    p[i]=r*tint[0];p[i+1]=g*tint[1];p[i+2]=b*tint[2];
  }
  c.putImageData(pixels,0,0);
  if (!variants.has(source)) variants.set(source,new Map());
  variants.get(source)!.set(skin,sheet);
  return sheet;
}

// Draw the shin on the shoe's joint so the cuff never separates on a stride.
function drawShin(ctx:Ctx,skin:string) {
  const tone=skinScale[Number(skin)-1]!;
  const color=(...rgb:number[])=>'rgb('+rgb.map((v,i)=>Math.round(v*tone[i]!)).join(',')+')';
  const leg=ctx.createLinearGradient(0,18,0,70);
  leg.addColorStop(0,color(237,164,140));
  leg.addColorStop(.6,color(255,221,205));
  leg.addColorStop(1,color(250,184,162));
  ctx.fillStyle=leg; ctx.strokeStyle='#8f5051'; ctx.lineWidth=1.7;
  ctx.beginPath();
  ctx.moveTo(-12,7);ctx.quadraticCurveTo(-11,42,-6,73);
  ctx.lineTo(10,73);ctx.quadraticCurveTo(15,42,12,7);
  ctx.closePath();ctx.fill();ctx.stroke();
}

export function costumeSlots(fit:Fitting,o:Look,pose:Pose,images:ImageLookup,time=0):Replacement {
  const girl=fit.suit==='female';
  const {blouse,skirt,footwear,portrait}=fit;
  const upper=images(textile(blouse)), lower=images(textile(skirt)), boot=images(textile(footwear));
  const rainbow=blouse===sorbetId || skirt===sorbetId || footwear===sorbetId;
  const head=portrait && images(portrait);
  const style=portrait.split('-')[1]!;
  const prone=pose==='prone';
  const shortShoes=!prone && (isSummerSet(footwear) || isStarSet(footwear));
  return (ctx,slot,attachment)=>{
    const draw=(img:CanvasImageSource,area:Area,x:number,y:number,w:number,h:number)=>{
      const [u,v,a,b]=regions[area];
      ctx.drawImage(img,u,v,a,b,x,y,w,h);
    };
    ctx.save();
    ctx.scale(1,-1);
    let used=true;
    if (fit.salon && drawSalonLayer(ctx,fit.salon,pose,slot,attachment,images)) {
      // Each of the three salon items is a separate sprite.
    } else if (!prone && basicSlot(ctx,slot,girl,articulated(blouse)?upper:undefined,
        articulated(skirt)?lower:undefined,articulated(footwear)?boot:undefined,blouse==='37')) {
      // The shirt and the two shoes use the same joints as the salon rigs.
    } else if (!prone && rainbow && sorbetSlot(ctx,slot,blouse===sorbetId?upper:undefined,
        skirt===sorbetId?lower:undefined,footwear===sorbetId?boot:undefined,time)) {
      // The bear stays with the sailor blouse, the streamers with the hem.
    } else if (!prone && uniformSlot(ctx,slot,blouse===daisyId?upper:undefined,
        skirt===daisyId?lower:undefined, footwear===daisyId?boot:undefined)) {
      // The academy uniform has a dropped waist and a raised forearm.
    } else if (head && (slot==='portrait' || slot==='lids')) {
      const [x,y,scale]=faces[style]!;
      ctx.rotate(girl?-.075:-.052);
      if (pose!=='face' && ['02','04','06'].includes(style)) {
        // Curl ends pass behind the shoulders. Only the cheek and chin
        // cross the collar in front.
        ctx.beginPath();
        ctx.moveTo(-210,-390);ctx.lineTo(210,-390);ctx.lineTo(210,-35);
        ctx.lineTo(55,-35);ctx.lineTo(29,-4);ctx.lineTo(0,4);
        ctx.lineTo(-52,-10);ctx.lineTo(-74,-35);ctx.lineTo(-210,-35);ctx.clip();
      }
      ctx.scale(scale,scale);
      // The second half of a portrait sheet contains its closed-eye overlay.
      const w=Number(head.width)/2, h=Number(head.height);
      ctx.drawImage(head,slot==='portrait'?0:w,0,w,h,-x,-y+1,w,h);
    } else if (head && slot.startsWith('curl')) {
      // Mixed front/back salon choices keep the user's long rear curls.
      used=!(o.backHair==='02' && o.frontHair==='00');
    } else if (upper && slot==='top') {
      const w=girl?148:114;
      draw(upper,'top',-w/2,girl?-58:-82,w,girl?60:84);
    } else if (!prone && lower && skirt===starIds.prince && slot==='bottom') {
      // Split the long trousers at the knee so the cuffs follow each boot.
      ctx.drawImage(lower,4,164,310,111,-57,-1,114,50);
    } else if (!prone && lower && skirt===starIds.prince && (slot==='legL'||slot==='legR')) {
      const right=slot==='legR';
      ctx.drawImage(lower,right?170:32,269,119,95,right?-14:-24,-1,41,74);
    } else if (lower && slot==='bottom') {
      const w=girl?148:114;
      draw(lower,'bottom',-w/2,-1,w,girl?97:74);
    } else if (upper && (slot==='armL' || slot==='armR')) {
      const right=slot==='armR';
      const dir=right?1:-1;
      ctx.rotate(dir*(girl?-.025:-.035));
      draw(upper,right?'right':'left',-24+dir*(girl?12:7),-12,48,110);
    } else if (upper && slot==='greeting' && blouse!=='01') {
      draw(upper,'wave',-12,-35,95,90);
    } else if (upper && slot==='palm' && blouse!=='01') {
      // The waving hand is already painted into this sleeve.
    } else if (boot && shortShoes && (slot==='legL'||slot==='legR')) {
      // The short socks are drawn together with the shin on the boot slot.
    } else if (boot && (slot==='bootL'||slot==='bootR')) {
      const right=slot==='bootR';
      if (!right) ctx.scale(-1,1);
      if (shortShoes) {
        ctx.translate(girl?6:8,0);
        if(skirt!==starIds.prince) drawShin(ctx,o.skin);
        const tall=footwear===summerIds.kitty;
        draw(boot,'boot',-15,tall?35:61,55,tall?88:62);
      } else draw(boot,'boot',right?-18:-12,48,girl?43:46,right?75:76);
    } else if (prone && (upper || lower || boot) && (slot==='prone'||slot==='heel')) {
      // Three bands let a different skirt and boots follow the animated
      // knee and torso. Matching parts reconstruct the original painting.
      const [u,v,w,h]=regions.prone;
      const sample=(source:CanvasImageSource,from:number,to:number,start=0,end:number=h)=>{
        ctx.drawImage(source,u+from,v+start,to-from,end-start,-300+from*.79,-45+start*166/h,(to-from)*.79,(end-start)*166/h);
      };
      if(slot==='heel') {
        ctx.translate((girl?390:357)*.6,-(girl?120:111)*.578);
        // The second ankle angles toward the skirt. Put the entire shoe on
        // the knee joint, then overlap only the shin at the bend.
        if(boot && footwear===sorbetId) {
          sample(boot,0,139);
          sample(boot,139,180,0,91);
        } else if(boot && footwear===daisyId) {
          sample(boot,0,141);
          sample(boot,141,194,0,109);
        } else if(boot) sample(boot,0,140);
        else used=false;
      } else {
        if(lower && skirt===sorbetId) {
          sample(lower,134,180,85);
          sample(lower,180,303);
        } else if(lower && skirt===daisyId) {
          sample(lower,134,194,102);
          sample(lower,194,303);
        } else if(lower) sample(lower,134,303);
        if(upper) sample(upper,298,w);
      }
    } else used=false;
    ctx.restore();
    return used;
  };
}
