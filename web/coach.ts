import { firstBossQuest, firstDuelExperience, firstDuelId } from '../assets/scripts/online/quests';
import type { BattleView } from './battle';
import { lessonTurnMs, adventureGuideLevel, type Journey, type Snapshot } from '../assets/scripts/online/protocol';
import { comboTotal } from '../assets/scripts/online/combat';
import { tacticState } from '../assets/scripts/online/tactics';
import { legacyMeadow, roomStageName } from './views';
import { lessonAim } from './coach-aim';

interface Tip {
  at: HTMLElement;
  title: string;
  text: string;
  power?: number;
}
const find=(selector:string)=>document.querySelector<HTMLElement>(selector);
const button=(selector:string,match:RegExp)=>
  Array.from(document.querySelectorAll<HTMLButtonElement>(selector)).find(b=>!b.disabled && match.test(b.textContent?.trim()??''));
function tip(target:string|HTMLElement|undefined,title:string,text:string,power?:number):Tip|undefined {
  const at=typeof target==='string'?find(target):target;
  if(at && at.getClientRects().length) return {at,title,text,power};
}

function dressSteps(s:Snapshot,j:Journey) {
  const {pack,weapons,weapon}=s.profile;
  const gear=!j.gear ? pack.owned[0] : undefined;
  const other=!j.weapon ? Object.keys(weapons).find(key=>key!==weapon) : undefined;
  return {gear,other,pending:!!gear || !!other || !j.outfit};
}

function gettingDressed(s:Snapshot,j:Journey) {
  const character=s.profile;
  if(find('.inv-dialog')) {
    if(!j.gear && find('.inv-pack'))
      return tip(button('.inv-pack .inv-action',/^(穿戴|替换)/),'穿戴装备','看一看属性变化，确认穿戴后就会生效。');
    if(!j.weapon && find('.inv-gear'))
      return tip(button('.inv-gear .inv-action',/^装备$/),'切换武器','点装备换上它。回到背包，带勾的就是当前武器。');
    return;
  }
  const close=()=>tip('.inventory .inv-close','整装出发','关掉背包，去竞技场认识你的第一位对手。');
  const {gear,other,pending}=dressSteps(s,j);
  if(!pending) return close();
  if(!find('.inv-id')) return;
  if(gear || other) {
    const stock=gear?'accessory:'+character.pack.instances[gear]!.template:'weapon:'+other;
    const row=find('[data-stock="'+CSS.escape(stock)+'"]');
    if(!row) return tip('.pack-category[aria-label="装备"]:not([aria-pressed="true"])','整理背包','回到装备栏查看刚获得的物品。');
    return gear ? tip(row,'穿戴装备',gear==='rank'?'选中晨星军衔。穿戴后会给你增加防御。':'选中背包中的饰品，查看属性。') :
      tip(row,'切换武器','选一件没打勾的武器，比较属性后试着换上。');
  }
  if(!j.outfit) {
    if(!find('.inv-save-plan')) return tip(button('.pack-lead .inv-actions button',/^时装$/),'穿戴时装','打开时装栏，选择一件衣服。');
    if(!find('.inv-outfits[data-part="clothes"]')) return tip(button('.fashion-tabs button',/^衣服$/),'穿戴时装','点衣服，看看已经拥有的款式。');
    const first='.inv-outfits .inv-outfit[aria-pressed="false"]:enabled';
    if(!find('.inv-outfits .inv-outfit[aria-pressed="true"]') && find(first)) return tip(first,'穿戴时装','点击缩略图，就能直接穿上这件衣服。');
    return tip('.inv-save-plan','保存时装','点保存方案，记下这身装扮。');
  }
  return close();
}

