import { act, angleRange, type Arena } from '../assets/scripts/online/arena';
import { traits } from '../assets/scripts/online/combat';
import { duelAim } from '../assets/scripts/online/duel';

// Bots submit one legal action through exactly the same physics and damage path.
// Misses change the actual trajectory. Hidden opponents do not enter the solver.
export function botTurn(a:Arena, random=Math.random) {
  const actor=a.players.find(p=>p.id===a.active)!;
  const solution=duelAim(a);
  const [low,high]=angleRange(actor.weapon);
  const fallback={direction:actor.facing,angle:Math.round((low+high)/2),power:28+Math.floor(random()*26)};
  const {angle,power,direction}=solution??fallback;
  const variance=Math.round((random()-.5)*7);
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
    players:a.players.map(p=>p===hidden?{...p,x:a.width/2,moved:0,lastAim:null}:p),
    lastShot:a.lastShot?.playerId===hidden.id?null:a.lastShot,
    events:a.events.map(e=>e.source===hidden.id || e.target===hidden.id ?
      {...e,from:undefined,to:undefined,flight:undefined}:e),
  };
}
