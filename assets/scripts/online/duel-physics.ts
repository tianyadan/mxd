import { segmentCircle } from '../terrain/Trajectory';
import type { Point } from './arena';
import { getDuelMap } from './duel-maps';
import type { Crater, Solid, Terrain } from './duel-shapes';

const epsilon = 1e-6;
const binSize = 128;
export const abyss = 720;

interface Span { top:number; bottom:number }
interface Edge extends Point { ux:number; uy:number; length:number; clipped?:boolean }
interface Bin { edges:Edge[]; corners:Point[]; holes:Crater[]; solids:Solid[] }

// Distances along a segment where its supporting line cuts a circle.
function arcCuts({x,y,ux,uy,length}:Edge,h:Crater,visit:(u:number)=>void) {
  const dx=h.x-x,dy=h.y-y;
  const half2=h.r*h.r-(dx*uy-dy*ux)**2;
  if(half2<=0) return;
  const along=dx*ux+dy*uy,half=Math.sqrt(half2);
  for(const u of [along-half,along+half]) if(u>0 && u<length) visit(u);
}

// Clockwise in canvas coordinates. The material lies outside each cut,
// in the (uy,-ux) direction. Only its exposed parts can stop a projectile.
function squareEdges({x,y,r}:Crater):Edge[] {
  return [
    {x:x-r,y:y-r,ux:1,uy:0,length:2*r},
    {x:x+r,y:y-r,ux:0,uy:1,length:2*r},
    {x:x+r,y:y+r,ux:-1,uy:0,length:2*r},
    {x:x-r,y:y+r,ux:0,uy:-1,length:2*r},
  ];
}

// World-space analytic boundaries, not a downscaled copy of the artwork.
// A swept disk can first touch a straight edge, a crater's inner arc or
// a corner (including the intersections created by overlapping cuts).
export class DuelSurface {
  private bins:Bin[]=[];
  private highest=Infinity;

  constructor(solids:readonly Solid[],holes:readonly Crater[]) {
    const add=(lo:number,hi:number,put:(bin:Bin)=>void)=>{
      for(let i=Math.floor(lo/binSize);i<=Math.floor(hi/binSize);i++) {
        put(this.bins[i]??={edges:[],corners:[],holes:[],solids:[]});
      }
    };
    for(const h of holes) add(h.x-h.r,h.x+h.r,bin=>bin.holes.push(h));
    const rounds=holes.filter(h=>!h.shape);
    const sides=holes.filter(h=>h.shape==='square').flatMap(squareEdges);
    const lines=[...sides];
    const corner=(x:number,y:number)=>{
      if(!this.excavated(x,y)) add(x,x,bin=>bin.corners.push({x,y}));
    };
    for(const solid of solids) {
      const xs=solid.points.map(p=>p[0]);
      add(Math.min(...xs),Math.max(...xs),bin=>bin.solids.push(solid));
      let [x,y]=solid.points[solid.points.length-1]!;
      for(const [nx,ny] of solid.points) {
        this.highest=Math.min(this.highest,y);
        const length=Math.hypot(nx-x,ny-y);
        if(!length) continue;
        const ux=(nx-x)/length,uy=(ny-y)/length;
        const edge={x,y,ux,uy,length};
        if(sides.length) lines.push(edge);
        add(Math.min(x,nx),Math.max(x,nx),bin=>bin.edges.push(edge));
        corner(x,y);
        for(const h of rounds) arcCuts(edge,h,u=>corner(x+u*ux,y+u*uy));
        x=nx; y=ny;
      }
    }
    // Split each square wall at all crossings. Sampling the material side
    // of each interval also removes shared edges of adjacent brick holes.
    for(const side of sides) {
      const {x,y,ux,uy,length}=side;
      const stops=[0,length];
      for(const edge of lines) {
        const cross=ux*edge.uy-uy*edge.ux;
        if(!cross) continue;
        const dx=edge.x-x,dy=edge.y-y;
        const u=(dx*edge.uy-dy*edge.ux)/cross;
        const v=(dx*uy-dy*ux)/cross;
        if(u>0 && u<length && v>=-epsilon && v<=edge.length+epsilon) stops.push(u);
      }
      for(const h of rounds) arcCuts(side,h,u=>stops.push(u));
      stops.sort((a,b)=>a-b);
      for(let i=1;i<stops.length;i++) {
        const lo=stops[i-1]!,hi=stops[i]!,mid=(lo+hi)/2;
        if(hi-lo<epsilon) continue;
        const mx=x+ux*mid+uy*epsilon,my=y+uy*mid-ux*epsilon;
        if(!this.inside(mx,my) || this.excavated(mx,my)) continue;
        const start={x:x+ux*lo,y:y+uy*lo},end={x:x+ux*hi,y:y+uy*hi};
        const edge={...start,ux,uy,length:hi-lo,clipped:true};
        add(Math.min(start.x,end.x),Math.max(start.x,end.x),bin=>bin.edges.push(edge));
        for(const p of [start,end]) add(p.x,p.x,bin=>bin.corners.push(p));
      }
    }
    for(const [i,a] of rounds.entries()) for(let j=0;j<i;j++) {
      const b=rounds[j]!,dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy;
      if(d2>=(a.r+b.r)**2 || d2<=(a.r-b.r)**2) continue;
      const t=(a.r*a.r-b.r*b.r+d2)/(2*d2),offset=Math.sqrt(Math.max(0,a.r*a.r/d2-t*t));
      for(const u of [offset,-offset]) {
        const x=a.x+t*dx-u*dy,y=a.y+t*dy+u*dx;
        if(this.inside(x,y)) corner(x,y);
      }
    }
  }

