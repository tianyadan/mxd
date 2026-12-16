import { aim, centerAngleRange, trajectory, type Arena, type Direction } from '../assets/scripts/online/arena';
import { planeRoute } from '../assets/scripts/online/arena-aim';
import { duelAim, duelTargets } from '../assets/scripts/online/duel';

// Suggestions are visual only. Verify against the current terrain and the
// angle on the dial, never send a computed power in place of a real gesture.
export function lessonAim(a:Arena,angle:number,flying:boolean,fork=false) {
  const p=a.players.find(x=>x.id===a.active);
  if(!p || a.status!=='playing') return;
  if(flying) {
    const direction:Direction=p.x>a.width/2?-1:1;
    for(const pitch of [angle,48]) {
      if(pitch<25||pitch>70) continue;
      for(const power of [18,15,23,28,33,10,39,45]) {
        const route=planeRoute(a,pitch,power,direction);
        if(route.hit && Math.abs(route.path.at(-1)!.x-p.x)>100) return {direction,power,angle:pitch};
      }
    }
    return;
  }
  const scene=a.duel?{...a,targets:duelTargets(a)}:a;
  const guide=a.duel?duelAim(a):aim(a);
  if(!guide) return;
  const [low,high]=centerAngleRange(p.weapon,{extra:0,boost:0,fork});
  const pitch=Math.max(low,Math.min(high,guide.angle));
  const id=a.duel?scene.targets[0]?.id:a.recommended;
  // Never point the dial at an unreachable angle when the player has chosen a fork.
  if(pitch!==guide.angle) {
    for(let power=1;power<=100;power++)
      if(trajectory(scene,pitch,power,guide.direction).hit===id) return {...guide,angle:pitch,power};
    return;
  }
  if(guide.angle===angle || Math.abs(guide.angle-angle)>7) return guide;
  for(const offset of [0,1,-1,2,-2,3,-3,4,-4]) {
    const power=guide.power+offset;
    if(power>=1 && power<=100 && trajectory(scene,angle,power,guide.direction).hit===id)
      return {...guide,angle,power};
  }
  return guide;
}
