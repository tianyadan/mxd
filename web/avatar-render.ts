import {faces,fitting,additionalTextures,costumeSlots,hatBox,type ImageLookup} from './wardrobe-art';
import type {StarterFit} from './starter-fit';
import type {Layer,StarterRig} from './starter-2d';
import {rearBox,salonHead,summerFace,summerHair} from './salon';
import {daisyId,sorbetId,designs} from '../assets/scripts/online/fashion';
import type {Look} from '../assets/scripts/online/look';
import {artwork,blinkFrame,windows,type Pose} from './avatar-art';
import {drawProneArm,drawProneBody,proneAnchor,pronePose} from './prone';
import {stance,type Stance} from './expressions';

export type AvatarExpression = Stance | 'idle' | 'blink' | 'charge' | 'hurt' | 'wave' | 'victory';
export interface AvatarOptions {
  x: number;
  y: number;
  height: number;
  width?: number;
  pose?: Pose;
  right?: boolean;
  time?: number;
  charge?: number;
  fire?: number;
  hurt?: number;
  walk?: number;
  spirit?: boolean;
  guard?: number;
  victory?: number;
  aim?: number;
}

type Layers = ReturnType<typeof artwork>;
export function keysFor(parts:Layers, look:Look, pose:Pose) {
  const fit = fitting(look,pose);
  if (!fit) return new Set(Object.values(parts).filter(Boolean));
  const keys = [fit.key,...additionalTextures(fit,pose),parts.back,parts.coat,parts.hat,parts.mark,parts.glasses];
  if (!fit.head) keys.push(parts.rear,parts.fringe,parts.base,parts.focus,parts.closed);
  if (!fit.top) keys.push(parts.top,parts.wave,parts.sleeve,parts.hand);
  if (!fit.bottom) keys.push(parts.bottom,parts.legs);
  if (!fit.shoes) keys.push(parts.feet);
  return new Set(keys.filter(Boolean));
}
const unit = (n = 0) => Math.min(1, Math.max(0, n));
export type Motion = AvatarOptions & { action?: AvatarExpression };
type Ctx = CanvasRenderingContext2D;
function joint(c: Ctx, x: number, y: number, turn: number, draw: () => void) {
  c.save();
  c.translate(x,y);
  c.rotate(turn);
  c.translate(-x,-y);
  draw();
  c.restore();
}
// Cut an articulated region from a painting in its own pose coordinates.
// Adjacent regions overlap a little at the wrist, belt and sock line.
export type Sprite = (c:Ctx,key:string,x:number,y:number,w:number,h?:number)=>void;
function cut(sprite: Sprite, c: Ctx, key: string, width: number, height: number, points: number[]) {
  c.save();
  c.beginPath();
  for (let i=0;i<points.length;i+=2) c.lineTo(points[i]!,points[i+1]!);
  c.closePath();
  c.clip();
  sprite(c,key,0,0,width,height);
  c.restore();
}

