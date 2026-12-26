import { duelModeName, playerLabel } from './views';
import { duelRules } from '../assets/scripts/online/combat';
import { guards, guardArt } from '../assets/scripts/online/meadow';
import { twilight, isFinal, isMeadow, dungeonFor, type Arena, type Player, type Target } from '../assets/scripts/online/arena';
import { tactics, stageNumber } from '../assets/scripts/online/arena-data';
import { tacticState, type TacticId } from '../assets/scripts/online/tactics';
import { profileMarkup } from './battle-profile';
import { tile } from './skill-art';

export function tacticButtonState(a:Arena,p:Player,id:TacticId,reserved:number,flying:boolean,special:boolean) {
  const state = tacticState(p,id,id==='fly'?0:reserved,a);
  const selected = id==='fly' && flying;
  const cancel = selected && !a.duel;
  const reason = cancel ? '' : state.endsTurn && (special || reserved || flying) ?
    a.duel ? '本回合已选定技能，不能更换' : '请先取消飞行或特殊技能并清空组合' : state.reason;
  const charges = Number.isFinite(state.remaining) ? '×'+state.remaining : '';
  const label = cancel ? '取消飞行' : tactics[id]+charges;
  const hidden = (id==='hide' || id==='teamHide' && !!state.reason) && p.hidden;
  const status = selected && a.duel ? '已选定' :
    id==='guide' && (p.guided || p.soulBuff?.guide) ? '引导中' :
    !state.remaining ? '已用完' : hidden ? '隐身 '+(p.hideUntil-p.turns) :
    id==='noPit' && p.noPit ? '免坑 '+p.noPit : state.cd ? '冷却 '+state.cd : '';
  const title = label+' Lv.'+state.level+' · '+state.description+' · '+state.cost+' 体力'+(reason?' · '+reason:'');
  return {label,title,status,reason,selected,cancel,cost:state.cost,endsTurn:state.endsTurn && id!=='fly'};
}

export function lossConditions(a: Arena) {
  const rules = ['我方全体倒下', '第 '+(a.limit+a.roundOffset)+' 回合结束仍未通关'];
  const rule = dungeonFor(a.dungeonId).rule;
  if(a.seedTrial==='canal') rules.push('引露时渠壁耐久归零，或守夜时任一花灯熄灭');
  if(a.stage===1 && dungeonFor(a.dungeonId).route?.trial==='relay') rules.push('星舟耐久归零');
  if (a.stage === 1 && rule === 'sand-workshop') rules.push('积沙达到 4 格');
  if(twilight(a)==='briar') rules.push('栈道耐久归零（整轮未破棘核扣一格）');
  if (isFinal(a)) {
    if (rule === 'mushroom-crossing') rules.push('蘑菇车耐久归零');
    if (rule === 'sky-harbor') rules.push('飞船耐久归零');
    if (rule === 'snow-observatory') rules.push('本关第 7 回合结束仍有冰笼未破');
  }
  return rules;
}

export function windLabel(value: number) {
  return { arrow: value > 0 ? '➜' : value < 0 ? '⬅' : '—',
    magnitude: value ? (Math.abs(value)/10).toFixed(1) : '0',
    direction: value > 0 ? '向右' : value < 0 ? '向左' : '无风' };
}

export const hpFraction = (unit: Player|Target) => unit.maxHp > 0 ?
  Math.min(1,Math.max(0,unit.hp/unit.maxHp)) : ('stance' in unit && unit.stance ? 1 : 0);

