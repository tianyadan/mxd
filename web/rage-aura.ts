import { effectScale } from './preferences';

type Canvas=CanvasRenderingContext2D;
const turn=2*Math.PI;

// The avatar's prone frame is 123 × 78 world pixels. Both passes share its
// baseline and facing. Keep the centre clear for the eyes and angle guide.
export function drawRage(c:Canvas,ms:number,dir:number,charge:number,front:boolean) {
  const time=ms/1000, pulse=Math.sin(time*5.4), detail=effectScale();
  c.save();
  c.scale(dir,1);
  if(!front) {
    c.save();
    c.translate(0,-34);
    c.scale(1,.73);
    const glow=c.createRadialGradient(0,0,18,0,0,69+pulse*2);
    glow.addColorStop(0,'#fff69158');glow.addColorStop(.49,'#ffc50eda');
    glow.addColorStop(.75,'#ff6b007a');glow.addColorStop(1,'#ff850000');
    c.fillStyle=glow;c.fillRect(-72,-72,144,144);
    c.restore();
    // Irregular licks bend towards the rising air. The gold core trails
    // each tip by a few samples, so the two layers never move in lockstep.
    const n=detail<.5?9:15;
    for(let i=0;i<n;i++) {
      const u=i/(n-1)*2-1, x=u*53, offset=i*2.4;
      const life=(time*(1.4+.29*Math.sin(offset))+i*.618)%1;
      const curl=Math.sin(life*5.8+offset)*5;
      const h=(83-41*u*u)*(1+.055*pulse+.065*charge);
      const y=-(h-13+13*Math.sin(life*Math.PI));
      const rootY=-5-17*(1-u*u);
      const tip=x+u*5+curl, width=8+4*Math.cos(offset);
      c.save();
      c.globalAlpha*=.4+.6*Math.sin(life*Math.PI);
      for(let pass=0;pass<2;pass++) {
        const top=y+pass*8, end=tip-pass*curl*.58;
        const grad=c.createLinearGradient(0,rootY,0,top);
        grad.addColorStop(0,pass?'#fff5a0':'#ffbe06');
        grad.addColorStop(.61,pass?'#fff455':'#ff9b03');
        grad.addColorStop(1,pass?'#fffbd256':'#f04b08a6');
        c.fillStyle=grad;
        const r=width*(pass?.62:1);
        c.beginPath();c.moveTo(x-r,rootY);
        c.bezierCurveTo(x-r*1.7,y*.74,end-6-curl,y*.7,end,top);
        c.bezierCurveTo(end-2,y*.76,x+2*r+curl,y*.65,x+r,rootY);
        c.closePath();c.fill();
      }
      c.restore();
    }
  }
  // Two broken, counter-rotating gold filaments curve behind the figure and
  // emerge at the feet. Draw only the near portions on top of the sprite.
  c.lineCap='round';
  for(let j=0;j<2;j++) {
    const y=j===0?-10:-8, rx=56+4*j, ry=8-j;
    const phase=(time*(j?-.7:.9)+.45*j+10)%1;
    const steps=detail<.5?14:26;
    for(let k=0;k<steps;k++) {
      const a=(k/steps-Number(!front))*Math.PI, b=a+Math.PI/steps;
      const shine=.5+.5*Math.cos(a-turn*phase);
      if(shine<.14) continue;
      const py=(t:number)=>y+Math.sin(t)*ry+(j?1:-1)*Math.cos(t)*6;
      c.beginPath();c.moveTo(Math.cos(a)*rx,py(a));c.lineTo(Math.cos(b)*rx,py(b));
      c.lineWidth=1+shine*3;c.strokeStyle='#ff8405bd';c.stroke();
      c.lineWidth=.4+shine*1.9;c.strokeStyle=shine>.76?'#fffde0':'#ffec55';c.stroke();
    }
  }
  const count=Math.round((front?10:16)*detail);
  for(let i=0;i<count;i++) {
    const v=(i*.618+time*(.7+i%4*.12))%1;
    const side=i%2?1:-1;
    const x=side*((front?43:25)+(i*7%16)+6*Math.sin(v*4+i));
    const y=-3-v*(87-.36*Math.abs(x));
    const r=(1.9+i%4*.52)*Math.sin(Math.PI*v);
    c.save();c.translate(x,y);c.rotate(.3*side+time*.65);
    c.beginPath();c.moveTo(0,-r*1.8);c.lineTo(r*.36,-r*.3);c.lineTo(r,0);
    c.lineTo(r*.36,r*.3);c.lineTo(0,r*1.8);c.lineTo(-r*.36,r*.3);
    c.lineTo(-r,0);c.lineTo(-r*.36,-r*.3);c.closePath();
    c.lineWidth=1.6;c.strokeStyle='#ff811a';c.stroke();c.fillStyle='#fffad4';c.fill();
    c.restore();
  }
  c.restore();
}
