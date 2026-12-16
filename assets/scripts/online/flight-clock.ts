import { FIXED_STEP } from '../terrain/Trajectory';
import type { Bullet, Flight } from './arena';

export const flightStride = 5;
const sampleMs = FIXED_STEP * flightStride * 1000;
const waveRestMs = 320;
const clearSky = -400; // leave room for the sprite and its trailing particles
export interface SkyInterval { start:number; end:number; saved:number }
export interface TimedFlight extends Flight {
  flightMs?:number;
  sky?:SkyInterval;
  // A plane can slide down a wall after the swept contact at simMs.
  wallIndex?:number;
}

// Collect the portions in which something is visible or resolves a collision.
// A fork shares one clock. A high branch cannot speed past a lower one.
function skyInterval(wave:TimedFlight[]):SkyInterval|undefined {
  const visible:[number,number][]=[];
  for(const b of wave) {
    const {path}=b, end=b.simMs!;
    const last=b.wallIndex??path.length-1;
    let start=0;
    for(let i=1;i<=last;i++) {
      const a=path[i-1]!.y, next=path[i]!.y;
      if((a<clearSky)===(next<clearSky)) continue;
      const t=(i-1)*sampleMs, dt=i===last?end-t:sampleMs;
      const cross=t+dt*(clearSky-a)/(next-a);
      if(next<clearSky) visible.push([start,cross]);
      else start=cross;
    }
    // Even an off-map exit in the sky terminates an interval.
    visible.push([path[last]!.y<clearSky ? end : start,end]);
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

function slideMs(b:TimedFlight) {
  return b.wallIndex===undefined ? 0 : (b.path.length-1-b.wallIndex)*sampleMs;
}

export function scheduleWave(wave:TimedFlight[]) {
  const gap=skyInterval(wave);
  let duration=0;
  for(const b of wave) {
    if(gap && b.simMs!>=gap.end) b.sky=gap;
    b.flightMs=Math.max(1,Math.round(b.simMs!)-(b.sky?.saved??0))+slideMs(b);
    duration=Math.max(duration,b.flightMs);
  }
  return duration;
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
    finish=delay+scheduleWave(wave);
    for(const b of wave) b.delay=delay;
    first=last;
  }
  return finish;
}

export const arrivalMs=(b:Bullet, fallbackMs=0)=>b.delay+(b.flightMs??fallbackMs);

// Fractional index for all consumers, including camera, trail and minimap.
// Smoothstep has zero derivative at both ends, so our speed at the visible
// boundaries is exactly the normal simulation rate.
export function flightProgress(b:TimedFlight,age:number,fallbackMs:number):number {
  const duration=b.flightMs??fallbackMs;
  if(age>=duration) return 1;
  if(age<=0) return 0;
  if(b.simMs===undefined || b.path.length<2) return age/duration;
  const n=b.path.length-1, contact=b.wallIndex??n;
  const slide=age-duration+slideMs(b);
  if(slide>=0) return (contact+slide/sampleMs)/n;
  let time=age;
  if(b.sky && age>b.sky.start) {
    const {start,end,saved}=b.sky;
    const u=Math.min(1,(age-start)/(end-start-saved));
    time+=saved*u*u*(3-2*u);
  }
  const penultimate=(contact-1)*sampleMs;
  // A swept collision usually shortens the very last sample.
  if(time<=penultimate) return time/sampleMs/n;
  const tail=b.simMs-penultimate;
  return tail<=0 ? contact/n : Math.min(contact,contact-1+(time-penultimate)/tail)/n;
}