function outside(s:Snapshot,j:Journey) {
  const r=s.room, prize=j.duelPrize?firstDuelId:j.bossPrize?firstBossQuest:'';
  if(find('#panel:not([hidden])')) {
    if(find('.qt-shell')) {
      if(find('.qt-overlay:not([hidden])')) return;
      if(prize) {
        return tip('[data-claim-quest="'+prize+'"]','领取奖励',j.duelPrize?
          '点击领取 '+firstDuelExperience+' 经验。升到 '+adventureGuideLevel+' 级就可以跟我挑战鹿王了。':'鹿王获救了！点领取，把通关任务的奖励放入背包。')
          ?? tip('[data-quest="'+prize+'"]','查看任务','选中这条已完成任务，再领取奖励。')
          ?? tip('[data-group="'+(j.duelPrize?'side':'main')+'"]','查看任务','选择有奖励待领的分类。');
      }
      if(j.graduated && !s.profile.cleared['first-seed'])
        return tip('.qt-head .qt-close','副本冒险','经验已到账。关闭任务，准备出发！');
      return;
    }
    if(!j.graduated && !r) return gettingDressed(s,j);
    return;
  }
  if(find('#dialog:not([hidden])')) {
    if(find('#create')) return tip('#create button.wood','创建房间','可以留空密码。点创建房间后就能开始挑战。');
    if(!j.graduated) return tip('#dialog [data-go="match"]','初试锋芒','首场对手是星铃教练。每次有 '+lessonTurnMs/1000+' 秒，慢慢来。');
    return;
  }
  if(!j.graduated && find('.ct-hall')) return tip('.ct-hall [data-go="match"]','初试锋芒','首场对手是星铃教练，练习调角和蓄力。');
  if(r?.duel?.lesson) {
    if(r.phase==='result') return tip('[data-go="leave"]','教学赛结束',j.graduated?
      '做得好！回大厅点任务，手动领取这场的经验。':'这次没有发射，回大厅再试一场吧。');
    return tip('[data-go="match"]','初试锋芒','进入教学赛，练习调角和蓄力。');
  }
  if(r?.duel) return;
  if(r && r.dungeon!=='first-seed') return;
  if(r?.board) return tip('.loot-grid button:enabled','通关翻牌',r.board.picks===2?
    '鹿王战可以翻两张卡。回到房间后，记得去任务里领奖。':'选一张卡翻开。回到房间后可以换装备再继续。');
  if(r?.phase==='result' && j.graduated && r.owner===s.self && r.arena?.status==='lost')
    return tip('[data-go="return"]','再试一次','点从头重开可以免费再来一次。先试试追加和增伤。');
  if(r && r.phase!=='lobby') return;
  if(prize) return tip('.dock [data-go="quests"], .prep-tools [data-go="quests"], .route-quest',
    '任务完成',j.duelPrize?'「初试锋芒」已完成。点任务领取 '+firstDuelExperience+' 经验。':'「新芽启程」已完成。点任务领取通关奖励。');
  if(!j.graduated) {
    if(r) return;
    if(dressSteps(s,j).pending)
      return tip('.dock [data-go="bag"]','你好，我是星铃！','先打开背包，一起穿戴装备、切换武器和试穿时装。');
    return tip('.place[data-go="pvp"]','初试锋芒','点竞技场。和我练一场，学会发射、纸飞机和必杀。');
  }
  if(s.profile.level<adventureGuideLevel || s.profile.cleared['first-seed']) return;
  if(find('.map-actions')) {
    const easy=find('[data-go="difficulty:easy"][aria-pressed="false"]');
    if(easy) return tip(easy,'冒险难度','第一次出发，先选简单难度。');
    const seed=find('[data-go="select:first-seed"]');
    if(!seed?.classList.contains('chosen')) return tip(seed??undefined,'第一颗种子','选第一张地图，救出被藤蔓困住的鹿王。');
    if(r) return tip('.map-actions [data-go="map"]','确认地图','回到房间，准备出发。');
    return tip('.map-actions [data-go="create"]','启程','点创建房间。可以自己挑战，也可以邀请好友。');
  }
  if(r?.dungeon==='first-seed')
    return tip(r.owner===s.self?'[data-go="start"]':'[data-go="ready"]:not([aria-pressed="true"])',
      roomStageName(r),
      legacyMeadow(r)?'穿过草甸，清理三波芽灵。':r.stage===1?'先清理守卫。简单难度还要在土床播种一次。':r.stage===2?'看准风向引露，修好水渠。':'瞄准鹿王，看到藤圈记得移开。护盾出现时打藤心！');
  return tip('.place[data-go="adventure"]','第一颗种子','你已经 '+s.profile.level+' 级了！点冒险大厅，去副本救出鹿王。');
}