export const hudMarkup = `
  <div class="mb-team" aria-label="参战队员"></div>
  <div class="mb-wind">
    <svg viewBox="0 0 112 76" aria-hidden="true">
      <defs>
        <linearGradient id="mb-cloud" x2="0" y2="1">
          <stop stop-color="white"/><stop offset=".58" stop-color="#e5fffe"/><stop offset="1" stop-color="#79dbff"/>
        </linearGradient>
        <linearGradient id="mb-breeze" x2="0" y2="1">
          <stop stop-color="#ffdd72"/><stop offset=".45" stop-color="#ff862a"/><stop offset="1" stop-color="#ef3616"/>
        </linearGradient>
      </defs>
      <path d="M23 70C0 70-4 42 14 35Q10 15 32 17C40-3 72-3 81 16Q102 13 100 36C119 52 106 70 89 70Z" fill="url(#mb-cloud)" stroke="#439ed1" stroke-width="3"/>
      <path d="M25 66C4 62 10 41 22 42C35 42 30 55 25 50M88 65C108 58 102 39 90 42C80 43 82 55 88 50" fill="none" stroke="#fff" opacity=".76" stroke-width="4" stroke-linecap="round"/>
      <path class="mb-wind-arrow" d="M34 17H59V8L80 24L59 40V31H34Z" fill="url(#mb-breeze)" stroke="#be481b" stroke-width="2" stroke-linejoin="round"/>
    </svg>
    <b></b><small>上回合 <i></i><em></em></small>
  </div>
  <div class="mb-team mb-opponents" aria-label="敌方队员" hidden></div>
  <div class="mb-boss" hidden><img alt=""><b></b><div><i></i><span></span></div><small></small></div>
  <b class="mb-clock" role="timer"></b>
  <button class="mb-skip" hidden aria-label="跳过本回合" aria-keyshortcuts="P" title="跳过本回合 (P)">跳过<svg viewBox="0 0 34 24" aria-hidden="true"><path d="M1 1H11L22 12L11 23H1L12 12ZM15 1H24L34 12L24 23H15L26 12Z" fill="white"/></svg></button>
  <button class="mb-quest" aria-expanded="false" aria-label="回合与失败条件">
    <span><b class="mb-round"></b><b class="mb-stage"></b><i>⌄</i></span><small class="mb-goal"></small><small class="mb-ritual"></small>
  </button>
  <button class="mb-conditions" hidden aria-label="收起失败条件"><strong>失败条件</strong><span></span></button>
  <div class="mb-dropdown" hidden><b></b><button class="bp-open">查看资料</button><button class="bp-whisper">私聊</button></div>
  <div class="bp-backdrop" hidden><article role="dialog" aria-modal="true" aria-label="只读战斗资料" class="bp-window"></article></div>`;

export class BattleHud {
  private collapseTimer = 0;
  private player = '';
  private tab = -1;
  private panel: HTMLElement;
  private card: HTMLElement;
  private dropdown: HTMLElement;
  private conditions: HTMLButtonElement;
  private quest: HTMLButtonElement;
  private anchor?: HTMLButtonElement;
  private content = '';
  private arena!: Arena;
  private tactics = new Map<TacticId,HTMLButtonElement>();

  // Only a new battle replaces the slot elements. Polls keep their pointer and focus targets.
  equip(p:Player,keys:readonly string[],use:(id:TacticId)=>void) {
    const slots = this.root.querySelector<HTMLElement>('.mb-slots')!;
    this.tactics.clear();
    slots.replaceChildren(...p.skills.map((id,i)=>{
      if(!id) {
        const empty=document.createElement('i');
        empty.textContent='空位';
        return empty;
      }
      const button = document.createElement('button');
      button.className='mb-tactic mb-'+id;
      button.setAttribute('aria-keyshortcuts',keys[i]!);
      button.innerHTML=tile(id)+'<b>'+keys[i]+'</b><span></span><strong></strong><em>结束行动</em>';
      button.onclick=()=>use(id);
      this.tactics.set(id,button);
      return button;
    }));
  }

  syncTactics(a:Arena,p:Player,ready:boolean,reserved:number,flying:boolean,special:boolean) {
    for(const [id,button] of this.tactics) {
      const state=tacticButtonState(a,p,id,reserved,flying,special);
      button.disabled=!ready;
      button.setAttribute('aria-disabled',String(!ready || !!state.reason));
      button.classList.toggle('selected',state.selected);
      if(id==='fly') button.setAttribute('aria-pressed',String(state.selected));
      button.title=state.title+' ('+button.getAttribute('aria-keyshortcuts')+')';
      button.setAttribute('aria-label',state.title);
      button.dataset.cost=String(state.cost);
      button.querySelector('span')!.textContent=state.label;
      button.querySelector('strong')!.textContent=state.status;
      button.querySelector('em')!.hidden=!state.endsTurn || !!state.status;
    }
  }

