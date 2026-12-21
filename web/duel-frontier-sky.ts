import type { DuelMap } from '../assets/scripts/online/duel-shapes';
import { Painter } from './duel-early-art';

type Canvas=CanvasRenderingContext2D;
type Random=()=>number;
const tau=Math.PI*2;

// Colour of the distant haze and of the nearer skyline. Keep the middle
// plane above the banks softer than any walkable or destructible detail.
const air:Record<string,[string,string]>={
  '22':['#ffdfa3','#517741'],'23':['#b0edfa','#26508a'],'24':['#ffda85','#ac502b'],
  '25':['#ffa05d','#793048'],'26':['#a4fee0','#2666a0'],'27':['#b2eeff','#7265a7'],
  '28':['#dd4927','#2e132e'],'29':['#957ffc','#392767'],'30':['#cb94f7','#24438e'],
  '31':['#ffc4e9','#6f2e75'],
};

function glow(p:Painter,x:number,y:number,r:number,color:string) {
  p.rect(x-r,y-r,2*r,2*r,p.radial(x,y,r,[color,color.slice(0,7)+'00']));
}

function waves(p:Painter,width:number,rng:Random) {
  p.rect(0,319,width,220,p.band(319,216,['#61d6e1','#247fc8','#22467c']));
  for(let i=0;i<260;i++) {
    const x=rng()*width,y=321+rng()*115;
    p.oval(x,y,6+rng()*34,1+rng(),i%3?'#d3feff86':'#1964a483');
  }
  for(let i=0;i<7;i++) {
    const x=width*(i+.5)/7,y=324+23*rng(),s=.4+.5*rng();
    p.c.save();p.c.translate(x,y);p.c.scale(s,s);
    p.path([-34,0,33,0,20,11,-19,11],'#455783');
    p.path([-30,-4,-5,-48,-5,-4],'#f58d73');
    p.path([-2,-65,28,-5,-2,-5],'#fffadd');
    p.line([-2,2,-2,-66],'#51386d',2);
    p.c.restore();
  }
}

function meadow(p:Painter,width:number,rng:Random,wheat:boolean) {
  const c=p.c;
  for(let row=0;row<3;row++) {
    const y=342+row*31;
    for(let x=-23;x<width+46;x+=10+rng()*24) {
      const v=y+Math.sin(x/134+row)*16+Math.cos(x/76)*9+11*rng();
      p.oval(x,v+32,46,48,p.band(v-13,66,wheat?['#ffe58a','#d57d26','#a14129']:['#d6ed72','#66a944','#285b49']));
      c.save();c.translate(x,v);c.rotate(Math.sin(x*.04)*.31);
      p.line([0,31,0,-15],wheat?'#be7823':'#417745',2);
      if(wheat) {
        for(let n=0;n<6;n++){
          const dx=n%2?4:-4;
          p.line([dx*3,-24+n*4,0,-11+n*4],'#fff192',1);
          p.oval(dx,-18+n*4,4,6,n%2?'#ffc842':'#fff396');
        }
      } else {
        p.oval(6,12,8,4,'#c7ed81');
        for(let a=0;a<6;a++)p.ring(7*Math.cos(a*tau/6),-9+7*Math.sin(a*tau/6),5,'#ffffe2');
        p.ring(0,-9,6,'#ffb426');
      }
      c.restore();
    }
  }
}

function lights(p:Painter,width:number,rng:Random,pink:boolean) {
  for(let i=0;i<18;i++) {
    const x=(i+.3)*width/18,y=48+82*rng();
    p.line([x,-1,x,y],'#602b48',1.7);
    glow(p,x,y,46,pink?'#ff80cd88':'#ffbe3db4');
    p.oval(x,y,12,17,p.band(y-17,34,pink?['#dd2390','#fffae9','#b32371']:['#d72329','#ffcd47','#ce3934']));
    p.rect(x-6,y-18,12,4,'#75263c');p.rect(x-6,y+14,12,4,'#67354e');
    p.rect(x-2,y+17,4,13,'#d3494e');
  }
}

