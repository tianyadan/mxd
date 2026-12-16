import { dungeons, dungeonFor, encounterArt, sceneKey, stageOrder } from '../assets/scripts/online/arena-data';
import type { CatalogData, Goods } from '../assets/scripts/online/market';
import { orbRewards, orbUnlock } from '../assets/scripts/online/orbs';
import { qualityColors } from '../assets/scripts/online/progression-data';
import { difficultyNames } from '../assets/scripts/online/protocol';
import { firstDuelId, questGroups, questKey, type QuestBoard, type QuestClaim, type QuestGroup, type QuestViewData } from '../assets/scripts/online/quests';

// A curled scroll, a red star seal and a kingfisher quill. No shared SVG IDs between entry points.
export const questIcon = `<svg class="quest-icon" aria-hidden="true" pointer-events="none" width="100%" height="100%"
  viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round">
  <g stroke="#71300f" stroke-width="3.4" transform="rotate(-9 44 45)">
    <path fill="#e69734" d="M23 9h45q12 0 9 19H46L23 9Z"/>
    <path fill="#f8be59" d="M20 9h48C50 11 64 55 51 77H4C17 53-1 9 20 9Z"/>
    <path fill="#fff3b9" stroke="none" d="M20 11h41q-5 5-6 13l-2 33H13L12 30q1-19 8-19"/>
    <path fill="none" stroke="#fffde2" d="M15 44C14 10 14 13 42 13"/>
    <path fill="#ffbd51" d="M4 76q0-12 7-12h46q7 0 7 9 0 10-8 10H12q-8 0-8-7Z"/>
    <path fill="none" stroke="#fff7bf" d="M8 72q0-5 6-5h39"/>
    <path fill="#c36a28" stroke-width="2.5" d="M12 64c10 0 9 20 0 19-10 0-10-20 0-19Z"/>
    <path fill="none" stroke="#ffc957" d="M11 77q-4-7 1-7"/>
    <path fill="none" stroke="#b0642a" stroke-width="4" d="M22 27h22M22 37h16M22 47h11"/>
  </g>
  <g stroke="#184d43" stroke-width="3.2">
    <path fill="#12b197" d="M46 57C38 31 68 10 90 5L83 26l-10 6 8-1C74 49 62 55 46 57Z"/>
    <path fill="#70f8c5" stroke="none" d="M47 52C48 24 71 15 86 9L61 42Z"/>
    <path d="M42 65Q59 36 79 19" fill="none" stroke-width="6"/>
    <path d="M42 64Q57 40 77 21" fill="none" stroke="#fff3a2"/>
  </g>
  <g stroke="#7e211b" stroke-width="3.2">
    <path fill="#db2a36" d="m56 68-7 22 13-7 10 8 1-24Z"/>
    <path fill="#ff6649" d="M76 60Q80 70 71 73 65 81 57 75 46 76 46 66 40 58 49 52 52 43 62 47 72 43 74 53Z"/>
    <circle fill="#ce2338" stroke="#992123" cx="61" cy="61" r="10"/>
    <path fill="#ffda51" stroke="#ffed88" stroke-width="1.6" d="m61 51 3 7 7 1-5 5 1 7-6-4-7 4 2-7-5-5 7-1Z"/>
  </g>
  <path fill="#fffec0" stroke="#ffbe21" d="m12 17 3 9 8 2-8 3-3 9-2-9-9-3 9-2ZM80 50l2 7 8 2-8 2-2 8-2-8-7-2 7-2Z"/>
</svg>`;

export function questButton(place:'dock'|'route'|'prep',count=0) {
  const label=`任务，${count} 份奖励待领取`;
  const alert=count>0?` data-claimable="${count}" aria-label="${label}" title="${label}"`:'';
  const route=place==='route'?' class="route-quest"':'';
  return `<button data-go="quests"${route}${alert}>${questIcon}${place==='dock'?'<b>任务</b>':'任务'}</button>`;
}

const safe = (s:string) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const pic = (path:string, name='') => `<img class="${name}" src="/game-art/${safe(path)}.webp" alt="" draggable="false">`;
const groups = Object.keys(questGroups) as QuestGroup[];
const emblems = { main:'pack/rank', side:'pack/blue', daily:'ui/star', limited:'ui/hourglass', event:'market/gift' };
const states = { active:'进行中', locked:'未解锁', claimable:'待领取', done:'已领取', upcoming:'未开始', expired:'已结束' };
const marks = { active:'<b class="qt-bang">!</b>', claimable:pic('market/gift'), done:pic('ui/check'), locked:pic('ui/lock'),
  upcoming:pic('ui/hourglass'), expired:pic('ui/hourglass') };
