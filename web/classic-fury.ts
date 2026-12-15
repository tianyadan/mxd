import type { Bullet } from '../assets/scripts/online/arena';
import { prefs } from './preferences';
import { flightRibbon, impactMs, type ProjectileStyle, type RibbonPool } from './projectile';
import { Brush, type Fury, cos, sin, tau, unit, ease } from './fury-paint';
import { acorn, sun, lotus, bell, rose, harp } from './fury-spells';
import { plume, bamboo, crescent, chick } from './fury-relics';

const themes:Record<string,Fury>={
  '01':acorn,'02':sun,'03':lotus,'04':bell,'05':rose,'06':harp,
  '07':plume,'08':bamboo,'09':crescent,'10':chick,
};

function impact(p:Brush,theme:Fury,progress:number,reduced:boolean) {
  const {fx,c}=p;
  const t=reduced?.46:progress;
  const radius=(fx.bloom/98)*(reduced?.81:1);
  c.scale(radius,radius);
  c.globalAlpha*=1-unit((progress-.73)/.27);
  const spread=ease(t*2);
  p.halo(0,-12,45+79*spread,fx.light+'f8');
  p.oval(0,1,20+81*spread,5+15*spread,'',fx.accent+'ac',5);
  p.oval(0,1,21+81*spread,5+15*spread,'','#fffdd8',1.7);

  theme.burst(p,t);
  // Brief contact flash, then move the highlights out of the silhouette.
  if(t<.25) {
    p.halo(0,0,111*(1-t*4),'#ffffff');
    p.star(0,0,76*(1-t*4),.65);
  }
  if(reduced)return;
  const count=Math.ceil(p.detail*(13+fx.tier));
  for(let j=0;j<count;j++) {
    const a=tau*(j/count+.031*p.branch), d=(65+14*(j%5))*ease(t*1.8);
    const r=4+5*cos(a*3-13*t);
    if(r>0)p.star(cos(a)*d,sin(a)*d*.81-16,r,a+t,j%3?'#fffeed':fx.light);
  }
}

// Visual-only choreography. Every branch reads the authoritative path and
// delay. Satellites and accent particles cannot cause extra impacts.
export function classicFury(c:CanvasRenderingContext2D,id:string,image:(key:string)=>HTMLImageElement,
  pool:RibbonPool,fx:ProjectileStyle,bullets:Bullet[],elapsed:number,flightMs:number,reduced:boolean) {
  const theme=themes[id];
  if(!theme||!bullets.length)return;
  const last=bullets[bullets.length-1]!.delay;
  let branch=0;
  for(const [index,b] of bullets.entries()){
    branch=b.delay===bullets[index-1]?.delay?branch+1:0;
    const {path}=b, end=path[path.length-1];
    const age=elapsed-b.delay, after=age-flightMs, duration=b.delay<last?300:impactMs;
    if(!end||age<0||after>=duration||(b.offMap&&after>=0))continue;
    const p=new Brush(c,fx,branch);
    p.push();
    c.lineCap=c.lineJoin='round';
    if(after>=0){
      c.translate(end.x,end.y);
      impact(p,theme,after/duration,reduced);
    }else{
      const spin=reduced?0:age*.005+branch*2.1;
      const length=prefs.trails&&!reduced?fx.length*1.36:0;
      const points=flightRibbon(path,age/flightMs,length,pool);
      const head=points[0]!;
      // Light the launch once per wave rather than stacking three full flashes.
      if(!reduced&&!branch&&age<280&&path.length>1){
        const a=path[0]!, b=path[1]!, t=age/280;
        p.push(a.x,a.y,Math.atan2(b.y-a.y,b.x-a.x),.8+fx.radius*.013);
        c.globalAlpha*=1-unit((t-.42)/.58);
        p.halo(12,0,76,fx.light);
        theme.launch(p,t);
        p.pop();
      }
      if(points.length>1)theme.trail(p,points,spin);
      const size=fx.radius/19;
      p.push(head.x,head.y,0,size);
      p.halo(0,0,54,fx.light+'d6');
      theme.model(p,spin,Math.atan2(-head.nx,head.ny),image(fx.image));
      p.pop();
    }
    p.pop();
  }
}
