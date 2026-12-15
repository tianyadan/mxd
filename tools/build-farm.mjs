import { createCanvas, Path2D } from '@napi-rs/canvas';
import { copyFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

function token() {
  const frame=createCanvas(192,192), c=frame.getContext('2d');
  c.translate(96,94);
  function palette(...colors) {
    const fill=c.createLinearGradient(-28,-84,32,84);
    colors.forEach((v,i)=>fill.addColorStop(i/(colors.length-1),v));
    return fill;
  }
  function disc(y,r,paint) {
    c.fillStyle=paint;c.beginPath();c.arc(0,y,r,0,Math.PI*2);c.fill();
  }
  disc(4,92,'#88350c');
  disc(0,89,palette('#ffffca','#ffe449','#ff9015','#fff07a'));
  disc(0,76,'#ce650c');
  disc(2,72,palette('#156049','#2a974b','#87c039'));
  for(let i=0;i<24;i++) {
    c.rotate(Math.PI/12);c.fillStyle='#fffccd';c.fillRect(-2,-87,4,7);
  }
  function raised(shape) {
    const p=new Path2D(shape);
    c.save();c.translate(0,4);c.lineWidth=5;c.strokeStyle='#734618';c.stroke(p);c.restore();
    c.strokeStyle='#fffeaf';c.lineWidth=3;c.stroke(p);
    c.fillStyle=palette('#ffffd9','#fff044','#ffae1e');c.fill(p);
  }
  raised('M-7 43 Q-4 20 -17 -3 Q2 5 3 16 Q6 2 23 -14 Q9 5 8 43Z');
  raised('M5 1 Q-3 -40 51 -42 Q48 -4 19 -4 L33 -24Z');
  raised('M-6 7 Q-5 -27 -52 -24 Q-48 10 -19 9 L-35 -9Z');
  raised('M-38 39 Q0 20 38 39 Q3 57 -38 39Z');
  return frame;
}

// A low-contrast grass verge follows the outer furrows. No solid platform
// underneath the plots, so the original meadow shows between individual beds.
function verge() {
  const frame=createCanvas(896,500),c=frame.getContext('2d');
  c.translate(448,250);
  let seed=393;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function oval(x,y,w,h,angle,color) {
    c.beginPath();c.ellipse(x,y,w,h,angle,0,2*Math.PI);c.fillStyle=color;c.fill();
  }
  for(const sx of [-1,1]) for(const sy of [-1,1]) {
    for(let i=0;i<300;i++) {
      const d=rand(), r=rand()*14, x=sx*(400*d+r),y=sy*(208*(1-d)+r);
      oval(x,y,rand()*18+4,rand()*6+1,0,rand()>.5?'#52701c0e':'#f3bb5c17');
    }
    for(let i=0;i<54;i++) {
      const d=rand(),r=rand()*18,x=sx*(400*d+r),y=sy*(208*(1-d)+r*.7);
      oval(x,y,8,2,0,'#53730d40');
      for(let j=0;j<5;j++) {
        const a=rand()*2-1,l=rand()*5+2;
        oval(x+Math.sin(a)*l,y-Math.cos(a)*l,1.6,l,a,['#8ba824','#688d28','#accc25','#cadf42','#eff464'][j]);
      }
      if(rand()<.14) {
        const mid=y-7;
        for(let k=0;k<5;k++) {
          const angle=k*2*Math.PI/5;
          oval(x+Math.cos(angle)*3,mid+Math.sin(angle)*2,2.3,1.8,angle,'#fffde2');
        }
        oval(x,mid,2.3,1.6,0,'#ffad19');
      }
    }
  }
  return frame;
}

export async function buildFarm(output) {
  const file=name=>path.join(output,'farm',name+'.webp');
  for(const [name,target] of [['machine','machine'],...Array.from({length:4},(_,i)=>['bed-'+i,'soil-'+i])]) {
    await copyFile(new URL('../art-source/farm/'+name+'.webp',import.meta.url),file(target));
  }
  await writeFile(file('token'),await token().encode('webp',94));
  await writeFile(file('field'),await verge().encode('webp',90));
}
