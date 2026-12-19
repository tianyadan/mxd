import {
  AtlasAttachmentLoader, MixBlend, MixDirection, Physics, RegionAttachment,
  Skeleton, SkeletonJson, TextureAtlas, TextureAtlasRegion,
} from '@esotericsoftware/spine-core';
import { stance } from './expressions';
import type { AvatarExpression, AvatarOptions } from './avatar';
import type { StarterFit } from './starter-fit';
import type { Replacement, Fitting } from './wardrobe-art';
import { salonScale, layeredHair } from './salon';
import { sorbetId } from '../assets/scripts/online/fashion';
import type { Pose } from './avatar-art';
import { proneAnchor, pronePose } from './prone';

type Motion = AvatarOptions & { action?: AvatarExpression };
type AtlasBundle = { atlas:string; skeleton:object };
type Ctx = CanvasRenderingContext2D;
export type Layer = 'hair'|'shoes'|'bottom'|'top'|'prone'|'head'|'wave';
const group:Record<string,Layer>={
  curlL:'hair',curlR:'hair',legL:'bottom',legR:'bottom',bootL:'shoes',bootR:'shoes',
  armL:'top',armR:'top',top:'top',bottom:'bottom',portrait:'head',lids:'head',
  heel:'prone',prone:'prone',palm:'wave',greeting:'wave',
};
const deg = Math.PI / 180;

