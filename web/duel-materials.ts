import { highlandArt } from './duel-highland-art';
import { frontierArt } from './duel-frontier-art';
import { christmasArt } from './duel-christmas';
import type { DuelMap, Solid, XY } from '../assets/scripts/online/duel-shapes';
import { earlyArt } from './duel-early-art';
import { lateArt } from './duel-late-art';

type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const tau = Math.PI * 2;

// Rebuilding the layer after a seek or quality change must not move a single
// piece of the artwork. The decoration seed never participates in combat.
export function noise(seed:number) {
  let n = seed;
  return () => ((n = (Math.imul(n,1664525) + 1013904223) >>> 0) / 4294967296);
}

function grad(c:Ctx, y:number, bottom:number, ...stops:string[]) {
  const paint = c.createLinearGradient(0,y,0,bottom);
  stops.forEach((s,i)=>paint.addColorStop(i/(stops.length-1),s));
  return paint;
}

function contour(c:Ctx, points: XY[]) {
  c.beginPath();
  for(const [x,y] of points) c.lineTo(x,y);
}

function poly(c:Ctx, points: XY[], color: Paint) {
  contour(c,points); c.closePath();
  c.fillStyle=color; c.fill();
}

function line(c:Ctx, points: XY[], color: Paint, weight=1) {
  contour(c,points);
  c.strokeStyle=color; c.lineWidth=weight; c.stroke();
}

function oval(c:Ctx,x:number,y:number,rx:number,ry:number,color:Paint,rotation=0) {
  c.fillStyle=color; c.beginPath(); c.ellipse(x,y,rx,ry,rotation,0,tau); c.fill();
}

type Face = {
  c:Ctx; map:DuelMap; rng:()=>number; left:number; right:number; top:number; bottom:number;
  surface:(x:number)=>number;
};

// Chipped facets and deep seams, with a rough basalt variant whose gaps
// expose a molten core. Shared vertices keep veins joined across rows.
function strata({c, map, rng, left, right, top, bottom}:Face) {
  const [cap,mid,deep,accent] = map.colors;
  const lava=map.material==='volcanic', frozen=map.material==='ice', gem=map.material==='crystal';
  const span=gem?30:frozen?50:58;
  const depth=gem||frozen?45:28;
  const n=Math.ceil((right-left)/span)+3;
  const row=(y:number,offset:number) => Array.from({length:n},(_,i):XY=>[
    left + span*(i-1.5+offset+.45*rng()), y+depth*(rng()-.5)*.7,
  ]);
  if (lava) {
    c.fillStyle=grad(c,top,bottom,deep,accent,cap,accent,deep); c.fillRect(left,top,right-left,bottom-top);
  }
  let upper=row(top-depth,0);
  for(let j=0;top+j*depth<bottom+depth;j++) {
    const lower=row(top+j*depth,j%2?.4:0);
    for(let i=1;i<n;i++) {
      const a=upper[i-1]!, b=upper[i]!, d=lower[i]!, e=lower[i-1]!;
      const x=(a[0]+b[0]+d[0]+e[0])/4, y=(a[1]+b[1]+d[1]+e[1])/4;
      const core:XY=[x+span*(rng()-.5)*.54,y+depth*(rng()-.5)*.4];
      const shape=[a,b,d,e];
      if(lava) for(let q=0;q<shape.length;q++) {
        const [vx,vy]=shape[q]!, k=.95-.13*rng();
        shape[q]=[x+(vx-x)*k,y+(vy-y)*k];
      }
      poly(c,shape,grad(c,y-depth*.6,y+depth*.6,rng()<.55?mid:deep,deep));
      c.strokeStyle=lava?'#320e24b3':'#170c2c4d';c.lineWidth=1.6;c.stroke();
      const [u,v,w,z]=shape as [XY,XY,XY,XY];
      poly(c,[u,v,core],rng()<.32 ? cap+'50' : '#ffedd522');
      poly(c,[z,u,core],rng()<.4 ? accent+'2e' : '#fff9ca0f');
      poly(c,[v,w,core],rng()<.5 ? deep+'72' : '#0915483a');
      line(c,[z,u,v],gem||frozen?'#deffff80':'#ffe5a438',1.3);
      if (gem || frozen) {
        line(c,[u,core,w],'#e7fdff67',.8);
        if (rng()<.36) poly(c,[u,core,[x,y+3]],'#e7feff40');
      } else if (!lava && rng()<.4) {
        for(let k=0;k<4;k++) oval(c,x+7*k-13,y+rng()*8,1+3*rng(),1.3,'#2a182f61');
      }
    }
    upper=lower;
  }
  if(gem||frozen) {
    for(let x=left;x<right;x+=8+rng()*36) {
      const y=top+rng()*(bottom-top);
      line(c,[[x-2,y],[x+2,y]],'#ffffffba');
      line(c,[[x,y-4],[x,y+4]],'#ffffffb0');
    }
  }
}