  constructor(private root: HTMLElement, signal: AbortSignal) {
    this.panel = root.querySelector('.bp-backdrop')!;
    this.card = root.querySelector('.bp-window')!;
    this.dropdown = root.querySelector('.mb-dropdown')!;
    this.conditions = root.querySelector('.mb-conditions')!;
    this.quest = root.querySelector('.mb-quest')!;
    const opts = {signal};
    this.quest.addEventListener('click', () => this.showConditions(this.conditions.hidden), opts);
    this.conditions.addEventListener('click', () => this.showConditions(false), opts);
    signal.addEventListener('abort', () => clearTimeout(this.collapseTimer), {once:true});
    root.addEventListener('pointerdown', e => {
      if (!(e.target as Element).closest('.mb-team,.mb-dropdown')) this.dismissMenu();
    }, opts);
    this.dropdown.querySelector('.bp-whisper')!.addEventListener('click',()=>{
      this.dismissMenu();
      window.dispatchEvent(new CustomEvent('moss-private',{detail:this.player}));
    },opts);
    this.dropdown.querySelector('.bp-open')!.addEventListener('click', () => {
      this.dismissMenu();
      this.panel.hidden = false;
      this.tab = -1;
      this.renderCard();
      for (const child of Array.from(this.root.children)) if (child !== this.panel) (child as HTMLElement).inert = true;
      this.card.querySelector<HTMLButtonElement>('.bp-close')?.focus({preventScroll:true});
    }, opts);
    this.panel.addEventListener('click', e => {
      const target = e.target as Element;
      if (target === this.panel || target.closest('.bp-close')) return this.close();
      const tab = target.closest<HTMLButtonElement>('[data-profile-tab]');
      if (!tab) return;
      this.tab = Number(tab.dataset.profileTab);
      this.renderCard();
      this.card.querySelector<HTMLButtonElement>('[data-profile-tab="'+this.tab+'"]')?.focus({preventScroll:true});
    }, opts);
  }

