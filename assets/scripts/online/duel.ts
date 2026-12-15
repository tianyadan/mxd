import type { Arena, Player, Target } from './arena';
import { aim, ground } from './arena-aim';

export const duelLimit = 30;
export const duelMap = 'snow-observatory';
export const botWaitMs = 7000;

export function duelTarget(a:Arena):Target {
  // Only use a collision volume while resolving a shot. Never render a second
  // monster or expose a co-op aim hint on top of the opposing character.
  const rival = a.players.find(p=>p.id!==a.active)!;
  return {...rival, kind:'enemy', y:ground-47, radius:36, lit:false, burn:0};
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
  a.objective='星雪竞技场 · 击败对手';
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
  const reason=x.hp && y.hp ? '回合上限 · 按剩余生命比例结算' :
    !x.hp && !y.hp ? '双方同时倒下' : (x.hp?y:x).name+' 被击倒';
  finishDuel(a,diff>0?x.id:diff<0?y.id:'',reason);
  return true;
}