function stud(c:Ctx,x:number,y:number,r:number) {
  oval(c,x,y+1.5,r+1.5,r+1.5,'#23142599');
  oval(c,x,y,r,r,grad(c,y-r,y+r,'#fff9ce','#f6ba56','#713521'));
  oval(c,x-r*.25,y-r*.32,r*.44,r*.3,'#fffbdd');
}

// Overlapping boards, riveted copper panels and old masonry share a seam
// layout. The grain, hardware, bevel and joint spacing change with material.
function panels({c,map,rng,left,right,top,bottom}:Face) {
  const [cap,mid,deep,accent]=map.colors;
  const brass=map.material==='brass', wood=map.material==='timber';
  const h=brass?56:wood?22:28;
  const w=brass?112:wood?158:65;
  for(let j=0,y=top+4-h;y<bottom;j++,y+=h) {
    for(let x=left-(j%2)*w*.5;x<right;x+=w) {
      const face=grad(c,y,y+h,mid,mid,deep);
      c.fillStyle=deep;c.fillRect(x,y,w,h);
      c.fillStyle=face;c.beginPath();c.roundRect(x+1,y+1,w-2,h-2,wood?4:brass?2:6);c.fill();
      c.fillStyle= rng()<.5 ? '#fff3af17' : '#230d3621'; c.fill();
      line(c,[[x+3,y+h-4],[x+3,y+4],[x+w-5,y+4]],cap+'a0',1.8);
      line(c,[[x+w-3,y+4],[x+w-3,y+h-3],[x+4,y+h-3]],'#160c2466',2);
      if(wood) {
        const knot=x+32+rng()*(w-64);
        for(let z=0;z<4;z++) {
          const py=y+6+z*3;
          c.beginPath();c.moveTo(x+6,py);
          c.bezierCurveTo(knot-33,py+rng()*3,knot-11,py+z-3,knot,py+z*2-4);
          c.bezierCurveTo(knot+23,py+z*2-4,knot+8,py-2,x+w-4,py);
          c.strokeStyle=z===0?'#ffdb9055':'#3c132c51';c.lineWidth=1;c.stroke();
        }
        oval(c,knot,y+10,9,2.1,'#50232c68');
        oval(c,knot-1,y+10,4,1,'#32173291');
        stud(c,x+8,y+10,2.2);
      } else if(brass) {
        for(const sx of [x+9,x+w-10]) for(const sy of [y+10,y+h-10]) stud(c,sx,sy,3.5);
        if((Math.round((x-left)/w)+j)%3===0) {
          for(let a=0;a<6;a++) {
            const px=x+28+a*10;
            line(c,[[px,y+19],[px-5,y+40]],'#ffd18b88',6);
            line(c,[[px,y+17],[px-5,y+38]],'#2a192c',5);
          }
        } else {
          const cx=x+w/2,cy=y+h/2;
          oval(c,cx,cy,18,18,'#ffda7777');
          oval(c,cx,cy-1,16,16,deep);
          oval(c,cx,cy-1,13.5,13.5,grad(c,cy-15,cy+13,'#100c24',accent));
          for(let a=0;a<3;a++) line(c,[[cx-12,cy-6+a*6],[cx+12,cy-6+a*6]],deep,2);
          oval(c,cx-5,cy-8,6,1.4,'#fffed6a3',-.5);
        }
      } else {
        const dx=x+12+32*rng();
        if(rng()<.27) line(c,[[dx,y+1],[dx+8,y+9],[dx+5,y+13],[dx+12,y+18]],'#25153199',1.4);
        else for(let k=0;k<5;k++) oval(c,x+10+42*rng(),y+10+10*rng(),2*rng(),1,'#140f273d');
      }
    }
  }
  if(brass || wood) {
    for(let x=left+24;x<right;x+=brass?210:133) {
      c.fillStyle='#16103266'; c.fillRect(x-2,top,22,bottom-top);
      const rail=c.createLinearGradient(x,0,x+16,0);
      [deep,cap,mid,mid,deep].forEach((s,i)=>rail.addColorStop(i/4,s));
      c.fillStyle=rail; c.fillRect(x,top,16,bottom-top);
      for(let y=top+30;y<bottom;y+=36) stud(c,x+8,y,3);
    }
  }
}

