import { isStarSet, starIds } from '../assets/scripts/online/fashion';
import type { Look } from '../assets/scripts/online/look';
import { blinkFrame, windows } from './avatar-art';
import type { AvatarOptions } from './avatar';

type Ctx = CanvasRenderingContext2D;

// The garment carries its pose and props. The head is independently replaceable.
export function stageCostume(o:Look) {
  return !o.dress && isStarSet(o.top) ? 'duet-'+o.top : undefined;
}

// Regions of the stage atlas shared with the wardrobe exporter.
export const stageFrames = {
  head:[0,0,704,710], body:[0,720,704,430],
  lids:[0,1160,390,116], bird:[414,1160,114,104],
} as const;

export function originalHead(o:Look) {
  const id=o.faceType;
  return isStarSet(id) && o.frontHair===id && o.backHair===id && o.hairColor==='03' && o.skin==='01'
    && o.hat===id && !o.hideHat ? 'duet-'+id : undefined;
}

// The very same jaw pivot and eye overlays are used in face, prone and outfit views.
export function paintStarHead(c:Ctx,atlas:CanvasImageSource,id:string,closed:boolean) {
  const singer=id===starIds.singer;
  c.save();
  c.scale(.545,.545);
  c.translate(singer?-357:-368,singer?-608:-599);
  c.drawImage(atlas,...stageFrames.head,...stageFrames.head);
  if(closed) c.drawImage(atlas,...stageFrames.lids,singer?170:181,424,390,116);
  c.restore();
}

function glint(c:Ctx,x:number,y:number,r:number,opacity:number) {
  c.save();
  c.translate(x,y);
  c.globalAlpha*=opacity;
  const glow=c.createRadialGradient(0,0,0,0,0,r*2);
  glow.addColorStop(0,'#fffedd');
  glow.addColorStop(.33,'#ffdc62aa');
  glow.addColorStop(1,'#ffc33400');
  c.fillStyle=glow;
  c.fillRect(-2*r,-2*r,r*4,r*4);
  c.fillStyle='#fffef4';
  c.beginPath();
  c.moveTo(0,-r);
  c.quadraticCurveTo(0,0,.72*r,0);
  c.quadraticCurveTo(0,0,0,r);
  c.quadraticCurveTo(0,0,-.72*r,0);
  c.quadraticCurveTo(0,0,0,-r);
  c.fill();
  c.restore();
}

// The neck, closed lids and tiny backing singer are independent of the
// costume. Anchor the microphone to the floor and let the prince float.
export function drawStage(c:Ctx,atlas:CanvasImageSource,id:string,o:AvatarOptions,blink:boolean,
  layers?:{head:()=>void;rear?:()=>void;back?:()=>void;coat?:()=>void;body?:(paint:()=>void)=>void}) {
  const singer=id===starIds.singer;
  const [w,h]=windows.stand;
  const scale=Math.min(o.height/h,(o.width??Infinity)/w)*.545;
  const time=o.time??0, beat=time/500;
  const centre=singer?357:368, chin=singer?608:599;
  const tile=(key:keyof typeof stageFrames,x:number,y:number)=>{
    const [u,v,a,b]=stageFrames[key];
    c.drawImage(atlas,u,v,a,b,x,y,a,b);
  };
  c.save();
  c.translate(o.x,o.y);
  c.scale(o.right===false?-scale:scale,scale);
  c.translate(-centre,singer?-980:-987);
  c.save();
  c.translate(centre,969);
  c.scale(1,.07);
  const foot=c.createRadialGradient(0,0,0,0,0,231);
  foot.addColorStop(0,'#fff8c3');
  foot.addColorStop(.65,'#ffc34780');
  foot.addColorStop(1,'#ffcb4300');
  c.fillStyle=foot;
  c.fillRect(-231,-231,462,462);
  c.restore();

  if (!singer) c.translate(0,-6+6*Math.sin(beat));
  // Stage lights are below the character, so they never wash out the face.
  c.save();
  c.translate(centre,949);
  for (const dir of [-1,1]) {
    c.save();
    c.rotate(dir*(singer ? .86 : .43)+.04*Math.sin(beat));
    const light=c.createRadialGradient(0,-152,8,0,-152,223);
    light.addColorStop(0,'#fff6b65e');
    light.addColorStop(.52,singer?'#ffda7a54':'#b6acff6b');
    light.addColorStop(1,'#ffdda300');
    c.fillStyle=light;
    c.beginPath();c.moveTo(0,0);c.lineTo(-165,-366);c.lineTo(165,-366);c.fill();
    c.restore();
  }
  c.restore();
  for (let i=0;i<12;i++) {
    const phase=(i*.618+time/3500)%1;
    const x=centre+(i%2?1:-1)*(136+166*Math.abs(Math.sin(i*3.82+phase*.82)));
    glint(c,x,973-phase*(singer?260:424),7+(i%4)*4,.95*Math.sin(Math.PI*phase));
  }

  const jaw=(paint?:()=>void)=>{
    if(!paint) return;
    c.save();c.translate(centre,chin);c.scale(1/.545,1/.545);paint();c.restore();
  };
  const atHead=(paint?:()=>void)=>{
    c.save();
    c.translate(centre,chin+3+2.5*Math.sin(beat));
    c.rotate(.012*Math.sin(beat*.9));
    c.translate(-centre,-chin);
    jaw(paint);
    c.restore();
  };
  jaw(layers?.back);
  atHead(layers?.rear);
  c.save(); c.translate(0,560);
  const body=()=>tile('body',0,0);
  if(layers?.body) layers.body(body);
  else body();
  c.restore();
  jaw(layers?.coat);
  if (singer) {
    c.save();
    c.translate(110+6*Math.sin(beat),718-9*Math.sin(beat*1.8));
    c.rotate(.10*Math.sin(beat*2));
    tile('bird',-56,-52);
    c.restore();
  }
  if(layers) atHead(layers.head);
  else {
    tile('head',0,0);
    if (blinkFrame(time,blink) || (blink && !time)) tile('lids',singer?170:181,424);
  }
  glint(c,singer?477:416,singer?651:638,18,.56+.42*Math.cos(beat*2.7));
  glint(c,singer?452:193,singer?941:823,31,.5+.42*Math.sin(beat*2));
  c.restore();
}
