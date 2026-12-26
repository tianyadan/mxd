import { eventMarkup } from './events';
import type { EventBoard } from '../assets/scripts/online/events';
import { HornChannel } from './horns';
import { contestHall, contestRoom, contestLoading, followContest, openDuelSeats, paintProgress } from './contest';
import { fieldKit, bindFieldKit } from './field-kit';
import { Hall } from './hall';
import { PetEffects } from './pet-effects';
import { LevelEffects } from './level-effects';
import { Coach } from './coach';
import { petArt } from './pet-art';
import { duelWon } from '../assets/scripts/online/duel';
import { duelPool } from '../assets/scripts/online/duel-maps';
import { inviteFriends, invitationPanel } from './duel-invite';
import { openDuelAtlas } from './duel-atlas';
import { gameAudio } from './game-audio';
import { SceneLoad } from './scene-load';
import { bossFrames } from './boss-fx';
import { startFriends } from './summer-party';
import { weaponKey } from './weapon-forms';
import { bossStage, encounterArt, requiredLevel, stageOrder, stageNumber, dungeonModes } from '../assets/scripts/online/arena-data';
import { tile } from './skill-art';
import { guardSprites } from '../assets/scripts/online/meadow';
import { Guide } from './guide';
import { MarketView } from './market-view';
import type { QuestBoard, QuestClaim } from '../assets/scripts/online/quests';
import { FarmView } from './farm';
import { QuestView } from './quests';
import { SocialView } from './social';
import { cardUnlock } from '../assets/scripts/online/cards';
import { trainingStatus, trainingUnlock } from '../assets/scripts/online/training';
import { orbUnlock } from '../assets/scripts/online/orbs';
import { dailyVouchers, type CatalogData } from '../assets/scripts/online/market';
import { listings, installCatalog } from './catalog';
import { fetchDrops, request } from './transport';
import { installMeter } from './metrics';
import { earlyRelease, prepareChargeCheck } from './charge-check';
import { settingsMarkup, bindSettings } from './settings';
import { studies, type Study } from '../assets/scripts/online/pack';
import { isGender } from '../assets/scripts/online/look';
import QRCode from 'qrcode';
import { dungeons } from '../assets/scripts/online/arena';
import { festival, redeem, versus } from './star';
import { canEnter, clearRecord } from '../assets/scripts/online/progression';
import {
  CONTENT_VERSION, signals, expeditionPrices, victoryMs,
  difficultyNames,
  type Command,
  type CampTransport,
  type Snapshot,
  type Selection,
  type Room,
} from '../assets/scripts/online/protocol';
import { BrowserCamp, requestId, ServiceError } from './transport';
import { BattleView } from './battle';
import { preloadAvatar, releaseParty } from './avatar';
import { animateTown } from './town-life';
import { bindPlaza } from './plaza';
import { EquipmentDialog, type EquipmentTarget } from './inventory';
import { playerLabel, prizeList, prizeDetails, entrance, town, arrival, team, goal, routeGuide, roomStage, roomStageName, legacyMeadow, result, atlas, safe, button, pic, number, getDungeon, loadingStage, stageArt } from './views';

import { duelVerdictMarkup, lockDuelPick, renderCards, renderDuelCards } from './settlement';
const host = document.querySelector<HTMLElement>('#stage')!;
const levelEffects=new LevelEffects(host);
const petEffects=new PetEffects(host);
const coach=new Coach(host);
// Capture before controls take the pointer. Stay outside the scaled playfield.
const rippleLayer = document.createElement('div');
rippleLayer.className = 'tap-ripples';
rippleLayer.setAttribute('aria-hidden','true');
document.body.append(rippleLayer);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
window.addEventListener('pointerdown', event => {
  if (event.button !== 0 || curtain.busy) return;
  const ring = document.createElement('i');
  ring.style.left = event.clientX+'px';
  ring.style.top = event.clientY+'px';
  if (rippleLayer.childElementCount >= 8) rippleLayer.firstElementChild!.remove();
  rippleLayer.append(ring);
  const reduced=reduceMotion.matches;
  const anim=ring.animate([
    {opacity:.98,transform:'scale('+(reduced ? .52 : .18)+')'},
    {opacity:0,transform:'scale('+(reduced ? .52 : 1)+')'},
  ],{duration:reduced?140:540,easing:'cubic-bezier(.26,.5,.52,1)',fill:'forwards'});
  anim.onfinish=anim.oncancel=()=>ring.remove();
},{capture:true,passive:true});
const view = document.querySelector<HTMLElement>('#view')!;
const panel = document.querySelector<HTMLElement>('#panel')!;
const dialog = document.querySelector<HTMLElement>('#dialog')!;
const notice = document.querySelector<HTMLElement>('#notice')!;
const curtain = new SceneLoad(host);
const horns = new HornChannel(document.querySelector<HTMLElement>('#horns')!,
  ()=>curtain.busy || !panel.hidden || !dialog.hidden, ()=>serverNow());
const initialLoad = curtain.begin('正在点亮星轨');
function reveal(title:string,host:HTMLElement,paths:string[]=[],jobs:Promise<unknown>[]=[],ticket=curtain.begin(title)){
  return curtain.prepare(ticket,paths,jobs,host).catch(failure).finally(()=>curtain.end(ticket));
}
gameAudio.install();
installMeter(host);
let settingsListeners: AbortController | undefined;
const client: CampTransport = new BrowserCamp();
const inviteCode = new URLSearchParams(location.search).get('room') ?? '';
let invitation = /^\d{5}$/.test(inviteCode) ? inviteCode : '';
let session: Snapshot | undefined, inventory: EquipmentDialog | undefined, battle: BattleView | undefined;
let hall:Hall|undefined;
bindFieldKit(host,()=>session,send,toast,failure);
let guide:Guide | undefined;
let market:MarketView | undefined, social:SocialView | undefined;
let farm:FarmView|undefined;
let quests:QuestView|undefined, questRequest=0, questTimer=0;
let overflowSeen='';
let catalogRequest:Promise<void>|undefined;
const socialHost = document.querySelector<HTMLElement>('#social')!;
window.addEventListener('moss-social',()=>social?.notify());
window.addEventListener('moss-private',e=>social?.open('chat',(e as CustomEvent<string>).detail));
function syncCatalog() {
  if(catalogRequest || !session || listings.revision===session.marketRevision) return;
  catalogRequest=request<CatalogData>('market').then(data=>{
    if(!session) return;
    installCatalog(data);
    market?.update(session.profile,data);
    guide?.update(session.profile);
    inventory?.update(session.profile);
    if(quests) void syncQuests();
    render();
  }).catch(failure).finally(()=>{catalogRequest=undefined;});
}
let stopTown: (() => void) | undefined;
let inContest=false, localLoad=0;
let register = false,
  picking = false,
  unsubscribe: (() => void) | undefined;
let selection: Selection = { dungeon: dungeons[0]!.id, practice: false, stage: 1 };
let lastView = '',
  lastKey = '',
  noticeTimer = 0,
  phaseTimer = 0,
  botTimer = 0,
  loadToken = '',
  finalToken = '';
