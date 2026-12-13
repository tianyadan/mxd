import { rendered } from './metrics';
import { FrameGate, prefs } from './preferences';
// Coordinates belong to the 1280 × 720 town. The canvas is decorative and never owns input.
export const townLife = '<canvas class="town-life" width="1280" height="720" aria-hidden="true"></canvas>';
const falls = [
  [248, 521, 53, 113], [369, 609, 24, 88], [756, 542, 37, 104],
  [884, 449, 29, 85], [937, 405, 20, 74], [1088, 296, 15, 58],
  [751, 144, 13, 55], [782, 211, 20, 67], [1057, 234, 15, 57],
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
    const hit = (t+.15) % 2.25;
    glow(271,398,35+sin(23*t)*3+cos(13*t)*7,'#ffeb4bbf');
    // Lift, accelerate, strike the anvil, then recoil about the smith's hand.
    const swing = hit < .32 ? .16*sin(hit*PI/.32) : hit < 1.4 ? 0 :
      hit < 2 ? -1.18*(hit-1.4)/.6 : -1.18*(1-Math.pow((hit-2)/.25,2));
    c.save();
    c.translate(283,423); c.rotate(swing);
    c.lineWidth=2; c.strokeStyle='#652e13'; c.fillStyle='#f0a150';
    c.fillRect(0,-2,28,5); c.strokeRect(0,-2,28,5);
    c.fillStyle='#586b8b'; c.fillRect(18,-11,14,21); c.strokeRect(18,-11,14,21);
    c.fillStyle='#d3e9f7'; c.fillRect(19,-9,12,4);
    c.restore();
    if (hit<.45) {
      glow(308,431,28*(1-hit),'#fffbd7');
      for (let i=0;i<12;i++) {
        c.fillStyle = i%2?'#fffab4':'#ff962b';
        c.fillRect(307+cos(i*7)*hit*92,431-hit*(40+i*12)+hit*hit*160,2,4);
      }
    }
    for (let i=0;i<5;i++) {
      const age=(t*.52+i/5)%1;
      c.beginPath();c.arc(181+age*17+sin(t*4+i)*3,283-age*55,5+age*11,0,tau);
      c.fillStyle='rgba(255,251,235,'+(.4*(1-age))+')';c.fill();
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
    // Docked airship propeller, brass hub and spinning wooden blades.
    c.save(); c.translate(1227,447); c.rotate(t*7);
    for(let i=0;i<3;i++){
      c.rotate(tau/3); c.fillStyle='#9f5423'; c.strokeStyle='#ffe696';c.lineWidth=1.5;
      c.beginPath();c.ellipse(0,-10,3.2,11,.15,0,tau);c.fill();c.stroke();
    }
    c.beginPath(); c.arc(0,0,5,0,tau);c.fillStyle='#ffe071';c.fill();c.restore();
    for (const [x,y] of [[576,312],[665,312],[381,454],[677,450],[617,154]] as const)
      glow(x,y,22+5*sin(t*4+x),'#ffd345ca');
    for(let i=0;i<34;i++){
      const age=(t*(.055+i%4*.008)+i*.618)%1;
      const x=(i*83+age*270+sin(age*18+i)*26)%1360-42;
      const y=age*795-34+sin(i*2+age*29)*9;
      c.save();c.translate(x,y);c.rotate(age*18+i);
      c.beginPath();c.ellipse(0,0,3+i%5,1+Math.abs(cos(t*4+i))*2.2,0,0,tau);
      c.fillStyle=['#ffaecc','#fff7d7','#feccde','#e9f59b'][i%4]!;c.fill();c.restore();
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