// Mounted once outside the views that are replaced after server snapshots.
// The spotlight is transparent to pointer events: only real controls advance a lesson.
export class Coach {
  private root=document.createElement('aside');
  private label:HTMLElement;
  private text:HTMLElement;
  private ring:HTMLElement;
  private mark:HTMLElement;
  private hide:HTMLButtonElement;
  private timer=0;
  private session?:Snapshot;
  private battle?:BattleView;
  private paused=false;
  private promptKey='';
  private solution?:ReturnType<typeof lessonAim>;
  private storageKey='';
  constructor(private host:HTMLElement) {
    this.root.className='coach';
    this.root.hidden=true;
    this.root.innerHTML=`<i class="co-ring"></i><i class="co-mark"></i>
      <div class="co-paper"><img src="/game-art/pet/01.webp" alt="">
        <div role="status"><b></b><p></p></div><button type="button">收起</button></div>`;
    this.label=this.root.querySelector('b')!;
    this.text=this.root.querySelector('p')!;
    this.ring=this.root.querySelector('.co-ring')!;
    this.mark=this.root.querySelector('.co-mark')!;
    this.hide=this.root.querySelector('button')!;
    this.hide.onclick=()=>{
      this.paused=!this.paused;
      try { localStorage.setItem(this.storageKey,this.paused?'1':'0'); } catch { /* private browsing */ }
      this.draw();
    };
    host.append(this.root);
  }

  reset() {
    window.clearInterval(this.timer);
    this.timer=0;
    this.root.hidden=true;
    this.session=this.battle=undefined;
    this.promptKey='';
  }

  update(s:Snapshot,battle?:BattleView) {
    const j=s.journey;
    if(!j || (j.graduated && !j.bossPrize && !j.duelPrize && s.profile.cleared['first-seed'])) return this.reset();
    if(s.self!==this.session?.self) {
      this.storageKey='moss-coach-'+s.self;
      try { this.paused=localStorage.getItem(this.storageKey)==='1'; } catch { this.paused=false; }
    }
    this.session=s;
    this.battle=battle;
    // A pointer hold, opening the inventory and changing the angle do not require
    // a new server snapshot. Sample only while this character is in the tutorial.
    if(!this.timer) this.timer=window.setInterval(()=>this.draw(),150);
    this.draw();
  }

  private combat(s:Snapshot,battle:BattleView) {
    const r=s.room!, a=r.arena!, lesson=r.duel?.lesson;
    const state=battle.coaching;
    if(!state.mine || a.active!==s.self || state.mode==='offhand' || (!state.ready && !state.holding)) return;
    if(!lesson && (!s.journey?.graduated || s.profile.level<adventureGuideLevel || a.duel || a.dungeonId!=='first-seed' ||
      s.profile.cleared['first-seed'])) return;
    // Choosing another target manually takes precedence over the scripted objective.
    if(state.assist && state.assist.target!==a.recommended) return;
    const p=a.players.find(v=>v.id===s.self)!;
    const combo=state.combo;
    const picked=comboTotal(combo.extra) || comboTotal(combo.boost) || combo.fork;
    if(lesson && !state.holding && !state.flying && state.mode==='basic') {
      if(!lesson.shots && !picked && find('[data-combo="plus1"]:enabled'))
        return tip('[data-combo="plus1"]','连击道具','点 +1 多发一波。体力够可以再叠 +1、+2，三叉每回合一次。');
      if(lesson.shots && !lesson.flew && !picked && !tacticState(p,'fly').reason)
        return tip('.mb-fly','纸飞机','点纸飞机，再蓄力飞到新位置。飞行会结束本次行动。');
      if(lesson.shots && !lesson.ultimate && p.rage===100 && !combo.fork)
        return tip('.mb-ultimate','满怒 · 必杀','这次练习已帮你蓄满怒气。点必杀，再蓄力发出绝招。');
      if(lesson.ultimate && !picked && find('[data-combo="boost"]:enabled'))
        return tip('[data-combo="boost"]','伤害增幅','点增伤，自动把剩余体力组合成最高增幅。');
    }
    if(!lesson && !state.holding && !state.flying && state.mode==='basic') {
      if(!a.recommended) return tip('.mb-skip','等候时机',a.hint || '暂时没有合适的目标，可以跳过本次行动。');
      if(a.stage===3 && a.recommended==='boss' && !picked && find('[data-combo="plus2"]:enabled'))
        return tip('[data-combo="plus2"]','集中攻击鹿王','点 +2 追加两波攻击。还可以接增伤，瞄准鹿王后蓄力。');
    }
    const key=[r.match,a.stage,a.turn,a.seq,state.angle,state.flying,state.fork,p.x].join('/');
    if(!state.assist && this.promptKey!==key) {
      this.promptKey=key;
      this.solution=lessonAim(a,state.angle,state.flying,state.fork);
    }
    const aim=state.assist?.aim ?? this.solution;
    const targetInfo=a.targets.find(t=>t.id===a.recommended);
    const name=targetInfo?.name;
    const subject=lesson?(state.flying?'飞到前方':state.mode==='ultimate'?'必杀一击':'瞄准教练'):
      a.stage===1?(targetInfo?.kind==='ground'?'在土床播种':'击退守卫'):
      a.stage===2?(a.seedTrial==='canal'?a.watch?'守住花灯':'引露灌溉':'清理芽灵'):a.recommended==='boss'?'击败鹿王':'打破藤心';
    if(!aim) return tip('.mb-dial',subject,state.flying?'换个角度，找一块空地降落。':
      a.duel?'调整角度或位置，避开障碍后再瞄准。':'调整位置或清空组合，避开障碍后再瞄准。');
    const target=name?'瞄准'+name+'，':'';
    const line=target+aim.angle+'°，'+aim.power+' 力。';
    if(state.direction!==aim.direction && !state.holding)
      return tip('[data-step="'+aim.direction+'"]',subject,'点一下向'+(aim.direction===1?'右':'左')+'转身，再瞄准。');
    if(state.angle!==aim.angle && !state.holding)
      return tip('.mb-dial','调整角度',target+'拖动角度盘或按 ↑ ↓，调到 '+aim.angle+'°。');
    return tip('.mb-shoot',subject,line+(state.holding?'到青色刻度松手！':'按住右下圆键，到青色刻度松手。'),state.assist?undefined:aim.power);
  }

