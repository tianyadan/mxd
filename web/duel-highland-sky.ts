import type { DuelMap } from '../assets/scripts/online/duel-shapes';
import { Painter } from './duel-early-art';

type Random=()=>number;
const air:Record<string,[string,string,string]>={
  '32':['#3da1ed','#ffeea4','#426977'],
  '33':['#cc3442','#ffa548','#632453'],
  '34':['#0a1754','#44f5e2','#253873'],
  '35':['#217ac2','#7ff8e4','#145264'],
  '36':['#120d50','#b566ff','#282362'],
};

function glow(p:Painter,x:number,y:number,r:number,color:string) {
  p.rect(x-r,y-r,2*r,2*r,p.radial(x,y,r,[color,color.slice(0,7)+'00']));
}

function tuscany(p:Painter,width:number,rng:Random) {
  const c=p.c;
  for(let i=0;i<19;i++){
    const x=i*width/18,y=203+63*rng();
    p.oval(x,380,237,410-y,p.band(y-32,231,['#deef8f','#7fbc75','#286453']));
  }
  for(let i=0;i<94;i++) {
    const x=rng()*width,y=202+113*rng();
    p.oval(x,y+44,53,16,p.band(y+29,28,['#a2c467','#60995d','#486947']));
    if(i%3) {
      p.rect(x-17,y,34,35,p.grad(x-17,0,x+17,0,['#f5d187','#fbe9ac','#cb815a']));
      p.rect(x-4,y+23,8,12,'#975850');
      p.path([x-25,y,x,y-17,x+25,y],'#ce5d3f');
      for(let k=0;k<3;k++)p.rect(x-12+k*10,y+6,5,11,'#975850');
    } else {
      p.rect(x-3,y,6,42,'#926459');
      p.oval(x,y,13,31+rng()*22,p.grad(x-13,0,x+13,0,['#7da034','#276e58']));
    }
  }
  for(let i=0;i<87;i++){
    const x=i*width/86,y=328+Math.sin(x/87)*22+31*rng();
    p.oval(x,y,74,32,p.band(y-32,61,['#9ccc60','#639f55','#468269']));
  }
  // The dome remains in the distant plane, between the two playable towers.
  c.save();c.translate(width/2,46);
  p.path([-5,37,0,-34,5,37],'#995d36');p.ring(0,-25,5,'#ffc446');
  p.rect(-15,19,30,33,'#fff8cc',4,'#955c42');
  p.path([-21,19,0,1,21,19],'#c4482e');
  for(const r of [110,88,60,26]) {
    p.oval(0,155,r,112,p.grad(-r,0,r,0,['#ffca81','#e77b40','#bc4136']),'#ffe4ae',4);
  }
  p.rect(-116,142,232,206,p.grad(-115,0,115,0,['#efcca0','#fff5db','#bd8e66']));
  for(const y of [156,211,266]) {
    for(let x=-92;x<106;x+=31){
      p.rect(x-11,y,21,40,p.band(y,46,['#59465b','#b69a8f']),11,'#88583c');
      p.rect(x-16,y,4,43,'#fff3c6');
    }
    p.rect(-127,y-12,254,10,'#f3d5ad',2,'#925847');
  }
  c.restore();
}

function mesas(p:Painter,width:number,rng:Random) {
  const c=p.c;
  glow(p,width*.36,93,192,'#fffca4cc');p.ring(width*.36,93,44,'#fff6ac');
  for(let layer=0;layer<3;layer++) {
    for(let u=0;u<9;u++) {
      const x=width*(u+.15+rng()*.36)/8,y=49+layer*99+rng()*119,w=58+139*rng();
      const rim=[-1.4,340,-.82,193,-.61,170,-.59,98,-.46,79,-.43,16,-.31,13,-.27,0,
        .19,4,.24,19,.38,22,.43,97,.56,112,.62,151,.92,187,1.51,340];
      c.save();c.translate(x,y);c.scale(w/100,1);
      p.path(rim.map((v,i)=>i%2?v:v*100),p.band(0,299,[
        ['#c65b52','#f69560','#ffd189'],['#b03446','#d65b46','#e8884c'],['#5f2744','#bb3848','#cf5040'],
      ][layer]!));c.clip();
      p.path([-120,-10,-4,-10,-17,47,-1,58,-12,90,10,115,-29,145,-26,191,36,280,-150,358],'#ffae5469');
      for(let i=0;i<24;i++){
        const v=i*10+4*rng();
        p.line([-150,v,-25,v+4,150,v],i%3?'#ffbe7052':'#69334c47',2+rng()*4);
        const u=rng()*164-77;
        p.path([u,v,u+13,v+4,u+18,v+65],'#79223642');
      }
      c.restore();
    }
    p.rect(0,155+77*layer,width,212,p.band(155+77*layer,212,['#ffcf8900','#ffb26c89']));
  }
}

