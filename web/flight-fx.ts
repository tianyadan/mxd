import type { Bullet } from '../assets/scripts/online/arena';
import { flightProgress } from '../assets/scripts/online/flight-clock';
import { impactMs, type ProjectileStyle } from './projectile';

// All visual themes share the same clock. Older snapshots and the equipment
// preview only specify a duration for the entire wave.
export function branchFrame(b:Bullet,elapsed:number,fallbackMs:number,lastDelay:number,fx:Pick<ProjectileStyle,'length'|'radius'>) {
  const end=b.path[b.path.length-1], age=elapsed-b.delay;
  const after=age-(b.flightMs??fallbackMs), duration=b.delay<lastDelay?300:impactMs;
  if(!end || age<0 || after>=duration || (b.offMap && after>=0)) return;
  const progress=after>=0?1:flightProgress(b,age,fallbackMs);
  // Keep the launch at the muzzle even on a fast ascent. Once it fades, skip
  // the expensive trail and sprite if even the longest wake is above the view.
  if(after<0 && age>=470) {
    const i=Math.floor(progress*(b.path.length-1));
    const bottom=Math.max(b.path[i]!.y,(b.path[i+1]??end).y);
    if(bottom < -fx.length*1.36-fx.radius*6) return;
  }
  return {end,age,after,duration,progress};
}
