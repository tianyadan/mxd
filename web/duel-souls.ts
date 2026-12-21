import type { Arena, Player, Point } from '../assets/scripts/online/arena';
import { companion, giftReason, soulGifts, spiritLimit, soulLimit, type Gift } from '../assets/scripts/online/duel-souls';
import { tile } from './skill-art';

const gifts=Object.keys(soulGifts) as Gift[];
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
  nuke:'下一次射击首个有效碰撞产生巨坑',guide:'下一次射击靠近可见敌人时追踪',ward:'抵挡下一次直接伤害的一部分'
};
export const soulPanel=`<section class="mb-soul" aria-label="灵魂助战" hidden>
  <div><strong>灵魂助战</strong><b></b><span></span><button data-grave>定位灵力</button></div>
  <aside><header><span></span><em></em></header>
  <nav>${gifts.map(id=>`<button data-gift="${id}">${icon(id)}<small>${id.startsWith('boost')?'增伤':soulGifts[id][0]}</small><i>${soulGifts[id][1]}</i></button>`).join('')}</nav></aside>
</section>
<div class="mb-spirited" hidden><span></span><button data-airlift>免费飞行</button></div>`;

export function syncSoul(root:HTMLElement,a:Arena,p:Player,busy:boolean,flying:boolean) {
  const panel=root.querySelector<HTMLElement>('.mb-soul')!;
  const buff=root.querySelector<HTMLElement>('.mb-spirited')!;
  const b=p.soulBuff,s=p.soul;
  const text=[b?.boost?'增伤 '+b.boost+'%':'',b?.guide?'引导':'',b?.nuke?'核弹':''].filter(Boolean).join(' · ');
  buff.hidden=!p.hp || !a.duel || !text && !b?.plane;
  if(!buff.hidden) {
    buff.querySelector('span')!.textContent='灵魂助战　'+text;
    const fly=buff.querySelector('button')!;
    fly.hidden=!b?.plane;
    fly.textContent=flying?'取消飞行':'免费飞行';
    fly.disabled=busy || a.active!==p.id;
  }
  const ally=s && companion(a,p);
  panel.hidden=!s || !ally || a.status!=='playing';
  if(!s || !ally || panel.hidden) return;
  panel.querySelector('b')!.textContent='灵力 '+p.spirit+' / '+spiritLimit;
  panel.querySelector('div span')!.textContent='助战 '+s.total+' / '+soulLimit;
  panel.querySelector('header span')!.textContent=busy?'等待出手结束':s.movedTurn===a.turn?
    '本回合已移动':p.spirit===spiritLimit?'灵力已满，可兑换道具':'点击战场移动，沿途拾取灵力';
  panel.querySelector('em')!.textContent='支援 '+ally.name+'　·　本回合 '+s.used.length+' / 2';
  for(const button of Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-gift]'))) {
    const id=button.dataset.gift as Gift;
    const reason=busy?'出手中':giftReason(a,p,ally,id);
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
  draw(c:Ctx,p:Player,self:boolean,now:number) {
    const s=p.soul!;
    if(self) s.points.forEach((b,i)=>wisp(c,b,now/340+i));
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