function mountain(p:Painter,width:number,rng:Random) {
  for(let layer=0;layer<2;layer++) {
    for(let x=-66;x<width+150;x+=42+77*rng()) {
      const y=218+layer*85+93*rng(),r=50+71*rng();
      p.path([x-r,491,x-r*.52,y+38,x-r*.15,y,x+r*.22,y+16,x+r,491],
        p.band(y,185,layer?['#2c8e97','#1d477e']:['#8bd9ce','#64b3d7']));
      p.path([x-r,491,x-r*.52,y+38,x-r*.15,y,x-r*.26,y+61,x-r*.21,y+82,x-r*.5,491],'#bcfffe63');
    }
    for(let i=0;i<32;i++)p.oval(width*rng(),305+layer*72+rng()*23,38+rng()*89,3+8*rng(),'#e9fff791');
  }
}

function cloudPort(p:Painter,width:number,rng:Random) {
  for(let i=0;i<7;i++) {
    const x=width*(i+.55)/7,y=112+rng()*185,r=11+18*rng();
    p.oval(x,y,r,r*1.18,p.band(y-r,r*2,['#fff8a4','#fa9862','#cc5366']));
    p.oval(x,y,r*.42,r*1.18,'#fffbe9bc');
    p.line([x-r*.7,y+r*.79,x-r*.29,y+1.55*r,x+r*.29,y+1.55*r,x+r*.7,y+r*.79],'#6c4150',1.3);
    p.rect(x-r*.33,y+r*1.46,r*.66,r*.44,'#935345',2);
  }
  for(let i=0;i<59;i++) {
    const x=width*rng(),y=337+53*rng();
    p.oval(x,y,34+rng()*55,15+rng()*45,p.band(y-28,52,['#ffffff','#cce8ff','#9299ee']));
  }
}

function foundry(p:Painter,width:number,rng:Random) {
  const dark='#361637';
  for(let i=0;i<17;i++) {
    const x=(i+.3)*width/17,y=210+rng()*140;
    p.rect(x-17,y,34,256,dark);
    p.rect(x-22,y-5,44,12,'#522943');
    for(let n=0;n<8;n++) {
      p.oval(x+14*Math.sin(n*.84),y-5-n*14,20+n*2,21+n*2,'#1a112b29');
      p.rect(x-18,y+27+n*24,36,7,'#e07849');
    }
    glow(p,x,y,55,'#ff342596');
  }
  p.rect(0,329,width,156,p.band(329,150,['#ffca83','#d7241f','#5c1937']));
  for(let x=-28;x<width+58;x+=76){
    p.rect(x-27,357,54,126,dark,24);
    p.rect(x-19,367,38,126,'#ff8f32',18);
  }
}

function sea(p:Painter,width:number,rng:Random) {
  for(let i=0;i<10;i++) {
    const x=(i+.23)*width/10,y=112+186*rng(),r=14+27*rng();
    glow(p,x,y,r*2.3,'#74e9ff83');
    for(let j=-2;j<=2;j++) {
      const path:number[]=[];
      for(let n=0;n<13;n++)path.push(x+j*r*.32+4*Math.sin(j+n*.5),y+n*r*.16);
      p.line(path,'#fff6eeb0',1+j%2*.6);
    }
    p.oval(x,y,r,r*.85,p.band(y-r,2*r,['#e9ffff','#fc9efc','#aacaff36']));
    p.oval(x-r*.3,y-r*.5,r*.36,r*.12,'#ffffffaa');
  }
  for(let x=0;x<width;x+=12+21*rng()) {
    const y=306+83*rng(),path:number[]=[];
    for(let i=0;i<15;i++)path.push(x+11*Math.cos(i*.48+x),y+i*10);
    p.line(path,p.band(y,140,['#5de2da','#4a288f']),5+16*rng());
  }
}

