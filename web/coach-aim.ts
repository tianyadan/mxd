import { aim, centerAngleRange, trajectory, type Arena, type Direction } from '../assets/scripts/online/arena';
import { planeRoute } from '../assets/scripts/online/arena-aim';
import { inDanger } from '../assets/scripts/online/arena-enemies';
import { duelAim, duelTargets } from '../assets/scripts/online/duel';

// Suggestions are visual only. Verify against the current terrain and the
// angle on the dial, never send a computed power in place of a real gesture.
export function lessonAim(a:Arena,angle:number,flying:boolean,fork=false) {
  const p=a.players.find(x=>x.id===a.active);
  if(!p || a.status!=='playing') return;
  if(flying) {
    const direction:Direction=p.x>a.width/2?-1:1;
    const [low,high]=centerAngleRange(p.weapon);
    // Prefer a stretch of clear ground wide enough for a beginner to
    // release three charge ticks early or late, even after a recent crater.
    let best, longest=0;
    for(const pitch of new Set([angle,48])) {
      if(pitch<low || pitch>high) continue;
      let run=0;
      for(let power=15;power<=100;power++) {
        const {hit,landing}=planeRoute(a,pitch,power,direction);
        if(hit!=='ground' || !landing || (landing.x-p.x)*direction<=100 || inDanger(a,landing.x)) {
          run=0;
          continue;
        }
        if(++run<=longest) continue;
        longest=run;
        best={direction,power:power-Math.floor(run/2),angle:pitch};
        if(run===7) return best;
      }
    }
    return best;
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
