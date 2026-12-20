import type { FashionGlow } from '../assets/scripts/online/smith';

// One restrained ring, with a side for each +12 slot. Two matching colors
// produce one continuous light. With one slot the tint wraps all the way.
const colors=['','#54daf4','#55edbb','#ac94ff','#ff8eb0','#ffca62','#f3df7d','#f4ae77','#ff9674'];
export function glowKey(glow?:FashionGlow) {
  const index=(part:FashionGlow['hat'])=>part?1+part.tier+(part.gilded?4:0):0;
  const body=index(glow?.body),hat=index(glow?.hat);
  return body||hat ? String(body||hat)+String(hat||body) : '';
}
export function footLight(c:CanvasRenderingContext2D,key:string,x:number,y:number,width:number,ms:number) {
  const left=colors[Number(key[0])],right=colors[Number(key[1])];
  if(!left||!right) return;
  const r=width/2,h=r*.135, phase=ms/2700;
  c.save();
  c.translate(x,y);
  c.globalAlpha*=.81+.055*Math.sin(phase*2);
  const rim=c.createLinearGradient(-r,0,r,0);
  rim.addColorStop(0,left);
  rim.addColorStop(.38,left);
  rim.addColorStop(.5,'#fffce0');
  rim.addColorStop(.62,right);
  rim.addColorStop(1,right);
  c.fillStyle=rim;
  c.strokeStyle=rim;
  c.lineCap='round';
  c.shadowColor=left;
  c.shadowBlur=r*.085;
  c.beginPath();
  c.ellipse(0,0,r,h,0,0,Math.PI*2);
  c.lineWidth=Math.max(1.3,r*.035);
  c.stroke();
  c.save();
  c.globalAlpha*=.17;
  c.fill();
  c.restore();
  c.shadowColor=right;
  c.lineWidth=Math.max(.8,r*.013);
  c.beginPath();
  c.ellipse(0,0,r*.86,h*.75,0,0,Math.PI*2);
  c.stroke();
  // Two slowly travelling highlights, confined to the contact shadow.
  c.shadowBlur=0;
  c.fillStyle='#fffde9';
  for(const angle of [phase,phase+Math.PI]) {
    const dx=Math.cos(angle)*r,dy=Math.sin(angle)*h, size=r*.044;
    c.beginPath();
    c.moveTo(dx,dy-size);
    c.lineTo(dx+size*1.3,dy);
    c.lineTo(dx,dy+size);
    c.lineTo(dx-size*1.3,dy);
    c.closePath();
    c.fill();
  }
  c.restore();
}

export function giltLight(c:CanvasRenderingContext2D,part:'weapon'|'hat',x:number,feet:number,width:number,
  height:number,ms:number) {
  const t=ms/950;
  c.save();
  c.translate(x,feet);
  c.shadowColor='#ffac16';
  c.shadowBlur=5;
  c.fillStyle='#fffbcb';
  c.strokeStyle='#ffc122';
  c.lineWidth=1;
  for(let i=0;i<3;i++) {
    const r=Math.max(2,width*.05)*(1+.37*Math.sin(2.6*t+i*2));
    const h=part==='weapon'?[.72,.54,.17]:[.76,.93,.81];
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
  c.restore();
}