function mountains(p:Painter,id:string,width:number,rng:Random) {
  const c=p.c,snow=id==='34',green=id==='35';
  const colors=snow?['#addbff','#447cdf','#064e9a']:green?['#8ecea6','#287e82','#134168']:['#be88ff','#46339f','#241b61'];
  const light=snow?'#eefeff':green?'#ace569':'#cbafff';
  for(let layer=0;layer<2;layer++) {
    const n=green?14:9;
    for(let i=0;i<n;i++) {
      const x=width*(i+.54)/n,y=20+layer*132+144*rng();
      const w=(green?78:195)+83*rng();
      c.save();c.translate(x,y);c.scale(w/200,.94+rng()*.25);
      p.path(green?[-181,432,-84,321,-96,238,-59,166,-57,51,-40,11,13,0,43,18,56,88,77,112,86,256,168,432]:
        [-275,421,-189,205,-155,163,-123,104,-102,111,-43,42,-26,45,0,0,45,65,61,59,102,132,129,126,178,214,298,430],
        p.band(0,327,colors));
      c.save();c.clip();
      p.path([0,0,-21,63,11,88,-35,136,-19,181,-71,282,-65,386,251,417,102,-28],green?'#12346177':'#24278561');
      for(let j=0;j<32;j++){
        const u=(rng()-.5)*251,v=rng()*196,h=46+rng()*143;
        const end=u+(green?-17:u*.72);
        p.path([u,v,u+13,v-12,end,v+h],j%3?'#b5fcff32':'#14174f47');
      }
      if(!green)p.path([-148,91,4,-29,123,113,60,83,57,92,11,32,18,78,-16,54,-117,147,-92,107],light+'e9');
      c.restore();
      if(green) {
        for(let j=0;j<12;j++) {
          const u=rng()*86-43,v=9+rng()*18-Math.sin(u*.1)*12;
          p.oval(u,v,19,8,p.band(v-9,17,[light,'#2c9477']));
        }
      }
      c.restore();
    }
    for(let i=0;i<57;i++){
      const x=rng()*width,y=188+112*layer+91*rng(),w=40+173*rng();
      p.oval(x,y,w,3+rng()*11,p.grad(x-w,0,x+w,0,['#fffaff00','#fffaff79','#fffaff00']));
    }
  }
}

function constellations(p:Painter,width:number,rng:Random) {
  const c=p.c;
  for(let i=0;i<11;i++){
    let x=width*i/11,y=35+rng()*139;
    for(let j=0;j<6;j++){
      const u=x+61*rng(),v=y+57*(rng()-.5);
      p.line([x,y,u,v],'#9ce4ff8a',1.2);
      glow(p,x,y,17,'#99ffffd7');p.glint(x,y,2+rng()*5);
      x=u;y=v;
    }
  }
  for(const u of [.19,.82]) {
    c.save();c.translate(width*u,103);c.rotate(-.34);
    const colors=u<.5?['#fff9be','#f7ad65','#a73369','#461774']:['#ebffff','#4bcbf5','#5f4fda','#220e5e'];
    glow(p,0,0,124,colors[1]!);
    p.oval(0,0,99,17,undefined,'#ffe8c580',10);
    p.ring(0,0,58,p.radial(-26,-23,83,colors),'#fff0bd',2);
    c.beginPath();c.ellipse(0,0,99,17,0,0,Math.PI);p.end(undefined,'#fcf6d7bf',10);
    p.ring(-78,12,8,'#fbab52');
    c.restore();
  }
}