function dunes({c,map,rng,top,left,right,bottom}:Face) {
  const [cap,mid,deep] = map.colors;
  for(let k=0,y=top-3;y<bottom+12;k++) {
    const next=y+9+rng()*12;
    const edges:XY[]=[];
    for(let x=left;x<right+14;x+=13) {
      edges.push([x,y+Math.sin(x/44+k*.43)*5+Math.cos(x/17)*2+rng()]);
    }
    poly(c,[...edges,[right+18,next+24],[left,next+24]],grad(c,y,next,k%2?mid:cap,deep));
    line(c,edges,'#ffe494a8',1.2);
    for(let i=0;i<edges.length;i++) {
      const [x,yy]=edges[i]!;
      oval(c,x,yy+6,1+rng()*3,.9,rng()<.4?'#38133255':'#fffbd183');
    }
    y=next;
  }
}

function billows({c,map,rng,top,bottom,left,right}:Face) {
  const [cap,mid,deep,accent] = map.colors;
  for(let y=bottom+12;y>=top-15;y-=27) {
    for(let x=left-28;x<right+20;) {
      const r=19+rng()*27, py=y+rng()*14;
      oval(c,x,py,r,r*.74,grad(c,py-r*.7,py+r*.65,cap,mid,deep));
      c.beginPath(); c.arc(x-r*.12,py,r*.46,-2,3); c.arc(x-r*.11,py-r*.04,r*.22,3,6);
      c.strokeStyle=accent+'9d';c.lineWidth=2;c.stroke();
      oval(c,x-r*.55,py-r*.34,r*.24,r*.065,'#fffde59e',-.5);
      x+=r*1.5;
    }
  }
}

function reef(f:Face) {
  const {c,map,left,right,top,bottom,rng}=f;
  strata(f);
  for(let x=left+10;x<right;x+=24+rng()*38) {
    const y=top+28+rng()*(bottom-top-19);
    c.save();c.translate(x,y);c.rotate(rng()-.5);
    const color=map.colors[rng()<.5?0:3];
    for(let i=0;i<5;i++) {
      const dx=(i-2)*5, dy=rng()*25;
      const twig:XY[]=[[0,0],[dx*.4,-9],[dx*1.3,-18],[dx*1.7,-18-dy]];
      line(c,twig,'#4018329c',6);line(c,twig,color,4);line(c,twig,'#fff8bb6c',1.5);
    }
    for(let i=0;i<3;i++){
      const px=rng()*20-10;
      oval(c,px,0,5,8,color);oval(c,px,-4,3,1.8,'#632446');
      oval(c,px-3,-1,1.4,2,'#fffad7b0');
    }
    c.restore();
  }
}