export function frontierSky(c:Canvas,map:DuelMap,bg:HTMLImageElement,width:number,rng:Random) {
  const p=new Painter(c),[haze,shadow]=air[map.id]!;
  const w=bg.naturalWidth,h=bg.naturalHeight;
  c.save();c.lineCap='round';c.lineJoin='round';
  p.rect(0,0,width,720,p.band(0,524,[shadow,haze,shadow]));
  if(w && h) {
    if(map.id==='23') {
      // The distant seascape has a lighthouse of its own. Keep the outer
      // scenery and leave the centre to the playable lighthouses.
      for(const sign of [-1,1]) {
        c.save();c.translate(width/2,0);c.scale(sign,1);
        c.drawImage(bg,0,0,w*.47,h*.58,-.5,0,width/2+1,426);
        c.restore();
      }
      glow(p,width/2,203,301,haze+'ca');
    } else c.drawImage(bg,0,0,w,h*.61,0,0,width,493);
  }
  p.rect(0,0,width,720,p.band(0,472,[shadow+'26',haze+'1a',haze+'74',shadow]));
  c.globalAlpha=.66;
  switch(map.id) {
    case '22':case '24':meadow(p,width,rng,map.id==='24');break;
    case '23':waves(p,width,rng);break;
    case '25':case '31':lights(p,width,rng,map.id==='31');break;
    case '26':mountain(p,width,rng);break;
    case '27':cloudPort(p,width,rng);break;
    case '28':foundry(p,width,rng);break;
    case '29':
      for(let i=0;i<8;i++) {
        let x=width*(i+.12)/8,y=66+85*rng();
        for(let j=0;j<6;j++) {
          const dx=x+rng()*47,dy=y+(rng()-.5)*51;
          p.line([x,y,dx,dy],'#fffebb75',1.5);
          glow(p,x,y,21,'#b898ff');p.glint(x,y,4+5*rng());
          x=dx;y=dy;
        }
      }
      break;
    case '30':sea(p,width,rng);
  }
  c.globalAlpha=1;
  p.rect(0,0,width,720,p.band(187,370,[shadow+'00',shadow+'25',shadow+'ce',shadow]));
  p.rect(0,430,width,290,p.band(430,130,['#0b0d2800','#10102b88','#0b0d28']));
  p.rect(0,0,width,720,p.grad(0,0,width,0,['#14093355','#34204200','#34204200','#14093355']));
  c.restore();
}

// Small moving accents are drawn behind collision art. A crater cannot
// leave a floating light, shadow, or costume-like outline in front.
export function frontierWeather(c:Canvas,map:DuelMap,camera:number,now:number,quality:number) {
  const p=new Painter(c),t=now/1000,id=map.id;
  const falling=['22','24','25','31'].includes(id);
  const color=id==='25'?'#ff7533':id==='31'?'#ffb1cf':id==='24'?'#ffda47':map.colors[3];
  const n=quality*(falling?84:57);
  c.save();
  for(let i=0;i<n;i++) {
    const u=(i*.367+t*(.034+.012*(i%5)))%1;
    const x=camera*.22+i*413%map.width+42*Math.sin(t+i*.83);
    if(x<camera-16||x>camera+1296)continue;
    const y=falling?u*434:420-u*376,r=2+i%6;
    c.globalAlpha=Math.sin(Math.PI*u)*.84;
    if(falling) {
      c.save();c.translate(x,y);c.rotate(i*.48+t);
      p.oval(0,0,r,Math.abs(Math.sin(i+t))*r*.55+.2,color);
      p.line([-r,0,r*.31,0],'#fffddd9c',1.1);c.restore();
    } else if(id==='30'||id==='23') {
      p.ring(x,y,r,undefined,'#ddffff',1.1);p.ring(x-r*.32,y-r*.37,r*.28,'#fffbef');
    } else if(id==='29'&&i%3===0) {
      p.oval(x,y,5,3,'#ffffdc');p.line([x+4,y,x+4,y-14,x+11,y-10],'#ffffdc',2);
    } else p.glint(x,y,r*(.65+.4*Math.sin(2*t+i)),i%3?'#fffada':color);
  }
  c.restore();
}
