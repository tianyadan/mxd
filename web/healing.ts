// The guide uses the same ring and glyphs as a live heal, with a centred icon.
type Context = CanvasRenderingContext2D;
const tau = Math.PI * 2;
export const healGreen = '#55ff94';
export const healDuration = 1160;

export function drawBlessing(c:Context, sprite:HTMLImageElement, x:number, ground:number,
    side:-1|0|1, age:number, reduced:boolean) {
  c.save();
  c.translate(x,ground);
  const t=reduced ? .46 : age;
  c.globalAlpha*=Math.min(1,age*12,(1-age)*4);
  const spread=1-Math.pow(1-t,4);
  const radius=44+spread*43;
  const aura=c.createLinearGradient(0,-132,0,0);
  aura.addColorStop(0,'#0cffca00');
  aura.addColorStop(.8,'#20fbb04a');
  aura.addColorStop(1,'#aafff398');
  c.fillStyle=aura;
  c.fillRect(-radius,-132,radius*2,129);
  c.lineCap='round';
  c.shadowColor='#00ff9d'; c.shadowBlur=6;
  c.strokeStyle='#68ffbc';
  c.lineWidth=2.3;
  c.beginPath(); c.ellipse(0,-5,radius,15,0,0,tau); c.stroke();
  c.strokeStyle='#ffffc5';
  for(let i=0;i<3;i++){
    const a=t*tau+i*tau/3;
    c.beginPath(); c.ellipse(0,-7,radius-8,12,0,a,a+1.3); c.stroke();
  }
  for(let i=0;i<(reduced?4:14);i++){
    const u=(t+i*.39)%1;
    const a=i*2.4+t;
    const px=Math.cos(a)*radius*.92, py=-5-u*106+Math.sin(a)*11;
    const r=Math.sin(u*Math.PI)*(i%3?2.5:6);
    c.strokeStyle=i%3?'#fff9b0':'#b3ffff';
    c.lineWidth=i%3?1.5:3.8;
    c.beginPath(); c.moveTo(px-r,py); c.lineTo(px+r,py);
    c.moveTo(px,py-r); c.lineTo(px,py+r); c.stroke();
  }
  if(sprite.naturalWidth) {
    const size=(side?60:85)*(.78+.22*spread+.07*Math.sin(t*tau));
    const cy=side ? -60-24*spread : -82-9*spread;
    c.shadowColor='#fffca3'; c.shadowBlur=10;
    c.drawImage(sprite,side*106-size/2,cy-size/2,size,size);
  }
  c.restore();
}

export function drawHealNumber(c:Context, text:string, x:number, y:number, age:number, reduced:boolean) {
  c.save();
  c.globalAlpha*=Math.min(1,4*(1-age));
  c.translate(x,y-(reduced?0:age*44));
  const pop=reduced ? 1 : 1+Math.sin(Math.min(age*3,1)*Math.PI)*.16;
  c.scale(pop,pop);
  c.font='900 '+(text.length>5?24:34)+'px "PingFang SC","Microsoft YaHei",system-ui,sans-serif';
  c.textAlign='center'; c.textBaseline='middle'; c.lineJoin='round';
  c.strokeStyle='#00492c'; c.lineWidth=6;
  c.strokeText(text,0,0,165);
  c.fillStyle=healGreen;
  c.fillText(text,0,0,165);
  c.restore();
}