function trim(f:Face,points:XY[]) {
  const {map,c,left,right,surface,rng}=f;
  const [cap,mid,deep,accent]=map.colors;
  const shifted=(dy:number)=>points.map(([x,y]):XY=>[x,y+dy]);
  line(c,points,'#16112972',37);
  line(c,points,deep,32);
  line(c,points,mid,28);
  line(c,points,cap,14);
  switch(map.material) {
    case 'grass': {
      line(c,points,'#366322',37);
      const carpet:XY[]=[];
      for(let x=left;x<right+3;x+=3) carpet.push([x,surface(x)+11+rng()*5+3*Math.sin(x/15)]);
      poly(c,[...points,...carpet.reverse()],'#83b724');
      for(let x=left;x<right;x+=1.8+rng()*4) {
        const y=surface(x), k=4+rng()*10, bend=4*rng()-2;
        poly(c,[[x-4,y],[x+5,y],[x+bend,y+k]],rng()<.4?cap:'#bde832');
        if (rng()<.4) oval(c,x,y+12+rng()*5,4+rng()*4,2.8,'#c3ef51',Math.sin(x));
        if (rng()<.07) {
          // Vines grow down the cliff, not into the air above the hit box.
          const length=4+Math.floor(rng()*9);
          for(let i=0;i<length;i++) {
            const side=i%2===0?-1:1, u=x+Math.sin(i*.55)*4+side*3, v=y+14+i*3.8;
            oval(c,u,v,7.2,4,'#2c5529',side*.74);
            oval(c,u,v-1,6,3,side>0?'#81c135':'#5e9a20',side*.74);
            oval(c,u-side,v-3,4,1.4,'#cef161',side*.74);
          }
        }
      }
      for(let x=left+rng()*34;x<right;x+=48+rng()*74) {
        const y=surface(x)+11;
        for(let i=0;i<5;i++)oval(c,x+Math.sin(tau*i/5)*4,y+Math.cos(tau*i/5)*4,2.7,3,'#fff8ea');
        oval(c,x,y,2.5,2.5,'#ffac16');
      }
      break;
    }
    case 'ice':
      line(c,points,mid,40);
      for(let x=left;x<right;x+=3+rng()*11) {
        const h=14+Math.pow(rng(),2)*40, y=surface(x);
        poly(c,[[x-6,y+9],[x+7,y+8],[x+2,y+h]],grad(c,y+7,y+h,cap,mid,accent));
        line(c,[[x-3,y+9],[x+2,y+h]],'#f8ffffda',1.3);
      }
      for(let x=left;x<right;x+=5) {
        const r=7+rng()*10;
        oval(c,x,surface(x)+3,12,r,cap);
        oval(c,x,surface(x),10,r*.7,'#fff');
      }
      break;
    case 'volcanic':
      line(c,points,'#4b1838',27);
      for(let x=left;x<right;x+=16) {
        const y=surface(x)+4;
        const veins:XY[]=[[x,y],[x+6,y+6],[x+3,y+23*rng()]];
        line(c,veins,accent,3);line(c,veins,cap);
      }
      line(c,points,accent,10);
      break;
    case 'cloud':
    case 'coral':
    case 'sand':
      line(c,points,mid,36);
      for(let x=left;x<right;x+=10) {
        const y=surface(x);
        const h=5+Math.sin(x/17)*3+rng()*5;
        oval(c,x,y,16,h+6,'#370e442e');
        oval(c,x,y,16,h+4,cap);
        oval(c,x,y,13,h-1,'#fffff393');
        oval(c,x+5,y+2,2,1,'#fff');
      }
      break;
    case 'crystal':
      line(c,shifted(12),accent,2);
      for(let x=left+9;x<right;x+=23) {
        const y=surface(x);
        poly(c,[[x-10,y+5],[x+10,y+5],[x,y+22]],deep);
        poly(c,[[x-6,y+6],[x+6,y+6],[x,y+17]],accent);
        poly(c,[[x-6,y+6],[x,y+6],[x,y+17]],'#fffffab7');
      }
      break;
    default:
      line(c,shifted(10),cap,2);
      for(let x=left+13;x<right;x+=map.material==='timber'?48:66) {
        const y=surface(x);
        line(c,[[x,y+1],[x+3,y+14]],deep,2);
        line(c,[[x-2,y+1],[x+1,y+14]],cap,1.3);
        if (map.material!=='stone') stud(c,x+9,y+7,2.4);
      }
  }
  line(c,points,'#fffbdacc',8);
}

function platform(c:Ctx,map:DuelMap,solid:Solid,index:number) {
  const {points, rim=0}=solid;
  const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]);
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  const [cap,mid,deep]=map.colors;
  const surface=(x:number) => {
    for(let i=1;i<rim;i++) {
      const [x0,y0]=points[i-1]!, [x1,y1]=points[i]!;
      if(x<=x1 && x1>x0) return y0+(y1-y0)*Math.max(0,(x-x0)/(x1-x0));
    }
    return points[rim-1]![1];
  };
  const rng=noise(Number(map.id)*1901+index*157);
  // Clip the trim, vines and highlights to the physical outline too.
  c.save();
  c.lineJoin='round';c.lineCap='round';
  contour(c,points); c.closePath(); c.clip();
  c.fillStyle=grad(c,top,bottom,cap,mid,deep);
  c.fillRect(left,top,right-left,bottom-top);
  if(rim && map.id!=='21') {
    const f={c,map,left,right,top,bottom,surface,rng};
    switch(map.material) {
      case 'timber': case 'brass': case 'stone': panels(f);break;
      case 'sand': dunes(f);break;
      case 'cloud': billows(f);break;
      case 'coral': reef(f);break;
      default: strata(f);
    }
    c.fillStyle=grad(c,top,bottom,'#ffdb7824','#16103800','#0b0b42a9');
    c.fillRect(left,top,right-left,bottom-top);
    trim(f,points.slice(0,rim));
  }
  c.save();
  if(map.eightOnly) highlandArt(c,map,solid,left,top,right-left,bottom-top,surface,rng);
  else if(map.frontier) frontierArt(c,map,solid,left,top,right-left,bottom-top,surface,rng);
  else if(map.id==='21') christmasArt(c,solid,left,top,right-left,bottom-top,surface);
  else (Number(map.id)<=10?earlyArt:lateArt)(c,map,solid,index);
  c.restore();
  contour(c,points);c.closePath();
  c.lineWidth=6;c.strokeStyle='#33143641';c.stroke();
  c.lineWidth=3.4;c.strokeStyle='#1c0a2bd6';c.stroke();
  if(rim) line(c,points.slice(0,rim).map(([x,y])=>[x,y+2.4]),'#ffffdabc',1.2);
  c.restore();
}

export function paintPlatforms(c:Ctx,map:DuelMap) {
  map.solids.forEach((solid,i)=>platform(c,map,solid,i));
}
