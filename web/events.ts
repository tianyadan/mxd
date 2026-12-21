import { eventLinks, type EventBoard } from '../assets/scripts/online/events';
import { owned } from '../assets/scripts/online/market';
import type { Snapshot } from '../assets/scripts/online/protocol';
import { goods } from './catalog';
import { pic, prizeIcon, safe } from './views';

type Event = EventBoard['events'][number];
type Profile = Snapshot['profile'];
function date(ms:number,full=false) {
  const beijing=new Date(ms+28800000).toISOString();
  return full?beijing.slice(0,16).replace('T',' '):beijing.slice(5,10).replace('-','.');
}
function saleDates(sale:NonNullable<EventBoard['sale']>) {
  return date(sale.startsAt)+' — '+date(sale.endsAt-1);
}
function poster(board:EventBoard,id:string|null,i:number) {
  const sale=id==='sale'?board.sale:null;
  const e=board.events.find(entry=>entry.id===id);
  if(!sale && !e) return `<div class="ev-empty ev-tile">
    ${pic(['stage/05-1','stage/01-1','stage/08-1','stage/07-1'][i]!,'ev-bg')}
    <span>✦　暂无活动　✦</span></div>`;
  const image=sale?.poster||e?.poster, title=safe(sale?.name??e!.title);
  const body=image?`<img class="ev-bg" alt="" src="${safe(image)}"><span class="ev-caption">${title}${sale?` · ${sale.percent/10} 折`:''}</span>`:sale?
    `${pic('town','ev-bg')}<div class="ev-deal">
      <small>${saleDates(sale)}</small>
      <strong>${title}</strong>
      <b>${sale.percent/10}<em> 折</em></b>
      ${pic('market/gift','ev-gift')}${pic('market/gold','ev-coin')}</div>`:
    `${pic('sky-garden','ev-bg')}<div class="ev-custom"><strong>${title}</strong></div>`;
  return `<button class="ev-tile" aria-label="${title}" data-event="${id}">${body}
    ${sale&&!sale.active?'<span class="ev-corner">即将开启</span>':''}
    ${e?.claimed?'<span class="ev-corner">已领取</span>':''}
    <span class="ev-next">›</span></button>`;
}

const itemName=(key:string)=>safe(goods(key)?.name??key);
function detail(e:Event,p:Profile,confirm:boolean) {
  const conditions:string[]=[];
  let ready=true;
  function condition(name:string,have:number,need:number) {
    if(have<need) ready=false;
    conditions.push(`<span>${name} <b class="${have>=need?'met':''}">${have} / ${need}</b></span>`);
  }
  if(e.minLevel) condition('角色等级',p.level,e.minLevel);
  if(e.wins) condition('通关'+safe(e.dungeonName),e.progress,e.wins);
  if(e.cost) {
    const have=owned(p,e.cost.key);
    if(have<e.cost.count) ready=false;
    conditions.push(`<span>消耗 ${itemName(e.cost.key)} ×${e.cost.count} <b class="${have>=e.cost.count?'met':''}">持有 ${have}</b></span>`);
  }
  const rewards=e.rewards.map(r=>`<span>${prizeIcon(goods(r.key)?.art??'market/gift')}
    ${itemName(r.key)} ×${r.count}${r.bound?'（绑定）':''}</span>`).join('');
  const period=e.start||e.end?(e.start?date(e.start,true):'即日起')+' 至 '+(e.end?date(e.end,true):'长期')+'（北京时间）':'长期开放';
  return `<div class="ev-detail"><section>
    <div class="ev-intro">
      ${e.poster?`<img src="${safe(e.poster)}" alt="">`:''}
      <div><h2>${safe(e.title)}</h2><small>${period}</small></div>
    </div>
    <p>${safe(e.rules)}</p>
    ${conditions.length && !e.claimed?`<div class="ev-rules">${conditions.join('')}</div>`:''}
    ${rewards?`<h3>活动奖励 · 每个角色限领一次</h3><div class="ev-items">${rewards}</div>`:''}
  </section><footer>
    ${confirm && e.cost?`<b>将消耗 ${itemName(e.cost.key)} ×${e.cost.count}</b>
      <button data-event="${e.id}">取消</button><button class="ev-cta" data-claim="${e.id}">确认兑换</button>`:`
    ${e.link!=='detail'?`<button data-destination="${e.link==='redeem'?'events:0':e.link}">${eventLinks[e.link]}</button>`:''}
    ${rewards?`<button class="ev-cta" ${e.claimed||!ready?'disabled':''} data-${e.cost?'confirm':'claim'}="${e.id}">
      ${e.claimed?'已领取':!ready?'条件未达成':e.cost?'兑换奖励':'领取奖励'}</button>`:''}`}
  </footer></div>`;
}

export function eventMarkup(board:EventBoard,p:Profile,page='',confirm=false) {
  const e=board.events.find(entry=>entry.id===page), sale=board.sale;
  const title=!page?'近期活动':page==='list'?'全部活动':'活动详情';
  const grid=`<div class="ev-grid">${board.slots.map((id,i)=>poster(board,id,i)).join('')}</div>
    <footer><button class="ev-mute" role="checkbox" aria-checked="${board.muted}" data-mute>
      <i>${board.muted?'✓':''}</i>不再提示</button>
      <button data-destination="events:0">礼包兑换</button>
      <button data-event="list" class="ev-cta">全部活动 ›</button></footer>`;
  let content=grid;
  if(page==='list') content=`<div class="ev-list">
    ${sale?`<button data-event="sale">${pic('market/gift')}${safe(sale.name)} · ${sale.percent/10} 折 <small>${sale.active?'进行中':'即将开启'}　›</small></button>`:''}
    ${board.events.map(item=>`<button data-event="${item.id}">${pic('ui/star')}${safe(item.title)}<small>${item.claimed?'已领取':'进行中'}　›</small></button>`).join('')}
    <button data-destination="events:1">${pic('ui/crystal')}星雪竞技场<small>前往　›</small></button>
    <button data-destination="events:0">${pic('market/gift')}礼包兑换<small>前往　›</small></button>
  </div>`;
  if(page==='sale' && sale) content=`<div class="ev-detail"><section class="ev-sale">
    ${pic('market/gift')}<h2>${safe(sale.name)} · ${sale.percent/10} 折</h2>
    <small>${date(sale.startsAt,true)} 至 ${date(sale.endsAt-1,true)}（北京时间）</small>
    <p>活动期间，参与商品在结算时自动享受折扣。请以商城标注的活动价为准。</p>
  </section><footer><button class="ev-cta" data-destination="shop">前往商城</button></footer></div>`;
  if(e) content=detail(e,p,confirm);
  return `<article class="ev-center" role="dialog" aria-modal="true" aria-label="${title}">
    <header>${page?'<button data-event="">‹ 返回</button>':''}<h1>${title}</h1>
    <button class="ev-close" data-go="dismiss" aria-label="关闭">${pic('ui/close')}</button></header>${content}
  </article>`;
}
