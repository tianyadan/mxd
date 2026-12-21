import { highlandSky, highlandWeather, upperSky } from './duel-highland-sky';
import { frontierSky, frontierWeather } from './duel-frontier-sky';
import { winterSky, holidayLights } from './duel-christmas';
import type { Crater, DuelMap, Terrain } from '../assets/scripts/online/duel-shapes';
import { getDuelMap } from '../assets/scripts/online/duel-maps';
import { effectScale, qualityScale } from './preferences';
import { noise, paintPlatforms } from './duel-materials';

type Ctx = CanvasRenderingContext2D;
const tau = Math.PI*2;
const viewport = 1280;
const depth = 720;
const skyParallax = .4;

// Rise with a high shot, easing into the upper screen without changing the
// trajectory. Keep the lower branch of a fork in view as it approaches land.
export function highlandLift(previous:number,points:readonly {y:number}[],elapsed:number) {
  const dy=points.length ? Math.max(0,200-Math.max(...points.map(p=>p.y))) : 0;
  const goal=Math.min(depth,dy<120 ? dy*dy/240 : dy-60);
  const step=Math.max(0,elapsed)*3;
  return Math.round(Math.max(previous-step,Math.min(previous+step,goal)));
}

function backdrop(c:Ctx,map:DuelMap,bg:HTMLImageElement,width:number) {
  if(map.eightOnly)return highlandSky(c,map,bg,width,noise(Number(map.id)*1601));
  if(map.frontier)return frontierSky(c,map,bg,width,noise(Number(map.id)*1601));
  if(map.id==='21')return winterSky(c,bg,width,noise(1225));
  const [cap,mid,deep,accent] = map.colors;
  const night = ['04','06','07','11','14','15','18','19','20'].includes(map.id);
  const sky=c.createLinearGradient(0,0,0,depth);
  sky.addColorStop(0,night?deep:'#2998dd');
  sky.addColorStop(.52,night?mid:'#b4f4ff');
  sky.addColorStop(1,'#090c29');
  c.fillStyle=sky; c.fillRect(0,0,width,depth);
  if(bg.naturalWidth && bg.naturalHeight) {
    // Crop the painted ground and the duplicate windmill / locomotive.
    const sw = map.id==='02' ? .56 : 1;
    const sh = map.id==='17' ? .36 : .597;
    c.drawImage(bg,0,0,bg.naturalWidth*sw,bg.naturalHeight*sh,0,0,width,564);
  }
  const mist=c.createLinearGradient(0,0,0,578);
  mist.addColorStop(0,'#2612435a');
  mist.addColorStop(.22,night?'#6566bf30':'#b7e9ff27');
  mist.addColorStop(.53,night?'#727ac16a':'#c5f7ff69');
  mist.addColorStop(.64,night?'#727fcb94':'#a9deef98');
  mist.addColorStop(.79,night?'#2f2969d4':'#5f9ec9d8');
  mist.addColorStop(.97,'#1e1b49');
  mist.addColorStop(1,'#111232');
  c.fillStyle=mist; c.fillRect(0,0,width,depth);
  const seed=noise(Number(map.id)*1601);
  for(let i=0;i<18;i++) {
    const x=seed()*width, y=445+seed()*135, r=28+seed()*115;
    const plume=c.createRadialGradient(x,y,0,x,y,r);
    plume.addColorStop(0,i%2?accent+'3a':cap+'51'); plume.addColorStop(1,'#bdffff00');
    c.fillStyle=plume; c.fillRect(x-r,y-r,2*r,2*r);
  }
  const edge=c.createLinearGradient(0,0,width,0);
  edge.addColorStop(0,'#20103858');edge.addColorStop(.18,'#110a2c00');
  edge.addColorStop(.82,'#110a2c00');edge.addColorStop(1,'#20103858');
  c.fillStyle=edge;c.fillRect(0,0,width,depth);
}

function motes(c:Ctx,map:DuelMap,camera:number,now:number) {
  if(map.eightOnly)return highlandWeather(c,map,camera,now,effectScale());
  if(map.frontier)return frontierWeather(c,map,camera,now,effectScale());
  const flakes=map.material==='ice', bubble=map.material==='coral', holiday=map.id==='21';
  const t=now/1000;
  const n=effectScale()*(holiday?137:flakes?98:45);
  for(let i=0;i<n;i++) {
    const v=(map.width*i*.031+i*.625+ t*(.036+.01*(i%4)))%1;
    const x=camera*.31 + (i*359)%map.width + Math.sin(i+t*.9)*14;
    if(x<camera-8 || x>camera+1288) continue;
    const y=flakes?70+450*v:520-436*v, r=.9+(i%8)*.35;
    c.globalAlpha=((holiday?.68:.35)+Math.cos(i+t*2.1)*.2)*Math.sin(v*Math.PI);
    if(bubble) {
      c.beginPath(); c.arc(x,y,r*2,0,tau); c.strokeStyle='#cdffff';c.lineWidth=1.1;c.stroke();
    }
    c.beginPath(); c.arc(x,y,r,0,tau);
    c.fillStyle=flakes || i%4 ? '#fffdf3' : map.colors[3]; c.fill();
    if(i%7===0) {
      c.beginPath();c.moveTo(x,y-3*r);c.lineTo(x,y+3*r);c.moveTo(x-2*r,y);c.lineTo(x+2*r,y);
      c.lineWidth=1.2;c.strokeStyle='#fff';c.stroke();
    }
  }
  c.globalAlpha=1;
}

