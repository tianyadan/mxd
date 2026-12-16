import type { Arena, Fighter, Player, ShotSkill, Target } from './arena';
import { duelRules, duelPressure, maxStamina, spiritCrit, spiritGuard, type Ratings } from './combat';
import { aim, ground } from './arena-aim';

export const duelLimit = 30;
export const duelMap = 'snow-observatory';
export const botWaitMs = 7000;

// Arena-only curves. The same half-saturation rule lets equipment keep
// improving without importing unbounded custom item rolls into a duel.
const growth = (rating:number, half:number) => rating/(rating+half);

export function duelStats(p:Fighter) {
  const agility=p.agility??0;
  // Fighter.damage already includes attack. Applying attack again would
  // count level, training and weapon bonuses twice.
  const damage=Math.round(138+104*growth(p.damage,420));
  const hp=Math.round(900+250*growth(p.hp,360)+70*growth(p.defense??0,100));
  // Keep the 305-point combo breakpoint at 1950 agility. Beyond that,
  // extra stamina is for movement and utility, not unlimited travel.
  const stamina=agility<=1950 ? maxStamina(agility) : 305+Math.floor(35*growth(agility-1950,1050));
  const duelTempo=Math.round(1570+55*growth(p.attack??0,100)-245*growth(agility,1200)-85*growth(p.speed??0,120));
  return {hp,maxHp:hp,damage,stamina,maxStamina:stamina,duelTempo};
}

// A given attack rolls its critical hit once. Later waves penetrate more
// armor; the spread of a single wave does not grant extra penetration.
export function duelMultiplier(attacker:Ratings, target:Ratings, wave:number, critical:boolean) {
  const defense=Math.max(0,(target.defense??0)-(attacker.pierce??0)-(attacker.luck??0)*.5);
  const armor=Math.max(0,(target.armor??0)-(attacker.shred??0)-65*wave);
  const reduction=Math.min(.15,(target.reduction??0)/1000);
  const bonus=critical ? (.35+.25*growth(attacker.surge??0,250))*spiritCrit(target) : 0;
  return (1-.21*growth(defense,85))*(1-.14*growth(armor,120))*(1-reduction)*(1+bonus)*spiritGuard(target);
}

// Smooth the *combined* burst, including procs, before fixed absorption.
// At the 16% knee the slope is 1. Additional contact always has value,
// but a full opening volley cannot take more than 36% (ultimate 48%).
export function duelImpact(total:number,maxHp:number,skill:ShotSkill,turn:number) {
  const factor=1+duelPressure(turn)/100;
  const knee=.16*maxHp*factor;
  if(total*factor<=knee) return total*factor;
  const limit=skill==='ultimate' ? duelRules.ultimateLimit : duelRules.basicLimit;
  const room=limit/100*maxHp-knee;
  return knee+room*growth(total*factor-knee,room);
}

export function duelTarget(a:Arena):Target {
  // Only use a collision volume while resolving a shot. Never render a second
  // monster or expose a co-op aim hint on top of the opposing character.
  const rival = a.players.find(p=>p.id!==a.active)!;
  return {...rival, kind:'enemy', footY:rival.y, y:(rival.y??ground)-47, radius:36, lit:false, burn:0};
}

export function duelAim(a:Arena) {
  const t=duelTarget(a);
  if(a.players.some(p=>p.id===t.id && p.hidden)) return null;
  return aim({...a,targets:[t]},t.id);
}

export function duelTurn(a:Arena) {
  a.round=a.turn;
  a.prevWind=a.wind;
  a.windSeed=(Math.imul(a.windSeed,1664525)+1013904223)>>>0;
  a.wind=a.windSeed%25-12;
  a.events=a.events.filter(e=>e.turn>=a.turn-1);
  const pressure=duelPressure(a.turn);
  a.objective=pressure ? '增伤 +'+pressure+'% · 治疗 −'+pressure+'%' : a.terrain ? '击倒对手或使其坠落' : '星雪竞技场 · 击败对手';
  a.hint='注意风向与行动延迟，回合上限时比较剩余生命比例';
}

export function finishDuel(a:Arena,winner:string,reason:string) {
  a.duel={winner};
  a.status='won';
  a.message=reason;
  a.active='';
}

export function duelOver(a:Arena) {
  const [x,y]=a.players as [Player,Player];
  if(x.hp && y.hp && a.turn<a.limit) return false;
  const diff=x.hp*y.maxHp-y.hp*x.maxHp;
  const fallen=a.events.filter(e=>e.turn===a.turn && e.kind==='fall' && e.after===0);
  const reason=x.hp && y.hp ? '回合上限 · 按剩余生命比例结算' :
    !x.hp && !y.hp ? (fallen.length===2 ? '双方同时坠落' : '双方同时倒下') :
    (x.hp?y:x).name+(fallen.length?' 坠落出局':' 被击倒');
  finishDuel(a,diff>0?x.id:diff<0?y.id:'',reason);
  return true;
}