// The old body sheets include an ankle on the shoe side of the cut. Line up
// its centre with each new stocking separately, including the mirrored pose 06.
const ankles = [[86,127],[84,130],[86,125],[84,126],[88,126],[84,124],[65,114]] as const;
type Costume = StarterFit & { paint:(layer:Layer, decorate?:(ctx:Ctx)=>void)=>void };
function standing(sprite: Sprite, c: Ctx, o: Look, layers: Layers, opts: Motion, breath: number, phase: number, suit?:Costume) {
  const {top,bottom,feet,coat} = layers;
  const win = unit(opts.victory);
  const greeting = opts.action === 'wave' && (opts.time??0) % 5500 > 3990;
  const motion=stance(opts.action,opts.time??0);
  const rad=Math.PI/180;
  const swing = Math.sin(phase/360);
  c.save();
  c.translate(122,298);
  c.scale(.78,.80);
  const originalSize = (layer:Layer) => {
    c.save();
    c.scale(1/.78,1/.80);
    c.translate(-122,-298);
    suit!.paint(layer);
    c.restore();
  };
  // Local coordinates are a 200 x 300 portrait. Pin the soles to the floor.
  const walking=opts.walk!==undefined, cycle=(opts.walk??0)*Math.PI*2;
  const oldShoes = ankles[+o.shoes];
  if ((walking || motion) && (!suit?.bottom || !suit?.shoes)) {
    // Older outfits keep the legs in one texture. Articulate each half
    // at its hip, keeping its shoe and stocking in the same local space.
    for (const side of [0,1]) {
      const k=side?-1:1, hip=side?125:75, lift=walking?Math.max(0,k*Math.cos(cycle)):0;
      c.save();
      c.translate(hip,172-6*lift);
      c.rotate(-.31*k*Math.sin(cycle)+.12*lift-(side && motion?motion.kick*rad:0));
      c.scale(1,1-.14*lift); c.translate(-hip,-172);
      c.beginPath();c.rect(side*100,0,100,300);c.clip();
      if (layers.legs && !suit?.bottom) cut(sprite,c,layers.legs,200,300,[0,0,200,0,200,223,0,223]);
      if (!suit?.shoes) {
        if(oldShoes && (suit?.bottom||layers.legs)) c.translate(hip-oldShoes[side]!,0);
        cut(sprite,c,feet,200,300,[0,218,200,218,200,300,0,300]);
      }
      c.restore();
    }
    if(suit?.shoes) originalSize('shoes');
  } else if (suit?.shoes) {
    originalSize('shoes');
    if (!suit.bottom && layers.legs) cut(sprite,c,layers.legs,200,300,[0,0,200,0,200,223,0,223]);
  } else if ((layers.legs || suit?.bottom) && oldShoes) {
    if (layers.legs && !suit?.bottom) cut(sprite,c,layers.legs,200,300,[0,0,200,0,200,223,0,223]);
    const split = (oldShoes[0]+oldShoes[1])/2;
    c.save();
    c.translate(75-oldShoes[0],0);
    cut(sprite,c,feet,200,300,[0,222,split,222,split,300,0,300]);
    c.translate(50+oldShoes[0]-oldShoes[1],0);
    cut(sprite,c,feet,200,300,[split,222,200,222,200,300,split,300]);
    c.restore();
  } else {
    if (layers.legs && !suit?.bottom) sprite(c,layers.legs,0,0,200,300);
    if (oldShoes) cut(sprite,c,feet,200,300,[0,218,200,218,200,300,0,300]);
    else sprite(c,feet,(o.dress || o.bottom)==='06' ? -10 : 0,0,200,300);
  }
  if (suit?.bottom) originalSize('bottom');
  else {
    c.save();
    c.translate(0,-breath);
    if (layers.legs) sprite(c,bottom,0,0,200,300);
    else cut(sprite,c,bottom,200,300,[65,90,135,90,183,166,200,166,200,224,0,224,0,166,17,166]);
    c.restore();
  }
  if (suit?.top) {
    originalSize('top');
    if (coat) sprite(c,coat,23,-breath,154,79);
    c.restore();
    return;
  }
  c.translate(0,-breath);
  if (layers.sleeve) sprite(c,top,0,0,200,300);
  else cut(sprite,c,top,200,300,[0,0,200,0,200,60,146,62,128,94,67,94,54,62,0,60]);
  // New sleeves and hands pivot together. Existing suits retain the original painted limbs.
  const arm = (right: boolean) => {
    if (layers.sleeve) {
      if (right) { c.translate(200,0); c.scale(-1,1); }
      sprite(c,layers.hand,0,0,80,170);
      sprite(c,layers.sleeve,0,0,80,170);
    } else cut(sprite,c,top,200,300,right ? [145,54,200,52,200,167,183,167,134,90]
                                         : [0,52,55,54,66,90,17,167,0,167]);
  };
  const left=()=>joint(c,55,60,motion ? -motion.left*rad : walking?.35*Math.sin(cycle):.026*swing,()=>arm(false));
  const right=()=>greeting || win>.25
    ? joint(c,148,61,.14*Math.sin(phase/108),()=>sprite(c,layers.wave,132,10,91,98))
    : joint(c,146,60,motion ? -motion.right*rad : walking?-.35*Math.sin(cycle):-.03*swing,()=>arm(true));
  const frontLeft=motion && motion.left < -60;
  const frontRight=greeting || (motion && motion.right > 60);
  if(!frontLeft) left();
  if(!frontRight) right();
  if (coat) sprite(c,coat,23,0,154,79);
  c.restore();
  if(frontLeft || frontRight) return ()=>{
    c.save();
    c.translate(122,298);
    c.scale(.78,.80);
    c.translate(0,-breath);
    if(frontLeft) left();
    if(frontRight) right();
    c.restore();
  };
}

