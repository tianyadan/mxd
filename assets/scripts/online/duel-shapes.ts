import type { Point } from './arena';

// Art, physics and the navigator use the same world-space outlines.
// The first surface vertices of an island go left to right along its rim.
export type XY = [number,number];
export interface Solid {
  points: XY[];
  rim?: number; // number of vertices on the walkable top edge
  part?: string; // named details painted by this map's scenery artist
}
export interface DuelMap {
  id: string;
  frontier?:true;
  eightOnly?:true;
  name: string;
  width: number; // world units, 128 per distance
  sky: string; // e.g. 'stage/06-1'
  material: 'grass'|'timber'|'brass'|'ice'|'stone'|'sand'|'crystal'|'cloud'|'volcanic'|'coral';
  colors: [string,string,string,string]; // lit rim, mid, rock shadow, accent
  solids: Solid[];
  spawns: [Point,Point,Point,Point] | [Point,Point,Point,Point,Point,Point,Point,Point]; // left side first
}
// Old room snapshots store only x, y and r. Keep the compact representation
// for circles. For a square cut, r is half the side length.
export interface Crater extends Point { r:number; shape?:'square' }
export interface Terrain { mapId:string; holes:Crater[]; indestructible?:boolean }

export function normalizeCraterStars(value=2):number {
  return Number.isInteger(value) && value>=1 && value<=5 ? value : 2;
}

export function craterShape(weapon:string) {
  return weapon==='18' ? 'square' : 'round';
}

export function polygon(points:XY[],part?:string):Solid { return {points,part}; }
export function island(rim:XY[],base:XY[],part?:string):Solid {
  return {points:[...rim,...base],rim:rim.length,part};
}
export function disc(x:number,y:number,r:number,part?:string,n=20) {
  return polygon(Array.from({length:n},(_,i):XY=>[Math.round(x+r*Math.cos(i*2*Math.PI/n)),Math.round(y+r*Math.sin(i*2*Math.PI/n))]),part);
}
export function bar(x:number,y:number,x2:number,y2:number,width:number,part?:string) {
  const a=Math.atan2(y2-y,x2-x), dx=Math.sin(a)*width/2, dy=-Math.cos(a)*width/2;
  return polygon([[x+dx,y+dy],[x2+dx,y2+dy],[x2-dx,y2-dy],[x-dx,y-dy]],part);
}
