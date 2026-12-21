import type { Arena, BattleEvent, Player, Point } from '../assets/scripts/online/arena';
import { sameTeam } from '../assets/scripts/online/duel';
import { companion, giftReason, giftUnavailable, soulGifts, spiritLimit, soulLimit, type Gift } from '../assets/scripts/online/duel-souls';
import { tile } from './skill-art';

const gifts=Object.keys(soulGifts) as Gift[];
// Immediate effects (healing, stealth and wards) live in this turn's events.
// Unspent gifts can carry over from an earlier turn. Both sources can refer
// to the same gift, and multiple souls may support the same active ally.
export function activeGifts(a:Arena,actor:Player,viewer:Player,events:BattleEvent[]=a.events) {
  const result=new Set<Gift>();
  if(!a.duel || !sameTeam(actor,viewer)) return result;
  for(const e of events) {
    if(e.turn===a.turn && e.target===actor.id && e.soulGift) result.add(e.soulGift);
  }
  const b=actor.soulBuff;
  if(b?.boost) result.add(('boost'+b.boost) as Gift);
  if(b?.plane) result.add('plane');
  if(b?.guide) result.add('guide');
  if(b?.nuke) result.add('nuke');
  return result;
}
export function appendGiftBadges(used:HTMLElement,active:Set<Gift>) {
  for(const id of active) {
    const tag=document.createElement('b');
    tag.className='mb-soul-badge';
    tag.dataset.soulGift=id;
    tag.innerHTML=icon(id);
    tag.title='灵魂助战 · '+soulGifts[id][0];
    tag.setAttribute('aria-label',tag.title);
    used.append(tag);
  }
}
function icon(id:Gift) {
  switch(id) {
    case 'plane':return tile('fly');
    case 'hide':case 'heal':case 'nuke':case 'guide':return tile(id);
    case 'ward':return tile('noPit');
    default:return tile('boost',soulGifts[id][1]*10);
  }
}
const help:Partial<Record<Gift,string>>={
  plane:'赠送一次免费飞行，队友自行蓄力',hide:'隐身至下次出手结束',heal:'恢复最多 20% 生命，受战场减疗影响',
  nuke:'下次射击每枚命中都能炸出巨坑，三叉和连发均生效',guide:'下一次射击靠近可见敌人时追踪',ward:'抵挡下一次直接伤害的一部分'
};
export const soulPanel=`<section class="mb-soul" aria-label="灵魂助战" hidden>
  <div><strong>灵魂助战</strong><b></b><span></span><button data-grave>定位灵力</button></div>
  <aside><header><span></span><em></em></header>
  <nav>${gifts.map(id=>`<button data-gift="${id}">${icon(id)}<small>${id.startsWith('boost')?'增伤':soulGifts[id][0]}</small><i>${soulGifts[id][1]}</i></button>`).join('')}</nav></aside>
</section>
<button class="mb-spirited" data-airlift hidden>免费飞行</button>`;

export function syncSoul(root:HTMLElement,a:Arena,p:Player,busy:boolean,flying:boolean,pending?:Point,conflict='') {
  const panel=root.querySelector<HTMLElement>('.mb-soul')!;
  const fly=root.querySelector<HTMLButtonElement>('[data-airlift]')!;
  const s=p.soul;
  fly.hidden=!p.hp || !a.duel || !p.soulBuff?.plane || a.active!==p.id || a.status!=='playing';
  if(!fly.hidden) {
    fly.textContent=flying?'飞行已选定':'免费飞行';
    fly.title=conflict || help.plane!;
    fly.disabled=busy || flying || !!conflict;
  }
  panel.hidden=!s || a.status!=='playing';
  if(!s || panel.hidden) return;
  const ally=companion(a,p);
  panel.classList.toggle('enemy-turn',!ally);
  panel.querySelector('b')!.textContent='灵力 '+p.spirit+' / '+spiritLimit;
  panel.querySelector('div span')!.textContent='助战 '+s.total+' / '+soulLimit;
  panel.querySelector('header span')!.textContent=s.queued?'下回合自动移动，点击战场可改选':
    pending?'已选落点，点击战场可改选':s.movedTurn===a.turn?'点击战场预选下回合落点':
    busy?'点击战场预选落点':'点击战场移动，沿途拾取灵力';
  panel.querySelector('em')!.textContent=ally?'支援 '+ally.name+'　·　本回合 '+s.used.length+' / 2':
    '敌方回合　·　'+giftUnavailable;
  for(const button of Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-gift]'))) {
    const id=button.dataset.gift as Gift;
    const reason=busy && ally?'出手中':giftReason(a,p,ally,id);
    button.title=soulGifts[id][0]+' · '+(help[id]??'下次射击生效')+(reason?' · '+reason:'');
    button.setAttribute('aria-label',button.title+' · 消耗 '+soulGifts[id][1]+' 灵力');
    button.setAttribute('aria-disabled',String(!!reason));
    button.classList.toggle('spent',s.used.includes(id));
  }
}

