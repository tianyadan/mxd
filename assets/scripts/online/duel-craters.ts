import { trajectory } from './arena-aim';
import { weaponTraits } from './arena-data';
import { standingY } from './duel-physics';
import type { Arena, Bullet, Player, Shot } from './arena';
import { craterShape, normalizeCraterStars, type Crater, type Terrain } from './duel-shapes';

interface Drop { id:string; from:number; to:number; bullet:number; fatal:boolean }

// Let the incoming direction bias the cavity. Glancing impacts chip a lip,
// steep impacts dig farther into the floor. Direct hits transmit a shallower
// shock to the footing, so an aimed excavation can beat pure damage.
function cut(b:Bullet, victim:Player|undefined, offset:number, r:number, square:boolean):Crater|undefined {
  if(b.offMap) return;
  const end=b.path.at(-1)!, prev=b.path.at(-2)??end;
  const length=Math.hypot(end.x-prev.x,end.y-prev.y)||1;
  const dx=(end.x-prev.x)/length, dy=(end.y-prev.y)/length;
  const hole=(x:number,y:number):Crater=>({x:Math.round(x),y:Math.round(y),r,...(square?{shape:'square'}:{})});
  if(b.terrainHit) return hole(end.x+dx*offset,end.y+dy*offset);
  if(victim && victim.y!==undefined) {
    // The brick stamps a flat step even at shallow incidence. Movement
    // collides with the remaining wall; no movement status is applied.
    const depth=Math.round(r*((square ? .35 : .20)+.27*Math.max(0,dy)));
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
  const terrain={mapId:initial.mapId,holes:[...initial.holes]};
  const scene={...a,players,terrain};
  const traits=weaponTraits(shooter.weapon);
  const radius=32+traits.radius+Math.round(traits.extraRange/8)+(shot.skill==='ultimate'?9:0);
  const scale=1+(normalizeCraterStars(shooter.craterStars)-2)*.25;
  const square=craterShape(shooter.weapon)==='square';
  // Each branch sees the footing of every opponent at launch. An enemy
  // who fell into the abyss on an earlier wave has no further hitbox.
  const feet=new Map(a.targets.map(t=>[t.id,[] as number[]]));
  const falls:Drop[]=[];
  const bullets=shot.bullets;
  for(let first=0;first<bullets.length;) {
    let last=first+1;
    while(last<bullets.length && bullets[last]!.delay===bullets[first]!.delay) last++;
    const r=Math.round(scale*(last-first>1 ? .84*radius : radius));
    const cuts:number[]=[];
    for(let i=first;i<last;i++) {
      const b=bullets[i]!;
      if(first) {
        const route=trajectory(scene,b.angle,shot.power,shot.direction);
        bullets[i]={...route,angle:b.angle,delay:b.delay,damage:0};
      }
      for(const t of scene.targets) feet.get(t.id)![i]=t.footY!;
      const branch=bullets[i]!;
      const crater=cut(branch,byId.get(branch.hit),traits.radius,r,square);
      if(crater) { branch.crater=crater; cuts.push(i); }
    }
    // Branches in this wave share the launch snapshot, but their cuts
    // and loss of support become visible in actual contact order.
    for(const bullet of cuts.sort((i,j)=>bullets[i]!.simMs!-bullets[j]!.simMs!)) {
      terrain.holes.push(bullets[bullet]!.crater!);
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
    }
    if(cuts.length) {
      scene.targets=scene.targets.filter(t=>byId.get(t.id)!.hp).map(t=>{
        const y=byId.get(t.id)!.y!;
        return {...t,footY:y,y:y-47};
      });
      if(!shooter.hp || !scene.targets.length) {
        // A lost teammate does not interrupt a 2v2 shot. Never launch
        // from empty air or keep firing after the whole other side fell.
        bullets.length=last;
        break;
      }
    }
    first=last;
  }
  return {terrain,feet,falls};
}