  get inspecting() { return !this.panel.hidden; }
  get menuOpen() { return !this.dropdown.hidden; }
  private dismissMenu() {
    this.dropdown.hidden = true;
    this.anchor?.setAttribute('aria-expanded','false');
  }
  close() {
    this.dismissMenu();
    if (!this.inspecting) return;
    this.panel.hidden = true;
    for (const child of Array.from(this.root.children)) (child as HTMLElement).inert = false;
    this.card.replaceChildren();
    this.content = '';
    this.anchor?.focus({preventScroll:true});
  }
  openMenu(p: Player, anchor: HTMLButtonElement) {
    const same = this.menuOpen && this.player === p.id;
    this.dismissMenu();
    if (same) return;
    this.showConditions(false);
    this.anchor = anchor;
    this.player = p.id;
    this.dropdown.querySelector<HTMLElement>('.bp-whisper')!.hidden=anchor.classList.contains('self');
    this.dropdown.querySelector('b')!.innerHTML = playerLabel(p.name,p.vipLevel);
    this.dropdown.style.left = (anchor.parentElement!.offsetLeft + anchor.offsetLeft + anchor.offsetWidth/2)+'px';
    this.dropdown.hidden = false;
    anchor.setAttribute('aria-expanded','true');
  }
  private renderCard() {
    const p = this.arena.players.find(p => p.id === this.player);
    if (!p) return this.close();
    const markup = profileMarkup(p,this.tab,this.arena.round);
    if (markup !== this.content) this.card.innerHTML = this.content = markup;
  }
  showConditions(show: boolean) {
    clearTimeout(this.collapseTimer);
    this.conditions.classList.remove('auto');
    this.conditions.hidden = !show;
    this.quest.setAttribute('aria-expanded',String(show));
    if (show) this.dismissMenu();
  }
  enter(a: Arena) {
    this.close();
    this.conditions.querySelector('strong')!.textContent=a.duel?'竞技场规则':'失败条件';
    this.conditions.setAttribute('aria-label',a.duel?'收起竞技场规则':'收起失败条件');
    this.quest.setAttribute('aria-label',a.duel?'回合与竞技场规则':'回合与失败条件');
    const rules = a.duel ? [
      (a.terrain?.indestructible?'地形固定，击倒全部对手即胜。':'击倒全部对手或使其坠落即胜。')+a.limit+' 回合后比较两队剩余生命比例',
      `连击和三叉合计，直伤上限为最大生命的 ${duelRules.basicLimit}%，必杀为 ${duelRules.ultimateLimit}%`,
      `第 ${duelRules.pressureStart} 回合起每两回合增伤、减疗各 ${duelRules.pressureStep} 个百分点，最多 ${duelRules.maxPressure}%`,
    ] : lossConditions(a);
    this.conditions.querySelector('span')!.replaceChildren(...rules.map(text => {
      const line = document.createElement('span');
      line.textContent = text;
      return line;
    }));
    this.showConditions(a.status === 'playing' && !a.duel && !a.seedTrial && !isMeadow(a));
    this.conditions.classList.add('auto');
    this.collapseTimer = window.setTimeout(() => this.showConditions(false), 3000);
  }
  sync(a: Arena, target='') {
    this.arena = a;
    if (this.inspecting) this.renderCard();
    if (this.menuOpen && !a.players.some(p=>p.id===this.player)) this.dismissMenu();
    if (a.status !== 'playing') { this.showConditions(false); this.close(); }
    const wind = this.root.querySelector<HTMLElement>('.mb-wind')!;
    const current = windLabel(a.wind), previous = windLabel(a.prevWind);
    wind.querySelector('b')!.textContent = current.magnitude;
    wind.setAttribute('aria-label','风向'+current.direction+' '+current.magnitude+'，上回合'+previous.direction+' '+previous.magnitude);
    wind.querySelector('.mb-wind-arrow')!.setAttribute('transform', a.wind < 0 ? 'translate(112 0) scale(-1 1)' : '');
    wind.classList.toggle('calm', !a.wind);
    wind.querySelector('i')!.textContent = previous.arrow;
    wind.querySelector('em')!.textContent = previous.magnitude;
    const leader = a.targets.find(t=>t.kind==='boss') ??
      a.targets.find(t=>t.guard && t.id===(target||a.recommended));
    const boss = this.root.querySelector<HTMLElement>('.mb-boss')!;
    boss.hidden = !leader;
    boss.classList.toggle('mb-guard',!!leader?.guard);
    if (leader) {
      const ratio = hpFraction(leader);
      const role=leader.guard;
      if(role) {
        const img=boss.querySelector('img')!;
        boss.querySelector('small')!.textContent=guards[role].tip;
        const src='/game-art/'+guardArt(role)+'.webp';
        if(img.getAttribute('src')!==src) img.src=src;
      }
      boss.querySelector('b')!.textContent = role ? leader.name+' · '+guards[role].kit : leader.name;
      boss.querySelector('i')!.style.width = ratio*100+'%';
      boss.querySelector('span')!.textContent = role ? leader.hp+' / '+leader.maxHp : leader.maxHp ? Math.ceil(ratio*100)+'%' : leader.stance ? '架势' : '已压制';
    }
    this.quest.querySelector('.mb-round')!.textContent = '回合 '+(a.round+a.roundOffset)+' / '+(a.limit+a.roundOffset);
    this.quest.querySelector('.mb-stage')!.textContent = a.duel?duelModeName(a.players.length/2):'第 '+stageNumber(a)+' 关';
    this.quest.querySelector('.mb-goal')!.textContent = leader?.maxHp && a.objective.startsWith(leader.name) ?
      '击败'+leader.name : a.objective;
    const detailed=a.seedTrial || twilight(a) || (a.dungeonId==='mushroom-crossing' && a.stage===2);
    const repeated=leader?.guard && guards[leader.guard].tip===a.hint;
    this.quest.querySelector('.mb-ritual')!.textContent=detailed && !repeated ? a.hint : '';
  }
}