// The gameplay canvas already handles backing density, facing, world scaling
// and clipping. Spine evaluates all local and world transforms in Y-up space.
export class StarterRig {
  readonly skeleton: Skeleton;
  constructor(bundle:AtlasBundle) {
    const atlas=new TextureAtlas(bundle.atlas);
    const parser=new SkeletonJson(new AtlasAttachmentLoader(atlas));
    this.skeleton=new Skeleton(parser.readSkeletonData(bundle.skeleton));
  }
  private clip(name:string,time:number,loop=true,blend=MixBlend.replace) {
    const anim=this.skeleton.data.findAnimation(name)!;
    anim.apply(this.skeleton,0,time,loop,[],1,blend,MixDirection.mixIn);
  }
  pose(pose:Pose,opts:Motion,fit?:StarterFit & Partial<Pick<Fitting,'salon'|'blouse'>>) {
    const {skeleton:s}=this;
    const { time=0, action='idle', victory=0, charge=0, hurt=0, fire=0 }=opts;
    const seconds=time*.001;
    // Always sample absolute time. Multiple seats can share this same rig on
    // one frame without one player's expression leaking into the next.
    s.setToSetupPose();
    this.clip('Idle',seconds);
    if (action==='blink') this.clip('Blink',time?seconds:.55);
    if (pose==='prone') {
      const move=pronePose(time,opts.walk??0,charge,fire,hurt,opts.aim??0,opts.guard??0,opts.cast);
      this.clip('Prone',seconds);
      const neck=s.findBone('neck')!, low=s.findBone('low')!;
      const chest=s.findBone('chest')!;
      chest.rotation=0;
      neck.x+=move.chinX-proneAnchor;
      neck.y+=315-move.chinY;
      neck.rotation-=move.tilt/deg;
      low.x+=move.hip;
      low.y+=move.shoulder*.6;
      const knee=s.findBone('knee')!;
      knee.x+=move.kneeX;
      knee.y+=move.kneeY;
      knee.rotation-=(move.heel-.04)/deg*.87;
      if (fire>0) this.clip('Fire',(1-fire)*.35,false,MixBlend.add);
      if (hurt>.32 || fire>.65) s.setAttachment('lids','closed');
    } else {
      const motion=stance(action,time);
      if(motion) {
        s.findBone('neck')!.rotation+=motion.tilt;
        s.findBone('armL')!.rotation+=motion.left;
        s.findBone('armR')!.rotation+=motion.right;
        s.findBone('legR')!.rotation+=motion.kick;
      }
      const cycle=seconds%7;
      if (action==='wave' && cycle>=4.8) this.clip('Wave',cycle-4.8);
      if (action==='victory' || victory>.25) this.clip('Wave',seconds);
      if (charge>0) this.clip('Charge',charge,false);
      if (hurt>0) this.clip('Hurt',1-hurt,false);
      if (hurt>.32) s.setAttachment('lids','closed');
      if (fire>0) this.clip('Fire',(1-fire)*.35,false);
    }
    if (pose==='stand' && fit?.suit==='female' && fit.top && !fit.bottom) {
      // The older skirt waist sits 38 units below the orange blossom sash.
      // Keep the collar at the neck and extend only the fitted bodice.
      const bodice=s.findBone('coat')!;
      bodice.scaleY=1.63;
      bodice.y-=39;
    }
    if (pose==='stand' && fit && fit.bottom!==fit.shoes) {
      // Mixed sets use the old ankle line. Each leg and its boot share a
      // joint, but only the chosen half is drawn over the legacy garment.
      const left=s.findBone('legL')!, right=s.findBone('legR')!;
      left.x+=fit.suit==='female'?16:21;
      right.x+=6;
      if (fit.shoes) {
        left.y+=3;
        right.y+=3;
      } else {
        left.y-=14;
        right.y-=14;
      }
    }
    if (fit?.blouse===sorbetId && pose==='stand') {
      // Swap shoulders so the free hand waves and the bear stays down.
      const free=s.findBone('armR')!, hold=s.findBone('armL')!;
      [free.x,hold.x]=[hold.x,free.x];
      free.rotation*=-1;
      hold.rotation*=-1;
    }
    if(fit?.salon && !layeredHair[fit.salon.id]) {
      // Anchor the side ponytail at the elastic. Retain the delayed motion
      // keyed on the rear curl, even when the prone pose mirrors the neck.
      const curl=s.findBone('curlR')!;
      const k=salonScale(fit.salon,pose);
      if (fit.salon.id===sorbetId) {
        curl.x=162*k;curl.y=91*k;
        curl.rotation=10+(curl.rotation-10)*.4;
      } else {
        curl.x=85*k;curl.y=428*k;
      }
      if (pose==='prone') {
        curl.rotation=10+3*Math.sin(seconds*2);
        curl.scaleX=curl.scaleY=1;
      }
    }
    if (pose==='stand' && opts.walk!==undefined) {
      const phase=opts.walk*2*Math.PI;
      // Keep the boot on its own leg bone. The trailing foot pushes off
      // while the other foot swings forward and bends at the hip.
      for (const side of ['L','R']) {
        const k=side==='L'?1:-1;
        const swing=k*Math.sin(phase), lift=Math.max(0,k*Math.cos(phase));
        const leg=s.findBone('leg'+side)!;
        leg.rotation+=swing*18 - lift*7;
        leg.scaleY*=1-.14*lift;
        leg.y+=lift*6;
        s.findBone('arm'+side)!.rotation-=swing*21;
      }
      s.findBone('chest')!.rotation-=3*Math.sin(phase);
      s.findBone('neck')!.rotation+=2*Math.sin(phase);
    }
    s.updateWorldTransform(Physics.none);
    return s;
  }
  draw(c:Ctx,image:CanvasImageSource,pose:Pose,opts:Motion) {
    this.pose(pose,opts);
    this.layer(c,image,pose);
  }
  // A caller can interleave the existing inventory art with selected Spine
  // slots, e.g. a new top, a purchased skirt and the original boots.
  layer(c:Ctx,image:CanvasImageSource,pose:Pose,layer?:Layer,decorate?:(c:Ctx)=>void,replace?:Replacement,raisedArm=false) {
    const s=this.skeleton;
    c.save();
    if (pose==='face') {
      const neck=s.findBone('neck')!;
      c.translate(173,334);
      c.scale(1.055,-1.055);
      c.translate(-neck.worldX,-neck.worldY);
    } else {
      c.translate(200,540);
      c.scale(1,-1);
    }
    for (const slot of s.drawOrder) {
      const key=slot.data.name;
      // Raised sleeves must sit in front of long curls and the oversized head.
      const forward = (key==='armL' || key==='armR') && Math.abs(slot.bone.rotation)>70;
      const order=forward || (raisedArm && key==='armR') ? 'wave' : group[key];
      if (layer && order!==layer) continue;
      if (pose==='face' && key!=='portrait' && key!=='lids' && !key.startsWith('curl')) continue;
      const a=slot.getAttachment();
      if (!(a instanceof RegionAttachment) || !(a.region instanceof TextureAtlasRegion)) continue;
      const region=a.region, b=slot.bone;
      c.save();
      c.transform(b.a,b.c,b.b,b.d,b.worldX,b.worldY);
      if (replace?.(c,key,a.name)) { c.restore(); continue; }
      c.translate(a.x,a.y);
      if(a.rotation) c.rotate(a.rotation*deg);
      c.scale(a.scaleX,-a.scaleY);
      c.drawImage(image,region.x,region.y,region.width,region.height,-a.width/2,-a.height/2,a.width,a.height);
      c.restore();
    }
    if (decorate) {
      const b=s.findBone('head')!;
      c.transform(b.a,b.c,b.b,b.d,b.worldX,b.worldY);
      c.scale(1,-1);
      decorate(c);
    }
    c.restore();
  }
}