// Both the navigator and full terrain layer erase this world-space path.
export function eraseCrater(c:Ctx,{x,y,r,shape}:Crater,sx=1,sy=1) {
  c.save();
  if(shape!=='square') {
    c.beginPath();c.ellipse(x*sx,y*sy,r*sx,r*sy,0,0,tau);c.clip();
  }
  c.clearRect((x-r)*sx,(y-r)*sy,2*r*sx,2*r*sy);
  c.restore();
}

function scorchSquare(c:Ctx,{x,y,r}:Crater) {
  // Charred stone, a fired-clay bevel and a thin gold seam. The broken
  // mortar lines face outwards, leaving the flat floor unobstructed.
  c.lineJoin='miter';
  const bands:[number,string][]=[
    [26,'#37162b55'],[17,'#49182dcc'],[11,'#b54b21'],[8,'#ffb54c'],[5,'#331328'],
  ];
  for(const [weight,color] of bands) {
    c.lineWidth=weight;c.strokeStyle=color;c.strokeRect(-r,-r,2*r,2*r);
  }
  const rng=noise(Math.round(x*257+y*181+r));
  for(let i=0;i<4;i++) {
    for(let along=5+rng()*10;along<r*2-4;along+=13+rng()*9) {
      const a=along-r,reach=8+rng()*10;
      c.fillStyle='#fff3a9';c.fillRect(a-4,r+2.7,3+rng()*4,1.4);
      c.beginPath();c.moveTo(a,r+1);c.lineTo(a+2,r+6);c.lineTo(a,r+8);
      c.lineTo(a+3,r+reach);c.lineTo(a-2,r+7);c.lineTo(a,r+5);c.closePath();
      c.fillStyle='#321328da';c.fill();
    }
    c.rotate(Math.PI/2);
  }
}

function scorchRound(c:Ctx,{x,y,r}:Crater) {
  const heat=c.createRadialGradient(0,0,r,0,0,r+16);
  heat.addColorStop(0,'#180a23');
  heat.addColorStop(.17,'#371425');
  heat.addColorStop(.31,'#ae4b21e8');
  heat.addColorStop(.6,'#54223996');
  heat.addColorStop(1,'#2a153000');
  c.fillStyle=heat;c.fillRect(-r-16,-r-16,2*r+32,2*r+32);
  const rng=noise(Math.round(x*257+y*181+r));
  c.lineJoin='round';
  for(let i=0;i<19;i++) {
    c.rotate(tau/19+(rng()-.5)*.18);
    const reach=4+rng()*15;
    c.beginPath();
    c.moveTo(r+1,-3); c.lineTo(r+reach*.56,-3); c.lineTo(r+reach*.43,0);
    c.lineTo(r+reach,4);c.lineTo(r+reach*.29,1); c.lineTo(r-1,3);c.closePath();
    c.fillStyle=i%3?'#281224ac':'#6a2617c9';c.fill();
    c.beginPath();c.moveTo(r+3,-3);c.lineTo(r+6,-1);c.lineTo(r+reach*.56,1);
    c.lineWidth=1.1;c.strokeStyle=i%3?'#ffba60ac':'#cf7339';c.stroke();
  }
}

function cut(c:Ctx,hole:Crater) {
  c.save();
  c.translate(hole.x,hole.y);
  // Scorch paint is restricted to the current alpha, even where holes
  // overlap or a blast barely clips a sail.
  c.globalCompositeOperation='source-atop';
  if(hole.shape==='square') scorchSquare(c,hole);
  else scorchRound(c,hole);
  c.restore();
  eraseCrater(c,hole);
}

