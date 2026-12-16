import { act, angleRange, ground, trajectory, type Aim, type Arena, type Player } from '../assets/scripts/online/arena';
import { traits } from '../assets/scripts/online/combat';
import { duelAim } from '../assets/scripts/online/duel';

// If the opponent is screened by a solid, open a passage. Probe a small
// fixed set of legal arcs against the current terrain, without the opponent's
// body. Avoid making a hole under the bot when it is already in a pit.
function breach(a:Arena, actor:Player, rival:Player):Aim|undefined {
  if (!a.terrain || rival.hidden) return;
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
  const rival=a.players.find(p=>p.id!==a.active)!;
  const solution=rival.hidden ? null : duelAim(a);
  const obstacle=solution ? undefined : breach(a,actor,rival);
  const [low,high]=angleRange(actor.weapon);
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
  const bot=a.players.find(p=>p.id.startsWith('bot:'));
  if(bot) {
    // Send the visible combat state, never the private attribute sheet.
    const publicBot={...bot};
    for(const key of ['display','orbs','attack','agility','luck','defense',...traits] as const) delete publicBot[key];
    a={...a,players:a.players.map(p=>p===bot?publicBot:p)};
  }
  if(a.duel?.winner && a.duel.winner!==self) return {...a,status:'lost'};
  const hidden=a.players.find(p=>p.id!==self && p.hidden);
  if(!hidden || a.status!=='playing') return a;
  return {...a,
    players:a.players.map(p=>p===hidden?{...p,x:a.width/2,y:undefined,moved:0,lastAim:null}:p),
    lastShot:a.lastShot?.playerId===hidden.id?null:a.lastShot,
    events:a.events.map(e=>{
      // The two points of a fall are both the victim's feet. An invisible
      // attacker must not suppress the viewer's own landing animation.
      if(e.kind==='fall' && e.target===self) return e;
      return e.source===hidden.id || e.target===hidden.id ?
        {...e,from:undefined,to:undefined,flight:undefined}:e;
    }),
  };
}
