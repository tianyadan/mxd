import { act, angleRange, type Arena, type ArenaAction, type Shot } from '../assets/scripts/online/arena';
import { arrivalMs, waveSpacing, windupMs } from '../assets/scripts/online/flight-clock';
import { ultimateMs } from '../assets/scripts/online/arena-data';
import { sameTeam } from '../assets/scripts/online/duel';
import type { LiveVolley } from '../assets/scripts/online/protocol';

type Release=Extract<ArenaAction,{type:'shoot'}>;
export interface PendingVolley {
  player: string;
  turn: number;
  start: number;
  next: number;
  release: Release;
  locked: number[];
  angle: number;
  introMs: number;
  shot?: Shot;
  falls?: LiveVolley['falls'];
}

export function validateVolleyAngle(a:Arena,player:string,angle:number) {
  const p=a.players.find(p=>p.id===player)!;
  const [min,max]=angleRange(p.weapon);
  if (!Number.isFinite(angle)||angle<min||angle>max) throw new Error('连发角度不合法');
}

export function beginVolley(a:Arena,player:string,release:Release,now:number):PendingVolley {
  validateVolleyAngle(a,player,release.angle);
  if(release.direction!==undefined && release.direction!==1 && release.direction!==-1) throw new Error('方向不合法');
  const introMs=release.skill==='ultimate'?ultimateMs:0;
  return {player,turn:a.turn,start:now,next:now+introMs,release,locked:[],angle:release.angle,introMs};
}

// Forecast privately from the untouched turn snapshot. The engine's paths,
// terrain, crit and aggregate damage rules remain the authority. Discard every
// forecast except the one that locks the final wave; it alone reaches the DB.
export function launchVolleyWave(a:Arena,v:PendingVolley):Arena|undefined {
  v.locked.push(v.angle);
  const candidate=structuredClone(a);
  act(candidate,v.player,{...v.release,angle:v.locked[0]!},v.locked);
  const shot=candidate.lastShot!;
  const times=[...new Set(shot.bullets.map(b=>b.delay))];
  const next=times[v.locked.length];
  if (next===undefined) return candidate;
  const bullets=shot.bullets.filter(b=>b.delay<next).map(b=>({...b,damage:0}));
  v.shot={...shot,bullets,damage:0,critical:false};
  // Only committed branches can displace players during live playback.
  // Never send the speculative HP or combat outcome from this forecast.
  v.falls=[];
  for(const e of candidate.events) {
    if(e.turn!==v.turn || e.kind!=='fall' || e.bullet===undefined || !e.from || !e.to) continue;
    const b=bullets[e.bullet];
    if(b) v.falls.push({at:v.introMs+arrivalMs(b),target:e.target,from:e.from.y,to:e.to.y,fatal:e.after===0});
  }
  // Lock at the start of the next backswing. Only the already committed
  // branches can determine this deadline, even if the next angle changes.
  const last=bullets.at(-1)!.delay;
  const span=Math.max(...bullets.filter(b=>b.delay===last).map(b=>b.flightMs!));
  v.next=v.start+v.introMs+last+waveSpacing(span)-windupMs;
}

export function volleyView(a:Arena,v:PendingVolley,id:string,now:number):LiveVolley {
  const shooter=a.players.find(p=>p.id===v.player)!;
  const viewer=a.players.find(p=>p.id===id)!;
  const hidden=!!a.duel && shooter.hidden && !sameTeam(shooter,viewer);
  const elapsedMs=Math.max(0,now-v.start);
  const falls=v.falls?.filter(f=>{
    const target=a.players.find(p=>p.id===f.target)!;
    return (!hidden || f.at<=elapsedMs) && (!target.hidden || sameTeam(target,viewer));
  });
  const cuts=hidden ? v.shot?.bullets.flatMap(b=>{
    const at=v.introMs+arrivalMs(b);
    return b.crater && at<=elapsedMs ? [{at,crater:b.crater}] : [];
  }) : undefined;
  return {player:v.player,turn:v.turn,elapsedMs,falls,cuts,
    nextMs:hidden?0:Math.max(0,v.next-now),introMs:hidden?0:v.introMs,
    angle:id===v.player?v.angle:undefined,shot:hidden?undefined:v.shot};
}
