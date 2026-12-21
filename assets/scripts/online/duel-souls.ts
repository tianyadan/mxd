import { emit, type Arena, type Player, type Point } from './arena';
import { duelRecovery } from './combat';
import { sameTeam } from './duel';

export const soulLimit=20, spiritLimit=10, pickupRadius=45;
export const soulGifts={
  boost10:['增伤 10%',1],boost20:['增伤 20%',2],boost30:['增伤 30%',3],
  boost40:['增伤 40%',4],boost50:['增伤 50%',5],
  plane:['纸飞机',2],hide:['隐身',3],heal:['治疗',3],nuke:['核弹',5],guide:['引导',3],ward:['护盾',3]
} as const;
export type Gift=keyof typeof soulGifts;
export type SoulAction={type:'soulMove';x:number;y:number}|{type:'soulGift';gift:Gift};
export interface Soul extends Point {
  points:Point[];
  movedTurn:number;
  queued?:Point;
  used:Gift[];
  total:number;
  serial:number;
}
export interface SoulBuff { boost?:number; guide?:true; nuke?:true; plane?:true }
export const giftUnavailable='当前回合不可使用';
function livingAlly(p:Player,q:Player) {
  return q.hp>0 && !q.forfeit && sameTeam(q,p) && q.id!==p.id;
}
export function companion(a:Arena,p:Player) {
  return a.players.find(q=>q.id===a.active && livingAlly(p,q));
}
export function giftReason(a:Arena,p:Player,q:Player|undefined,id:Gift) {
  if(!q || q.id!==a.active || !livingAlly(p,q)) return giftUnavailable;
  const soul=p.soul!;
  if(soul.total>=soulLimit) return '本场助战已达上限';
  if(soul.used.length>=2) return '本回合已助战两次';
  if(soul.used.includes(id)) return '本回合已用过';
  if(id==='nuke' && a.terrain?.indestructible) return '地形固定，无法爆破';
  if(id==='heal' && q.hp>=q.maxHp) return '队友生命已满';
  if(id==='heal' && a.events.some(e=>e.turn===a.turn && e.target===q.id && e.soulGift==='heal')) return '队友本回合已接受灵魂治疗';
  if(id==='hide' && q.hidden) return '队友已隐身';
  if(id==='ward' && q.ward) return '队友已有护盾';
  if(id==='guide' && q.guided) return '队友已有引导';
  if(id.startsWith('boost') ? q.soulBuff?.boost :
      (id==='guide'||id==='plane'||id==='nuke') && q.soulBuff?.[id]) return '队友尚未使用';
  return p.spirit<soulGifts[id][1] ? '灵力不足' : '';
}

const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
// Keep the cluster at the original grave even after the soul moves. Two
// staggered rings let a deliberate sweep earn several lights at once.
function replenish(p:Player,width:number) {
  const s=p.soul!;
  const ox=clamp(p.x,215,width-215),oy=clamp((p.y??490)-120,250,365);
  for(let n=0;n<24 && s.points.length<7;n++) {
    const i=s.serial++%12, angle=i%6*Math.PI/3+(i>=6 ? .17 : 0);
    const point={x:Math.round(ox+Math.cos(angle)*(i<6?98:185)),
      y:Math.round(oy+Math.sin(angle)*(i<6?72:128))};
    if(!s.points.some(b=>b.x===point.x && b.y===point.y)) s.points.push(point);
  }
}
export function collected(s:Soul,to:Point) {
  const dx=to.x-s.x,dy=to.y-s.y;
  const travel=(b:Point)=>clamp(((b.x-s.x)*dx+(b.y-s.y)*dy)/(dx*dx+dy*dy||1),0,1);
  return s.points.filter(b=>Math.hypot(s.x+travel(b)*dx-b.x,s.y+travel(b)*dy-b.y)<=pickupRadius)
    .sort((x,y)=>travel(x)-travel(y));
}

function moveSoul(a:Arena,p:Player,to:Point) {
  const s=p.soul!;
  const caught=collected(s,to).slice(0,spiritLimit-p.spirit);
  s.points=s.points.filter(point=>!caught.includes(point));
  p.spirit+=caught.length;
  Object.assign(s,{x:to.x,y:to.y,movedTurn:a.turn});
  delete s.queued;
}

export function useSoul(a:Arena,p:Player,input:SoulAction) {
  const s=p.soul;
  if(!a.duel || a.status!=='playing' || !s || p.hp || p.forfeit || !a.players.some(q=>livingAlly(p,q)))
    throw Error('当前不能灵魂助战');
  if(input.type==='soulMove') {
    const {x,y}=input;
    if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>a.width||y<0||y>720) throw Error('灵魂移出战场');
    const to={x:Math.round(x),y:Math.round(y)};
    if(s.movedTurn===a.turn) s.queued=to;
    else moveSoul(a,p,to);
    return;
  }
  const q=companion(a,p);
  if(!q) throw Error(giftUnavailable);
  const id=input.gift;
  if(typeof id!=='string'||!Object.prototype.hasOwnProperty.call(soulGifts,id)) throw Error('未知灵魂道具');
  const reason=giftReason(a,p,q,id);
  if(reason) throw Error(reason);
  const [name,cost]=soulGifts[id];
  s.total++;
  s.used.push(id);
  p.spirit-=cost;
  const before=q.hp;
  switch(id) {
    case 'heal': q.hp=Math.min(q.maxHp,q.hp+duelRecovery(Math.ceil(q.maxHp*.2),a.turn)); break;
    case 'ward': q.ward=true; break;
    case 'hide': q.hidden=true; q.hideUntil=q.turns+1; break;
    case 'plane': case 'nuke': case 'guide': (q.soulBuff??={})[id]=true; break;
    default: (q.soulBuff??={}).boost=cost*10;
  }
  emit(a,{source:p.id,target:q.id,soulGift:id,kind:id==='heal'?'heal':'assist',text:'灵魂 · '+name,
    ...(id==='heal'?{before,after:q.hp,amount:q.hp-before}:{}),to:{x:q.x,y:(q.y??490)-70}});
}

function botSupport(a:Arena,p:Player) {
  const s=p.soul!;
  if(s.movedTurn!==a.turn) {
    const best=s.points.reduce((b,t)=>collected(s,t).length>collected(s,b).length?t:b);
    useSoul(a,p,{type:'soulMove',x:best.x,y:best.y});
  }
  const q=companion(a,p);
  if(!q) return;
  const urgent=q.hp<q.maxHp*.62;
  const choices:Gift[]=urgent ? ['heal','ward','hide'] :
    ['nuke','guide','boost50','boost40','boost30','boost20','boost10'];
  for(const gift of choices) {
    if(!giftReason(a,p,q,gift)) { useSoul(a,p,{type:'soulGift',gift}); break; }
  }
}

// Run once at turn start. A dead seat never enters the action queue.
export function soulTurn(a:Arena) {
  if(!a.duel || a.players.length<=2 || a.status!=='playing') return;
  for(const p of a.players) {
    if(p.hp || p.forfeit || !a.players.some(q=>livingAlly(p,q))) continue;
    if(!p.soul) {
      p.hidden=false;
      p.spirit=0;
      delete p.soulBuff;
      delete p.guided;
      p.soul={x:p.x,y:clamp((p.y??490)-90,165,465),points:[],serial:0,movedTurn:-1,used:[],total:0};
    }
    p.soul.used=[];
    replenish(p,a.width);
    if(p.soul.queued && p.soul.movedTurn!==a.turn) moveSoul(a,p,p.soul.queued);
    if(p.id.startsWith('bot:') && p.soul.total<soulLimit) botSupport(a,p);
  }
}