  private excavated(x:number,y:number) {
    const bin=this.bins[Math.floor(x/binSize)];
    if(bin) for(const h of bin.holes) {
      if(h.shape==='square') {
        if(Math.abs(x-h.x)<=h.r && Math.abs(y-h.y)<=h.r) return true;
      } else if((x-h.x)**2+(y-h.y)**2<h.r*h.r-epsilon) return true;
    }
    return false;
  }

  private inside(x:number,y:number) {
    const bin=this.bins[Math.floor(x/binSize)];
    if(bin) for(const {points} of bin.solids) {
      let inside=false;
      let [ax,ay]=points[points.length-1]!;
      for(const [bx,by] of points) {
        if((ay>y)!==(by>y) && x<ax+(y-ay)*(bx-ax)/(by-ay)) inside=!inside;
        ax=bx; ay=by;
      }
      if(inside) return true;
    }
    return false;
  }

  // Resolve only the occupied spans crossing this x. Carving into an upper
  // bridge must expose any remaining floor below, even with stacked craters.
  floor(x:number,fromY:number):number|undefined {
    const bin=this.bins[Math.floor(x/binSize)];
    if(!bin) return;
    const cuts:Span[]=[];
    for(const h of bin.holes) {
      const dx=Math.abs(h.x-x);
      if(dx>h.r) continue;
      const dy=h.shape==='square'?h.r:Math.sqrt(h.r*h.r-dx*dx);
      if(!dy) continue;
      cuts.push({top:h.y-dy,bottom:h.y+dy});
    }
    cuts.sort((a,b)=>a.top-b.top);
    let best=Infinity;
    const ys:number[]=[];
    for(const {points} of bin.solids) {
      ys.length=0;
      let [ax,ay]=points[points.length-1]!;
      for(const [bx,by] of points) {
        if((ax>x)!==(bx>x)) ys.push(ay+(by-ay)*(x-ax)/(bx-ax));
        ax=bx; ay=by;
      }
      ys.sort((a,b)=>a-b);
      for(let i=0;i+1<ys.length;i+=2) {
        let y=Math.max(ys[i]!,fromY);
        for(const cut of cuts) {
          if(cut.top>y+epsilon) break;
          y=Math.max(y,cut.bottom);
        }
        if(y+epsilon<ys[i+1]!) best=Math.min(best,y);
      }
    }
    return best===Infinity ? undefined : best;
  }

