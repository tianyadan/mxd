import { rendered } from './metrics';
import { FrameGate, prefs } from './preferences';
// Coordinates belong to the 1280 × 720 town. The canvas is decorative and never owns input.
export const townLife = '<canvas class="town-life" width="1280" height="720" aria-hidden="true"></canvas>';
const falls = [
  [108,418,22,92], [177,444,18,68], [313,288,17,57], [997,365,25,65],
  [1095,251,13,51], [829,200,15,40], [755,144,10,36], [469,182,12,36],
] as const;
const { PI, sin, cos } = Math;

export function animateTown(canvas: HTMLCanvasElement): () => void {
  const c = canvas.getContext('2d')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  const gate = new FrameGate();
  const tau = PI * 2;
  function glow(x: number, y: number, r: number, color: string) {
    const light = c.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,color); light.addColorStop(1,'rgba(255,194,62,0)');
    c.fillStyle = light;
    c.fillRect(x-r,y-r,2*r,2*r);
  }
  function water(t: number) {
    for (const [x,y,width,height] of falls) {
      for (let i=0; i<width; i++) {
        const age = (t * (.96 + i % 4 * .11) + i * .342) % 1;
        const left = x + sin(i*18) * width * .45 - (x<300?9:3) * Math.sqrt(age);
        const top = y + height * age * age;
        c.fillStyle = 'rgba(207,252,255,' + sin(PI*age)*.74 + ')';
        c.fillRect(left, top, 1.35, 3 + age*height*.21);
      }
      for (let i=0; i<5; i++) {
        const age = (t*.9 + i*.2) % 1;
        c.beginPath();
        c.ellipse(x+sin(i*8)*width*.34, y+height-3*age, 5+age*13, 1+age*4, 0, 0, tau);
        c.strokeStyle = 'rgba(235,255,255,'+(.56*(1-age))+')';
        c.stroke();
      }
    }
  }
  function forge(t: number) {
    glow(211,348,34+sin(23*t)*3+cos(13*t)*7,'#ffeb4bbf');
    for (let i=0;i<7;i++) {
      const age=(t*.72+i/7)%1;
      c.beginPath();c.arc(203+sin(t*3+i)*12,361-age*45,2.4*(1-age),0,tau);
      c.fillStyle='#fff6a1';c.fill();
    }
  }
  function sky(t:number) {
    // Gliding birds alternate a fast wing beat and a glide.
    for(let i=0;i<4;i++){
      const x=1330-((t*43+i*24)%1450), y=103+34*sin(x*.005)+i%3*10;
      if(x>275 && x<1090) continue;
      const flap=sin(t*9+i)*Math.max(0,cos(t*2+i))*7;
      c.lineWidth=2;c.strokeStyle='#446483';c.beginPath();c.moveTo(x-10,y+flap);
      c.quadraticCurveTo(x-4,y-4,x,y+2);c.quadraticCurveTo(x+4,y-4,x+10,y+flap);c.stroke();
    }
    for (const [x,y] of [[596,187],[676,187],[956,313],[1150,414],[641,134]] as const)
      glow(x,y,22+5*sin(t*4+x),'#ffd345ca');
    // Slower snow behind the stage, large crystals tumbling in front.
    for(let i=0;i<132;i++) {
      const depth=i%6, speed=19+depth*8;
      const y=(t*speed+i*313.7)%775-28;
      const x=(i*691+Math.sin(t*.78+i)*22+y*.22)%1360-44;
      c.beginPath();
      if(i%11===0) {
        c.save(); c.translate(x,y); c.rotate(i+t*.66);
        c.lineWidth=1.45; c.strokeStyle='#ffffffeb'; c.lineCap='round';
        c.shadowColor='#5899dc'; c.shadowBlur=3;
        const r=5+depth;
        for(let j=0;j<6;j++) {
          c.rotate(tau/6);
          c.moveTo(0,0); c.lineTo(0,r);
          c.moveTo(-r*.26,r*.78); c.lineTo(0,r*.55); c.lineTo(r*.26,r*.78);
        }
        c.stroke(); c.restore();
      } else {
        c.arc(x,y,.75+.39*depth,0,tau);
        c.fillStyle='rgba(255,255,255,'+(.45+depth*.1)+')'; c.fill();
      }
    }
  }
  function draw(ms:number) {
    if (!canvas.isConnected) return;
    frame=requestAnimationFrame(draw);
    if(!gate.due(ms) || canvas.closest('#stage')?.querySelector('#panel:not([hidden])')) return;
    rendered(ms);
    c.clearRect(0,0,1280,720);
    const t=ms/1000;
    c.lineWidth=1; water(t);forge(t);if (prefs.petals) sky(t);
  }
  function start() {
    cancelAnimationFrame(frame);
    c.clearRect(0,0,1280,720);
    if(!reduced.matches) frame=requestAnimationFrame(draw);
  }
  start();
  reduced.addEventListener('change',start);
  return () => {cancelAnimationFrame(frame);reduced.removeEventListener('change',start);};
}
