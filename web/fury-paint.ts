import type { ProjectileStyle, flightRibbon } from './projectile';
import { effectScale } from './preferences';

type Canvas = CanvasRenderingContext2D;
type Ink = string | CanvasGradient;
export type Wake = ReturnType<typeof flightRibbon>;
export interface Fury {
  launch(p:Brush,t:number):void;
  trail(p:Brush,wake:Wake,spin:number):void;
  model(p:Brush,spin:number,angle:number,sprite:HTMLImageElement):void;
  burst(p:Brush,t:number):void;
}

export const {PI,sin,cos}=Math;
export const tau=PI*2;
export const unit=(n:number)=>Math.max(0,Math.min(n,1));
export const ease=(n:number)=>1-(1-unit(n))**3;
export const candy=['#fa4a65','#ffaf3b','#fdfa55','#55efaa','#49cfff','#c584ff'];
const paths=new Map<string,Path2D>();

// Motifs use fixed local drawing units. Only the caller sets scale and world
// position, so the same artwork fits the book, the arena and smaller forks.
export class Brush {
  readonly detail=effectScale();
  constructor(readonly c:Canvas,readonly fx:ProjectileStyle,readonly branch:number) {}

  push(x=0,y=0,angle=0,sx=1,sy=sx) {
    const c=this.c;
    c.save();c.translate(x,y);c.rotate(angle);c.scale(sx,sy);
  }
  pop(){this.c.restore()}

  gradient(y1:number,y2:number,...inks:string[]) {
    const g=this.c.createLinearGradient(0,y1,0,y2);
    inks.forEach((ink,i)=>g.addColorStop(i/(inks.length-1),ink));
    return g;
  }

  private paint(fill:Ink,edge?:Ink,width=1.5,path?:Path2D) {
    const c=this.c;
    if(fill) {
      c.fillStyle=fill;
      if(path)c.fill(path);else c.fill();
    }
    if(edge){
      c.strokeStyle=edge;c.lineWidth=width;
      if(path)c.stroke(path);else c.stroke();
    }
  }
  // Only cache constant paths; animated contours use the live canvas.
  shape(d:string,fill:Ink,edge?:Ink,width?:number) {
    let path=paths.get(d);
    if(!path)paths.set(d,path=new Path2D(d));
    this.paint(fill,edge,width,path);
  }
  oval(x:number,y:number,w:number,h:number,fill:Ink,edge?:Ink,width?:number,angle=0) {
    const c=this.c;
    c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);
    this.paint(fill,edge,width);
  }
  halo(x:number,y:number,r:number,color:string) {
    const c=this.c;
    const glow=c.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,color);glow.addColorStop(1,color.slice(0,7)+'00');
    c.fillStyle=glow;c.fillRect(x-r,y-r,2*r,2*r);
  }
  star(x:number,y:number,r:number,angle=0,ink='#fffddc') {
    this.push(x,y,angle,r*.1);
    this.shape('M-10 0Q-1 0 0 -13Q1 0 10 0Q1 0 0 13Q-1 0 -10 0',ink);
    this.pop();
  }
  emblem(img:HTMLImageElement,width:number,x=0,y=0) {
    if(!img.naturalWidth||!img.naturalHeight){this.star(x,y,width*.39);return}
    const f=width/Math.max(img.naturalWidth,img.naturalHeight);
    const w=img.naturalWidth*f,h=img.naturalHeight*f;
    this.c.drawImage(img,x-w*.5,y-h*.5,w,h);
  }

  // Taper each side along the polyline normal rather than drawing a straight
  // chord across the apex. Width is the half-width at the front.
  band(wake:Wake,ink:string,width:number,offset=0,wave=0,phase=0) {
    const c=this.c, head=wake[0]!,tail=wake[wake.length-1]!;
    const grad=c.createLinearGradient(tail.x,tail.y,head.x,head.y);
    grad.addColorStop(0,ink+'00');grad.addColorStop(.6,ink+'da');grad.addColorStop(1,ink);
    c.beginPath();
    for(const side of [-1,1]){
      for(let i=0;i<wake.length;i++) {
        const q=wake[side===1?i:wake.length-1-i]!, w=q.weight;
        const d=(this.fx.radius/22)*(width*side*(.18+.82*w)+offset+wave*sin(10*w-phase));
        c.lineTo(q.x+d*q.nx,q.y+d*q.ny);
      }
    }
    c.closePath();c.fillStyle=grad;c.fill();
  }
  // Place a decoration by distance behind the head, even on a coarsely
  // sampled trajectory. The caller restores the transform after painting.
  along(wake:Wake,w:number,offset:number,angle:number,scale:number) {
    const i=wake.findIndex(q=>q.weight<=w);
    if(i<1)return false;
    const a=wake[i-1]!,b=wake[i]!,t=(a.weight-w)/(a.weight-b.weight);
    const d=offset*this.fx.radius/22;
    this.push(a.x+(b.x-a.x)*t+d*b.nx,a.y+(b.y-a.y)*t+d*b.ny,angle,scale);
    this.c.globalAlpha*=Math.min(1,w*2.4);
    return true;
  }
  leaf(x:number,y:number,r:number,a:number,color:string,edge='#085439') {
    this.push(x,y,a,r*.05);
    this.shape('M0 0Q-17 -14 4 -23Q11 -6 0 0',color,edge,1.1);
    this.shape('M0 0Q-4 -10 3 -21L-1 -12Z','#fffccb','#ffff93',1);
    this.pop();
  }
  wing(x:number,y:number,angle:number,side:number,f:number,light:string,shade:string) {
    this.push(x,y,angle*side,side*f,f);
    const plumes=this.gradient(-33,14,'#fffde8',light,shade);
    for(let i=0;i<4;i++){
      this.push(0,0,i*.29,1-.12*i);
      this.shape('M0 0Q18 -4 43 -32Q43 -4 4 6Z',plumes,shade,2.6);
      this.shape('M1 1Q22 -3 42 -30Q24 -5 2 4Z','#ffffe1');
      this.pop();
    }
    this.pop();
  }
}