const closeButton = (label:string) => `<button type="button" class="qt-close" aria-label="${label}">${pic('ui/close')}</button>`;
const claimable = (q:QuestViewData) => q.status === 'claimable';
const completed = (list:QuestViewData[]) => list.filter(q => claimable(q) || q.status === 'done').length;
const preferred = (list:QuestViewData[]) => list.find(claimable) ?? list.find(q => q.status === 'active') ?? list[0];
const quantity = (n:number) => n.toLocaleString('zh-CN');
const { format:stamp } = new Intl.DateTimeFormat('zh-CN', {
  timeZone:'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hour12:false,
});
const { format:dailyStamp } = new Intl.DateTimeFormat('zh-CN', {timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit'});
function schedule(q:QuestViewData) {
  if(q.completedAt!==undefined)
    return `<small class="qt-time">完成于 ${stamp(q.completedAt)}（北京时间）</small>`;
  const range = q.start && q.end ? stamp(q.start) + ' 至 ' + stamp(q.end) :
    q.end ? stamp(q.end) + ' 结束' : q.start ? stamp(q.start) + ' 开始' : '';
  const parts = [q.group === 'daily' ? '每天 00:00 重置' : '', range].filter(Boolean);
  return parts.length ? `<small class="qt-time">${parts.join(' · ')}（北京时间）</small>` : '';
}
const empty = (message:string) => `<div class="qt-empty">${pic('market/shopkeeper')}${message}</div>`;

/** Browsing the journal never submits a claim. Each button targets a single server-side award. */
export class QuestView {
  private readonly root = document.createElement('section');
  private readonly opener = document.activeElement;
  private readonly events = new AbortController();
  private readonly shell:HTMLElement;
  private readonly popup:HTMLElement;
  private readonly list:HTMLElement;
  private readonly detail:HTMLElement;
  private board:QuestBoard = { quests:[], dungeons:[], now:0 };
  private goods = new Map<string, Goods>();
  private expanded?:QuestGroup;
  private selected?:QuestViewData;
  private inspected?:number;
  private claiming?:string;
  private readonly lastChoice = new Map<QuestGroup,string>();

  constructor(host:HTMLElement, private close:()=>void, private claim:(request:QuestClaim)=>Promise<void>) {
    this.root.className = 'quests';
    this.root.setAttribute('role','dialog');
    this.root.setAttribute('aria-modal','true');
    this.root.setAttribute('aria-label','任务');
    this.root.tabIndex = -1;
    this.root.innerHTML = `<div class="qt-shell">
      <header class="qt-head"><h1>${questIcon}<span>任务</span></h1>
        <span>自动接取 · 完成后请手动领取奖励</span><b class="qt-count" aria-live="polite"></b>${closeButton('关闭任务')}</header>
      <div class="qt-book">
        <nav aria-label="任务列表"></nav>
        <div class="qt-spine" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        <article class="qt-page" aria-label="任务详情">${empty('正在同步任务…')}</article>
      </div></div>
      <div class="qt-overlay" role="dialog" aria-label="奖励详情" aria-modal="true" hidden></div>`;
    this.shell = this.root.querySelector('.qt-shell')!;
    this.popup = this.root.querySelector('.qt-overlay')!;
    this.list = this.root.querySelector('nav')!;
    this.detail = this.root.querySelector('article')!;
    const { signal } = this.events;
    this.root.addEventListener('click', e => this.click(e), {signal});
    window.addEventListener('keydown', e => this.key(e), {capture:true, signal});
    window.addEventListener('keyup', e => e.stopImmediatePropagation(), {capture:true, signal});
    host.append(this.root);
    this.root.focus({preventScroll:true});
  }

  update(data:QuestBoard, catalog:CatalogData):void {
    if (this.events.signal.aborted) return;
    const prior = this.selected;
    this.board = data;
    this.goods = new Map(catalog.items.map(item => [item.key,item]));
    this.selected = prior && data.quests.find(q => questKey(q) === questKey(prior));
    if (!this.selected && this.expanded && this.board.quests.length) {
      this.selected = preferred(data.quests.filter(q => q.group === this.expanded));
    } else if (!this.selected) {
      this.selected = preferred(data.quests);
      this.expanded = this.selected?.group;
    } else if (this.expanded) this.expanded = this.selected.group;
    const waiting = data.quests.filter(claimable).length;
    this.root.querySelector('.qt-count')!.textContent = data.quests.length ?
      (waiting?`待领取 ${waiting}　·　`:'')+`已完成 ${completed(data.quests)} / ${data.quests.length}` : '';
    const changed=this.selected?.id!==prior?.id || this.selected?.period!==prior?.period;
    if (this.inspected !== undefined && (changed ||
        this.selected?.items[this.inspected]?.key !== prior?.items[this.inspected]?.key)) this.inspect();
    this.render(changed, true);
    if (this.inspected !== undefined) this.inspect(this.inspected);
  }

  destroy():void {
    this.events.abort();
    this.root.remove();
    if (this.opener instanceof HTMLElement && this.opener.isConnected) this.opener.focus({preventScroll:true});
  }

  private click(e:MouseEvent) {
    if (!(e.target instanceof Element)) return;
    if (e.target === this.popup || e.target.closest('.qt-close')) return this.back();
    const button = e.target.closest('button');
    if (!button || this.inspected !== undefined) return;
    const { group, quest, period, item, claimQuest } = button.dataset;
    if (claimQuest) {
      const q=this.selected;
      if(e.detail<=1 && q && !this.claiming && claimable(q) && q.id===claimQuest && q.period===Number(period)) void this.collect(q);
      return;
    }
    if (item !== undefined) return this.inspect(+item);
    if (group) {
      const key = group as QuestGroup;
      if (this.expanded === key) this.expanded = undefined;
      else {
        this.expanded = key;
        const rows = this.board.quests.filter(q => q.group === key);
        this.selected = rows.find(claimable) ?? rows.find(q => questKey(q) === this.lastChoice.get(key)) ?? preferred(rows);
      }
      this.render(true);
    } else if (quest) {
      const q = this.board.quests.find(q => q.id === quest && q.period === Number(period));
      if (!q) return;
      this.lastChoice.set(q.group,questKey(q));
      this.selected = q;
      this.render(false);
    }
  }

  private async collect(q:QuestViewData) {
    this.claiming=questKey(q);
    this.render(false,true);
    try { await this.claim({id:q.id,period:q.period}); }
    finally {
      this.claiming=undefined;
      if(!this.events.signal.aborted) this.render(false,true);
    }
  }

  private back() {
    if (this.inspected !== undefined) this.inspect();
    else this.close();
  }

  private key(e:KeyboardEvent) {
    // The battle and chat views also listen on window. Keep their shortcuts out of this dialog.
    e.stopImmediatePropagation();
    if (e.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (!e.repeat) this.back();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const scope = this.popup.hidden ? this.shell : this.popup;
      const buttons = Array.from(scope.querySelectorAll<HTMLButtonElement>('button:enabled:not([tabindex="-1"])'));
      const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next = current < 0 ? (e.shiftKey ? buttons.length - 1 : 0) :
        (current + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    } else if (e.target instanceof HTMLButtonElement && e.target.dataset.quest &&
        ['ArrowDown','ArrowUp','Home','End'].includes(e.key)) {
      e.preventDefault();
      const rows = Array.from(this.list.querySelectorAll<HTMLButtonElement>('[data-quest]'));
      const pos = rows.indexOf(e.target);
      const i = e.key === 'Home' ? 0 : e.key === 'End' ? rows.length-1 : pos + (e.key === 'ArrowDown' ? 1 : -1);
      rows[i]?.click();
    }
  }

  private group(key:QuestGroup) {
    const rows = this.board.quests.filter(q => q.group === key);
    const open = key === this.expanded;
    const count = rows.filter(claimable).length;
    const badge = count ? `<small class="qt-ready">${count} 可领</small>` : `<small>${completed(rows)} / ${rows.length}</small>`;
    const head = `<button class="qt-group" type="button" data-group="${key}" aria-expanded="${open}">
      ${pic(emblems[key])}${questGroups[key]}${badge}<i></i></button>`;
    if (!open) return head;
    const tasks = rows.map(q => {
      const chosen = q === this.selected;
      const label = q.status === 'active' ? q.progress + ' / ' + q.target : states[q.status];
      const date = q.group==='daily' && q.completedAt!==undefined ? dailyStamp(q.completedAt)+' ' : '';
      return `<button type="button" data-quest="${safe(q.id)}" data-period="${q.period}" data-state="${q.status}"
        aria-pressed="${chosen}" tabindex="${chosen ? 0 : -1}" title="${date}${safe(q.title)} · ${states[q.status]}">
        ${marks[q.status]}<span>${date}${safe(q.title)}</span><small>${label}</small></button>`;
    }).join('');
    const message = this.board.now ? '暂无' + questGroups[key] : '暂时无法同步任务';
    return head + `<div class="qt-index"><div class="qt-rows">${tasks || '<p>' + message + '</p>'}</div>
      <input type="range" class="qt-track" aria-label="滚动任务列表" min="0" value="0" tabindex="-1" hidden></div>`;
  }

  private listHTML = '';
  private detailHTML = '';

  private render(reveal:boolean, refresh=false) {
    const old = this.list.querySelector('.qt-rows')?.scrollTop ?? 0;
    const active = document.activeElement;
    const {item,group,claimQuest} = active instanceof HTMLElement && this.shell.contains(active) ? active.dataset : {};
    const q = this.selected;
    // Keep the active scroll containers and focus targets on unchanged server polls.
    const nav = groups.map(key => this.group(key)).join('');
    const changed = nav !== this.listHTML;
    if (changed) this.list.innerHTML = this.listHTML = nav;
    const selected = this.list.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    const rows = this.list.querySelector<HTMLElement>('.qt-rows');
    if (changed && rows) {
      const track = this.list.querySelector<HTMLInputElement>('.qt-track')!;
      const max = rows.scrollHeight - rows.clientHeight;
      track.hidden = max <= 1;
      track.max = String(max);
      track.oninput = () => { rows.scrollTop = track.valueAsNumber; };
      rows.onscroll = () => { track.valueAsNumber = rows.scrollTop; };
      const above = selected?.previousElementSibling;
      const first = rows.firstElementChild;
      rows.scrollTop = reveal ? (above instanceof HTMLElement && first instanceof HTMLElement ? above.offsetTop - first.offsetTop : 0) : old;
      track.valueAsNumber = rows.scrollTop;
    }
    const name = this.expanded ? questGroups[this.expanded] : '任务';
    const detail = q ? this.page(q) : empty(this.board.now ? '暂无' + name : '暂时无法同步任务');
    if (detail !== this.detailHTML) this.detail.innerHTML = this.detailHTML = detail;
    if (reveal || !refresh) this.detail.scrollTop = 0;
    if (!this.popup.hidden || active === this.shell.querySelector('.qt-close')) return;
    const next = claimQuest ? this.detail.querySelector<HTMLButtonElement>('[data-claim-quest]:enabled')??selected :
      item ? this.detail.querySelector<HTMLButtonElement>(`[data-item="${item}"]`) :
      group ? this.list.querySelector<HTMLButtonElement>(`[data-group="${group}"]`) : selected;
    (next ?? this.root).focus({preventScroll:true});
    if (!refresh && next === selected) selected?.scrollIntoView({block:'nearest'});
  }

  private page(q:QuestViewData) {
    const duel = q.id===firstDuelId;
    const dungeon = dungeons.some(d => d.id === q.dungeon) ? dungeonFor(q.dungeon,q.difficulty||'easy') : undefined;
    const last=dungeon?stageOrder(dungeon).at(-1)!:1;
    const title = this.board.dungeons.find(d => d.id === q.dungeon)?.name ?? dungeon?.name ?? '任意副本';
    const night = q.difficulty === 'hard' && dungeon?.id === 'mushroom-crossing';
    const stage = duel ? 'sky-garden' : dungeon ? sceneKey(dungeon,last,night) : 'town';
    const boss = duel ? 'pack/rank' : dungeon ? 'boss/' + encounterArt({dungeonId:dungeon.id,stage:last,difficulty:dungeon.variant}) + (night ? '-night' : '') : 'market/shopkeeper';
    const before = this.board.quests.find(item => item.id === q.prerequisite);
    const difficulty = q.difficulty ? difficultyNames[q.difficulty] : '任意难度';
    const goal = duel ? '完成竞技场教学赛' : `通关「${safe(title)}」· ${difficulty}`;
    const available = q.status === 'locked' ? `<small class="qt-needs">${pic('ui/lock')}先完成${before ?
      '「' + safe(before.title) + '」' : '前置任务'}</small>` : '';
    const funds = (q.xp ? `<span>${pic('ui/star')}经验<b>+${quantity(q.xp)}</b></span>` : '') +
      (q.gold ? `<span>${pic('market/gold')}金币<b>+${quantity(q.gold)}</b></span>` : '');
    const rewards = q.items.map((item,i) => {
      const good = this.goods.get(item.key);
      const name = safe(good?.name ?? item.key);
      return `<button type="button" data-item="${i}" aria-label="查看${name} × ${item.count} 详情">
        ${this.tile(good)}<b>×${quantity(item.count)}</b><small>${name}</small></button>`;
    }).join('');
    const {level,count,drills,xp} = orbRewards.quest;
    const bonus = q.orbBonus ? `${level} 级宝珠 ×${count} · 钻头 ×${drills} · 珠尘 +${xp}` :
      claimable(q) || q.status==='done' || duel ? '' : `${orbUnlock} 级起加赠宝珠、钻头与珠尘`;
    const action = claimable(q) ?
      `<button class="qt-claim" type="button" data-claim-quest="${safe(q.id)}" data-period="${q.period}" ${this.claiming?'disabled':''}>
        ${pic('market/gift')}${this.claiming===questKey(q)?'领取中…':'领取奖励'}</button>` :
      `<span>${q.status==='done'?'奖励已领取':q.status==='expired'?'已结束':'完成后可领取'}</span>`;
    return `<div class="qt-hero" data-state="${q.status}">
      ${pic(stage,'qt-scene')}${pic(boss,'qt-boss')}
      <div><strong>${questGroups[q.group]}</strong><span>${states[q.status]}</span></div>
      <h2>${safe(q.title)}</h2>
      <p>${duel ? '竞技场　›　新手教学' : dungeon ? dungeon.stages.map(safe).join('　›　') : '任意正式副本'}</p>
    </div>
    <div class="qt-copy">
      <p>${safe(q.description)}</p>${available}${schedule(q)}
      <div class="qt-goal"><strong>任务目标</strong><span>${goal}</span>
        <b>${q.progress} / ${q.target} 次</b></div>
      <div class="qt-progress" role="progressbar" aria-label="任务进度" aria-valuenow="${q.progress}" aria-valuemax="${q.target}">
        <i style="width:${Math.min(100,100*q.progress/q.target)}%"></i></div>
    </div>
    <div class="qt-awards">
      <div class="qt-label"><strong>任务奖励</strong><small>${bonus}</small>${action}</div>
      <div class="qt-prizes">${funds ? '<div class="qt-funds">' + funds + '</div>' : ''}${rewards}</div>
    </div>`;
  }

  private tile(item?:Goods) {
    return `<span class="qt-tile" style="--qt-grade:${item ? qualityColors[item.quality] : '#ffde8c'}">
      ${pic(item?.art || 'market/gift')}</span>`;
  }

  private inspect(i?:number) {
    const prior = this.inspected;
    const reward = i === undefined ? undefined : this.selected?.items[i];
    this.inspected = reward ? i : undefined;
    this.shell.inert = !!reward;
    this.popup.hidden = !reward;
    if (!reward) {
      this.popup.replaceChildren();
      this.detail.querySelector<HTMLButtonElement>(`[data-item="${prior}"]`)?.focus({preventScroll:true});
      return;
    }
    const item = this.goods.get(reward.key);
    const gender = item?.gender ? '性别：'+(item.gender==='male'?'男':'女') : '';
    const labels = [item?.category, item?.quality, gender, reward.bound ? '已绑定' : '未绑定'].filter(Boolean).join(' · ');
    const stats = item?.weapon ? [item.weapon.damage, ...item.weapon.base].map((n,j) =>
      `<span>${['伤害','攻击','防御','敏捷','幸运'][j]}<b>${n}</b></span>`).join('') : '';
    this.popup.innerHTML = `<div class="qt-card">
      ${closeButton('关闭奖励详情')}${this.tile(item)}
      <div><h2>${safe(item?.name ?? reward.key)} × ${quantity(reward.count)}</h2>
      <b>${safe(labels)}</b></div>
      <p>${safe(item?.description || '暂无物品说明')}</p>
      ${stats ? '<div class="qt-stats">' + stats + '</div>' : ''}
    </div>`;
    this.popup.querySelector('button')!.focus({preventScroll:true});
  }
}
