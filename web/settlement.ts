import { isFinal, stageNumber } from '../assets/scripts/online/arena-data';
import { duelWon } from '../assets/scripts/online/duel';
import { getDuelMap } from '../assets/scripts/online/duel-maps';
import type { Prize, Room } from '../assets/scripts/online/protocol';
import { avatarHtml } from './avatar';
import { playerLabel, art, getDungeon, prizeIcon, pic, safe, stageArt } from './views';

// Keep each physical card mounted across snapshots so only newly revealed cards turn.
let clock = 0;
export function renderCards(view: HTMLElement,r: Room,self:string,remaining:number) {
  const board=r.board!, stage=r.arena!.stage, me=r.seats.find(s=>s.id===self)!;
  const mine=board.cards.filter(c=>c?.owner===self);
  const left=board.picks-mine.length;
  const boss=isFinal(r.arena!);
  if (view.firstElementChild?.getAttribute('data-board')!==r.token) {
    view.innerHTML=`<section class="spoils ${boss?'raid':'trail'}" data-board="${r.token}" style="--scene:url(${art(stageArt(r,stage))})">
      <header><div><b>${getDungeon(r.dungeon).name}</b><small>第 ${stageNumber(r.arena!)} 关　·　${r.arena!.round} 回合</small></div>
        <h1>${boss?'首领宝藏':'通关奖励'}</h1>
        <div><span>胜利结算</span><time></time></div>
      </header>
      ${boss?'':`<aside>${avatarHtml(me.look,'stand','loot-hero','victory',undefined,me.fashionGlow)}<h2>✦　队伍战果　✦</h2><div class="loot-list"></div></aside>`}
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
    button.querySelector('.loot-front')!.innerHTML=`<b>${safe(card.name)}</b>${prizeIcon(safe(card.art))}
      <strong>${card.converted?'强化石 ×'+card.converted:'×'+card.count}</strong><small>${safe(card.ownerName??'未领取')}</small>`;
  });
  const list=area.querySelector('.loot-list');
  if (list) list.innerHTML = r.seats.map(s=>{
    const prize=board.cards.find(c=>c?.owner===s.id);
    return `<p>${playerLabel(s.name,s.vipLevel)}<span>${prize?prize.converted?'强化石 ×'+prize.converted:safe(prize.name)+' ×'+prize.count:'选牌中'}</span></p>`;
  }).join('');
  const note=board.revealed?'即将返回房间':left?'点击翻卡　还可翻 '+left+' 张':'等待队友翻卡';
  const gained=mine.map(c=>c!.converted?'强化石 ×'+c!.converted:safe(c!.name)+' ×'+c!.count).join('　');
  area.querySelector('footer')!.innerHTML=`<b>${note}</b>${gained?'已获得　'+gained:'倒计时结束时自动翻卡'}`;
}

function duelVerdict(r:Room,self:string) {
  return !r.arena?.duel?.winner ? '平局' : duelWon(r.arena,self) ? '胜利' : '失败';
}

function duelScene(r:Room) {
  const id=r.arena?.terrain?.mapId;
  return art(id ? getDuelMap(id).sky : 'stage/05-1');
}

export function duelVerdictMarkup(r:Room,self:string,standalone=false) {
  const text=duelVerdict(r,self);
  const color=text==='胜利'?'winner':text==='失败'?'loser':'draw';
  return '<div class="duel-verdict '+color+(standalone?' standalone':'')+
    '" role="status" style="--duel-scene:url('+duelScene(r)+')"><strong>'+text+'</strong></div>';
}

export function duelCardsMarkup(r:Room,self:string) {
  const me=r.arena?.players.find(p=>p.id===self);
  const seat=r.seats.find(p=>p.id===self);
  const look=me?.look??seat?.look;
  const verdict=duelVerdict(r,self);
  const {xp,gold}=r.duelSettlement!;
  const avatar=look?avatarHtml(look,'stand','duel-loot-avatar',verdict==='胜利'?'victory':'idle',undefined,me?.fashionGlow??seat?.fashionGlow):'';
  const cards=Array.from({length:9},(_,i)=>'<button type="button" data-go="flip:'+i+'" aria-label="翻开第 '+(i+1)+
    ' 张"><span class="duel-loot-cover" aria-hidden="true">✦</span></button>').join('');
  return '<section class="duel-loot" aria-label="竞技结算" data-duel-board="'+safe(r.match)+'" style="--duel-scene:url('+duelScene(r)+')">'+
    '<header><small>星雪竞技场 · 战斗结算</small><h1>'+verdict+'</h1></header>'+
    '<div class="duel-loot-body"><aside>'+avatar+'<h2>'+safe(me?.name??seat?.name??'我')+'</h2>'+
    '<div class="duel-loot-earnings"><h3>本场奖励</h3><p><span>经验</span><b>+'+xp+'</b></p>'+
    '<p><span>金币</span><b>+'+gold+'</b></p><p class="duel-loot-bonus" hidden></p></div></aside>'+
    '<article><div class="duel-loot-title"><h2>竞技翻牌</h2><time></time></div><div class="duel-loot-grid">'+cards+
    '</div><p class="duel-loot-status" aria-live="polite"></p></article></div>'+
    '<button class="star-cta duel-loot-leave" type="button" data-go="leave" hidden>返回大厅</button></section>';
}

export function duelPrizeMarkup(card:Prize,self:string) {
  if (!card.owner) return '';
  const mine=card.owner===self;
  const name=card.converted?'强化石':card.name;
  const quantity=card.converted||card.count;
  const icon=card.converted?pic('ui/crystal'):prizeIcon(safe(card.art));
  const who=mine?'我':'对手'+(card.ownerName?' · '+card.ownerName:'');
  return '<small>'+safe(who)+'</small>'+icon+'<b>'+safe(name)+' ×'+quantity+'</b>';
}

const pendingDuelPicks=new WeakSet<HTMLElement>();
let duelClock=0;
export function lockDuelPick(view:HTMLElement,index:number) {
  const area=view.querySelector<HTMLElement>('.duel-loot');
  if (!area || !Number.isInteger(index) || index<0 || index>=9 || pendingDuelPicks.has(area)) return;
  const buttons=area.querySelectorAll<HTMLButtonElement>('.duel-loot-grid button');
  if (!buttons[index] || buttons[index]!.disabled) return;
  pendingDuelPicks.add(area);
  buttons.forEach(button=>button.disabled=true);
  return ()=>pendingDuelPicks.delete(area);
}

export function renderDuelCards(view:HTMLElement,r:Room,self:string,remaining:number) {
  if (view.firstElementChild?.getAttribute('data-duel-board')!==r.match) view.innerHTML=duelCardsMarkup(r,self);
  const area=view.querySelector<HTMLElement>('.duel-loot')!, board=r.board;
  const timer=area.querySelector('time')!;
  const status=area.querySelector('.duel-loot-status')!;
  const exit=area.querySelector<HTMLButtonElement>('.duel-loot-leave')!;
  const cards=area.querySelectorAll<HTMLButtonElement>('.duel-loot-grid button');
  const own=board?.cards.find(card=>card?.owner===self);
  const done=!!board?.revealed;
  const end=performance.now()+remaining;
  cards.forEach((button,index)=>{
    const card=board?.cards[index];
    if (!card?.owner || button.classList.contains('chosen')) return;
    button.classList.add('chosen',card.owner===self?'mine':'opponent');
    button.innerHTML=duelPrizeMarkup(card,self);
    const label=(card.owner===self?'我':'对手')+'：'+(card.converted?'强化石 ×'+card.converted:card.name+' ×'+card.count);
    button.setAttribute('aria-label',label);
  });
  const bonus=area.querySelector<HTMLElement>('.duel-loot-bonus')!;
  const bonusLabel=own?(own.converted?'强化石 ×'+own.converted:own.name+' ×'+own.count):'';
  if (bonus.textContent!==bonusLabel) bonus.textContent=bonusLabel;
  bonus.hidden=!own;
  exit.hidden=!!board&&!done;
  clearInterval(duelClock);
  const count=()=>{
    const seconds=done?0:Math.max(0,Math.ceil((end-performance.now())/1000));
    const timerText=!board||done?'':seconds+' 秒';
    if (timer.textContent!==timerText) timer.textContent=timerText;
    cards.forEach(button=>button.disabled=!board||!seconds||!!own||
      pendingDuelPicks.has(area)||button.classList.contains('chosen'));
    const note=!board?'本场暂无翻牌奖励':done?'双方奖励已发放':seconds===0?'正在自动翻牌…':own?'已选牌，等对手翻牌':'选一张牌，超时自动翻牌';
    if (status.textContent!==note) status.textContent=note;
    if (!seconds || !area.isConnected) clearInterval(duelClock);
  };
  duelClock=window.setInterval(count,100);
  count();
}