let receivedAt = 0;
let syncPending = false,
  disconnected = false;
let chain = Promise.resolve();

function fit() {
  const scale = Math.min(document.documentElement.clientWidth / 1280, document.documentElement.clientHeight / 720);
  host.style.transform = 'translate(-50%, -50%) scale(' + scale + ')';
}
fit();
window.addEventListener('resize', fit);
document.addEventListener('contextmenu', (e) => {
  if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
});
function toast(message: string) {
  clearTimeout(noticeTimer);
  notice.hidden = false;
  notice.textContent = message;
  noticeTimer = window.setTimeout(() => (notice.hidden = true), 3100);
}
function dismiss() {
  settingsListeners?.abort();
  dialog.hidden = true;
  dialog.innerHTML = '';
}
function popup(title: string, html: string, form = '') {
  dialog.innerHTML = `<form class="paper pop" id="${form}" aria-label="${title}">
    <button type="button" data-go="dismiss" class="pop-close" aria-label="关闭">${pic('ui/close')}</button>
    <h2>${title}</h2>${html}</form>`;
  dialog.hidden = false;
}
async function syncQuests(board?:QuestBoard) {
  const view=quests, current=++questRequest;
  if(!view) return;
  clearTimeout(questTimer);
  try {
    const data=board??await request<QuestBoard>('quests');
    if(current!==questRequest) return;
    view.update(data,listings);
    const midnight=86400000-(data.now+8*3600000)%86400000;
    const change=data.quests.reduce((delay,q)=>Math.min(delay,
      q.start>data.now?q.start-data.now:delay,q.end>data.now?q.end-data.now:delay),midnight);
    questTimer=window.setTimeout(()=>void syncQuests(),change+100);
  } catch(err) {
    if(current!==questRequest) return;
    view.update({now:0,quests:[],dungeons:[]},listings);
    failure(err);
    if(view===quests) questTimer=window.setTimeout(()=>void syncQuests(),5000);
  }
}
async function claimQuest(input:QuestClaim) {
  const user=session?.self;
  try {
    await enqueue(async()=>{
      if(!user || session?.self!==user) return;
      const result=await request<{state:Snapshot;board:QuestBoard;message:string}>('quests',input);
      if(session?.self!==user) return;
      receive(result.state,result.board);
      toast(result.message);
    });
  } catch(err) {
    failure(err);
    refresh();
  }
}
function openQuests() {
  if(!session) return;
  if(session.room && session.room.phase!=='lobby') return toast('请在结算结束后回到整备房或大厅领取任务奖励');
  battle?.releaseHoldForPanel();
  closeBag();
  notice.hidden=true;
  panel.hidden=false;
  quests=new QuestView(panel,closeBag,claimQuest);
  void reveal('查看任务',panel,[],[syncQuests()]);
}
function openGuide() {
  if(!session) return;
  closeBag();
  notice.hidden=true;
  panel.hidden=false;
  guide=new Guide(panel,closeBag);
  guide.update(session.profile);
  void reveal('翻开图鉴',panel);
}
function closeBag() {
  hall?.destroy();
  hall=undefined;
  farm?.destroy();
  farm=undefined;
  guide?.destroy();
  guide=undefined;
  clearTimeout(questTimer);
  questRequest++;
  quests?.destroy();
  quests=undefined;
  market?.destroy();
  market=undefined;
  inventory?.destroy();
  inventory = undefined;
  panel.hidden = true;
}
let rememberedName = '';
let loginAccount = '';
// Never put a password or token in the DOM. A saved login still needs the
// user to submit the form and only works for the account shown on it.
function setupLogin(name=rememberedName) {
  const form=view.querySelector<HTMLFormElement>('#account')!;
  const account=form.querySelector<HTMLInputElement>('[name=name]')!;
  account.value=name;
  if (register) return;
  const secret=form.querySelector<HTMLInputElement>('[name=password]')!;
  const box=form.querySelector<HTMLInputElement>('[name=remember]')!;
  const hint=form.querySelector<HTMLElement>('.remember-login small')!;
  box.checked=!!rememberedName && account.value===rememberedName;
  const update=()=>{
    const saved=box.checked && !!rememberedName && account.value===rememberedName;
    secret.required=!saved;
    secret.placeholder=saved?'••••••••　已记住密码':'输入密码';
    hint.textContent=saved?'取消勾选即可清除':'仅限私人设备 · 30 天';
  };
  account.oninput=()=>{
    if (rememberedName) box.checked=account.value===rememberedName;
    update();
  };
  box.onchange=async()=>{
    update();
    if (box.checked || !rememberedName) return;
    const submit=form.querySelector<HTMLButtonElement>('.enter-btn')!;
    box.disabled=submit.disabled=true;
    try {
      await client.forget();
      rememberedName='';
      toast('已清除本机记住的密码');
    } catch {
      box.checked=true;
      toast('未能清除，请检查网络后重试');
    } finally {
      box.disabled=submit.disabled=false;
      update();
    }
  };
  update();
}
function reset(name?:string) {
  inContest=false;
  coach.reset();
  levelEffects.reset();
  petEffects.reset();
  gameAudio.town(false);
  stopTown?.();
  stopTown = undefined;
  unsubscribe?.();
  unsubscribe = undefined;
  horns.clear();
  session = undefined;
  overflowSeen='';
  social?.destroy();
  social=undefined;
  lastKey = '';
  lastView = '';
  picking = false;
  loadToken = '';
  finalToken = '';
  releaseParty();
  battle?.destroy();
  battle = undefined;
  closeBag();
  dismiss();
  clearTimeout(phaseTimer);
  clearTimeout(botTimer);
  phaseTimer = 0;
  const fresh=!view.querySelector('.entrance');
  view.innerHTML = entrance(register, invitation);
  setupLogin(name);
  const friends=startFriends(view.querySelector<HTMLCanvasElement>('.companions')!);
  if(fresh || curtain.busy) void reveal('风起浮岛',view,['sky-garden'],[friends]);
  else void friends.catch(failure);
}
function errorText(e: unknown) {
  return e instanceof Error ? e.message : '营地响应异常';
}
function failure(e: unknown) {
  if (e instanceof ServiceError && e.status === 401) {
    // A different tab may have changed the character or revoked this device.
    const name=loginAccount || rememberedName;
    register=false;
    rememberedName='';
    reset(name);
    const form=view.querySelector<HTMLFormElement>('#account')!;
    if (name) void client.status().then(status=>{
      if (!form.isConnected || status.remembered?.toLowerCase()!==name.toLowerCase()) return;
      rememberedName=name;
      const values=new FormData(form);
      if (values.get('name')===name && !values.get('password')) setupLogin(name);
    }).catch(()=>{ /* Keep password entry available offline. */ });
  }
  if (e instanceof ServiceError && e.status === 0) disconnected = true;
  toast(errorText(e));
}
function showDropsIn(root:HTMLElement) {
  const panel=root.querySelector<HTMLElement>('[data-drops]');
  if(!panel) return;
  const showDrops=()=>fetchDrops(panel.dataset.drops!).then(groups=>{
    if(!panel.isConnected) return;
    panel.innerHTML=prizeList(groups,panel.dataset.drops);
    panel.onclick=e=>{
      const prize=(e.target as Element).closest<HTMLElement>('[data-prize]');
      if(prize) {
        const reward=groups[1]?.[Number(prize.dataset.prize)];
        if(reward) {
          popup('物品详情',prizeDetails(reward),'loot-detail');
          dialog.querySelector<HTMLButtonElement>('.pop-close')?.focus({preventScroll:true});
        }
        return;
      }
      const slide=(e.target as Element).closest<HTMLElement>('[data-slide]');
      if(slide) {
        const track=panel.querySelector<HTMLElement>('.prize-scroll')!;
        track.scrollBy({left:Number(slide.dataset.slide)*(track.clientWidth-72),behavior:'smooth'});
      }
    };
  }).catch(()=>{
    if(panel.isConnected) {
      panel.innerHTML='<button type="button">无法读取掉落，点击重试</button>';
      panel.onclick=showDrops;
    }
  });
  void showDrops();
}
function show(markup: string) {
  if (markup === lastView) return;
  stopTown?.();
  stopTown = undefined;
  lastView = markup;
  const oldScene=view.firstElementChild?.className;
  const top = view.querySelector('.routes')?.scrollTop ?? 0;
  view.innerHTML = markup;
  const routes = view.querySelector('.routes');
  const chosen = routes?.querySelector<HTMLElement>('.chosen');
  if(routes && chosen) {
    const y=chosen.offsetTop, end=y+chosen.offsetHeight;
    routes.scrollTop = y<top ? y-5 : end>top+routes.clientHeight ? end-routes.clientHeight+5 : top;
  }
  showDropsIn(view);
  const scene = view.querySelector<HTMLCanvasElement>('.town-life');
  gameAudio.town(!!scene);
  if(session && view.querySelector('.ct-hall')) stopTown=followContest(view,session.self);
  if (scene && session) {
    const stopLife=animateTown(scene);
    const stopPlaza=bindPlaza(scene.parentElement!,session.profile);
    const now=serverNow(), vip=session.profile.vip;
    const until=vip?.trial && vip.trial.until>now ? vip.trial.until : vip?.until;
    const midnight=(Math.floor((now+28_800_000)/86_400_000)+1)*86_400_000-28_800_000;
    const boundary=until && until>now?window.setTimeout(refresh,Math.min(until,midnight)-now+100):undefined;
    stopTown=()=>{clearTimeout(boundary);stopLife();stopPlaza();};
  }
  if(!curtain.busy && oldScene!==view.firstElementChild?.className) {
    if(scene) void reveal('返回浮岛营地',view,['town']);
    else if(view.querySelector('.atlas')) void reveal('展开冒险地图',view,[stageArt(selection,selection.stage)]);
    else if(view.querySelector('.expedition')) void reveal('冒险家集结',view);
  }
}
function stageResources(r:Room) {
  const d=getDungeon(r.dungeon,r.difficulty), key=number(d), guest=d.route?.guest;
  const stage=loadingStage(r), encounter={dungeonId:d.id,stage,difficulty:r.difficulty};
  const boss=bossStage(encounter), family=encounterArt(encounter);
  const paths=[
    stageArt(r,stage),'stage/fury-dawn','ui/fire-down','ui/fire',...(r.duel?[]:['mob/'+key]),
    ...(guest && boss ? [guest==='02'?'boss/02-night':'boss/'+guest] : []),
    ...(d.rule==='first-seed' && (stage===1 || legacyMeadow(r)) ? guardSprites : []),
    ...(boss ? ['boss/'+family,...bossFrames(family)] : []),
    ...(key==='02' && boss ? ['boss/02-night'] : []),
  ];
  for(const m of r.seats) {
    if(m.pet)paths.push(petArt(m));
    if(m.weapon==='11')paths.push('vfx/torch-embers');
    paths.push('weapon/'+weaponKey(m.weapon,m.form),'vfx/'+weaponKey(m.weapon,m.form));
  }
  return {paths,jobs:r.seats.map(m=>preloadAvatar(m.look))};
}
function loadStage(r: Room) {
  if(r.duel) {
    if(loadToken!==r.token) localLoad=0;
    show(contestLoading(r,session!.self));
    if(!stopTown) {
      const time=view.querySelector('time')!;
      const tick=()=>{ time.textContent=Math.max(0,Math.ceil(((session?.room?.remainingMs??0)-performance.now()+receivedAt)/1000))+'s'; };
      tick();
      const timer=window.setInterval(tick,250);
      stopTown=()=>clearInterval(timer);
    }
    paintProgress(view,r,session!.self,localLoad);
  } else show(arrival(r));
  // After a reload the seat can already be ready on the server. The new
  // browser still needs its own art before leaving the loading screen.
  if (r.token === loadToken) return;
  loadToken = r.token;
  releaseParty();
  const id=curtain.begin(r.duel?'正在载入竞技地图':'前往'+roomStageName(r),!!r.duel);
  const {paths,jobs}=stageResources(r);
  let reported=0, pending=false;
  const progress=(percent:number)=>{
    const room=session?.room;
    if(room?.token!==r.token || room.phase!=='loading') return;
    localLoad=percent;
    paintProgress(view,room,session!.self,percent);
    // Cap progress traffic and never make a cosmetic update a prerequisite for entry.
    const completed=Math.min(percent,99);
    if(pending || completed-reported<25 ||
       !room.seats.some(m=>m.id!==session!.self && !m.id.startsWith('bot:'))) return;
    pending=true;
    reported=completed;
    void send({type:'duelProgress',token:r.token,percent:completed}).catch(()=>{}).finally(()=>{
      pending=false;
      if(localLoad-reported>=25 && session?.room?.token===r.token) progress(localLoad);
    });
  };
  void curtain.prepare(id,paths,jobs,view,r.duel?progress:undefined).then(async valid=>{
    const room=session?.room;
    if(valid && room?.token===r.token && room.phase==='loading' &&
       !room.seats.find(s=>s.id===session!.self)?.loaded)await send({type:'loaded',token:r.token});
  }).catch(e=>{
    if(session?.room?.token!==r.token)return;
    if(e instanceof ServiceError)return failure(e);
    popup('场景读取失败','<p>'+safe(errorText(e))+'</p>'+button('retry-stage','重新加载'));
  }).finally(()=>curtain.end(id));
}
async function openEvents(automatic=false) {
  const user=session?.self;
  if(!user) return;
  let board=await request<EventBoard>('events');
  if(session?.self!==user || session.room || !view.querySelector('.town') || !dialog.hidden ||
    !panel.hidden || (automatic && board.muted)) return;
  function draw(page='',confirm=false) {
    if(!session || session.self!==user) return;
    dialog.innerHTML=eventMarkup(board,session.profile,page,confirm);
    dialog.hidden=false;
    const root=dialog.querySelector<HTMLElement>('.ev-center')!;
    root.onclick=event=>{
      const button=event.target instanceof Element?event.target.closest('button'):null;
      if(!button || button.disabled || root.ariaBusy==='true') return;
      const data=button.dataset;
      if(data.destination) {
        dismiss();
        return go(data.destination);
      }
      if(data.event!==undefined) return draw(data.event);
      if(data.confirm) return draw(data.confirm,true);
      if(data.mute===undefined && !data.claim) return;
      root.ariaBusy='true';
      button.disabled=true;
      void enqueue(async()=>{
        if(session?.self!==user) return;
        if(data.mute!==undefined) {
          const result=await request<{muted:boolean}>('events/reminder',{muted:!board.muted});
          board.muted=result.muted;
        } else {
          const result=await request<{state:Snapshot;board:EventBoard;message:string}>('events',{id:data.claim,revision:board.revision});
          if(session?.self!==user) return;
          board=result.board;
          receive(result.state);
          toast(result.message);
        }
        if(root.isConnected) draw(page);
      }).catch(async err=>{
        failure(err);
        if(!root.isConnected) return;
        try { board=await request<EventBoard>('events'); }
        catch { if(root.isConnected) dismiss(); }
        if(root.isConnected) draw(board.events.some(e=>e.id===page)?page:'');
      });
    };
  }
  draw();
}
async function enterWorld(snapshot:Snapshot,id:number) {
  const invited=!!invitation;
  receive(snapshot);
  const r=snapshot.room;
  if(r?.phase==='loading')return; // The stage owns the new ticket.
  const {paths,jobs}=r?.phase==='battle'?stageResources(r):{paths:['town'],jobs:[]};
  await reveal('浮岛营地',view,paths,catalogRequest?[...jobs,catalogRequest]:jobs,id);
  if(!invited && !r && session?.self===snapshot.self) void openEvents(true).catch(failure);
}
function render() {
  renderScene();
  if(!session) return;
  const r=session.room;
  levelEffects.update(session,!!battle);
  petEffects.update(session.self,session.profile.pets,!!battle || !!r && r.phase!=='lobby');
  coach.update(session,battle);
  social??=new SocialView(socialHost,toast,refresh,(code,inviter)=>{
    void send({type:'join',code,password:'',duel:true,inviter}).catch(failure);
  });
  social.update(session,listings,picking?'other':!r?'town':r.phase==='lobby'?'room':r.phase==='battle' && !r.duel?'battle':'other');
}
function renderScene() {
  if (!session) return;
  const s = session,
    r = s.room;
  if (r && r.phase !== 'lobby') {
    picking = false;
    closeBag();
  }
  if (r?.arena && battle && r.phase !== 'battle' && finalToken !== r.token) {
    battle.update(r.arena, s.self, 0, '', r);
    finalToken = r.token;
    phaseTimer = window.setTimeout(() => {
      phaseTimer = 0;
      render();
    }, Math.max(r.playbackMs,battle.remainingPlaybackMs));
    return;
  }
  if (phaseTimer) return;
  if (r?.phase === 'battle' && r.arena) {
    if (!battle) {
      stopTown?.();
      stopTown = undefined;
      lastView = '';
      view.innerHTML = '';
      dismiss();
      battle = new BattleView(
        view,
        (input) => send({ type: 'play', token: session!.room!.token, input }),
        () => go('askleave'),
      );
    }
    battle.update(r.arena, s.self, r.remainingMs, r.chargingId, r);
    return;
  }
  const elapsed = performance.now()-receivedAt;
  const duelSettlement = r?.phase==='result' && r.duelSettlement;
  if (duelSettlement && r.arena) {
    const left = duelSettlement.introMs-elapsed;
    if (left>0) {
      const markup = duelVerdictMarkup(r,s.self,!battle);
      if (battle) {
        if (!view.querySelector('.duel-verdict')) {
          if (duelWon(r.arena,s.self)) gameAudio.victory();
          view.insertAdjacentHTML('beforeend',markup);
        }
      } else show(markup);
      phaseTimer=window.setTimeout(()=>{phaseTimer=0;render();},Math.ceil(left));
      return;
    }
    if (battle) {
      releaseParty();
      battle.destroy();
      battle=undefined;
      view.innerHTML='';
    }
    lastView='';
    renderDuelCards(view,r,s.self,Math.max(0,duelSettlement.pickMs-elapsed));
    return;
  }
  const intro = (r?.board?.introMs ?? 0)-elapsed;
  if (r?.phase==='result' && r.arena?.status==='won' && intro>0) {
    // A live battle gets the full animation after its final frame. On reconnect
    // resume the server's remaining interval without replaying the celebration.
    const live = battle && !view.querySelector('.triumph');
    if (live) {
      gameAudio.victory();
      view.insertAdjacentHTML('beforeend',result(r,r.owner===s.self));
      view.querySelector<HTMLElement>('.triumph')!.style.backgroundImage='none';
    } else if (!battle) show(result(r,r.owner===s.self));
    const hold=live ? Math.max(victoryMs,intro) : intro;
    phaseTimer = window.setTimeout(()=>{ phaseTimer=0; render(); },Math.ceil(hold));
    return;
  }
  if (battle) {
    releaseParty();
    battle.destroy();
    if (r?.phase==='result' && r.arena?.duel && duelWon(r.arena,s.self)) gameAudio.victory();
    battle = undefined;
    view.innerHTML = '';
    lastView = '';
  }
  if(r?.duel && (r.phase==='lobby' || r.phase==='result')) {
    show(r.phase==='lobby'?contestRoom(s):versus(s));
    const time=view.querySelector('time');
    if(time && !stopTown) {
      const started=performance.now()-r.duel.waitedMs;
      const tick=()=>{
        const seconds=Math.floor((performance.now()-started)/1000);
        time.textContent=[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
      };
      tick();
      const timer=window.setInterval(tick,1000);
      stopTown=()=>clearInterval(timer);
    }
  }
  else if (r?.phase === 'loading') loadStage(r);
  else if (r?.board) {
    lastView = '';
    renderCards(view, r, s.self, Math.max(0,r.remainingMs-elapsed));
  }
  else if (r?.phase === 'result') show(result(r, r.owner === s.self));
  else if (picking) show(atlas(s, selection));
  else if (r) show(team(s));
  else if(inContest) show(contestHall(s));
  else show(town(s));
}
function receive(next: Snapshot, board?:QuestBoard) {
  const before = session?.room;
  const joined = before?.code !== next.room?.code;
  if(next.room) inContest=!!next.room.duel && !next.room.duel.lesson;
  if(before?.duel && !next.room && before.phase==='loading' && performance.now()-receivedAt>=before.remainingMs) toast('加载超时，请重新匹配');
  if (before && before.phase === 'loading' && next.room?.phase !== 'battle'
      && next.room?.phase !== before.phase) releaseParty();
  if (joined || before?.phase !== next.room?.phase || session?.self !== next.self) {
    picking = false;
    dismiss();
    closeBag();
    if (phaseTimer) {
      clearTimeout(phaseTimer);
      phaseTimer = 0;
    }
  }
  const free=dialog.querySelector('[data-open-seats]');
  if (free && next.room?.duel) {
    const count=openDuelSeats(next.room);
    if (next.room.duel.searching || !count || next.room.owner!==next.self) dismiss();
    else free.textContent=String(count);
  }
  if (before?.owner === session?.self && next.room && next.room.owner !== next.self) picking = false;
  if (disconnected) {
    disconnected = false;
    toast('已重新连接营地');
  }
  receivedAt = performance.now();
  if(quests && (board || session?.questRevision!==next.questRevision ||
    session?.questClaimable!==next.questClaimable || lastKey!==next.profileKey)) void syncQuests(board);
  session = next;
  horns.receive(next.horns,next.serverTime??Date.now());
  // If the socket drops, the regular heartbeat can miss an entire bot
  // flight. Recheck just after its deadline and the server's 100 ms tick.
  clearTimeout(botTimer);
  const room=next.room;
  if(room?.phase==='battle' && room.duel && room.arena?.active.startsWith('bot:'))
    botTimer=window.setTimeout(refresh,room.playbackMs+room.remainingMs+150);
  if(next.overflow && overflowSeen!==next.overflow) {
    overflowSeen=next.overflow;
    window.setTimeout(()=>{
      if(session?.overflow!==next.overflow) return;
      social?.notify();
      toast('背包内容不足，请及时清理，物品放到附件中。');
    },150);
  }
  syncCatalog();
  hall?.update(next);
  if (lastKey !== next.profileKey) {
    lastKey = next.profileKey;
    inventory?.update(next.profile);
    market?.update(next.profile,listings);
    guide?.update(next.profile);
  }
  render();
  if (!unsubscribe) unsubscribe = client.subscribe(refresh);
  if (invitation) {
    const code = invitation;
    invitation = '';
    history.replaceState(null, '', location.pathname);
    if (!next.room) go('join:' + code);
  }
}
// Only the queue tail can overlap a release. Even a refresh closes this slot.
type ChargeSlot = { sent?: Snapshot };
let chargeSlot: ChargeSlot | undefined;
function enqueue<T>(task: () => Promise<T>, hold?: ChargeSlot): Promise<T> {
  chargeSlot = hold;
  const work = chain.then(task);
  chain = work.then(
    () => {},
    () => {},
  );
  return work;
}
let dirty = false;
function refresh() {
  if (!session) return;
  if (syncPending) { dirty = true; return; }
  syncPending = true;
  void enqueue(async () => {
    dirty = false;
    if (session) receive(await (disconnected ? client.resume() : client.state()));
  })
    .catch(failure)
    .finally(() => { syncPending = false; if (dirty) refresh(); });
}
function send(command: Command) {
  if (!session) return Promise.reject(Error('请先登录'));
  const check = prepareChargeCheck(session, command);
  const envelope = {
    version: CONTENT_VERSION,
    nonce: requestId(),
    room: session.room?.code ?? '',
    revision: session.room?.revision ?? 0,
    command,
  };
  const user = session.self;
  const hold: ChargeSlot | undefined = command.type === 'play' && command.input.type === 'charge' &&
    !command.input.plane ? {} : undefined;
  const early = check && chargeSlot?.sent === session
    ? earlyRelease(client, envelope, session, () => session) : undefined;
  return enqueue(async () => {
    if (session?.self !== user) throw Error('会话已经切换');
    try {
      if (hold && command.type === 'play' && session.room?.token === command.token &&
          session.room.code === envelope.room && !session.room.chargingId) hold.sent = session;
      const sentAt = check ? performance.now() : 0;
      const reply = early ? await early() : { next: await client.command(envelope), sentAt, receivedAt: undefined };
      if (!reply) return;
      const { next } = reply;
      const sample = check?.(next, reply.sentAt, reply.receivedAt);
      if (command.type==='edit' && command.action.type==='changeGender') {
        rememberedName='';
        register=false;
        reset(loginAccount);
        toast('性别已更换，请重新输入密码登录');
        return;
      }
      receive(next);
      if (sample) window.dispatchEvent(new CustomEvent('moss-charge-check', { detail: sample }));
    } catch (error) {
      if (error instanceof ServiceError && [0, 401].includes(error.status)) failure(error);
      else refresh();
      throw error;
    } finally {
      if (hold) hold.sent = undefined;
    }
  }, hold);
}
async function enter(form: HTMLFormElement, values: FormData) {
  const submit = form.querySelector<HTMLButtonElement>('.enter-btn')!;
  if (submit.disabled) return;
  const gender = values.get('gender');
  if (register && !isGender(gender)) return toast('请先选择角色性别');
  submit.disabled = true;
  const id=curtain.begin(register?'创建冒险家':'前往浮岛营地');
  try {
    const name=String(values.get('name')), password=String(values.get('password'));
    const remember=!register && values.has('remember');
    const saved=remember && !password && !!rememberedName && rememberedName===name;
    const snapshot = await client.enter(register ? 'register' : 'login',name,password,
      isGender(gender) ? gender : undefined,remember,saved,register?String(values.get('nickname')??''):undefined);
    loginAccount=name.trim().normalize('NFKC');
    rememberedName=remember?loginAccount:'';
    notice.hidden = true;
    await enterWorld(snapshot,id);
  } catch(error) {
    if (error instanceof ServiceError && error.status===401 && !values.get('password')) {
      rememberedName='';
      setupLogin(String(values.get('name')));
    }
    throw error;
  } finally {
    curtain.end(id);
    submit.disabled = false;
  }
}
const passwordField =
  '<input type="password" autocomplete="off" name="pass" maxlength="32" placeholder="房间密码（可留空）">';
const submit = (label: string) => `<button class="wood">${label}</button>`;
function selectDifficulty(dungeon:string,requested:Selection['difficulty']) {
  const modes=dungeonModes(getDungeon(dungeon));
  return requested && modes.includes(requested) ? requested : modes[0]!;
}
function pick(id?: string) {
  const s = session!,
    r = s.room;
  const next =
    id ??
    r?.dungeon ??
    dungeons.find((d) => !s.profile.cleared[d.id] && canEnter(s.profile, d.id))?.id ??
    selection.dungeon;
  selection = {
    dungeon: next, practice: false, stage: 1,
    difficulty: selectDifficulty(next,r?.difficulty),
  };
  picking = true;
  render();
}
const serverNow=()=>session?.serverTime===undefined?Date.now():session.serverTime+(performance.now()-receivedAt);
function growthShortcut(t:typeof studies[number],p:Snapshot['profile']) {
  let art='pack/'+t.art, label='Lv.'+p.pack.studies[t.id];
  if(t.id==='card') {
    art='market/cardPack-any';
    label=p.level<cardUnlock?cardUnlock+'级开放':(p.cards?.slots.filter(Boolean).length??0)+'/5';
  } else if(t.id==='train') {
    art='market/training-potion';
    label=p.level<trainingUnlock?trainingUnlock+'级开放':'余'+trainingStatus(p,'attack',serverNow()).available+'次';
  } else if(t.id==='jewel') {
    label=p.level<orbUnlock?orbUnlock+'级开放':(p.orbs?.slots.filter(Boolean).length??0)+'颗';
  }
  return `<button data-go="study:${t.id}">${pic(art)}${t.name} ${label}</button>`;
}
function openEquipment(target: EquipmentTarget, study: Study | '' = '', group?:'cardPack'|'smith'|'material') {
  closeBag();
  notice.hidden=true;
  panel.hidden = false;
  if(target==='shop') {
    const ticket=curtain.begin('正在布置商城');
    syncCatalog();
    market=new MarketView(panel,(lines,revision,hairStyle)=>send({type:'edit',profileKey:session!.profileKey,
      action:{type:'checkout',lines,revision,...(hairStyle ? {hairStyle} : {})}}),closeBag,toast,group);
    market.update(session!.profile,listings);
    void reveal('正在布置商城',panel,['market/shopkeeper','market/shop'],catalogRequest?[catalogRequest]:[],ticket);
    return;
  }
  inventory = new EquipmentDialog(
    panel,
    target,
    (action) => send({ type: 'edit', profileKey: session!.profileKey, action }),
    closeBag, openEquipment, study, group=>openEquipment('shop','',group),
    place=>{
      if(place==='quests') return openQuests();
      closeBag();
      if(!session?.room) pick();
    },serverNow,async code=>{
      const receipt=await request<{message:string}>('redeem',{code,vipOnly:true});
      refresh();
      return receipt.message;
    },
  );
  inventory.update(session!.profile);
  void reveal(typeof target !== 'string' && 'forge' in target ? '打开铁匠铺' : target==='vip'?'打开 VIP 特权':'整理冒险背包',panel);
}
async function invite(code: string) {
  const { urls } = await client.status();
  const bases = [...new Set([...urls, location.origin])];
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) bases.unshift(location.origin);
  popup(
    '邀请队友 · ' + code,
    `<p>队友连入同一局域网后，扫码或输入房间号。</p>
    <div class="invite-code"><canvas width="180" height="180"></canvas></div>
    <select aria-label="选择营地地址">${[...new Set(bases)].map((url) => `<option>${safe(url)}/?room=${code}</option>`).join('')}</select>
    ${button('copy', '复制邀请链接')}`,
  );
  const select = dialog.querySelector('select')!,
    canvas = dialog.querySelector('canvas')!;
  const update = () => void QRCode.toCanvas(canvas, select.value, { width: 178, margin: 1 });
  select.onchange = update;
  update();
}
function controls() {
  const s=session!;
  popup('道具整备',fieldKit(s.profile,s.room?.seats.find(m=>m.id===s.self)?.skills),'kit-popup');
}

