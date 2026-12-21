import type { Point } from '../assets/scripts/online/arena';
import { screenWidth } from '../assets/scripts/online/arena-aim';
import { nukeSeal } from './nuke-fx';

type FlightIcon = HTMLImageElement | 'nuke';

// The replay hides the clock. Run the indicators below the wind and portraits,
// curving below the map/skip button and the upper-right row of combo cards.
function guideY(x:number) {
  const ease=(t:number)=>t<=0?0:t>=1?1:t*t*(3-2*t);
  return 141 + 82*ease((312-x)/140) + 62*ease((x-864)/126);
}

const diskX=(x:number)=>Math.max(22,Math.min(screenWidth-22,x));

export function drawPaperPlane(c:CanvasRenderingContext2D) {
  c.fillStyle='#fffef1'; c.strokeStyle='#1c669c'; c.lineWidth=2;
  c.beginPath(); c.moveTo(25,0); c.lineTo(-20,-15); c.lineTo(-11,0); c.lineTo(-20,15); c.closePath(); c.fill(); c.stroke();
  c.fillStyle='#6fd6ff'; c.beginPath(); c.moveTo(-11,0); c.lineTo(22,0); c.lineTo(-13,8); c.fill();
}

function badge(c:CanvasRenderingContext2D,x:number,count:number,image?:FlightIcon) {
  const cx=diskX(x);
  c.save();
  c.translate(cx,guideY(cx));
  const gold=c.createLinearGradient(0,-20,0,20);
  gold.addColorStop(0,'#fffddd');gold.addColorStop(.45,'#ffda60');gold.addColorStop(1,'#f09319');
  const ink='#4b260f';
  c.lineJoin='round';
  c.beginPath();c.arc(0,1,18,0,Math.PI*2);
  c.fillStyle='#163354';c.fill();
  c.strokeStyle=ink;c.lineWidth=6;c.stroke();
  c.strokeStyle=gold;c.lineWidth=3;c.stroke();

  // Only the disk is inset at the two display edges. Its tip still points at
  // the actual horizontal coordinate, never a guessed destination.
  c.beginPath();
  c.moveTo(x-cx,-32);c.lineTo(12,-17);c.lineTo(0,-20);c.lineTo(-12,-17);c.closePath();
  c.strokeStyle=ink;c.lineWidth=5;c.stroke();
  c.strokeStyle='#fffbc7';c.lineWidth=1.8;c.stroke();
  c.fillStyle='#ffb31b';c.fill();
  if(image==='nuke') {
    c.translate(0,1);
    nukeSeal(c);
  } else if(!image) {
    c.save();
    c.rotate(-.38); c.scale(.6,.6);
    drawPaperPlane(c);
    c.restore();
  } else if(image.naturalWidth && image.naturalHeight) {
    const scale=Math.min(29/image.naturalWidth,29/image.naturalHeight,
      36/Math.hypot(image.naturalWidth,image.naturalHeight));
    const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
    c.drawImage(image,-w/2,1-h/2,w,h);
  } else {
    c.fillStyle=gold;
    c.beginPath();c.moveTo(0,-10);c.lineTo(4,-2);c.lineTo(11,1);c.lineTo(4,4);
    c.lineTo(0,12);c.lineTo(-4,4);c.lineTo(-11,1);c.lineTo(-4,-2);c.closePath();c.fill();
  }
  if(count>1) {
    c.translate(cx>screenWidth-32?-15:15,11);
    c.beginPath();c.arc(0,0,9,0,Math.PI*2);
    c.fillStyle='#ba3521';c.fill();
    c.strokeStyle='#fff5aa';c.lineWidth=1.8;c.stroke();
    c.fillStyle='white';c.font='bold 14px sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillText(String(count),0,.5);
  }
  c.restore();
}

/** Current world samples only. Laterally off-screen branches remain on the
 * minimap; clamping them to a corner would suggest a false re-entry point. */
export function drawFlightGuide(c:CanvasRenderingContext2D,points:readonly Point[],camera:number,image?:FlightIcon) {
  if(!points.some(p=>p.y<0)) return;
  const xs=points.filter(p=>p.y<0 && p.x>=camera && p.x<=camera+screenWidth)
    .map(p=>p.x-camera).sort((a,b)=>a-b);
  // A fork starts almost coincident. Merge adjacent badges until there is
  // enough room, without changing the underlying samples or branch order.
  for(let i=0;i<xs.length;) {
    let j=i+1;
    while(j<xs.length && diskX(xs[j]!)-diskX(xs[j-1]!)<50) j++;
    badge(c,(xs[i]!+xs[j-1]!)/2,j-i,image);
    i=j;
  }
}