  private draw() {
    const s=this.session;
    if(!s || document.hidden || find('#loading:not([hidden]), .lv-rise, .photo-mode, .sc-top:not([hidden]), .sc-main:not([hidden]), .mb-conditions:not([hidden]), .bp-backdrop:not([hidden])')) {
      this.root.hidden=true;
      return;
    }
    const combat=!!this.battle && s.room?.phase==='battle';
    const step=this.paused ? undefined : combat ? this.combat(s,this.battle!) : outside(s,s.journey!);
    const resume=this.paused && !s.room && !!find('.town') && !find('#panel:not([hidden]), #dialog:not([hidden])');
    this.root.hidden=!step && !resume;
    if(this.root.hidden) return;
    this.root.classList.toggle('compact',!!resume);
    const label=resume?'继续引导':'收起';
    if(this.hide.textContent!==label) this.hide.textContent=label;
    if(!step) return;
    if(this.text.textContent!==step.text) this.text.textContent=step.text;
    if(this.label.textContent!==step.title) this.label.textContent=step.title;
    const rect=this.host.getBoundingClientRect(), scale=rect.width/1280;
    if(!scale) return;
    const target=step.at.getBoundingClientRect();
    const x=(target.x-rect.x)/scale, y=(target.y-rect.y)/scale;
    const w=target.width/scale,h=target.height/scale;
    const pos=(el:HTMLElement,left:number,top:number)=>{
      el.style.left=Math.round(left)+'px';
      el.style.top=Math.round(top)+'px';
    };
    pos(this.ring,x-5,y-5);
    this.ring.style.width=Math.round(w+10)+'px';
    this.ring.style.height=Math.round(h+10)+'px';
    this.ring.classList.toggle('co-round',step.at.classList.contains('mb-shoot'));
    const paper=this.root.querySelector<HTMLElement>('.co-paper')!;
    const top=combat?102:y<270?y+h+32:y-158;
    const left=combat?393:Math.max(25,Math.min(765,x+w/2-245));
    pos(paper,left,Math.min(575,Math.max(18,top)));
    const bar=step.power!==undefined && find('.mb-power');
    this.mark.hidden=!bar;
    if(bar) {
      const b=bar.getBoundingClientRect();
      pos(this.mark,(b.x-rect.x+b.width*step.power!/100)/scale,(b.y-rect.y)/scale-7);
    }
  }
}