function expeditionPayment(action:keyof typeof expeditionPrices,s:Snapshot) {
  const boss=action==='boss', route=boss?selection:s.room!;
  const d=getDungeon(route.dungeon,route.difficulty);
  const classicRetry=!boss && s.room?.arena?.legacyTwilight;
  const stage=boss||classicRetry?stageOrder(d,route.difficulty).at(-1)!:route.stage;
  const prices=expeditionPrices[action];
  const choices=(['pollen','diamonds'] as const).map(currency=>{
    const cost=prices[currency], balance=s.profile[currency];
    return `<label><input type="radio" name="currency" value="${currency}" required ${balance<cost?'disabled':''}>
      ${pic('market/'+currency)}<b>${cost} ${currency==='pollen'?'点券':'钻石'}</b>
      <small>${balance<cost?'余额不足':'持有'} ${balance}</small></label>`;
  });
  const passes=s.profile.vip?.bossPasses??0;
  if(boss && passes) choices.unshift(`<label class="vip-pass"><input type="radio" name="currency" value="vip" required>
    ${pic('market/smith-dragon')}<b>次数 ×1</b><small>持有 ${passes}</small></label>`);
  popup(boss?'直达 Boss 战':'复活重试',
    `<p>${d.name} · ${difficultyNames[route.difficulty??'easy']} · 第 ${stageNumber({dungeonId:d.id,stage,difficulty:route.difficulty})} 关「${roomStageName({...route,stage})}」</p>
     <p>${boss?(s.room?'将重置当前进度，':'')+'直达最终首领，不领取跳过的翻卡奖励。':classicRetry?'旧版首领已轮换，全队满血回房挑战本档最终首领。':'回到原房间，整备后全队满血重试本关。'}<br>房主为全队支付一次，请选择支付方式。</p>
     <div class="expedition-pay">${choices.join('')}</div>
     ${boss&&!s.room?passwordField:''}<button class="wood" disabled>确认支付并${boss?(s.room?'换图':'建房'):'复活'}</button>`,action);
  const form=dialog.querySelector('form')!;
  form.onchange=()=>{
    form.querySelector<HTMLButtonElement>('.wood')!.disabled=!form.querySelector('input:checked');
  };
}
async function choose(key: string) {
  // Bot IDs include a colon. Only the first separator belongs to the action.
  const [cmd,...parts] = key.split(':');
  const arg = parts.join(':');
  if (cmd === 'flip' && session?.room?.board) {
    const room=session.room, index=Number(arg);
    if (!room.duelSettlement) return send({type:'flip',token:room.token,index});
    const unlock=lockDuelPick(view,index);
    if (!unlock) return;
    try {
      await send({type:'flip',token:room.token,index});
    } finally {
      unlock();
      render();
    }
    return;
  }
  if (cmd === 'fullscreen') {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      if (!document.documentElement.requestFullscreen) return toast('此浏览器不支持全屏，请横过手机操作');
      await document.documentElement.requestFullscreen();
      const orientation = screen.orientation as ScreenOrientation & { lock?: (s: string) => Promise<void> };
      await orientation?.lock?.('landscape').catch(() => {});
    }
    return;
  }
  if (cmd === 'login' || cmd === 'register') {
    const old = view.querySelector<HTMLInputElement>('input[name="name"]')?.value;
    register = cmd === 'register';
    reset(old);
    return;
  }
  if (cmd === 'dismiss') return dismiss();
  if(cmd==='retry-stage'){
    dismiss();
    loadToken='';
    render();
    return;
  }
  const s = session;
  if (!s) return;
  const r = s.room;
  switch (cmd) {
    case 'wallet': {
      const points=arg==='pollen';
      return popup(points?'点券':'钻石',
        `<p>${points?'每天首次通关正式副本可获 '+dailyVouchers+' 点券。奖励发至邮箱，每天北京时间零点刷新。':
          '充值订单由管理员核对，钻石通过邮箱发放。当前未开放在线支付。'}</p>
        <div class="wallet-links">${button('wallet-mail','查看邮箱')}${button('wallet-shop','前往商城')}</div>`);
    }
    case 'wallet-shop': dismiss();return openEquipment('shop');
    case 'wallet-mail': dismiss();return social?.open('mail');
    case 'farm':
      if(r) return toast('退出队伍后可进入农场');
      closeBag();
      notice.hidden=true;
      panel.hidden=false;
      farm=new FarmView(panel,s.profile,closeBag,toast,refresh,failure,()=>social?.open('friends'));
      void reveal('前往宠物农场',panel,['farm/meadow','farm/field','farm/machine','farm/token','farm/barn','farm/sprout','farm/young','farm/soil-0',
        'farm/soil-1','farm/soil-2','farm/soil-3','farm/shop','farm/basket'],[farm.ready]);
      return;
    case 'hall':
      if(!social || r) return;
      closeBag();
      notice.hidden=true;
      panel.hidden=false;
      hall=new Hall(panel,s,social,closeBag,()=>openEquipment('bag'));
      void reveal('进入名人堂',panel,[],[hall.ready]);
      return;
    case 'collection': return openGuide();
    case 'quests':
      if (r?.phase!=='battle') openQuests();
      return;
    case 'mail': case 'friends': case 'chat': return social?.open(cmd);
    case 'forge': return openEquipment({forge:'enhance'});
    case 'bag':
    case 'pet':
    case 'vip':
    case 'shop':
      return openEquipment(cmd);
    case 'profile': return social?.openProfile();
    case 'settings':
      dismiss();
      settingsListeners = new AbortController();
      dialog.innerHTML = settingsMarkup(s);
      bindSettings(dialog.querySelector('.ms-box')!, true, settingsListeners.signal);
      dialog.hidden = false;
      return;
    case 'logout':
      await enqueue(() => client.logout());
      register = false;
      return reset();
    case 'events':
      if(!parts.length) return openEvents();
      dialog.innerHTML=festival(arg==='1');
      dialog.hidden=false;
      return;
    case 'duel-atlas':
      if(!r) openDuelAtlas(dialog);
      else if(r.duel && r.phase==='lobby' && r.owner===s.self && !r.duel.searching) {
        const first=r.duel.size===4?duelPool(8)[0]!.id:'';
        openDuelAtlas(dialog,r.duel.chosenMap??first);
      }
      return;
    case 'pvp':
      if (r) return dismiss();
      if(s.pvpUntil && s.pvpUntil>Date.now()) return toast('竞技场限制至 '+new Date(s.pvpUntil).toLocaleString('zh-CN'));
      dismiss();
      inContest=true;
      break;
    case 'contest-back':
      inContest=false;
      break;
    case 'contest-profile':
      if(arg===s.self) social?.openProfile();
      else social?.inspect(arg);
      return;
    case 'contest-join': return send({type:'join',duel:true,code:arg,password:''});
    case 'duel-quick': return send({type:'duelQuick'});
    case 'duel-mode': return send({type:'duelMode',size:Number(arg) as 0|1|2|4});
    case 'duel-seat': return send({type:'duelSeat',slot:Number(arg)});
    case 'duel-map':
      await send({type:'duelMap',mapId:arg});
      return dismiss();
    case 'duel-join':
      return popup('加入竞技房间',
        `<input name="code" inputmode="numeric" autocomplete="off" required pattern="[0-9]{5}" maxlength="5" placeholder="五位竞技房间号">${submit('加入队伍')}`,'duel-join');
    case 'duel-kick':
      return popup('移出队友',`<p>确认将 ${safe(r?.seats.find(m=>m.id===arg)?.name??'队友')} 移出房间？</p>`+
        button('dismiss','取消','cream')+button('kick:'+safe(arg),'确认移出','red'));
    case 'duel-cancel': return send({type:'duelCancel'});
    case 'duel-create': return send({type:'duelCreate'});
    case 'duel-invite':
    case 'duel-bot': {
      if (!r) await send({type:'duelCreate'});
      const room=session?.room;
      if (!room?.duel || room.phase!=='lobby' || room.duel.searching) return;
      if (cmd==='duel-bot') return send(arg==='on'?{type:'duelBot',enabled:true}:{type:'duelBot',enabled:false,id:arg});
      const count=openDuelSeats(room);
      if (!count) return toast('没有空闲席位');
      popup('邀请好友',invitationPanel(room.code,count));
      const list=dialog.querySelector<HTMLElement>('.vs-friends')!;
      try { await inviteFriends(list,room,toast); }
      catch(err) { list.textContent=errorText(err); }
      return;
    }
    case 'match': return send({type:'match'});
    case 'adventure':
      return pick();
    case 'back':
      picking = false;
      break;
    case 'select':
      selection.dungeon = arg;
      selection.difficulty = selectDifficulty(arg,selection.difficulty);
      selection.stage = 1;
      break;
    case 'stage':
      selection.stage = stageOrder(getDungeon(selection.dungeon),selection.difficulty).find(n=>String(n)===arg)??1;
      break;
    case 'difficulty':
      if (arg === 'easy' || arg === 'normal' || arg === 'hard') {
        selection.difficulty = selectDifficulty(selection.dungeon,arg);
        if(!stageOrder(getDungeon(selection.dungeon),selection.difficulty).includes(selection.stage)) selection.stage=1;
      }
      break;
    case 'revive':
      if (r?.owner===s.self && r.arena?.status==='lost') expeditionPayment('revive',s);
      return;
    case 'create':
    case 'boss': {
      const d = getDungeon(selection.dungeon,selection.difficulty);
      const min=requiredLevel(d,selection.difficulty);
      if(s.profile.level<min) return toast('达到 '+min+' 级开启');
      if(!canEnter(s.profile,d.id,selection.difficulty)) return toast('请先通过前置副本或上一难度');
      if(cmd==='boss'){
        if(r && r.dungeon===d.id && r.difficulty===selection.difficulty && r.stage===stageOrder(d,selection.difficulty).at(-1))
          return toast('当前已在首领关');
        return expeditionPayment('boss',s);
      }
      return popup('创建房间',
        `<p>${d.name} · ${difficultyNames[selection.difficulty ?? 'easy']} · 从第一关出发</p>
        <p>可直接开始，也可邀请好友，最多四人。</p>${passwordField}${submit('创建房间')}`,'create');
    }
    case 'quick': {
      const room = s.rooms.find(
        (x) =>
          x.dungeon === selection.dungeon &&
          x.difficulty === selection.difficulty &&
          !x.locked &&
          x.count < 4 &&
          s.profile.level>=requiredLevel(getDungeon(x.dungeon),x.difficulty) && canEnter(s.profile, x.dungeon, x.difficulty),
      );
      if (!room) return toast('暂无可加入的公开队伍');
      return send({ type: 'join', code: room.code, password: '' });
    }
    case 'join':
      return popup(
        '加入房间',
        `<input name="code" inputmode="numeric" autocomplete="off" required maxlength="5" placeholder="五位房间号" value="${safe(arg)}">${passwordField}${submit('加入队伍')}`,
        'join',
      );
    case 'password':
      return popup('房间密码', `<p>留空保存可解除密码</p>${passwordField}${submit('保存')}`, 'password');
    case 'map':
      if (r && r.stage>1) {
        return popup('重新选择副本', `<p>换图将放弃当前第 ${roomStage(r)} 关进度，从「${getDungeon(selection.dungeon).name}」第一关重新开始。</p>${submit('确认换图')}`,'map');
      }
      await send({ type: 'map', ...selection, stage: 1 });
      picking = false;
      break;
    case 'ready':
      return send({ type: 'ready', ready: !r!.seats.find((m) => m.id === s.self)!.ready });
    case 'start':
    case 'return':
    case 'leave':
      return send({ type: cmd });
    case 'room-tools':
      return popup('远征功能',`<div class="room-tools">
        ${studies.map(t=>growthShortcut(t,s.profile)).join('')}
        <button data-go="tasks">${pic('ui/star')}副本任务</button>
        <button data-go="invite">${pic('dock/team')}邀请好友</button>
        <button data-go="skills">${tile('fly')}战斗道具</button>
        <button data-go="signals">${pic('ui/bell')}队伍消息</button></div>`);
    case 'study': {
      const study = studies.find(t=>t.id===arg);
      dismiss();
      if (study) openEquipment('bag',study.id);
      return;
    }
    case 'tasks':
      return popup('副本任务 · ' + difficultyNames[r!.difficulty ?? 'easy'],
        `<div class="room-tasks">${dungeons.filter(d=>dungeonModes(d).includes(r!.difficulty??'easy')).map(d=>{
          const record = clearRecord(s.profile,d.id,r!.difficulty);
          const open = canEnter(s.profile,d.id,r!.difficulty);
          const label = record ? record.stars+' 星 · '+record.bestRounds+' 回合' : open ? '待挑战' : '待解锁';
          return `<button data-go="task:${d.id}" ${r!.owner===s.self?'':'disabled'}>${d.name}<b>${label}</b></button>`;
        }).join('')}</div>`);
    case 'task':
      dismiss();
      if (r?.owner===s.self) return pick(arg);
      return;
    case 'guide': {
      const d = getDungeon(r!.dungeon,r!.difficulty);
      if(d.id==='first-seed') {
        popup(d.name+' · '+difficultyNames[r!.difficulty??'easy'],
          routeGuide(r!)+'<div class="prize-preview" data-drops="first-seed">正在读取首领掉落…</div>', 'seed-guide');
        return showDropsIn(dialog);
      }
      return popup(d.name + ' · 攻略', stageOrder(d).map(n=>
        `<p>第 ${n} 关 · ${d.stages[n-1]}<br>${goal(d,n)}</p>`).join('') +
        `<p>通关获得金币与经验，每关翻卡后返回房间整备</p>${button('dismiss','知道了')}`);
    }
    case 'receipt': {
      const last = r!.result!;
      return popup('上局战果',`<p>${last.won?'胜利':'挑战失败'} · ${last.stars} 星 · ${last.rounds} 回合</p><p>${safe(last.reward)}</p>${button('dismiss','关闭')}`);
    }
    case 'signals':
      return popup('队伍消息', signals.map((text,index)=>button('signal:'+index,text,'cream')).join(' '));
    case 'signal':
      dismiss();
      return social?.sendSignal(signals[Number(arg)]);
    case 'skills':
      return controls();
    case 'manage': {
      const member=r!.seats.find(m=>m.id===arg)!;
      return popup(
        '队员管理',
        `<p>${playerLabel(member.name,member.vipLevel)}</p>${button('transfer:' + arg, '移交房主', 'teal')}${button('kick:' + arg, '移出房间', 'red')}`,
      );
    }
    case 'kick':
    case 'transfer':
      await send({ type: cmd, id: arg });
      return dismiss();
    case 'askleave':
      if(r?.duel) return popup('离开竞技场',
        `<p>${r.phase==='battle'?'离开将视为认输，确认退出本场对战？':r.duel.searching?'离开将取消匹配并退出队伍。':'确认离开竞技房间？'}</p>${button('dismiss','继续游戏','teal')}${button('leave','确认离开','red')}`);
      return popup(
        '离开房间',
        `<p>${r!.phase === 'lobby' ? '确认离开当前队伍？' : '中途退出将放弃本局奖励。'}</p>${button('dismiss', '继续游戏', 'teal')}${button('leave', '确认离开', 'red')}`,
      );
    case 'invite':
      return invite(r!.code);
    case 'copy': {
      const url = dialog.querySelector('select')!.value;
      try {
        await navigator.clipboard.writeText(url);
        toast('邀请链接已复制');
      } catch {
        const field = document.createElement('input');
        field.value = url;
        field.readOnly = true;
        dialog.querySelector('select')!.after(field);
        field.select();
        if (document.execCommand('copy')) {
          field.remove();
          toast('已复制邀请链接');
        } else toast('请长按选中的邀请链接复制');
      }
      return;
    }
  }
  render();
}
const go = (key: string) => {
  void choose(key).catch(failure);
};
host.addEventListener('click', (e) => {
  if (e.target === dialog) dismiss();
  const key = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-go]')?.dataset.go : undefined;
  if (key) go(key);
});
host.addEventListener('submit', (e) => {
  if (!(e.target instanceof HTMLFormElement)) return;
  e.preventDefault();
  const target = e.target,
    values = new FormData(target);
  if(target.id==='redeem') {
    void redeem(target,refresh);
    return;
  }
  if (target.id === 'account') {
    void enter(target, values).catch((e) => toast(errorText(e)));
    return;
  }
  const password = String(values.get('pass') ?? '');
  let command: Command;
  switch (target.id) {
    case 'duel-join':
      command = { type:'join',code:String(values.get('code')),password:'',duel:true };
      break;
    case 'join':
      command = { type: 'join', code: String(values.get('code')), password };
      break;
    case 'create':
      command = { type: 'create', solo: false, ...selection, stage:1, password };
      break;
    case 'map':
      command = { type:'map', ...selection, stage:1 };
      break;
    case 'revive':
    case 'boss': {
      const currency = values.get('currency');
      if (currency!=='pollen' && currency!=='diamonds' && !(currency==='vip' && target.id==='boss')) return;
      const r = session?.room;
      if (target.id==='revive') {
        if(!r || currency==='vip') return;
        command = { type:'revive', currency, token:r.token };
      } else {
        command = r ? { type:'map', ...selection, stage:1, boss:currency }
                    : { type:'create', ...selection, stage:1, solo:false, password, boss:currency };
      }
      break;
    }
    case 'password':
      command = { type: 'password', password };
      break;
    default:
      return;
  }
  if(target.getAttribute('aria-busy')==='true') return;
  target.setAttribute('aria-busy','true');
  void send(command).then(()=>{
    if(command.type==='map') { picking=false; render(); }
    if(target.isConnected) dismiss();
  }).catch(failure).finally(()=>target.removeAttribute('aria-busy'));
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || inventory || farm || quests || guide || battle) return;
  if (!dialog.hidden) dismiss();
  else if (hall) closeBag();
  else if (picking) go('back');
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refresh();
});
client
  .status()
  .then(async (status) => {
    rememberedName=status.remembered??'';
    loginAccount=rememberedName;
    if (status.authenticated) await enterWorld(await client.resume(),initialLoad);
    else reset();
  })
  .catch((e) => {
    reset();
    if (e.status !== 401) failure(e);
  });