function shards(c:Ctx,map:DuelMap,hole:Crater,t:number) {
  const rng=noise(Math.round(73*hole.x+511*hole.y));
  const n=Math.round(22*effectScale());
  c.globalAlpha=(1-t*t)*.92;
  for(let i=0;i<n;i++) {
    const speed=65+157*rng(), dir=(rng()-.5)*2;
    const x=hole.x+dir*(hole.r*.58+t*speed), y=hole.y-speed*t+245*t*t;
    const r=1+4*rng();
    c.save(); c.translate(x,y); c.rotate(dir*t*10);
    if(i%3===1) {
      const size=8+25*t;
      const dust=c.createRadialGradient(0,0,0,0,0,size);
      dust.addColorStop(0,'#ffefc78c');dust.addColorStop(1,map.colors[1]+'00');
      c.fillStyle=dust;c.fillRect(-size,-size,size*2,size*2);
    }
    c.beginPath(); c.moveTo(-r,r*.4); c.lineTo(-r*.5,-r); c.lineTo(r,-r*.7); c.lineTo(r*.45,r); c.closePath();
    c.fillStyle=map.colors[i%3]!; c.fill(); c.strokeStyle=map.colors[2]; c.lineWidth=1;c.stroke();
    c.restore();
  }
  c.globalAlpha=1;
}

// The atlas supplies its own scaling and draws the spawn flags last.
export function drawPanorama(c:Ctx,map:DuelMap,bg:HTMLImageElement) {
  c.save();
  c.beginPath(); c.rect(0,0,map.width,540); c.clip();
  backdrop(c,map,bg,map.width);
  paintPlatforms(c,map);
  c.restore();
}

function layer(width:number,height:number,density:number) {
  const sheet=document.createElement('canvas');
  sheet.width=Math.ceil(width*density);
  sheet.height=Math.ceil(height*density);
  const c=sheet.getContext('2d')!;
  c.scale(sheet.width/width,sheet.height/height);
  return c;
}

export class DuelRenderer {
  private sky?:Ctx;
  private land?:Ctx;
  private id='';
  private density=0;
  private skyReady=false;
  private landY=0;
  private landHeight=0;
  private holes:Crater[]=[];
  private bursts:{hole:Crater;at:number}[]=[];

  clear() {
    for(const layer of [this.sky,this.land]) if(layer) layer.canvas.width=0;
    this.land=this.sky=undefined;
    this.holes=[];this.bursts=[];this.id='';
  }

  draw(c:Ctx, terrain:Terrain, bg:HTMLImageElement, camera:number, now:number, reduced:boolean,rise=0) {
    const {mapId,holes}=terrain, map=getDuelMap(mapId);
    const quality=qualityScale();
    const density=Math.min(quality,c.getTransform().a,1.5);
    const skyDensity=quality===1 ? .625 : .9;
    const skyWidth=viewport+(map.width-viewport)*.36;
    const extra=map.eightOnly?depth*skyParallax:0;
    const ready=!!bg.naturalWidth;
    if(this.id!==mapId || this.density!==density) {
      this.clear(); this.density=density; this.id=mapId;
    }
    if(!this.sky || ready!==this.skyReady || this.sky.canvas.height!==Math.ceil((depth+extra)*skyDensity)) {
      this.skyReady=ready;
      // Bake the distant soft-focus plane once, independently of hits.
      if(this.sky) this.sky.canvas.width=0;
      this.sky=layer(skyWidth,depth+extra,skyDensity);
      if(extra) this.sky.translate(0,extra);
      backdrop(this.sky,map,bg,skyWidth);
      if(extra) upperSky(this.sky,map,skyWidth,noise(Number(map.id)*233));
    }
    const rebuild=!this.land || holes.length<this.holes.length || this.holes.some((h,i)=>{
      const next=holes[i]!;
      return h.x!==next.x || h.y!==next.y || h.r!==next.r || h.shape!==next.shape;
    });
    if(rebuild) {
      if(this.land) this.land.canvas.width=0;
      const ys=map.solids.flatMap(s=>s.points.map(p=>p[1]));
      this.landY=Math.floor(Math.min(...ys));
      this.landHeight=Math.ceil(Math.max(...ys))-this.landY;
      this.land=layer(map.width,this.landHeight,density);
      this.land.translate(0,-this.landY);
      paintPlatforms(this.land,map);
      this.holes=[];this.bursts=[];
    }
    // Append-only delta. Returning to a previous replay snapshot above
    // rebuilds the pristine plane before applying that snapshot's cuts.
    for(let i=this.holes.length;i<holes.length;i++) {
      const hole=holes[i]!;
      cut(this.land!,hole);
      this.holes.push({...hole});
      if(!rebuild && !reduced)this.bursts.push({hole,at:now});
    }
    c.save();
    c.drawImage(this.sky.canvas,camera*.64,-extra-rise*(1-skyParallax),skyWidth,depth+extra);
    if(!reduced)motes(c,map,camera,now);
    c.drawImage(this.land!.canvas,0,this.landY,map.width,this.landHeight);
    if(!reduced && map.id==='21' && effectScale()>0)holidayLights(c,map,holes,now);
    if(this.bursts.length) {
      this.bursts=this.bursts.filter(({at})=>now-at<490);
      if(!reduced) for(const {at,hole} of this.bursts) shards(c,map,hole,(now-at)/490);
    }
    c.restore();
  }
}
