import { trajectory, proneCenter } from './arena-aim';
import { weaponTraits } from './arena-data';
import { standingY } from './duel-physics';
import type { Arena, Bullet, Player, Shot } from './arena';
import { craterShape, normalizeCraterStars, type Crater, type Terrain } from './duel-shapes';

interface Drop { id:string; from:number; to:number; bullet:number; fatal:boolean }

// Only protect a living user's footing. Other cuts and all damage still resolve.
function protectedPit(players:Player[], crater:Crater) {
  return players.some(p=>{
    if(!p.hp || !p.noPit || p.y===undefined) return false;
    const dx=p.x-crater.x, dy=p.y-crater.y;
    const distance=crater.shape==='square' ? Math.max(Math.abs(dx),Math.abs(dy)) : Math.hypot(dx,dy);
    return distance<=crater.r+.001;
  });
}

// Let the incoming direction bias the cavity. Glancing impacts chip a lip,
// steep impacts dig farther into the floor. Direct hits transmit a shallower
// shock to the footing, so an aimed excavation can beat pure damage.
function cut(b:Bullet, victim:Player|undefined, offset:number, r:number, square:boolean,nuclear=false):Crater|undefined {
  if(b.offMap) return;
  const end=b.path.at(-1)!, prev=b.path.at(-2)??end;
  const length=Math.hypot(end.x-prev.x,end.y-prev.y)||1;
  const dx=(end.x-prev.x)/length, dy=(end.y-prev.y)/length;
  const hole=(x:number,y:number):Crater=>({x:Math.round(x),y:Math.round(y),r,...(square?{shape:'square'}:{})});
  if(b.terrainHit) return hole(end.x+dx*offset,end.y+dy*offset);
  if(victim && victim.y!==undefined) {
    // The brick stamps a flat step even at shallow incidence. Movement
    // collides with the remaining wall; no movement status is applied.
    const depth=nuclear ? r : Math.round(r*((square ? .35 : .20)+.27*Math.max(0,dy)));
    return hole((end.x+2*victim.x)/3,victim.y-r+depth);
  }
}

// Compute a volley against a scratch copy. Branches share the terrain at
// launch. Later waves see all previous cuts and drops.
// Keep one combat roll and one aggregate damage limit for the entire shot.
export function carveVolley(a:Arena,shot:Shot,initial:Terrain) {
  const players=a.players.map(p=>({...p}));
  const shooter=players.find(p=>p.id===shot.playerId)!;
  const byId=new Map(players.map(p=>[p.id,p]));
  const terrain={...initial,holes:[...initial.holes]};
  const scene={...a,players:[{...shooter}],terrain};
  const traits=weaponTraits(shooter.weapon);
  const radius=32+traits.radius+Math.round(traits.extraRange/8)+(shot.skill==='ultimate'?9:0);
  const scale=1+(normalizeCraterStars(shooter.craterStars)-2)*.25;
  const square=craterShape(shooter.weapon)==='square';
  // Save support just before each impact for splash and direct damage.
  const feet=new Map(a.targets.map(t=>[t.id,[] as number[]]));
  const falls:Drop[]=[];
  const bullets=shot.bullets;
  // A soul gift covers the entire shot, including retraced forks and repeats.
  const nuclear=shot.soul?.nuke;
  for(let first=0;first<bullets.length;) {
    let last=first+1;
    while(last<bullets.length && bullets[last]!.delay===bullets[first]!.delay) last++;
    const r=Math.round(scale*(last-first>1 ? .84*radius : radius));
    // Only the next wave follows a displaced shooter. Branches in flight
    // keep the original hand position when tracing their remaining arc.
    scene.players[0]!.y=shooter.y;
    const pending=Array.from({length:last-first},(_,i)=>first+i);
    const retrace=(i:number,afterMs:number)=>{
      const {angle,delay}=bullets[i]!;
      const route=trajectory(scene,angle,shot.power,shot.direction,afterMs);
      bullets[i]={...route,angle,delay,damage:0};
    };
    if(first) for(const i of pending) retrace(i,0);
    while(pending.length) {
      pending.sort((i,j)=>bullets[i]!.simMs!-bullets[j]!.simMs! || i-j);
      const bullet=pending.shift()!;
      const branch=bullets[bullet]!;
      for(const t of scene.targets) feet.get(t.id)![bullet]=t.footY!;
      if(terrain.indestructible) continue;
      const crater=nuclear ? cut(branch,byId.get(branch.hit),58,158,false,true)
        : cut(branch,byId.get(branch.hit),traits.radius,r,square);
      if(!crater || protectedPit(players,crater)) continue;
      branch.crater=crater;
      terrain.holes.push(crater);
      for(const p of players) {
        const from=p.y!;
        if(!p.hp || from>=660) continue;
        const support=standingY(terrain,p.x,from);
        if(support!==undefined && support<=from+.001) continue;
        const to=support??660;
        falls.push({id:p.id,from,to,bullet,fatal:support===undefined});
        p.y=to;
        if(support===undefined) p.hp=0;
      }
      scene.targets=scene.targets.filter(t=>byId.get(t.id)!.hp).map(t=>{
        const y=byId.get(t.id)!.y!;
        return {...t,footY:y,y:y-proneCenter};
      });
      for(const i of pending) {
        if(bullets[i]!.simMs!>branch.simMs!) retrace(i,branch.simMs!);
      }
    }
    if(!shooter.hp || !scene.targets.length) {
      // A lost teammate does not interrupt a 2v2 shot. Never launch
      // from empty air or keep firing after the whole other side fell.
      bullets.length=last;
      break;
    }
    first=last;
  }
  return {terrain,feet,falls};
}
