import { isFinal } from '../assets/scripts/online/arena-data';
import type { Room } from '../assets/scripts/online/protocol';
import { avatarHtml } from './avatar';
import { art, getDungeon, prizeIcon, pic, safe, stageArt } from './views';

// Keep each physical card mounted across snapshots so only newly revealed cards turn.
let clock = 0;
export function renderCards(view: HTMLElement,r: Room,self:string,remaining:number) {
  const board=r.board!, stage=r.arena!.stage, me=r.seats.find(s=>s.id===self)!;
  const mine=board.cards.filter(c=>c?.owner===self);
  const left=board.picks-mine.length;
  const boss=isFinal(r.arena!);
  if (view.firstElementChild?.getAttribute('data-board')!==r.token) {
    view.innerHTML=`<section class="spoils ${boss?'raid':'trail'}" data-board="${r.token}" style="--scene:url(${art(stageArt(r,stage))})">
      <header><div><b>${getDungeon(r.dungeon).name}</b><small>第 ${stage} 关　·　${r.arena!.round} 回合</small></div>
        <h1>${boss?'首领宝藏':'通关奖励'}</h1>
        <div><span>${r.practice?'练习 · 不入账':'胜利结算'}</span><time></time></div>
      </header>
      ${boss?'':`<aside>${avatarHtml(me.look,'stand','loot-hero','victory')}<h2>✦　队伍战果　✦</h2><div class="loot-list"></div></aside>`}
      <div class="loot-grid">${board.cards.map((_,i)=>`<button data-go="flip:${i}" aria-label="翻开第 ${i+1} 张">
        <span class="loot-shell"><span class="loot-back"><i></i>${pic('ui/star')}<em>✦</em></span><span class="loot-front"></span></span></button>`).join('')}</div>
      <footer aria-live="polite"></footer></section>`;
  }
  const area=view.querySelector<HTMLElement>('.spoils')!;
  const timer=area.querySelector('time')!;
  clearInterval(clock);
  const end=performance.now()+remaining;
  function count() {
    const seconds=Math.max(0,Math.ceil((end-performance.now())/1000));
    timer.textContent=seconds+'s';
    if (!seconds || !timer.isConnected) clearInterval(clock);
  }
  clock=window.setInterval(count,100);
  count();
  area.querySelectorAll<HTMLButtonElement>('.loot-grid button').forEach((button,i)=>{
    const card=board.cards[i];
    button.disabled=!!card || !left || board.revealed;
    if (!card || button.classList.contains('turned')) return;
    const label=card.converted?'折为强化石 ×'+card.converted:card.name+' ×'+card.count;
    button.classList.add('turned', card.owner===self?'personal':card.owner?'taken':'unclaimed');
    button.setAttribute('aria-label',label);
    button.querySelector('.loot-front')!.innerHTML=`<b>${safe(card.name)}</b>${prizeIcon(card.art)}
      <strong>${card.converted?'强化石 ×'+card.converted:'×'+card.count}</strong><small>${safe(card.ownerName??'未领取')}</small>`;
  });
  const list=area.querySelector('.loot-list');
  if (list) list.innerHTML = r.seats.map(s=>{
    const prize=board.cards.find(c=>c?.owner===s.id);
    return `<p>${safe(s.name)}<span>${prize?prize.converted?'强化石 ×'+prize.converted:safe(prize.name)+' ×'+prize.count:'选牌中'}</span></p>`;
  }).join('');
  const note=board.revealed?(boss?'即将返回房间':'即将前往下一关'):left?'点击翻卡　还可翻 '+left+' 张':'等待队友翻卡';
  const gained=mine.map(c=>c!.converted?'强化石 ×'+c!.converted:safe(c!.name)+' ×'+c!.count).join('　');
  area.querySelector('footer')!.innerHTML=`<b>${note}</b>${gained?(r.practice?'试翻　':'已获得　')+gained:'倒计时结束时自动翻卡'}`;
}
