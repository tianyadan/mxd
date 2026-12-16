import { FIXED_STEP } from '../terrain/Trajectory';
import type { Bullet } from './arena';

export const flightStride = 5;
const sampleMs = FIXED_STEP * flightStride * 1000;
const waveRestMs = 320;
const clearSky = -400; // leave room for the sprite and its trailing particles
export interface SkyInterval { start:number; end:number; saved:number }

// Collect the portions in which something is visible or resolves a collision.
// A fork shares one clock. A high branch cannot speed past a lower one.
function skyInterval(wave:Bullet[]):SkyInterval|undefined {
  const visible:[number,number][]=[];
  for(const b of wave) {
    const {path}=b, end=b.simMs!;
    let start=0;
    for(let i=1;i<path.length;i++) {
      const a=path[i-1]!.y, next=path[i]!.y;
      if((a<clearSky)===(next<clearSky)) continue;
      const t=(i-1)*sampleMs, dt=i===path.length-1?end-t:sampleMs;
      const cross=t+dt*(clearSky-a)/(next-a);
      if(next<clearSky) visible.push([start,cross]);
      else start=cross;
    }
    // Even an off-map exit in the sky terminates an interval.
    visible.push([path.at(-1)!.y<clearSky ? end : start,end]);
  }
  let edge=0,start=0,end=0;
  for(const [from,to] of visible.sort((a,b)=>a[0]-b[0])) {
    if(from-edge>end-start) { start=edge;end=from; }
    edge=Math.max(edge,to);
  }
  // Preserve the first 0.75s of airtime. Shorten only the longest empty
  // interval, keeping airtime monotonically increasing with its length.
  const saved=Math.round((end-start-750)*.82);
  return saved>0 ? {start,end,saved} : undefined;
}

// Initially delay identifies a wave. Finalize its actual launch time only
// after every branch has been traced against that wave's terrain.
export function scheduleVolley(bullets:Bullet[]) {
  let finish=0;
  for(let first=0;first<bullets.length;) {
    let last=first+1;
    while(last<bullets.length && bullets[last]!.delay===bullets[first]!.delay) last++;
    const wave=bullets.slice(first,last);
    const delay=first ? finish+waveRestMs : 0;
    const gap=skyInterval(wave);
    for(const b of wave) {
      b.delay=delay;
      if(gap && b.simMs!>=gap.end) b.sky=gap;
      b.flightMs=Math.max(1,Math.round(b.simMs!)-(b.sky?.saved??0));
      finish=Math.max(finish,delay+b.flightMs);
    }
    first=last;
  }
  return finish;
}

export const arrivalMs=(b:Bullet, fallbackMs=0)=>b.delay+(b.flightMs??fallbackMs);

// Fractional index for all consumers, including camera, trail and minimap.
// Smoothstep has zero derivative at both ends, so our speed at the visible
// boundaries is exactly the normal simulation rate.
export function flightProgress(b:Bullet,age:number,fallbackMs:number):number {
  const duration=b.flightMs??fallbackMs;
  if(age>=duration) return 1;
  if(age<=0) return 0;
  if(b.simMs===undefined || b.path.length<2) return age/duration;
  let time=age;
  if(b.sky && age>b.sky.start) {
    const {start,end,saved}=b.sky;
    const u=Math.min(1,(age-start)/(end-start-saved));
    time+=saved*u*u*(3-2*u);
  }
  const n=b.path.length-1;
  const penultimate=(n-1)*sampleMs;
  // A swept collision usually shortens the very last sample.
  if(time<=penultimate) return time/sampleMs/n;
  const tail=b.simMs-penultimate;
  return tail<=0 ? 1 : Math.min(1,(n-1+(time-penultimate)/tail)/n);
}
