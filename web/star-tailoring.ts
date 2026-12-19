import { starIds } from '../assets/scripts/online/fashion';
import type { Look } from '../assets/scripts/online/look';
import type { ImageLookup } from './wardrobe-art';

type Ctx=CanvasRenderingContext2D;
type Garment=NonNullable<ReturnType<ImageLookup>>;

// Reuse the individual garments from the wardrobe. Coordinates are relative
// to the original body tile (704 x 430), with the face painted separately.
export function stageParts(o:Look) {
  const key=(part:'bottom'|'shoes')=>{
    const id=o[part];
    if(id===o.top) return '';
    if(id==='00'||id==='01') return 'starter-2d-'+(id==='00'?'female':'male')+'-'+part;
    return (part==='shoes'?'boots-':'bottom-')+id;
  };
  return {hem:key('bottom'),shoes:key('shoes')};
}

// The hanging leg and the knee under the hand face in different directions.
// Each takes its own half of the trousers with the seam along the bend.
function trousers(c:Ctx,cloth:Garment) {
  const {width:w,height:h}=cloth;
  const panel=(raised:boolean)=>{
    c.save();
    c.beginPath();
    if(raised) {
      c.moveTo(380,149); c.quadraticCurveTo(394,171,418,154); c.lineTo(428,157);
      c.lineTo(418,244); c.quadraticCurveTo(397,233,374,238); c.closePath();
    } else {
      c.moveTo(383,197); c.quadraticCurveTo(337,215,304,266);
      c.quadraticCurveTo(306,289,329,362); c.lineTo(371,353); c.lineTo(347,278);
      c.lineTo(383,254); c.quadraticCurveTo(475,278,444,179);
      c.lineTo(425,147); c.closePath();
    }
    c.fillStyle='#372649';c.fill();c.lineWidth=3;c.strokeStyle='#713845';c.stroke();
    c.clip();
    if(raised) {
      c.translate(377,139);c.rotate(.085);
      c.drawImage(cloth,.53*w,.31*h,.34*w,.5*h,-4,0,66,103);
    } else {
      c.translate(299,257);c.rotate(-.29);
      c.drawImage(cloth,.13*w,.35*h,.33*w,.46*h,-5,2,50,111);
      c.rotate(-.22);
      c.drawImage(cloth,.09*w,.20*h,.8*w,.55*h,-14,-40,175,81);
    }
    c.restore();
  };
  panel(false);
  panel(true);
}

function boots(c:Ctx,img:Garment,singer:boolean) {
  // Left boot from the same thumbnail as the inventory. The raised foot
  // points forward. The other angles down around the edge of the star.
  const {width:w,height:h}=img;
  const foot=(x:number,y:number,rot:number,mirror:boolean)=>{
    c.save();c.translate(x,y);c.rotate(rot);
    if(mirror)c.scale(-1,1);
    c.drawImage(img,0,.10*h,.50*w,.8*h,-28,-7,60,80);
    c.restore();
  };
  if(singer) {
    foot(277,339,.07,true); foot(386,339,-.08,false);
  } else {
    foot(346,345,-.36,false); foot(402,224,.20,true);
  }
}

export function stageBody(c:Ctx,o:Look,images:ImageLookup,paint:()=>void) {
  const keys=stageParts(o);
  const hem=keys.hem && images(keys.hem), shoes=keys.shoes && images(keys.shoes);
  if(!hem && !shoes) return paint();
  const singer=o.top===starIds.singer;
  c.save();
  // Cut the replaced silhouette out of this layer only. Never erase the
  // character behind it, the town or another player on a shared canvas.
  c.beginPath(); c.rect(0,0,704,430);
  if(singer) {
    if(hem) {
      c.moveTo(205,172); c.lineTo(300,168); c.lineTo(315,143); c.lineTo(381,147);
      c.lineTo(402,197); c.lineTo(460,192); c.lineTo(460,231); c.lineTo(401,251);
      c.lineTo(401,269); c.lineTo(242,269); c.closePath();
    }
    if(shoes) {c.rect(254,345,53,68);c.rect(367,345,44,68);}
  } else if(shoes) {
    c.moveTo(327,364); c.lineTo(378,352); c.lineTo(398,430); c.lineTo(326,430); c.closePath();
  }
  c.clip('evenodd');paint();
  c.restore();
  if(hem) {
    if(singer) {
      // Continue the two legs up to the waist behind short skirts.
      for(const [x,y,angle] of [[284,272,.37],[384,272,-.07]] as const) {
        c.save();c.translate(x,y);c.rotate(angle);
        c.fillStyle='#f8bfab';c.strokeStyle='#aa5f56';c.lineWidth=2;
        c.fillRect(-14,-81,28,82);c.strokeRect(-14,-81,28,82);c.restore();
      }
      c.drawImage(hem,193,95,285,211);
    } else trousers(c,hem);
  }
  if(shoes) boots(c,shoes,singer);
  if(singer) {
    // Keep the hand-held microphone in front of any hem and footwear.
    c.save();c.beginPath();c.moveTo(447,154);c.lineTo(410,361);c.lineTo(390,387);
    c.lineTo(480,409);c.lineTo(480,358);c.lineTo(422,353);c.lineTo(459,157);
    c.closePath();c.clip();paint();c.restore();
  }
}
