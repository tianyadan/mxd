import { glint } from './festival-paint';
import { effectScale } from './preferences';

type Canvas = CanvasRenderingContext2D;
export const criticalDuration = 1050;
export const criticalRed = '#ff3131';
const ink = '#32112c';
const unit = (n:number) => Math.max(0,Math.min(n,1));
const ease = (n:number) => 1-(1-unit(n))**3;
const numberWidth = (text:string) => 36*text.length-8;
const maxWidth = 158;
const peakScale = 1.28;
// Include the inclined strokes and the outer keyline at maximum scale.
export const criticalMargin = (text:string) => Math.ceil((Math.min(maxWidth,numberWidth(text))/2+14)*peakScale);

// Cut corners and open counters on a 28 × 40 grid. Tracing the whole value
// as one path keeps the broad outline behind every digit, even at phone size.
const digits = [
  [[7,0,21,0,28,7,28,33,21,40,7,40,0,33,0,7],[10,10,18,10,18,30,10,30]],
  [[0,8,12,0,21,0,21,31,28,31,28,40,0,40,0,31,10,31,10,13,0,19]],
  [[0,7,7,0,21,0,28,7,28,19,10,30,28,30,28,40,0,40,0,25,18,14,18,9,10,9,10,14,0,14]],
  [[0,0,21,0,28,7,28,16,24,20,28,24,28,33,21,40,0,40,0,30,18,30,18,24,6,24,6,16,18,16,18,10,0,10]],
  [[11,0,22,0,10,22,17,22,17,13,26,13,26,22,30,22,30,31,26,31,26,40,16,40,16,31,0,31,0,21]],
  [[0,0,28,0,28,10,10,10,10,15,21,15,28,22,28,33,21,40,0,40,0,30,18,30,18,24,0,24]],
  [[7,0,27,0,27,9,10,9,10,14,22,14,28,20,28,33,21,40,7,40,0,33,0,7],[10,23,18,23,18,31,10,31]],
  [[0,0,28,0,28,10,14,40,3,40,17,10,0,10]],
  [[7,0,21,0,28,7,28,16,24,20,28,24,28,33,21,40,7,40,0,33,0,24,4,20,0,16,0,7],
    [10,9,18,9,18,16,10,16],[10,24,18,24,18,31,10,31]],
  [[7,0,21,0,28,7,28,33,21,40,1,40,1,31,18,31,18,26,6,26,0,20,0,7],[10,9,18,9,18,17,10,17]],
];

function polygon(c:Canvas,points:number[],x=0,y=0) {
  c.moveTo(x+points[0]!,y+points[1]!);
  for(let i=2;i<points.length;i+=2) c.lineTo(x+points[i]!,y+points[i+1]!);
  c.closePath();
}

function burst(c:Canvas,w:number,t:number,reduced:boolean) {
  c.save();
  const open=ease(t/.18);
  c.globalAlpha*=unit((.5-t)*5);
  if(!reduced) {
    const count=Math.round(12*effectScale()),d=ease(t/.45);
    for(let i=0;i<count;i++) {
      const a=i*2.4+.23, r=(i%3?5:8)*(1-d*.76);
      const x=Math.cos(a)*(w+20+d*64),y=Math.sin(a)*(37+d*43)+t*t*64;
      glint(c,x,y,r+2,'#fc4719');
      glint(c,x,y,r,'#fff797');
    }
  }
  c.scale(.72+.28*open,.7+.3*open);
  const spikes=[-w-47,7,-w-8,-6,-w-33,-34,-w+4,-22,-w+1,-42,-w*.4,-26,
    -w*.35,-55,0,-28,w*.55,-46,w*.55,-26,w+43,-46,w+11,-11,w+51,-6,
    w+17,6,w+30,25,w,18,w+8,48,w*.44,23,w*.14,49,-w*.12,24,-w*.65,39,
    -w*.6,24,-w-31,44,-w-11,14];
  c.beginPath();polygon(c,spikes);
  c.lineWidth=5;c.strokeStyle=ink;c.stroke();
  c.lineWidth=2;c.strokeStyle='#fff2a5';c.stroke();
  const fire=c.createLinearGradient(0,-44,0,44);
  fire.addColorStop(0,'#ff3228');fire.addColorStop(.4,'#ffb216');fire.addColorStop(1,'#ff1941');
  c.fillStyle=fire;c.fill();
  c.scale(.83,.8);
  c.beginPath();polygon(c,spikes);
  c.fillStyle='#fffd91';c.fill();
  c.restore();
}

export function drawCriticalNumber(c:Canvas,text:string,x:number,y:number,age:number,reduced:boolean) {
  // Snap out, rebound, then hold long enough to read past the projectile flash.
  const t=reduced ? .17 : age;
  const pop=reduced ? 1 : peakScale-.6*(1-ease(t/.085))-.36*ease((t-.085)/.14)+.08*ease((t-.225)/.11);
  const width=numberWidth(text);
  const fit=Math.min(1,maxWidth/width);
  const half=width*fit/2;
  const rise=reduced ? 0 : unit((y-168)/72)*(16*ease(t/.16)+t*56);
  c.save();
  c.globalAlpha*=unit((1-age)*4);
  c.translate(x,y-rise);
  c.rotate(-.07-.05*(pop-1));
  c.scale(pop,pop);
  c.lineJoin='round';
  if(t<.5) burst(c,Math.max(30,half),t,reduced);
  c.save();
  c.transform(fit,0,-.18,1,0,0);
  c.beginPath();
  for(let i=0;i<text.length;i++) {
    for(const contour of digits[Number(text[i])]!) polygon(c,contour,i*36-width/2,-20);
  }
  c.strokeStyle='#fff9c9';c.lineWidth=16;c.stroke();
  c.strokeStyle=ink;c.lineWidth=13;c.stroke();
  c.strokeStyle=criticalRed;c.lineWidth=7;c.stroke();
  c.strokeStyle='#8a1030';c.lineWidth=2.5;c.stroke();
  const face=c.createLinearGradient(0,-20,0,20);
  face.addColorStop(0,'#ffffff');face.addColorStop(.22,'#fffba2');
  face.addColorStop(.46,'#ffdf31');face.addColorStop(.48,'#ffac09');
  face.addColorStop(.87,'#ff6213');face.addColorStop(1,'#ffb737');
  c.fillStyle=face;c.fill('evenodd');
  c.restore();
  glint(c,half+4,-22,6+3*Math.sin(t*18),'white');
  glint(c,-half,18,5,'#fff9cd');
  c.restore();
}
