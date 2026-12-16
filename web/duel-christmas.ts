import type { Crater, DuelMap, Solid, XY } from '../assets/scripts/online/duel-shapes';

type Canvas = CanvasRenderingContext2D;
type Ink = string | CanvasGradient;
const tau=2*Math.PI;
const palette=['#ff3657','#ffcb25','#58edff','#ff87f7','#a6ef2d'];
const gold=['#fffbc4','#ffdb39','#d47514','#8c3216'];
const snow=['#ffffff','#e3fbff','#81bef6','#526dc8'];

function gradient(c:Canvas,y:number,h:number,colors:string[]) {
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));
  return g;
}
function disk(c:Canvas,x:number,y:number,r:number,ink:Ink,ry=r) {
  c.beginPath();c.ellipse(x,y,r,ry,0,0,tau);c.fillStyle=ink;c.fill();
}
function poly(c:Canvas,ink:Ink,...points:XY[]) {
  c.beginPath();
  for(const [x,y] of points)c.lineTo(x,y);
  c.closePath();c.fillStyle=ink;c.fill();
}
function glow(c:Canvas,x:number,y:number,r:number,ink:string) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,ink);g.addColorStop(1,ink.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function flake(c:Canvas,x:number,y:number,r:number) {
  poly(c,'#fffadd',[x,y-r],[x+r*.2,y-1],[x+.72*r,y],[x+r*.2,y+1],[x,y+r],[x-r*.2,y+1],[x-.72*r,y],[x-r*.2,y-1]);
}
function bell(c:Canvas,x:number,y:number,r:number) {
  c.save();c.translate(x,y);c.scale(r/10,r/10);
  disk(c,0,7,4,'#983b23');
  disk(c,0,8,2.5,'#ffae32');
  disk(c,0,0,8,gradient(c,-10,22,gold),10);
  poly(c,gradient(c,0,10,gold),[-7,-3],[7,-3],[10,7],[-10,7]);
  disk(c,0,7,11,'#92351e',2.8);disk(c,0,6,11,'#ffdd47',2);
  disk(c,-3,-2,2,'#fff6bc',4);
  c.restore();
}

// Distant art is composed once into the parallax layer. Its silhouettes
// stay cool and soft so they cannot be confused with the solid platforms.
export function winterSky(c:Canvas,photo:HTMLImageElement,width:number,rng:()=>number) {
  c.fillStyle=gradient(c,0,720,['#101447','#1068a9','#f0bdde','#305798','#101d4a']);
  c.fillRect(0,0,width,720);
  if(photo.naturalWidth && photo.naturalHeight) {
    const w=photo.naturalWidth,h=photo.naturalHeight;
    c.save();c.globalAlpha=.84;
    for(const sign of [1,-1]) {
      c.save();c.translate(width/2,0);c.scale(sign,1);
      c.drawImage(photo,.512*w,0,.28*w,.51*h,-.5,0,width/2+1,440);
      c.restore();
    }
    c.restore();
  }
  c.fillStyle=gradient(c,0,533,['#0e124d22','#2074c925','#60aeefc2','#9cd6ff','#30376d']);
  c.fillRect(0,0,width,550);
  const moon=width*.71;
  glow(c,moon,126,119,'#fff7ae74');
  disk(c,moon,126,49,gradient(c,78,99,['#ffffff','#fff3c1','#ffc875']));
  for(let i=0;i<24;i++) {
    const a=rng()*tau,r=12+29*rng();
    disk(c,moon+Math.cos(a)*r,126+Math.sin(a)*r,1+4*rng(),'#ffb36532');
  }
  for(let i=0;i<130;i++) {
    const x=width*rng(),y=220*rng();
    if(i%7===0)flake(c,x,y,4+6*rng());
    else disk(c,x,y,.5+1.2*rng(),'#edffffd2');
  }
  for(let i=0;i<15;i++) {
    const x=width*i/14, y=180+106*rng();
    poly(c,gradient(c,y,170,['#bfdfff','#517dcc','#7291e2']),[x-190,431],[x,y],[x+179,431]);
    poly(c,'#4670bf77',[x,y],[x+179,431],[x+40,381],[x+23,y+62]);
    poly(c,'#e8ffffae',[x-54,y+(431-y)*54/190],[x,y],[x+49,y+(431-y)*49/179],[x+14,y+25],[x+5,y+43],[x-13,y+28]);
  }
  c.fillStyle=gradient(c,252,435,['#b4dffa00','#709edf','#394a96','#161844']);
  c.fillRect(0,252,width,468);
  for(let layer=0;layer<2;layer++) {
    for(let x=-22;x<width;x+=9+rng()*24) {
      const foot=394+layer*84+Math.sin(x/119)*18;
      const height=50+117*rng();
      for(let tier=0;tier<3;tier++) {
        const y=foot-height*(1-tier*.28),w=height*(.13+.04*tier);
        poly(c,layer?'#294986':'#5483bf',[x-w,y+height*.5],[x,y],[x+w,y+height*.5]);
        poly(c,layer?'#abe2ff89':'#bdedffb0',[x-w*.7,y+height*.35],[x,y],[x+w*.64,y+height*.32],[x,y+height*.21]);
      }
    }
    for(let x=21;x<width;x+=48+65*rng()) {
      const w=20+32*rng(), y=312+layer*69+64*rng();
      const peak=y-1.09*w;
      c.fillStyle=layer?'#3a3565':'#5366a2';c.fillRect(x-w,y,w*2,120);
      poly(c,c.fillStyle,[x-w,y],[x,peak],[x+w,y]);
      c.fillStyle='#5a4c82';c.fillRect(x+w*.43,peak,9,w);
      c.fillStyle='#ecedff';c.fillRect(x+w*.43-2,peak-2,13,4);
      poly(c,'#32336a',[x-w-9,y+10],[x,peak-9],[x+w+9,y+10],[x+w,y+14],[x,peak+6],[x-w,y+14]);
      poly(c,'#e3f7ff',[x-w-11,y+5],[x,peak-13],[x+w+11,y+5],[x+w+3,y+6],[x,peak-2],[x-w-3,y+7]);
      for(let row=0;row<2;row++)for(const sign of [-1,1]) {
        const px=x+sign*w*.46,py=y+14+row*24;
        c.fillStyle=(row+layer)%2?'#ffaf46':'#ffde85';c.fillRect(px-5,py-7,10,14);
        c.fillStyle='#c16541';c.fillRect(px-5,py-1,10,2);
        glow(c,px,py,22,'#ffc3488a');
      }
      disk(c,x,y-5,7,'#fcb558');
      glow(c,x,y-5,27,'#ffb762c2');
    }
    c.fillStyle=gradient(c,255+layer*78,207,['#438dea00','#506dc366','#213571']);
    c.fillRect(0,255+layer*78,width,226);
  }
  c.fillStyle=gradient(c,354,240,['#39227500','#3a45755e','#13173f']);
  c.fillRect(0,354,width,366);
  // Icicle lights sit above the battle plane, without adding collision.
  for(let x=0;x<width;x+=width/6) {
    const span=width/6;
    c.beginPath();c.moveTo(x,-8);c.quadraticCurveTo(x+span/2,134,x+span,-8);
    c.lineWidth=4;c.strokeStyle='#15254f';c.stroke();
    for(let i=1;i<12;i++) {
      const s=i/12,px=x+span*s,py=284*s*(1-s)-5;
      const color=palette[i%5]!;
      glow(c,px,py,24,color+'ab');
      disk(c,px,py,4,color,6);disk(c,px-1,py-2,2,'#ffffcf');
      if(i===6)bell(c,px,py+16,11);
    }
  }
}

function gem(c:Canvas,x:number,y:number,r:number,color:string) {
  const ink=c.createRadialGradient(x-r*.32,y-r*.48,r*.05,x,y,r);
  ink.addColorStop(0,'#fffadb');ink.addColorStop(.54,color);ink.addColorStop(1,'#542246');
  disk(c,x,y,r+1,'#54152d');
  disk(c,x,y,r,ink);
  disk(c,x-r*.38,y-r*.46,r*.23,'#ffffff');
}

function tierLights(width:number,h:number,paint:(x:number,y:number,i:number)=>void) {
  const n=2*Math.round(width/45);
  for(let i=0;i<=n;i++) {
    const s=2*i/n-1;
    paint(width*(.5+s*.33),h*(.78-.14*s*s),i);
  }
}
function evergreen(c:Canvas,w:number,h:number) {
  c.fillStyle=gradient(c,0,h,['#5cde99','#0c9875','#08685c','#033243']);c.fillRect(0,0,w,h);
  poly(c,'#17355857',[w*.5,0],[w,h],[w*.5,h*.81]);
  for(let n=0;n<3;n++) {
    const y=h*(.27+n*.19), span=w*(.13+n*.1);
    for(let k=-5;k<=5;k++) {
      const x=w*.5+span*k/5,dy=Math.abs(k)*.013*h;
      const ink=gradient(c,y,h*.4,['#3ac98a','#0b8771','#02433f']);
      poly(c,ink,[x-12,y],[x+12,y],[x+.012*k*w,y+.35*h-dy]);
      poly(c,'#b2ffb94d',[x-10,y],[x,y],[x+.011*k*w,y+.26*h-dy]);
    }
  }
  const cap=gradient(c,0,h*.64,snow);
  for(const dir of [-1,1]) {
    for(let i=0;i<9;i++) {
      const q=(i+.5)/9;
      disk(c,w*(.5+dir*.31*q),h*(.12+.46*q),w*.07,cap,8+(i%3)*2);
    }
  }
  poly(c,cap,[w*.2,h*.54],[w*.5,0],[w*.8,h*.54],[w*.63,h*.38],[w*.5,h*.51],[w*.37,h*.39]);
  for(let i=0;i<3;i++) {
    const x=w*(.24+i*.26),y=h*(i===1?.45:.59);
    disk(c,x,y-9,3.7,'#ffed76',4);
    gem(c,x,y,7.5+h*.018,palette[(i+Math.floor(w/40))%5]!);
  }
  c.beginPath();
  tierLights(w,h,(x,y)=>c.lineTo(x,y));
  c.lineWidth=4;c.strokeStyle='#67372b';c.stroke();
  c.lineWidth=2;c.strokeStyle='#ffc13a';c.stroke();
  tierLights(w,h,(x,y,i)=>{
    const color=palette[i%5]!;
    glow(c,x,y,13,color+'95');
    disk(c,x,y,4.3,color,5);disk(c,x-1,y-1,2.6,'#fff7be');
  });
  for(let i=0;i<7;i++)disk(c,w*(.11+.13*i),h*(i%2?.92:.89),w*.05,gradient(c,h*.8,h*.18,snow),4.6);
}
function parcel(c:Canvas,w:number,h:number,part:string) {
  const paint=part==='parcel'?['#ffb4ce','#f04673','#c32751','#701d42']:
    part==='berry'?['#ffaf64','#f8472d','#ce1f30','#811733']:['#7dfff6','#26cccc','#058284','#155184'];
  c.fillStyle=gradient(c,0,h,paint);c.fillRect(0,0,w,h);
  c.fillStyle='#5d12444e';c.fillRect(w*.86,0,w*.15,h);
  for(let i=1;i<7;i++)for(let j=0;j<7;j++) {
    const x=(j+(i%2)*.5)*w/6;
    disk(c,x,i*h/7,w*.018,'#ffebe8aa');
  }
  c.fillStyle='#4c1739aa';c.fillRect(0,h*.22,w,h*.06);
  c.fillStyle=gradient(c,0,h*.22,paint);c.fillRect(0,0,w,h*.23);
  c.fillStyle=gradient(c,0,h,['#fff989','#f69a11','#ffcb37','#ff8d07']);c.fillRect(w*.4,0,w*.2,h);
  c.fillStyle='#ffea81';c.fillRect(w*.42,0,w*.03,h);
  c.fillStyle=gradient(c,h*.47,h*.18,gold);c.fillRect(0,h*.47,w,h*.18);
  const x=w*.5,y=h*.54;
  for(const sign of [-1,1]) {
    const r=w*.14;
    poly(c,'#9d391f',[x,y],[x+sign*r*1.28,y+r*1.8],[x+sign*r*.64,y+r*1.3],[x+sign*r*.35,y+r*1.6]);
    disk(c,x+r*sign,y-r*.23,r*1.18,gradient(c,y-r,2*r,gold),r*.88);
    disk(c,x+r*sign,y-r*.09,r*.74,'#a44a1d',r*.43);
  }
  gem(c,x,y,.08*w,'#fca326');
  if(part==='parcel') {
    for(let j=0;j<8;j++) disk(c,w*j/7,3,14,gradient(c,0,12,snow),6+(j%3)*2);
  }
}

function house(c:Canvas,w:number,h:number,surface:(x:number)=>number) {
  c.fillStyle=gradient(c,0,h,['#eaa04e','#bd602c','#702941','#2b2152']);c.fillRect(0,0,w,h);
  const room=57;
  for(let i=0;i<10;i++) {
    const x=i*room+23,y=surface(x);
    c.fillStyle='#46153b66';c.fillRect(x+25,y,5,h);
    c.fillStyle='#ffd68966';c.fillRect(x+30,y,2,h);
    c.fillStyle='#5d1f35';c.beginPath();c.roundRect(x-17,y+24,34,51,8);c.fill();
    c.fillStyle=gradient(c,y+29,39,['#fff8ae','#ffb234','#e34723']);
    c.beginPath();c.roundRect(x-12,y+29,24,39,5);c.fill();
    glow(c,x,y+43,33,'#ffab3385');
    c.fillStyle='#7b2b1f';c.fillRect(x-12,y+46,24,4);c.fillRect(x-2,y+28,4,40);
    disk(c,x,y+71,19,'#d7f9ff',3);
  }
  for(let i=0;i<=7;i++) {
    const x=w*i/7,y=surface(x);
    disk(c,x,y+14,44,'#073d42',16);
    disk(c,x,y+11,39,'#128772',12);
    for(let k=0;k<6;k++) {
      const dx=k*13-32;
      disk(c,x+dx,y+20-Math.abs(dx)*.2,7,'#17aa70',6);
      disk(c,x+dx,y+23-Math.abs(dx)*.18,3.2,k%2?'#ffdd44':'#ff5562');
    }
    if(i>0&&i<7)gem(c,x,y+20,7.4,i%2?'#fa1739':'#ffe940');
    if(i===2 || i===5)bell(c,x,y+34,12);
  }
  for(let x=0,i=0;x<=w+9;x+=13,i++) {
    const y=surface(x),r=11+3*Math.cos(i*1.3);
    disk(c,x,y+3,13,gradient(c,y,y+r+3,snow),r);
  }
}
export function christmasArt(c:Canvas,solid:Solid,x:number,y:number,w:number,h:number,surface:(x:number)=>number) {
  const part=solid.part;
  c.translate(x,y);
  switch(part) {
    case 'gingerbread':house(c,w,h,dx=>surface(x+dx)-y);break;
    case 'evergreen':evergreen(c,w,h);break;
    case 'parcel':case 'mint':case 'berry':parcel(c,w,h,part);break;
    case 'treeStar':
      solid.points.forEach(([px,py],i,points)=>{
        const [qx,qy]=points[(i+1)%points.length]!;
        poly(c,['#fff8a3','#ffa808','#fec91b','#e77906'][i%4]!,[w/2,31],[px-x,py-y],[qx-x,qy-y]);
      });
      glow(c,w/2,31,26,'#fffece');flake(c,w/2,31,15);
      break;
    case 'cane':
      c.fillStyle='#fff';c.fillRect(0,0,w,h);
      for(let dy=-21;dy<h;dy+=20)poly(c,'#dc1846',[0,dy],[w,dy+19],[w,dy+29],[0,dy+10]);
      c.fillStyle='#ffffffa1';c.fillRect(4,15,4,h);
      c.fillStyle='#47113a68';c.fillRect(14,25,5,h);
      break;
    case 'pineTrunk':
      c.fillStyle='#743a23';c.fillRect(0,0,w,h);
      c.fillStyle='#a36b31';for(let i=0;i<4;i++)c.fillRect(i*11,0,4,h);
      break;
    case 'sled':
      c.fillStyle=gradient(c,0,h,['#ffe364','#ea4f1b','#892146','#3a1750']);c.fillRect(0,0,w,h);
      for(let i=0;i<9;i++) {
        const xx=w*(i+.5)/9;
        disk(c,xx,19,24,'#683149',19);
        disk(c,xx,15,23,gradient(c,0,30,gold),17);
        disk(c,xx,12,19,'#ba2e40',13);
        bell(c,xx,36,12);
      }
      for(let i=0;i<=20;i++)disk(c,w*i/20,0,17,gradient(c,1,14,snow),12+(i%3));
      break;
  }
}

// A bulb vanishes with its branch. The static paint underneath is cut by
// the same crater masks as other destructible scenery.
export function holidayLights(c:Canvas,map:DuelMap,holes:Crater[],time:number) {
  const t=time/1000;
  c.save();
  c.globalCompositeOperation='lighter';
  const pulse=(x:number,y:number,r:number,i:number)=>{
    if(holes.some(p=>p.shape==='square'
      ? Math.max(Math.abs(p.x-x),Math.abs(p.y-y))<=p.r+2
      : (p.x-x)**2+(p.y-y)**2<=(p.r+2)**2))return;
    c.globalAlpha=.10+.4*(.5+.5*Math.sin(t*3.2+1.8*i));
    glow(c,x,y,r,i===-1?'#ffb83b':palette[i%5]!);
    if(i===-1 || i%3===0)flake(c,x,y,r*(i===-1?.43:.55));
  };
  for (const solid of map.solids) {
    if(solid.part==='treeStar')pulse(map.width/2,176,56,-1);
    if(solid.part!=='evergreen')continue;
    const [cx,y]=solid.points[0]!,[xmax]=solid.points[2]!,[,bottom]=solid.points[7]!;
    const w=(xmax-cx)*2;
    tierLights(w,bottom-y,(px,py,i)=>pulse(cx-w/2+px,y+py,19,i));
  }
  c.restore();
}
