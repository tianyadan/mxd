// All positions are in the 1408 × 880 meadow, before the camera transform.
export type Foot = {x:number;y:number};
export const farmStride=72; // Two steps in world pixels, shared with the boot animation.
const center={x:704,y:448};
const cells=4, halfWidth=100, halfHeight=52;
const slope=halfHeight/halfWidth;
const top=center.y-cells*halfHeight;
const epsilon=1e-7;

export function plotCenter(index:number):Foot {
  const col=index%cells,row=Math.floor(index/cells);
  return {x:center.x+(col-row)*halfWidth,y:top+(col+row+1)*halfHeight};
}

// Invert the isometric grid, including the outer tips in the nearest plot.
export function plotAt(x:number,y:number):number {
  const dx=(x-center.x)/halfWidth,dy=(y-top)/halfHeight;
  const col=(dy+dx)/2,row=(dy-dx)/2;
  if(col< -epsilon || col>cells+epsilon || row< -epsilon || row>cells+epsilon) return -1;
  return Math.min(cells-1,Math.floor(row+epsilon))*cells+Math.min(cells-1,Math.floor(col+epsilon));
}

// Fence / water line and foreground hedge, sampled left to right.
const bounds:[number,number,number][] = [
  [104,510,550],[210,456,694],[234,302,715],[435,208,743],[610,184,768],
  [880,200,768],[1060,263,716],[1160,320,699],[1220,556,670],[1300,575,625],
];
export function fieldPoint(x:number,y:number):Foot {
  x=Math.max(bounds[0]![0],Math.min(bounds[bounds.length-1]![0],x));
  const i=bounds.findIndex(p=>p[0]>=x);
  const [x0,lo,hi]=bounds[Math.max(0,i-1)]!, [x1,top,bottom]=bounds[i]!;
  const u=(x-x0)/(x1-x0||1);
  return {x,y:Math.max(lo+(top-lo)*u,Math.min(hi+(bottom-hi)*u,y))};
}

// Leave space for both boots throughout a stride, including the toe of the
// forward foot. The padded diamond still leaves a path along the river.
const edge=cells*halfHeight+28;
const corners:Foot[]=[
  {x:center.x,y:center.y-edge}, {x:center.x+edge/slope,y:center.y},
  {x:center.x,y:center.y+edge}, {x:center.x-edge/slope,y:center.y},
];
const perimeter=[...bounds.map(([x,lo])=>({x,y:lo})),...bounds.map(([x,,hi])=>({x,y:hi})).reverse()];
const distance=(a:Foot,b:Foot)=>Math.hypot(a.x-b.x,a.y-b.y);
const inside=(p:Foot)=>Math.abs(p.x-center.x)*slope+Math.abs(p.y-center.y)<edge-epsilon;
const between=(a:Foot,b:Foot,t:number)=>({x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y)});

// Project onto the closest bank. A held arrow key can slide along its edge.
export function walkPoint(x:number,y:number):Foot {
  const p={x,y};
  const boundary=inside(p)?corners:perimeter;
  if(boundary===perimeter && distance(p,fieldPoint(x,y))<epsilon) return p;
  let best=boundary[0]!;
  for(const [i,a] of boundary.entries()) {
    const b=boundary[(i+1)%boundary.length]!,dx=b.x-a.x,dy=b.y-a.y;
    const t=((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy);
    const q=between(a,b,Math.min(1,Math.max(0,t)));
    if(distance(p,q)<distance(p,best)) best=q;
  }
  return best;
}

// The endpoints are already legal. Along a segment the distance to the
// diamond is piecewise linear, with bends only at its two centre axes.
function clear(a:Foot,b:Foot) {
  for(const axis of ['x','y'] as const) {
    if(a[axis]===b[axis]) continue;
    const t=(center[axis]-a[axis])/(b[axis]-a[axis]);
    if(t>0 && t<1 && inside(between(a,b,t))) return false;
  }
  for(const [x,lo,hi] of bounds) {
    if(x<=Math.min(a.x,b.x) || x>=Math.max(a.x,b.x)) continue;
    const y=a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x);
    if(y<lo-epsilon || y>hi+epsilon) return false;
  }
  return true;
}

const bends=[...corners,...perimeter];

// Shortest path over mutually visible corners. Include bends in the outer
// hedge so a route can also reach the narrow openings beside the buildings.
export function farmRoute(from:Foot,x:number,y:number):Foot[] {
  if(plotAt(x,y)>=0) return [];
  const to=walkPoint(x,y);
  if(clear(from,to)) return [to];
  const points=[from,to,...bends];
  const costs=points.map(()=>Infinity),previous=points.map(()=>-1);
  const visited=new Set<number>();
  costs[0]=0;
  for(;;) {
    let best=-1;
    for(let i=0;i<points.length;i++) {
      if(!visited.has(i) && costs[i]!<(best<0?Infinity:costs[best]!)) best=i;
    }
    if(best<0) return [];
    if(best===1) break;
    visited.add(best);
    const a=points[best]!;
    for(const [i,b] of points.entries()) {
      if(visited.has(i)) continue;
      const cost=costs[best]!+distance(a,b);
      if(cost<costs[i]! && clear(a,b)) {
        costs[i]=cost;
        previous[i]=best;
      }
    }
  }
  const route:Foot[]=[];
  for(let i=1;i>0;i=previous[i]!) route.push(points[i]!);
  return route.reverse();
}

export function advance(from:Foot,to:Foot,travel:number):Foot {
  const d=distance(from,to);
  return d<=travel?to:between(from,to,travel/d);
}

export function keyboardStep(from:Foot,dx:number,dy:number,travel:number):Foot {
  const d=Math.hypot(dx,dy);
  if(!d) return from;
  const to=walkPoint(from.x+dx*travel/d,from.y+dy*travel/d);
  // A short diagonal can still cut across the tip of a corner.
  const next=clear(from,to)?to:farmRoute(from,to.x,to.y)[0]??from;
  return advance(from,next,travel);
}