type Ctx=CanvasRenderingContext2D;
function sparkle(c:Ctx,x:number,y:number,w:number,h:number) {
  c.beginPath();
  c.moveTo(x,y-h); c.quadraticCurveTo(x+1,y-1,x+w,y); c.quadraticCurveTo(x+1,y+1,x,y+h);
  c.quadraticCurveTo(x-1,y+1,x-w,y); c.quadraticCurveTo(x-1,y-1,x,y-h); c.fill();
}
function wisp(c:Ctx,point:Point,t:number) {
  c.save();
  c.translate(point.x,point.y+Math.sin(t)*3);
  c.shadowColor='#15e0ff'; c.shadowBlur=15;
  c.fillStyle='#074c88'; c.strokeStyle='#bcffff'; c.lineWidth=1.5;
  c.beginPath(); c.arc(0,0,14,0,2*Math.PI); c.fill(); c.stroke();
  c.fillStyle='#67faff'; sparkle(c,0,0,14,19);
  c.fillStyle='#ffffc4'; sparkle(c,0,0,10,14);
  sparkle(c,15,-12,3,5+3*Math.cos(t));
  c.restore();
}
export class SoulArt {
  private trails=new Map<string,Point & {start:number}>();
  sync(before:Arena|undefined,a:Arena,now:number) {
    if(!before) this.trails.clear();
    for(const p of a.players) {
      const s=p.soul, old=before?.players.find(q=>q.id===p.id)?.soul;
      if(s && old && (s.x!==old.x || s.y!==old.y)) this.trails.set(p.id,{x:old.x,y:old.y,start:now});
    }
  }
  draw(c:Ctx,p:Player,self:boolean,now:number,pending?:Point) {
    const s=p.soul!;
    if(self) s.points.forEach((b,i)=>wisp(c,b,now/340+i));
    const to=pending??s.queued;
    if(self && to) {
      c.save();
      c.strokeStyle='#ffef98';
      c.shadowColor='#613203';
      c.shadowBlur=4;
      c.lineWidth=3;
      c.setLineDash([8,8]);
      c.beginPath(); c.moveTo(s.x,s.y); c.lineTo(to.x,to.y); c.stroke();
      c.setLineDash([]);
      c.beginPath(); c.arc(to.x,to.y,21+2*Math.sin(now/200),0,2*Math.PI); c.stroke();
      c.fillStyle='#fff4b8'; sparkle(c,to.x,to.y,8,11);
      c.restore();
    }
    const from=this.trails.get(p.id);
    const u=from && now ? Math.min(1,Math.max(0,(now-from.start)/400)) : 1;
    const x=s.x+((from?.x??s.x)-s.x)*(1-u)**2;
    const y=s.y+((from?.y??s.y)-s.y)*(1-u)**2-45*Math.sin(Math.PI*u)+Math.sin(now/355)*5;
    c.save();
    c.strokeStyle='#fffbc6'; c.lineWidth=3;
    c.shadowColor='#32dcff'; c.shadowBlur=12;
    c.fillStyle='#e1ffff';
    if(from && u<1) for(let i=1;i<9;i++) {
      const v=Math.max(0,u-i*.026);
      sparkle(c,s.x+(from.x-s.x)*(1-v)**2,s.y+(from.y-s.y)*(1-v)**2-45*Math.sin(Math.PI*v),9-i,12-i);
    }
    c.beginPath(); c.ellipse(x,y-40,20,5,0,0,2*Math.PI); c.stroke();
    const drift=Math.sin(now/260)*7;
    c.beginPath(); c.moveTo(x-23,y);
    c.bezierCurveTo(x-23,y-36,x+23,y-36,x+23,y);
    c.quadraticCurveTo(x+24,y+24,x+drift+31,y+23);
    c.bezierCurveTo(x+5,y+42,x-24,y+24,x-23,y);
    const fill=c.createLinearGradient(x,y-28,x,y+35);
    fill.addColorStop(0,'#ffffff'); fill.addColorStop(.56,'#96f7ff'); fill.addColorStop(1,'#5581ff99');
    c.fillStyle=fill;c.fill();c.stroke();
    c.shadowBlur=0;
    for(const step of [-1,1]) {
      c.fillStyle='#193e73';c.beginPath();c.ellipse(x+step*8,y-3,3,5,0,0,Math.PI*2);c.fill();
      c.fillStyle='#ff9bb0';c.beginPath();c.ellipse(x+step*14,y+3,4,2,0,0,Math.PI*2);c.fill();
    }
    c.lineWidth=2;c.strokeStyle='#244a72';c.beginPath();c.arc(x,y+3,3,0,Math.PI);c.stroke();
    c.fillStyle='#fffda0';sparkle(c,x,y+17,6,9);sparkle(c,x+18,y-42,6,10);
    c.restore();
    return {x,y};
  }
}
