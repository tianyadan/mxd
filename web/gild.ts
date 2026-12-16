import type { Fighter } from '../assets/scripts/online/arena';

// Gold filigree on the ground for the body slot, glints at the outer edges
// of the hat and weapon. Coordinates are in the drawing surface's own units.
export function giltLight(c:CanvasRenderingContext2D,parts:Fighter['gilded'],x:number,feet:number,width:number,
  height:number,ms:number) {
  if(!parts) return;
  const t=ms/950;
  c.save();
  c.translate(x,feet);
  c.shadowColor='#ffac16';
  c.shadowBlur=5;
  if(parts.body) {
    const w=width*.41;
    const stroke=c.createLinearGradient(-w,0,w,0);
    stroke.addColorStop(0,'#ff941eee');
    stroke.addColorStop(.42,'#fff2a2');
    stroke.addColorStop(.52,'#fffada');
    stroke.addColorStop(1,'#ffbb1bee');
    c.strokeStyle=stroke;
    c.lineWidth=Math.max(1,width/80);
    c.beginPath();
    c.ellipse(0,-2,w,w*.135,0,0,2*Math.PI);
    c.stroke();
    c.lineWidth*=1.5;
    c.beginPath();
    for(let i=0;i<4;i++) {
      const a=i*Math.PI/2+t*.6;
      c.moveTo(w*1.08*Math.cos(a),-2+w*.18*Math.sin(a));
      c.ellipse(0,-2,w*1.08,w*.18,0,a,a+1);
    }
    c.stroke();
  }
  if(parts.hat||parts.weapon) {
    c.fillStyle='#fffbcb';
    c.strokeStyle='#ffc122';
    c.lineWidth=1;
    for(let i=0;i<3;i++) {
      const r=Math.max(2,width*.05)*(1+.37*Math.sin(2.6*t+i*2));
      const h=parts.weapon?[.72,.54,.17]:[.76,.93,.81];
      c.save();
      c.translate(width*(i===0?-.34:i===1?.25:.38),-height*h[i]!+r*.5*Math.sin(t+i*2));
      c.rotate(i*.28-.24);
      c.beginPath();
      c.moveTo(0,-1.32*r);
      for(let j=0;j<4;j++) {
        c.quadraticCurveTo(r*.16,-r*.14,r*1.32,0);
        c.rotate(Math.PI*.5);
      }
      c.stroke();
      c.fill();
      c.restore();
    }
  }
  c.restore();
}