// Build the shop thumbnails with the same coordinates used by live previews.
export function renderAvatar(c: Ctx, o: Look, a: Layers, opts: Motion, sprite: Sprite,
  source: { rig?:StarterRig; image:ImageLookup }) {
  const pose = opts.pose ?? 'stand';
  const fullHat = !!designs[o.hat] && !o.hideHat;
  const [w,h] = windows[pose];
  const time = opts.time ?? 0;
  const phase = time ? time + Number(o.frontHair)*137 + Number(o.backHair)*79 : 0;
  const sway = Math.sin(phase/435);
  const breath = 2.1*Math.sin(phase/390);
  const pull = unit(opts.charge), hurt = unit(opts.hurt), kick = unit(opts.fire), win = unit(opts.victory);
  const low = pose === 'prone'
    ? pronePose(phase, unit(opts.walk), pull, kick, hurt, unit(opts.aim), unit(opts.guard))
    : undefined;
  const fit=fitting(o,pose);
  const rig=source.rig;
  const image=source.image;
  const atlas=fit && image(fit.key);
  const brim=Math.max(a.hat ? -hatBox(o.hat)[1] : 0,
    -(summerHair[o.frontHair]?.fringe[1]??0), -(summerHair[o.backHair]?.rear[1]??0));
  const salon=fit?.salon;
  const academy=salon?.id===daisyId;
  const braided=salon?.id===sorbetId;
  const headroom=pose==='stand' ? 292 : pose==='face' ? 301 : 285;
  const hatScale=brim ? Math.min(1,headroom/brim) : 1;
  const pad=braided ? (pose==='stand' ? .932 : 1) : academy ? (pose==='stand' ? .837 : 1)
    : o.backHair===daisyId && !low ? Math.min(hatScale,.94) : hatScale;
  const factor = Math.min(opts.height/h,(opts.width ?? Infinity)/w)*pad;
  c.save();
  const rise=pose==='stand' && opts.walk!==undefined ? 7*Math.abs(Math.sin(opts.walk*Math.PI*2))*factor : 0;
  c.translate(opts.x,opts.y-rise);
  c.scale(opts.right === false ? -factor : factor, factor);
  c.translate(-w/2, -h);
  if (braided && !low) c.translate(-12,pose==='face'?-46:0);
  else if (academy && !low) c.translate(pose==='face'?-40:-51,pose==='face'?-13:0);
  else if (o.backHair===daisyId && !low) c.translate(-23,0);
  if (low && pad!==1) c.translate((proneAnchor-w/2)*(1/pad-1),0);
  if (opts.spirit) {
    c.globalAlpha *= .82;
    sprite(c,'back-05',-53,212,506,252);
  }
  if (a.back) {
    if (low) joint(c,252,281,low.tail,()=>sprite(c,a.back,60,88,312,214));
    else joint(c,200,362,.025*Math.sin(phase/360),()=>sprite(c,a.back,18,228,364,256));
  }
  let suit:Costume|undefined;
  if (fit && rig && atlas) {
    rig.pose(pose,opts,fit);
    const replace=costumeSlots(fit,o,pose,image,time);
    suit={...fit,paint:(layer,decorate)=>rig.layer(c,atlas,pose,layer,decorate,replace,fit.blouse===daisyId)};
  }
  // Neck joint, with a separate delayed motion for the rear hair.
  const neck = () => {
    c.save();
    if (low) {
      c.translate(low.chinX, low.chinY);
      c.rotate(low.tilt);
      c.scale(-1, 1);
    } else {
      c.translate(w/2, (pose==='face' ? 334 : 314) - breath + pull*6 - kick*7);
      c.rotate(.019*sway+.045*pull-.11*kick-.1*hurt-.058*unit(opts.aim)-(stance(opts.action,time)?.tilt??0)*Math.PI/180);
    }
    if (pose === 'face') {
      const scale = fullHat ? .94 : 1.06;
      c.scale(scale,scale);
    }
    c.translate(0,-126);
  };
  if (suit?.head) suit.paint('hair',ctx=>{
    if(salon) {
      const box=rearBox(salon.id,pose);
      if(box) {
        salonHead(ctx,salon,pose);
        sprite(ctx,salon.images.tail,...box);
      }
      return;
    }
    const key=fit!.portrait, style=key.split('-')[1]!;
    if (pose==='face' || !['02','04','06'].includes(style)) return;
    const hair=image(key);
    if (!hair) return;
    const [x,y,k]=faces[style]!;
    ctx.rotate(-.075);
    if (low) {
      // The tips rest above the ground, behind the forearms.
      ctx.translate(0,-17);
      ctx.scale(1,.92);
    }
    ctx.scale(k,k);
    ctx.drawImage(hair,0,0,hair.width/2,hair.height,-x,-y+1,hair.width/2,hair.height);
  });
  else {
    neck();
    const tail = ['02','04','06'].includes(o.backHair);
    const rearWidth = [326,324,296,331,430,324,348][+o.backHair] ?? 205;
    joint(c,0,-60,.021*Math.sin((phase-130)/435),()=>{
      const box=rearBox(o.backHair,pose);
      if(box) sprite(c,a.rear,box[0],box[1]+126,box[2],box[3]);
      else if(o.backHair===sorbetId) sprite(c,a.rear,-149,-148,322,pose==='stand'?374:320);
      else if(o.backHair===daisyId) sprite(c,a.rear,8,-206,rearWidth,337);
      else if (low && tail) {
        joint(c,0,-85,-.65 + low.tail,()=>sprite(c,a.rear,-rearWidth/2,-144,rearWidth,297));
      } else sprite(c,a.rear,-rearWidth/2,-148,rearWidth,tail ? 439 : 283);
    });
    c.restore();
  }
  const frontArms=pose==='stand' ? standing(sprite,c,o,a,opts,breath,phase,suit) : undefined;
  if (low && suit?.top) {
    suit.paint('prone');
    if (a.coat) sprite(c,a.coat,208,232,149,82);
  } else if (low) {
    drawProneBody(c,o,a,low,sprite);
    drawProneArm(c,o,low,false);
  }
  const summerAccessories=(ctx:Ctx)=>{
    if (a.mark) sprite(ctx,a.mark,81,-49,25,24);
    if (a.glasses) sprite(ctx,a.glasses,-113,-117,213,88);
  };
  if (suit?.head) {
    suit.paint('head',ctx=>{
      if (salon && summerHair[salon.id]) {
        salonHead(ctx,salon,pose);
        summerAccessories(ctx);
        if (a.hat) sprite(ctx,a.hat,...hatBox(o.hat));
        return;
      }
      if (salon) {
        salonHead(ctx,salon,pose);
        if (a.mark) sprite(ctx,a.mark,94,-69,32,32);
        if (a.glasses) sprite(ctx,a.glasses,braided?-130:-144,braided?-180:-158,296,121);
        if (a.hat) {
          if(o.hat===sorbetId) sprite(ctx,a.hat,-165,-382,396,187);
          else if(o.hat===daisyId) sprite(ctx,a.hat,30,-434,225,300);
          else {
            const k=braided?1.65:1.44;
            ctx.scale(k,k);sprite(ctx,a.hat,...hatBox(o.hat));
          }
        }
        return;
      }
      ctx.save();
      ctx.translate(fit?.suit==='male' ? -37 : -31,-80);
      ctx.rotate(-.25);
      if (a.mark) sprite(ctx,a.mark,50,18,22,22);
      if (a.glasses) sprite(ctx,a.glasses,-90,-36,180,75);
      ctx.restore();
      if (a.hat) {
        ctx.rotate(fit?.portrait ? -.11 : -.2);
        sprite(ctx,a.hat,...hatBox(o.hat));
      }
    });
  } else {
    neck();
    const blink = opts.action === 'blink' && !time ? 2 : blinkFrame(phase, opts.action === 'blink');
    const closed = blink === 2 || hurt > .32 || kick > .65 || win > .5;
    const portrait = closed ? a.closed : (blink || pull > (low ? .8 : .35)) ? a.focus : a.base;
    c.save();
    if (low) c.translate(-10,0);
    if (summerHair[o.faceType]) {
      c.translate(0,126);
      sprite(c,portrait,...summerFace);
      summerAccessories(c);
    } else {
      sprite(c,portrait,-131,-118,262,245);
      if (a.mark) sprite(c,a.mark,62,77,25,24);
      if (a.glasses) sprite(c,a.glasses,-114,-2,228,104);
    }
    c.restore();
    const fw = [338,286,283,297,275,280,286][+o.frontHair] ?? 319;
    const box=summerHair[o.frontHair]?.fringe;
    if(box) sprite(c,a.fringe,box[0],box[1]+126,box[2],box[3]);
    else if(o.frontHair===sorbetId) sprite(c,a.fringe,-176,-161,361,327);
    else if(o.frontHair===daisyId) sprite(c,a.fringe,-fw/2,-166,fw,318);
    else sprite(c,a.fringe,-fw/2,-149,fw,o.frontHair==='00' ? 295 : 226);
    if (a.hat) {
      // The modular salon origin is 126 units above the jaw.
      const [x,y,bw,bh]=hatBox(o.hat);
      sprite(c,a.hat,x,y+126-kick*5,bw,bh);
    }
    c.restore();
  }
  frontArms?.();
  if (pose==='stand' && suit?.top) suit.paint('wave');
  if (low && !suit?.top) drawProneArm(c,o,low,true,a.sleeve ? () => sprite(c,a.sleeve,-124,-65,50,50) : undefined);
  c.restore();
}