export function highlandSky(c:CanvasRenderingContext2D,map:DuelMap,bg:HTMLImageElement,width:number,rng:Random) {
  const p=new Painter(c),[top,haze,shadow]=air[map.id]!;
  c.save();c.lineCap='round';c.lineJoin='round';
  p.rect(0,0,width,720,p.band(0,530,[top,haze,shadow]));
  if(bg.naturalWidth&&bg.naturalHeight) {
    c.globalAlpha=map.id==='35'||map.id==='36'?.46:.85;
    // Crop out the train in the canyon sky and the original stage floors.
    const h=map.id==='33'?.31:.58;
    c.drawImage(bg,0,0,bg.naturalWidth,bg.naturalHeight*h,0,0,width,396);
    c.globalAlpha=1;
  }
  p.rect(0,0,width,444,p.band(0,390,[top+'0d',haze+'49',haze]));
  c.globalAlpha=.78;
  if(map.id==='32')tuscany(p,width,rng);
  else if(map.id==='33')mesas(p,width,rng);
  else {
    if(map.id==='36')constellations(p,width,rng);
    mountains(p,map.id,width,rng);
  }
  c.globalAlpha=1;
  p.rect(0,0,width,720,p.band(70,441,[haze+'00',haze+'36',shadow+'bf',shadow]));
  p.rect(0,408,width,320,p.band(408,171,['#17133600','#120e2f']));
  p.rect(0,0,width,720,p.grad(0,0,width,0,['#17123847','#110e2700','#110e2700','#17123847']));
  c.restore();
}

// Continue each skyline into the upper half of the high-shot camera.
// Paint into the cached backdrop so the stars never jump as the camera rises.
export function upperSky(c:CanvasRenderingContext2D,map:DuelMap,width:number,rng:Random) {
  const p=new Painter(c),[top,haze]=air[map.id]!;
  const night=map.id==='34'||map.id==='36';
  const horizon=map.id==='33'?'#566080':top;
  c.save();
  const g=c.createLinearGradient(0,-288,0,56);
  g.addColorStop(0,night?'#080b32':map.id==='33'?'#2c234e':'#123b85');
  g.addColorStop(.84,horizon);
  g.addColorStop(1,horizon+'00');
  p.rect(0,-288,width,344,g);
  for(let i=0;i<120;i++) {
    const x=rng()*width,y=-rng()*282;
    c.globalAlpha=.24+rng()*.55;
    if(night || y<-140) p.ring(x,y,.5+rng()*1.4,'#f4fdff');
    if(i%7===0) {
      c.save(); c.translate(x,y); c.scale(1,.08+rng()*.09);
      glow(p,0,0,65+117*rng(),haze+'80');
      c.restore();
    }
  }
  c.restore();
}

// Motes and distant birds are drawn before the cached collision layer.
// This keeps moving detail out of the way of players, cuts and projectiles.
export function highlandWeather(c:CanvasRenderingContext2D,map:DuelMap,camera:number,now:number,quality:number) {
  if(!quality)return;
  const p=new Painter(c),time=now/1000;
  c.save();
  for(let i=0;i<quality*108;i++) {
    const u=(i*.327+time*(.045+i%5*.007))%1;
    const x=camera*.4+i*743%map.width+28*Math.sin(time+i),y=u*440;
    if(x<camera-50||x>camera+1430)continue;
    c.globalAlpha=Math.sin(u*Math.PI)*.86;
    if(map.id==='35'&&i%3===0) {
      glow(p,x,440-y,21,'#ffbc5287');
      p.oval(x,440-y,6,9,p.band(431-y,18,['#e44336','#ffe876','#ff4532']));
    } else if(map.id==='36'&&i%9===0) {
      const v=(time*.23+i*.2)%1,dx=x-v*340,dy=v*240;
      p.line([dx,dy,dx+91,dy-64],p.grad(dx,dy,dx+91,dy-64,['#fffbc9','#ffd58900']),2);
      p.glint(dx,dy,5);
    } else if(map.id==='34')p.ring(x,y,1+i%4,'#edffff');
    else p.glint(x,440-y,(1+i%4)*(1+.35*Math.sin(time*4+i)),i%2?'#ffe99a':'#fffce8');
  }
  if(map.id==='32'||map.id==='33') {
    c.globalAlpha=.67;
    for(let i=0;i<7;i++){
      const x=(time*32)%(map.width+460)+camera*.42-112+i*26;
      const y=112+Math.sin(time*.9)*21+Math.abs(3-i)*9,k=6*Math.sin(i+time*4);
      p.line([x-11,y-k,x-4,y-2,x,y+2,x+4,y-2,x+11,y-k],'#3d2346',2);
    }
  }
  c.restore();
}