  // Check the prone actor's clearance. A landing under a low ceiling must
  // not teleport to the far side of a roof or push a body through it.
  fits(x:number,y:number) {
    for(const dx of [0,-21,21]) {
      const obstruction=this.floor(x+dx,y-72);
      if(obstruction!==undefined && obstruction<y-(dx?19:epsilon)) return false;
    }
    return true;
  }

  // Fraction of the first contact on [from,to]. Infinity means open air.
  sweep(from:Point,to:Point,r:number):number {
    if(Math.max(from.y,to.y)+r<this.highest) return Infinity;
    if(this.inside(from.x,from.y) && !this.excavated(from.x,from.y)) return 0;
    const dx=to.x-from.x,dy=to.y-from.y,len2=dx*dx+dy*dy;
    const left=Math.floor((Math.min(from.x,to.x)-r)/binSize);
    const right=Math.floor((Math.max(from.x,to.x)+r)/binSize);
    let first=Infinity;
    for(let i=left;i<=right;i++) {
      const bin=this.bins[i];
      if(!bin) continue;
      for(const edge of bin.edges) {
        const {x,y,ux,uy,length}=edge;
        const d=(from.x-x)*uy-(from.y-y)*ux,rate=dx*uy-dy*ux;
        if(d>r && d+rate>r || d< -r && d+rate< -r) continue;
        const t=Math.abs(d)<=r ? 0 : (Math.sign(d)*r-d)/rate;
        if(t>=first) continue;
        const u=(from.x+dx*t-x)*ux+(from.y+dy*t-y)*uy;
        if(u>=0 && u<=length && (edge.clipped || !this.excavated(x+ux*u,y+uy*u))) first=t;
      }
      for(const point of bin.corners) {
        const t=segmentCircle(from,to,point,r);
        if(t!==null && t<first) first=t;
      }
      for(const h of bin.holes) {
        if(h.shape==='square') continue;
        const ox=from.x-h.x,oy=from.y-h.y,dist2=ox*ox+oy*oy,inner=h.r-r;
        const exposed=(t:number)=>{
          const vx=ox+dx*t,vy=oy+dy*t,k=h.r/Math.hypot(vx,vy);
          const x=h.x+vx*k,y=h.y+vy*k;
          return this.inside(x,y) && !this.excavated(x,y);
        };
        if(dist2>epsilon && dist2<=h.r*h.r && (inner<=0 || dist2>=inner*inner) && exposed(0)) return 0;
        if(inner<=0 || !len2) continue;
        const dot=ox*dx+oy*dy,disc=dot*dot-len2*(dist2-inner*inner);
        if(disc<0) continue;
        const t=(Math.sqrt(disc)-dot)/len2;
        if(t>=0 && t<=1 && t<first && exposed(t)) first=t;
      }
    }
    return first;
  }
}

// The aiming solver can try hundreds of trajectories against one snapshot.
// Keep the acceleration structure local; only map ids and cuts go on the wire.
const cache=new WeakMap<Terrain,{id:string; cuts:Crater[]; count:number; surface:DuelSurface}>();
export function duelSurface(terrain:Terrain) {
  const old=cache.get(terrain);
  if(old && old.id===terrain.mapId && old.cuts===terrain.holes && old.count===terrain.holes.length) return old.surface;
  const surface=new DuelSurface(getDuelMap(terrain.mapId).solids,terrain.holes);
  cache.set(terrain,{id:terrain.mapId,cuts:terrain.holes,count:terrain.holes.length,surface});
  return surface;
}

export function standingY(terrain:Terrain,x:number,fromY:number) {
  return duelSurface(terrain).floor(x,fromY);
}
