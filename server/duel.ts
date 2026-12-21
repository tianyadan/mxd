import { planeRoute } from '../assets/scripts/online/arena-aim';
import { arrivalMs } from '../assets/scripts/online/flight-clock';
import { act, angleRange, ground, trajectory, type Aim, type Arena, type Player } from '../assets/scripts/online/arena';
import { traits } from '../assets/scripts/online/combat';
import { duelAim, duelRivals, duelWon, sameTeam } from '../assets/scripts/online/duel';

// If the opponent is screened by a solid, open a passage. Probe a small
// fixed set of legal arcs against the current terrain, without the opponent's
// body. Avoid making a hole under the bot when it is already in a pit.
function breach(a:Arena, actor:Player, rival:Player):Aim|undefined {
  if (!a.terrain || a.terrain.indestructible || rival.hidden) return;
  const [low,high]=angleRange(actor.weapon);
  const direction=actor.x<rival.x ? 1 : -1;
  const scene={...a,targets:[]};
  let best:Aim|undefined, score=Infinity;
  for(const angle of [low,Math.round((low+high)/2),high]) {
    for(let power=20;power<=92;power+=8) {
      const route=trajectory(scene,angle,power,direction);
      if(!route.terrainHit) continue;
      const end=route.path[route.path.length-1]!;
      if(Math.hypot(end.x-actor.x,end.y-(actor.y??ground))<86) continue;
      const distance=Math.hypot(end.x-rival.x,end.y-(rival.y??ground));
      if(distance<score) {
        score=distance;
        best={angle,power,direction};
      }
    }
  }
  return best;
}

// Bots submit one legal action through exactly the same physics and damage path.
// Misses change the actual trajectory. Hidden opponents do not enter the solver.
export function botTurn(a:Arena, random=Math.random) {
  const actor=a.players.find(p=>p.id===a.active)!;
  const rival=duelRivals(a)[0]!;
  const solution=rival.hidden ? null : duelAim(a);
  const obstacle=solution ? undefined : breach(a,actor,rival);
  const [low,high]=angleRange(actor.weapon);
  if(actor.soulBuff?.plane && !actor.rooted && !rival.hidden) {
    // Do not waste a flight on a short hop or cross into the void.
    const direction=actor.x<rival.x?1:-1;
    for(const power of [48,40,32,24]) {
      const aim={direction,angle:Math.round((low+high)/2),power} as const;
      const landing=planeRoute(a,aim.angle,power,direction).landing;
      if(!landing || Math.abs(landing.x-rival.x)<160 ||
          Math.abs(landing.x-rival.x)+180>=Math.abs(actor.x-rival.x)) continue;
      act(a,actor.id,{type:'fly',...aim});
      return;
    }
  }
  const fallback={direction:actor.facing,angle:Math.round((low+high)/2),power:28+Math.floor(random()*26)};
  const {angle,power,direction}=solution??obstacle??fallback;
  const variance=obstacle ? 0 : Math.round((random()-.5)*7);
  const boost=random()<.4?20:0;
  act(a,actor.id,{type:'shoot',angle,direction,power:Math.max(1,Math.min(100,power+variance)),
    skill:actor.rage>=100?'ultimate':'basic',combo:{fork:false,extra:0,boost}});
}

// Conceal movement and the origin of shots from an invisible rival. The owner
// keeps their full replay. Never mutate the authoritative room while redacting.
export function duelView(a:Arena,self:string):Arena {
  const viewer=a.players.find(p=>p.id===self)!;
  const hidden=new Set(a.players.filter(p=>p.hidden && !sameTeam(viewer,p) && a.status==='playing').map(p=>p.id));
  const players=a.players.map(p=>{
    const snapshot={...p};
    if(!sameTeam(viewer,p)) {
      delete snapshot.soul;
      delete snapshot.soulBuff;
      snapshot.spirit=0;
    }
    if(p.id.startsWith('bot:')) {
      // Every bot, including an invited teammate, keeps its build private.
      for(const key of ['display','orbs','attack','agility','luck','defense',...traits] as const) delete snapshot[key];
    }
    return hidden.has(p.id) ? {...snapshot,x:a.width/2,y:undefined,moved:0,lastAim:null} : snapshot;
  });
  const status=a.duel?.winner && !duelWon(a,self) ? 'lost' : a.status;
  if(!hidden.size) return {...a,status,players};
  return {...a,status,players,
    lastShot:a.lastShot && hidden.has(a.lastShot.playerId)?null:a.lastShot,
    events:a.events.map(e=>{
      // Preserve the timing of public cuts without publishing a launch point,
      // angle, or trajectory. Zero denotes a branch that made no crater.
      if(e.kind==='shoot' && hidden.has(e.source) && a.lastShot?.turn===e.turn) {
        const legacy=e.duration-a.lastShot.bullets.at(-1)!.delay;
        const craterTimes=a.lastShot.bullets.map(b=>b.crater ? arrivalMs(b,legacy) : 0);
        return {...e,from:undefined,to:undefined,craterTimes};
      }
      // A visible victim's fall is independent of its invisible attacker.
      if(e.kind==='fall' && !hidden.has(e.target)) return e;
      return hidden.has(e.source) || hidden.has(e.target) ?
        {...e,from:undefined,to:undefined,flight:undefined}:e;
    }),
  };
}
