import { canal, seedObject } from './seed-field';
import { battleName, vipMark } from './vip-effects';
import { companion, giftReason, type Gift } from '../assets/scripts/online/duel-souls';
import { activeGifts, appendGiftBadges, soulPanel, SoulArt, syncSoul } from './duel-souls';
import { cartX } from '../assets/scripts/online/mushroom';
import { drawPetCast, drawPetShell, drawPetStrike, type PetStrike } from './pet-cast';
import { petButtons, syncPetButtons } from './pet-battle';
import { rememberSelection, restoreSelection } from './duel-items';
import { petAttackState } from '../assets/scripts/online/pet-attack';
import { petShell, petSkillCost } from '../assets/scripts/online/pets';
import { petArt, petPosition } from './pet-art';
import { sameTeam, duelWon } from '../assets/scripts/online/duel';
import { throwFrame } from './throw-motion';
import { arrivalMs, flightProgress, windupMs, type TimedFlight } from '../assets/scripts/online/flight-clock';
import { drawFlightGuide, drawPaperPlane } from './flight-guide';
import { DuelRenderer, highlandLift } from './duel-render';
import { getDuelMap } from '../assets/scripts/online/duel-maps';
import { DialogueHistory, npcReaction, npcWarning, placeBubble, type NpcCue, type ScreenRect } from './battle-dialogue';
import { offhands, offhandHeal } from '../assets/scripts/online/progression-data';
import { drawBlessing, drawHealNumber, healDuration, healGreen } from './healing';
import { criticalDuration, criticalMargin, criticalRed, drawCriticalNumber } from './crit-fx';
import { canvasImage } from './scene-load';
import { dangerZone, bossFrames } from './boss-fx';
import { inDanger } from '../assets/scripts/online/arena-enemies';
import { paintUltimate } from './ultimate';
import { gameAudio } from './game-audio';
import { levelBadge } from './level';
import { stride, strideMs, WalkBuffer } from './walk';
import { BattleHud, hudMarkup, hpFraction, tacticButtonState } from './battle-hud';
import { tacticInfo, type TacticId } from '../assets/scripts/online/tactics';
import { powerTableMarkup, referenceRange, refreshPowerTable } from './battle-reference';
import { BattleMap, viewportX, followX, nearHome, atProgress } from './battle-map';
import { rendered } from './metrics';
import { changes, FrameGate, prefs, qualityScale, effectScale } from './preferences';
import { settingsMarkup, bindSettings } from './settings';
import { targetable, wallTop, walls, screenWidth } from '../assets/scripts/online/arena-aim';
import { duelRules, addComboCard, availableWalk, comboPicks, comboPrices, comboTotal, type ComboCard } from '../assets/scripts/online/combat';
import { twilightSeal } from './twilight-fx';
import { bossStage, encounterArt, routeDifficulty, dungeonFor, isMeadow, sceneKey, chargeCycleMs, comboAngles, centerAngleRange, comboCost, finisher, shotPattern, aim, angleRange, chargePower, dungeons, ground, trajectory } from '../assets/scripts/online/arena';
import type { Aim, Arena, ArenaAction, BattleEvent, Combo, Direction, Flight, Player, Point, Shot, Target } from '../assets/scripts/online/arena';

import { dialAngle, drawAimFan, drawDial } from './aim-guide';
import { tile } from './skill-art';
import { BattleArt, type ArtCue } from './battle-art';
import { artKey, impactMs, projectileStyle } from './projectile';
import { drawAvatar } from './avatar';
import { BattlePlayer, playerLayout } from './battle-player';
import { presetLook } from '../assets/scripts/online/look';
import type { Terrain } from '../assets/scripts/online/duel-shapes';
import type { Room, Input, LiveVolley, VolleyFall } from '../assets/scripts/online/protocol';

type Command = Input;
type Help = Extract<ArenaAction, { type: 'assist' }>['skill'];
type Move = Extract<ArenaAction, { type: 'skill' }>['skill'] | 'basic' | 'ultimate';
type Replay = { shot: Shot; player: Player; track: Point[]; start: number; impact: number; end: number; launched: number; sounded: number };
type TimedEvent = { action: BattleEvent; start: number; end: number; at: number; shown: boolean };
type TerrainTrack = { terrain:Terrain; cuts:number[]; falls:VolleyFall[] };
type Presentation = { end:number; actions:TimedEvent[]; cuts:number[]; falls?:VolleyFall[]; catchupScale?:number };
type BubbleSize = { width: number; height: number };
type Bubble = {
  id: string; text: string; until: number; warning: boolean;
  normal?: BubbleSize; compact?: BubbleSize; nextWarning?: NpcCue;
};
const clearCombo = (): Combo => ({ extra: 0, fork: false, boost: 0 });
const cards = [
  ['plus1', '1', '追加 +1', comboPrices.extra[1]!], ['plus2', '2', '追加 +2', comboPrices.extra[2]!],
  ['fork', '3', '三叉', comboPrices.fork], ['boost', '4', '自动增伤', 0],
] as const;
type FieldGesture = {
  role: 'field'; id: number; x: number; y: number; camera: number; canAim: boolean; drag?: 'pan' | 'aim';
};
type Gesture = FieldGesture | { role:'dial'; id:number }
  | { role:'charge'; id:number | 'space' | 'pet'; pet?:boolean; started:number; frozen:number; dial?:number };
type Crawl = { fromY?:number; toY?:number; duration: number; id: string; from: number; to: number; start: number };
const crawlProgress = (move: Crawl, now: number) => clamp((now - move.start) / move.duration);
const crawlX = (move: Crawl, t: number) => move.from + t * (move.to - move.from);
const crawlY = (move:Crawl,t:number) => (move.fromY??ground)*(1-t)+(move.toY??ground)*t;
type FloatText = Point & {
  start: number; text: string; color: string; id: string; amount: number; heal:boolean; critical:boolean;
  angel?: {x:number;y:number;side:-1|1};
};
const floatDuration = (f:FloatText) => f.heal ? healDuration : f.critical ? criticalDuration : 850;
const floatMargin = (f:FloatText) => f.critical ? criticalMargin(f.text) : Math.min(85,14*f.text.length+6);

const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));

// Reserve space only on arrival. Anchoring each alternative to the first
// occupied spot keeps the numbers apart even when several hits reach the HUD.
function spaceCriticalHits(label:FloatText, floats:FloatText[], camera:number, width:number) {
  const active=floats.filter(f=>label.start-f.start<floatDuration(f)*.8);
  if(!label.critical && !active.some(f=>f.critical && Math.abs(f.x-label.x)<260)) return;
  const margin=floatMargin(label);
  const collision=(x:number,y:number)=>active.find(f=>{
    const large=label.critical || f.critical;
    return Math.abs(f.x-x)<margin+floatMargin(f)+(large?32:0) && Math.abs(f.y-y)<(large?108:45);
  });
  const anchor=collision(label.x,label.y);
  if(!anchor) return;
  const side=anchor.x-camera<screenWidth/2 ? 1 : -1;
  const step=side*(margin+Math.max(...active.map(floatMargin))+42);
  const visible=anchor.x>=camera && anchor.x<=camera+screenWidth;
  const left=visible ? camera : 0, right=visible ? camera+screenWidth : width;
  for(const [col,row] of [[0,-1],[1,0],[-1,0],[1,-1],[-1,-1],[1,1],[-1,1],[0,1],[0,-2],[0,2]] as const) {
    const x=clamp(anchor.x+step*col,left+margin,right-margin),y=clamp(anchor.y+row*120,185,466);
    if(!collision(x,y)) { label.x=x; label.y=y; return; }
  }
}

const src = (name: string) => '/game-art/' + name + '.webp';
const skills: Record<Move, string> = {
  basic:'普通投射', offhand:'副手', ultimate:'必杀',
};
const aids: Record<Help, string> = { guide: '引路', shield: '微光护佑', heal: '暖芽' };
const aidCosts = { guide: 1, shield: 1, heal: 2 };
function background(a: Arena, region: number) {
  const deck = dungeonFor(dungeons[region]!.id,routeDifficulty(a)).deck[a.stage - 1]!;
  return { y: Math.min(0, ground - deck), height: Math.max(720, Math.round(720 * ground / deck)) };
}

const radians = Math.PI / 180;
const chargeKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
const equipmentKeys = ['Z', 'X', 'C', 'V'] as const;
const keys = [...chargeKeys, 'KeyF', 'Space', 'KeyP', 'Escape', 'Enter', 'KeyT', 'KeyQ', 'KeyE', 'KeyB', 'Backspace',
  ...cards.map(([,key])=>'Digit'+key), ...equipmentKeys.map(key=>'Key'+key)];

// The DOM owns the stable control targets; polling must never replace a held button.
const markup = `
  <div class="mb-track"></div>
  <canvas hidden class="mb-cinematic" width="1280" height="720" aria-label="必杀演出"></canvas>
  <canvas class="mb-scene" width="1280" height="720" aria-label="战场，左右拖动查看全图，点击敌人或机关瞄准"></canvas>
  <div class="mb-map"><b class="mb-title"></b><div><canvas width="412" height="120" aria-label="拖动查看全图"></canvas><i></i></div></div>
  <button class="mb-offscreen" hidden></button>
  <button class="mb-gear" aria-label="战斗菜单" title="战斗菜单 (Esc)"></button>
  ${hudMarkup}
  ${powerTableMarkup}
  <div class="mb-used" aria-label="本次技能"></div>
  <div class="mb-note" role="status"></div>
  <div class="mb-bubble" hidden></div>
  <div class="mb-live">
    <div class="mb-cards">
      ${cards.map(([key, hotkey, caption, cost]) => `<button data-combo="${key}" aria-label="${caption}" aria-keyshortcuts="${hotkey}">
        <b>${tile(key)}</b><em>${hotkey}</em><small>${cost || ''}</small></button>`).join('')}
    </div>
    <button class="mb-item" hidden><img alt=""><span></span></button>
    <div class="mb-slots" role="group" aria-label="战斗道具"></div>
    <div class="mb-moves">
      <button data-step="-1" title="向左移动 (Q)" aria-label="向左移动">◀</button>
      <button data-step="1" title="向右移动 (E)" aria-label="向右移动">▶</button>
    </div>
    <button class="mb-dial" title="拖动或按 ↑ ↓ 调角；连发中调整尚未出手的下一发" aria-label="角度盘">
      <canvas width="190" height="145"></canvas><b></b>
    </button>
    <div class="mb-actions"></div>
    ${petButtons}
    <div class="mb-ruler">
      <div class="mb-scale" aria-hidden="true">
        ${Array.from({ length: 101 }, (_, i) => `<i style="left:${i}%">${i % 10 ? '' : i}</i>`).join('')}
      </div>
      <div class="mb-power"><i></i><s></s><b></b><em></em></div>
    </div>
    <div class="mb-vitals">${['生命', '体力', '宠物能量'].map((name, index) => `<div class="mb-value mb-v${index}"><span>${name}</span><div><i></i><b></b></div></div>`).join('')}</div>
    <button class="mb-ultimate" title="必杀 · 消耗全部怒气 (B)" aria-keyshortcuts="B"><span>必杀</span><b></b></button>
    <button class="mb-shoot" aria-label="按住蓄力" title="按住蓄力，松开发射 (空格)"><b></b><span></span></button>
  </div>
  ${soulPanel}
  <div class="mb-spirit" hidden>
    <div class="mb-energy">精灵助战<b></b><small></small></div>
    ${(['guide', 'shield', 'heal'] as const).map((key, i) => `<button data-aid="${key}"><img src="${src('skill/' + ['05', '04', '03'][i])}" alt="">${aids[key]} · ${aidCosts[key]}</button>`).join('')}
    <div class="mb-helper"><button class="mb-lock"></button><button class="mb-give"></button></div>
  </div>
  <div class="mb-overlay" hidden>
    ${settingsMarkup()}
  </div>`;

// Equipment previews and snapshots from before combat-12 supplied a single
// duration. For new shots, each branch carries its own precise flight clock.
function fallbackMs(r:Replay) {
  return r.impact-r.start-r.shot.bullets.at(-1)!.delay;
}

function flightPoint(b:TimedFlight,age:number,fallback:number) {
  const u=flightProgress(b,age,fallback)*(b.path.length-1);
  const i=Math.floor(u),a=b.path[i]!,z=b.path[i+1]??a;
  return {x:a.x+(z.x-a.x)*(u-i),y:a.y+(z.y-a.y)*(u-i)};
}

function livePoints(r:Replay,now:number) {
  const points:Point[]=[];
  for(const b of r.shot.bullets) {
    const age=now-r.start-b.delay;
    if(age<0 || age>=(b.flightMs??fallbackMs(r)) || b.path.length<2) continue;
    points.push(flightPoint(b,age,fallbackMs(r)));
  }
  return points;
}

function currentWave(r:Replay,now:number,followImpact=false){
  const bullets=r.shot.bullets;
  let index=0, lastImpact=0;
  const age=now-r.start;
  for(let i=1;i<bullets.length;i++){
    if(bullets[i]!.delay>age) break;
    if(followImpact) lastImpact=Math.max(lastImpact,arrivalMs(bullets[i-1]!,fallbackMs(r)));
    if(bullets[i]!.delay===bullets[index]!.delay) continue;
    // Do not pull the camera back to the hand while a previous wave lands.
    if(followImpact && age<lastImpact+100) break;
    index=i;
  }
  const first=bullets[index]!;
  let focus=first;
  const elapsed=now-r.start-first.delay;
  // Keep the main target through impact, then follow any surviving branch.
  const rank=(b:typeof first)=>(elapsed<(b.flightMs??fallbackMs(r))+120?4:0)+(b.damage?2:b.offMap?0:1);
  for(let i=index+1;i<bullets.length && bullets[i]!.delay===first.delay;i++){
    const b=bullets[i]!;
    if(rank(b)>rank(focus)) focus=b;
  }
  return {index,focus,elapsed};
}

export class BattleView {
  private readonly root = document.createElement('section');
  private readonly listeners = new AbortController();
  private readonly images = new Map<string, HTMLImageElement>();
  private readonly ctx: CanvasRenderingContext2D;
  private readonly hud: BattleHud;
  private readonly cinematic: HTMLCanvasElement;
  private readonly board: HTMLCanvasElement;
  private readonly fire: HTMLButtonElement;
  private readonly artboard: BattleArt;
  private readonly portraits = new Map<string, HTMLButtonElement>();
  private readonly playerArt = new BattlePlayer(name => this.image(name));
  private arena!: Arena;
  private latest!: Arena;
  private room?: Room;
  private selfId = '';
  private playback?: Presentation;
  private waitingUntil = 0;
  private combo = clearCombo();
  private clearButton?: HTMLButtonElement;
  private bubble?: Bubble;
  private speech = new DialogueHistory();
  private speaker?: Point;
  private cartZone?: ScreenRect;
  private map: BattleMap;
  private landscape = new DuelRenderer();
  private camera = 0;
  private lift = 0;
  private cameraAt = 0;
  private manual?: number;
  private souls?:SoulArt;
  private pendingSoulMove?:Extract<Input,{type:'soulMove'}>;
  private locator = '';
  private hold?: {owner: string | number; dx:number; next:number};
  private predictedWalk?: WalkBuffer;
  private scenePath = '';
  private petStrikes:PetStrike[]=[];
  private petCasts?: Map<string, { start:number; species:string }>;
  private effects = new Map<string, { start: number; end: number; cue: ArtCue }>();

  private flying=false;
  private chargeStart = 0;
  private self!: Player;
  private active!: Player;
  private region = 0;
  private art = '';
  private mode: Move = 'basic';
  private aid: Help = 'guide';
  private target = '';
  private watch = '';
  private aim: Aim = { angle: 48, power: 50, direction: -1 };
  private nextDuelAngle?: number;
  private liveVolley?: { player:string; turn:number; start:number; introMs:number; track?:TerrainTrack };
  private volleyDraft?: number;
  private volleyAimDirty=false;
  private volleyAimSending=false;
  private releasingVolley=false;
  private predicted: Flight[] = [];
  private prediction = '';
  private auto = false;
  private assistAim = true;
  private gesture?: Gesture;
  private deadline = 0;
  private soundedSeconds = new Set<number>();
  private charging = '';
  private locked = false;
  private menu = false;
  private readonly gate = new FrameGate();
  private turnAlert = 0;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private frame = 0;
  private replay?: Replay;
  private move?: Crawl;
  private floats: FloatText[] = [];
  private noteUntil = 0;
  private previewPower = -1;
  private currentPower = 0;
  private disposed = false;

  constructor(host: HTMLElement, private readonly send: (action: Command) => Promise<void>, private readonly leave: () => void) {
    this.root.className = 'mb';
    this.root.innerHTML = markup;
    this.hud = new BattleHud(this.root,this.listeners.signal);
    host.append(this.root);
    this.cinematic = this.el<HTMLCanvasElement>('.mb-cinematic');
    this.board = this.el<HTMLCanvasElement>('.mb-scene');
    this.ctx = this.board.getContext('2d')!;
    this.artboard = new BattleArt(this.ctx, name => this.image(name));
    this.fire = this.el<HTMLButtonElement>('.mb-shoot');
    this.map = new BattleMap(this.root, this.pan.bind(this), this.listeners.signal);
    this.bind();
    this.frame = requestAnimationFrame(this.paint);
  }

  private pan(x: number | null, released = false) {
    if (!this.arena) return;
    // Keep a manual view between shots until cancelled or the next local turn.
    const home = followX(this.arena, this.active.x);
    this.manual = x == null || (released && !this.arena.duel && nearHome(this.arena.width,x,home)) ? undefined : x;
    this.watch = x == null && this.self.hp > 0 && this.self !== this.active ? this.self.id : '';
  }

  private el<T extends HTMLElement = HTMLElement>(selector: string) {
    return this.root.querySelector<T>(selector)!;
  }

  private write(selector: string, value: string) {
    const el = this.el(selector);
    if (el.textContent !== value) el.textContent = value;
  }

  private image(name: string) {
    let item = this.images.get(name);
    if (!item) {
      item = canvasImage(name);
      this.images.set(name, item);
    }
    return item;
  }

  private get mine() {
    return !this.room?.volley && !this.playback && !this.waitingUntil && this.deadline > performance.now() && this.arena?.status === 'playing' && this.self.hp > 0 && this.arena.active === this.self.id;
  }

  private get ready() {
    return this.mine && !this.locked && !this.menu && !this.hud.inspecting && !this.gesture;
  }

  private get canPreAim() {
    return !!this.arena.duel && this.arena.status === 'playing' && this.self.hp > 0 &&
      (!this.mine || this.locked) && !this.menu && !this.hud.inspecting && !this.hud.menuOpen;
  }

  private get canAimVolley() {
    const volley=this.room?.volley;
    const owning=volley ? volley.player===this.selfId : this.releasingVolley && this.mine;
    return owning && this.self.hp>0 && !this.menu && !this.hud.inspecting && !this.hud.menuOpen;
  }

  private get canAimDial() {
    return this.canAimVolley || this.canPreAim;
  }

  /** Read-only HUD state. The guide never charges, aims or fires on behalf of the player. */
  get coaching() {
    return {
      ready:this.ready, mine:this.mine, holding:this.gesture?.role==='charge',
      flying:this.flying, mode:this.mode, combo:this.combo, fork:this.pattern.fork,
      angle:this.centerAngle, direction:this.aim.direction,
      assist:this.auto ? {target:this.target,aim:this.aim} : undefined,
    };
  }

  private get instant() {
    return this.mode === 'offhand';
  }

  private get power() {
    return this.gesture?.role === 'charge' ? chargePower(performance.now() - this.gesture.started) : this.currentPower;
  }

  get remainingPlaybackMs() {
    return Math.max(0,Math.ceil(this.waitingUntil-performance.now()));
  }

  // The wire snapshot is authoritative. Keep the displayed copy separate while
  // individual effects are applied, so a heal and a hit never collapse to a net delta.
  update(arena: Arena, selfId: string, remainingMs: number, chargingId: string, room?: Room) {
    if (this.disposed || !arena.players.some(p => p.id === selfId)) return;
    const now = performance.now(), previous = this.latest;
    const first = !previous || previous.dungeonId !== arena.dungeonId || previous.stage !== arena.stage ||
      routeDifficulty(previous)!==routeDifficulty(arena) ||
      (!!room && room.match !== this.room?.match);
    if (!first && previous.seq > arena.seq) return;
    const fresh = !first && arena.seq > previous.seq;
    const events = fresh ? arena.events.filter(e => e.seq > previous.seq) : [];
    const span = events.reduce((ms, e) => ms + e.duration, 0);
    const left = room?.playbackMs ?? span;
    this.selfId = selfId;
    this.room = room;
    this.latest = arena;
    // A grant or expiry can arrive without a new turn. Keep the portrait and its HP bar in place.
    if (!first) for (const player of arena.players) {
      if (previous.players.find(p=>p.id===player.id)?.vipLevel===player.vipLevel) continue;
      const button=this.portraits.get(player.id);
      if(!button) continue;
      button.querySelector('.vip-mark')?.remove();
      if(player.vipLevel) button.insertAdjacentHTML('beforeend',vipMark(player.vipLevel));
    }
    const actionableMs=chargingId ? chargeCycleMs-(room?.chargeMs ?? 0) : remainingMs;
    this.deadline = actionableMs > 0 ? now + actionableMs + left : 0;
    if (this.charging !== chargingId) this.chargeStart = now - (room?.chargeMs ?? 0);
    this.charging = chargingId;
    this.waitingUntil = left > 0 ? now + left : 0;
    // Background tabs can suspend requestAnimationFrame during playback. Use a
    // turn-scoped timer for the optional notification, never a polling alert.
    if (first || previous.turn !== arena.turn || previous.status !== arena.status) {
      clearTimeout(this.turnAlert);
      if (arena.status === 'playing' && arena.active === selfId && prefs.notifications) {
        this.turnAlert = window.setTimeout(() => {
          if (prefs.notifications && document.hidden && this.latest.turn === arena.turn &&
              this.deadline > performance.now() && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try { new Notification('星轨序章 · 轮到你行动', {body:arena.objective,tag:'moss-turn'}); } catch { /* WebView */ }
          }
        },left);
      }
    }
    if (first) {
      this.region = Math.max(0, dungeons.findIndex(d => d.id === arena.dungeonId));
      this.art = encounterArt(arena);
      gameAudio.battle(arena);
      this.move = this.playback = this.replay = this.bubble = undefined;
      this.floats = [];

      this.assistAim = prefs.assist ?? arena.difficulty === 'easy';
      this.speech.clear();
      this.effects.clear();
      this.petCasts = undefined;
      this.petStrikes=[];
      this.noteUntil = 0;
      this.watch = '';
      this.pendingSoulMove=undefined;
      this.nextDuelAngle = undefined;
      this.liveVolley = undefined;
    }
    if(room?.volley) {
      if(first || !this.liveVolley) this.present(first);
      this.updateLiveVolley(room.volley,now);
      return;
    }
    const previousLive=this.liveVolley;
    this.liveVolley=undefined;
    this.volleyDraft=undefined;
    this.volleyAimDirty=false;
    if (fresh) {
      const contiguous=events[0]?.seq===previous.seq+1;
      const shot=arena.lastShot;
      // A missed push can leave less than one flight (or no time at all)
      // on the server clock. Compress this one complete, visible release.
      // Never restart a live volley or change the authoritative turn deadline.
      if (arena.duel && contiguous && !previousLive && shot && shot.turn===previous.turn &&
          shot.playerId===previous.active && span-left>windupMs &&
          events.some(e=>e.kind==='shoot' && e.turn===shot.turn && e.source===shot.playerId)) {
        const duration=Math.max(left,Math.min(900,span));
        this.waitingUntil=now+duration;
        this.startPlayback(previous,events,now,this.waitingUntil,undefined,duration/span);
        return;
      }
      // Ignore missing history after an extended disconnect. Only the current
      // segment can be replayed against the preceding snapshot.
      if (left && span && contiguous &&
          (span <= left + 1200 || previousLive && events.some(e=>e.kind==='shoot' && e.turn===previousLive.turn))) {
        this.startPlayback(previous, events, now + left - span, now + left, previousLive);
        return;
      }
      this.playback = undefined;
      if (!left && previous.turn === arena.turn) {
        for (const e of events) {
          if (e.kind === 'move') continue;
          this.effect(e, now);
        }
      }
    }
    // The server may already be on the next turn after a background tab
    // resumes. A partial replay has no natural end until the final packet.
    if(previousLive) this.replay=undefined;
    if(this.playback?.catchupScale && now<this.playback.end) {
      this.waitingUntil=this.playback.end;
      return;
    }
    if (this.playback && left <= 0) {
      for (const t of this.playback.actions) if (!t.shown) this.effect(t.action, t.at);
    }
    if (this.playback && left > 0) {
      this.playback.end = Math.min(this.playback.end, now + left);
      this.waitingUntil = this.playback.end;
      return;
    }
    this.playback = undefined;
    this.present(first);
    // First-turn passives are already applied in the opening snapshot.
    if (first && arena.turn===1) {
      for (const event of arena.events) if (event.petSkill) this.petPulse(event,now);
    }
    if (first && chargingId === selfId && this.mine) this.commit({ type: 'cancel' });
  }

  private updateLiveVolley(volley:LiveVolley,now:number) {
    const old=this.liveVolley;
    if(old?.turn!==volley.turn || old.player!==volley.player) {
      this.liveVolley={player:volley.player,turn:volley.turn,start:now-volley.elapsedMs,introMs:volley.introMs};
      // Keep live falling positions separate from the original server state.
      this.arena={...this.latest,players:this.latest.players.map(p=>({...p}))};
      this.self=this.arena.players.find(p=>p.id===this.selfId)!;
      this.active=this.arena.players.find(p=>p.id===volley.player)!;
      this.playback=undefined;
      this.replay=undefined;
      this.move=this.hold=this.predictedWalk=undefined;
      if(this.gesture?.role!=='dial' && this.gesture?.role!=='field') this.gesture=undefined;
    }
    const shot=volley.shot, base=this.liveVolley!;
    const extended=shot && (!this.replay || shot.bullets.length>this.replay.shot.bullets.length);
    if(shot && extended) {
      const player=this.arena.players.find(p=>p.id===shot.playerId)!;
      const start=base.start+base.introMs;
      const impact=start+Math.max(...shot.bullets.map(b=>arrivalMs(b)));
      const old=this.replay;
      if(!old && this.arena.duel && this.gesture?.role!=='field') this.manual=undefined;
      this.replay={shot,player,start,impact,end:Infinity,track:shot.path,
        launched:old?.launched??-1,sounded:old?.sounded??0};
      if(player.id===this.selfId) this.currentPower=shot.power;
    }
    const terrain=this.latest.terrain;
    const visibleCuts=base.track && terrain ? base.track.terrain.holes.length-terrain.holes.length : 0;
    if(terrain && (extended || (volley.cuts?.length??0)>visibleCuts)) {
      const contacts=volley.cuts?.slice() ?? shot!.bullets.flatMap(b=>b.crater
        ? [{at:base.introMs+arrivalMs(b),crater:b.crater}] : []);
      contacts.sort((a,b)=>a.at-b.at);
      base.track={
        terrain:{...terrain,holes:[...terrain.holes,...contacts.map(c=>c.crater)]},
        cuts:contacts.map(c=>base.start+c.at),
        falls:(volley.falls??[]).map(f=>({...f,at:base.start+f.at})),
      };
    }
    if(volley.player===this.selfId) {
      this.volleyDraft??=volley.angle;
      this.flushVolleyAim();
    }
    this.refresh();
  }

  private flushVolleyAim() {
    if(this.volleyAimSending || !this.volleyAimDirty || this.volleyDraft===undefined ||
      this.room?.volley?.player!==this.selfId || !this.room?.volley || this.disposed) return;
    this.volleyAimDirty=false;
    this.volleyAimSending=true;
    const turn=this.room.volley.turn;
    void this.send({type:'volleyAim',angle:this.volleyDraft}).catch(()=>{}).finally(()=>{
      this.volleyAimSending=false;
      if(this.room?.volley?.turn===turn) this.flushVolleyAim();
    });
  }

  private paintLiveTerrain(now:number) {
    const track=this.liveVolley?.track;
    if(track) this.applyTerrain(track.terrain,track.cuts,track.falls,now);
  }

  // Reuse the same absolute contact clock before and after the last launch.
  // An overlapping drop carries the unfinished distance of earlier drops.
  private applyTerrain(terrain:Terrain,cuts:number[],falls:VolleyFall[],now:number) {
    while(cuts.length && cuts[0]!<=now) cuts.shift();
    const count=terrain.holes.length-cuts.length;
    if(this.arena.terrain?.holes.length!==count) {
      this.arena.terrain={...terrain,holes:terrain.holes.slice(0,count)};
      this.map.invalidateMarkers();
    }
    for(const unit of this.arena.players) {
      let pending=0;
      for(const f of falls) {
        if(f.at>now) break;
        if(f.target!==unit.id) continue;
        const dy=f.to-f.from;
        const duration=(f.fatal ? 600 : Math.min(280,Math.sqrt(dy)*38))*(this.playback?.catchupScale??1);
        const u=this.reduced || duration<=0 ? 1 : clamp((now-f.at)/duration);
        pending+=dy*(1-u*u);
        unit.y=f.to-pending;
      }
    }
  }

  private present(first = false) {
    const before = this.arena, arena = this.latest;
    const next = first || before.turn !== arena.turn || before.active !== arena.active ||
      before.origin !== arena.origin || before.status !== arena.status;
    if(arena.duel && arena.players.length>2)
      (this.souls??=new SoulArt()).sync(first?undefined:before,arena,performance.now());
    const previousSpirit=!first && this.self.soul ? this.self.spirit : undefined;
    this.arena = arena;
    this.self = arena.players.find(p => p.id === this.selfId)!;
    if(previousSpirit!==undefined && this.self.soul && this.self.spirit>previousSpirit) {
      gameAudio.chime(660,1320,.22);
      this.notice('灵力 +'+(this.self.spirit-previousSpirit));
    }
    this.active = arena.players.find(p => p.id === arena.active) ?? this.self;
    if (first) {
      this.prepare();
      this.hud.enter(arena);
      bindSettings(this.el('.ms-box'), arena.difficulty === 'easy', this.listeners.signal);
    }
    if (next) {
      this.move = this.predictedWalk = this.hold = undefined;
      const dragging = !first && arena.duel && this.gesture?.role === 'field';
      if (!dragging && (first || !arena.duel || arena.active === this.selfId)) {
        this.manual = undefined;
        if (this.watch === this.self.id) this.watch = '';
      }
      if (!first && before.origin !== arena.origin) {
        this.replay = undefined;
        this.floats.length = 0;
        this.bubble = undefined;
        this.effects.clear();
        this.petCasts = undefined;
        this.petStrikes=[];
      }
      this.soundedSeconds.clear();
      this.flying=false;
      const dialing = !first && arena.duel && arena.status === 'playing' && this.self.hp > 0 &&
        this.gesture?.role === 'dial';
      if (!dragging && !dialing) this.gesture = undefined;
      this.currentPower = 0;
      this.combo = clearCombo();
      this.mode = 'basic';
      const choice=first && this.room && restoreSelection(arena,this.self,this.room);
      if(choice) {
        this.combo=choice.combo;
        this.flying=choice.flying;
        this.mode=this.reason(choice.mode)?'basic':choice.mode;
      }
      this.aid = this.active.guide ? 'shield' : 'guide';
      // Restore the actual center angle (including fork clamping) per player.
      // A fresh wind, a new target or a reconnect must never re-aim their shot.
      this.restoreAim();
      this.prediction = '';
      if (prefs.warning && (first || before.round !== arena.round)) {
        this.say(npcWarning(arena,followX(arena,this.active.x)),true);
      }
      if (this.mine && prefs.turn) gameAudio.chime(520,830,.17,true);
    } else {
      const oldX = before.players.find(p => p.id === this.active.id)?.x;
      if (oldX !== undefined && oldX !== this.active.x) {
        const start = performance.now();
        const last = this.move;
        const from = last && last.id === this.active.id && (last.to - last.from) * this.active.facing > 0
          ? crawlX(last, crawlProgress(last, start)) : oldX;
        if (!this.predictedWalk && (last?.id !== this.active.id || last.to !== this.active.x))
          this.move = { id: this.active.id, start, from, to: this.active.x, duration:strideMs,
            fromY:before.players.find(p=>p.id===this.active.id)?.y,toY:this.active.y };
        // Refresh an existing lock only while the target is still ahead. Never turn back on a poll.
        if (this.auto && this.target && !this.gesture) {
          const current = this.aim;
          this.choose(this.target, false);
          if (!this.auto || this.aim.direction !== this.active.facing) {
            this.aim = { ...current, direction: this.active.facing };
            this.auto = false;
            this.target = '';
          }
        }
      } else if (!this.active.lastAim && before.recommended !== arena.recommended && this.auto && this.assistAim && !this.gesture) {
        this.choose(arena.recommended, false);
      }
    }
    if (this.watch && !arena.players.some(p => p.id === this.watch && p.hp > 0)) this.watch = '';
    if (!this.gesture && !this.locked && !next && this.reason(this.mode)) this.mode = 'basic';
    this.refresh();
  }

  destroy() {
    if (this.disposed) return;
    this.disposed = true;
    this.gesture = undefined;
    cancelAnimationFrame(this.frame);
    clearTimeout(this.turnAlert);
    this.listeners.abort();
    this.root.remove();
    this.playerArt.clear();
    this.landscape.clear();
    this.images.clear();
    gameAudio.leaveBattle();
  }

  private prepare() {
    const a = this.arena;
    this.playerArt.clear();
    this.landscape.clear();
    this.images.clear();
    this.cameraAt=0;
    const field=a.terrain && getDuelMap(a.terrain.mapId);
    this.root.classList.toggle('mb-arena',!!field);
    const d=dungeonFor(a.dungeonId,routeDifficulty(a));
    const scene = this.scenePath = field?.sky ?? sceneKey(d,a.stage,routeDifficulty(a)==='hard');
    const { y, height } = background(a, this.region);
    this.map.prepare(src(scene), y, height, isMeadow(a)?a.width:undefined);
    const portrait = (bossStage(a) ? 'boss/' : 'mob/') + this.art + (this.art === '02' && a.stage === 2 ? '-night' : '');
    if (bossStage(a)) this.el<HTMLImageElement>('.mb-boss img').src = src(portrait);
    this.write('.mb-title',field ? field.name : d.stages[a.stage - 1]!);
    for (const path of [scene, ...(a.duel?[]:[portrait]), 'stage/fury-dawn', 'ui/fire-down',...(bossStage(a)?bossFrames(this.art):[])]) this.image(path);
    const team = this.el('.mb-team');
    const opponents = this.el('.mb-opponents');
    team.setAttribute('aria-label',a.duel?'我方队员':'参战队员');
    opponents.hidden = !a.duel;
    team.replaceChildren();
    opponents.replaceChildren();
    this.portraits.clear();
    for (const p of a.players) {
      if (!p.trial) {
        this.image('weapon/' + artKey(p));
        this.image(projectileStyle(p,false).image);
      }
      if ((p.effect??p.weapon)==='11') this.image('vfx/torch-embers');
      if (p.offhand) this.image('offhand/'+p.offhand);
      if (p.pet) this.image(petArt(p));
      if (p.trial) this.image('relic/' + p.trial);
      const button = document.createElement('button');
      button.innerHTML = '<canvas width="100" height="100"></canvas><small></small><span><i></i></span>'+vipMark(p.vipLevel);
      button.querySelector('small')!.innerHTML = levelBadge(p.display?.level ?? this.room?.seats.find(s=>s.id===p.id)?.level ?? 1);
      const privateBot=!!a.duel && p.id.startsWith('bot:');
      const rival=!!a.duel && !sameTeam(p,this.self);
      button.classList.toggle('rival',rival);
      button.disabled=privateBot;
      button.setAttribute('aria-label',p.name+(privateBot?' · 资料已隐藏':' 的资料'));
      button.setAttribute('aria-expanded','false');
      button.classList.toggle('self',p.id===this.selfId);
      button.onclick = () => {
        if (this.gesture) return;
        this.hold = undefined;
        const member=this.arena.players.find(player=>player.id===p.id);
        if(!member) return;
        if (!this.self.hp && member.hp) this.chooseFriend(member.id);
        this.hud.openMenu(member,button);
      };
      this.portraits.set(p.id,button);
      (rival?opponents:team).append(button);
    }

    this.hud.equip(this.self,equipmentKeys,id=>this.useTactic(id));
    this.clearButton?.remove();
    this.clearButton=undefined;
    if(!a.duel) {
      const clear=this.clearButton=document.createElement('button');
      clear.className='mb-clear';
      clear.title='清空组合 (Backspace)';
      clear.textContent='清空';
      clear.onclick=()=>this.changeCombo('clear');
      this.el('.mb-live').append(clear);
    }
    const row = this.el('.mb-actions');
    row.replaceChildren();
    if(this.self.offhand) {
      const item=document.createElement('button');
      item.innerHTML=`<img alt="" src="${src('offhand/'+this.self.offhand)}"><b>${equipmentKeys[3]}</b><i></i><span>副手</span>`;
      item.setAttribute('aria-keyshortcuts',equipmentKeys[3]);
      item.setAttribute('aria-label','副手');
      item.onclick=()=>this.select('offhand');
      row.append(item);
    }
  }

  private startPlayback(previous: Arena, events: BattleEvent[], start: number, end: number,
      live?:typeof this.liveVolley, catchupScale?:number) {
    const dragging = previous.duel && this.gesture?.role === 'field';
    if (!dragging && !(previous.duel && this.gesture?.role === 'dial')) this.gesture = undefined;
    this.flying=false;
    this.currentPower = 0;
    this.arena = { ...previous, players: previous.players.map(p => ({ ...p })), targets: previous.targets.map(t => ({ ...t })) };
    this.self = this.arena.players.find(p => p.id === this.selfId)!;
    this.active = this.arena.players.find(p => p.id === previous.active) ?? this.self;
    this.move = this.predictedWalk = this.hold = undefined;
    if (!dragging && (!previous.duel || previous.active === this.selfId)) this.manual = undefined;
    this.bubble = undefined;
    let shot = this.latest.lastShot;
    if(shot && catchupScale) {
      events=events.map(e=>({...e,duration:e.duration*catchupScale}));
      const bullets=shot.bullets.map(b=>({...b,delay:b.delay*catchupScale,
        flightMs:b.flightMs===undefined ? undefined : b.flightMs*catchupScale}));
      shot={...shot,bullets};
    }
    const partial = live && live.turn===shot?.turn ? this.replay : undefined;
    this.replay=undefined;
    const cuts:number[]=[];
    let concealed:number[]|undefined;
    // A newer poll may arrive with more latency. Never rewind an impact
    // that was already visible on the live clock.
    let cursor = live ? Math.min(start,live.start) : start;
    const actions: TimedEvent[] = [];
    for (const e of events) {
      const from = cursor;
      cursor += e.duration;
      // The next turn may already have refilled stamina in the latest snapshot.
      if (e.source === this.active.id && e.staminaAfter !== undefined) this.active.stamina = e.staminaAfter;
      if (e.kind === 'ultimate' && e.source === this.active.id) {
        this.active.rage = 0;
        this.mode = 'basic';
      }
      if (e.kind === 'shoot' && shot && shot.turn === e.turn) {
        const shooter = previous.players.find(p => p.id === e.source);
        if (shooter) {
          if(!dragging && !partial) this.manual=undefined;
          // The canvas clips the sprite, never the world trajectory. The
          // same unmodified samples drive the art, camera and minimap.
          if(shot.skill==='pet') this.active.petEnergy=Math.max(0,this.active.petEnergy-petSkillCost);
          const bullets=shot.bullets;
          const focus=bullets.find(b=>b.damage)??bullets.find(b=>!b.offMap)??bullets[0]!;
          this.replay={ shot, player:shooter, track:focus.path, start:from, impact:cursor,
            end:cursor+impactMs, launched:partial?.launched??-1, sounded:partial?.sounded??0 };
          if(shooter.id===this.selfId) {
            this.currentPower=shot.power;
            this.aim={angle:shot.angle,power:shot.power,direction:shot.direction};
          }
        }
      }
      if(e.kind==='shoot' && this.latest.terrain) {
        if(shot && shot.turn===e.turn) {
          const legacy=e.duration-shot.bullets.at(-1)!.delay;
          for(const b of shot.bullets) if(b.crater) cuts.push(from+arrivalMs(b,legacy));
          cuts.sort((a,b)=>a-b);
        } else if(e.craterTimes) {
          concealed=e.craterTimes.map(ms=>ms ? from+ms : 0);
          cuts.push(...concealed.filter(Boolean).sort((a,b)=>a-b));
        } else {
          const count=this.latest.terrain.holes.length-(previous.terrain?.holes.length??0);
          for(let i=0;i<count;i++) cuts.push(cursor);
        }
      }
      if(e.petStrike==='ram' && e.from && e.to) {
        const owner=previous.players.find(p=>p.id===e.source);
        if(owner) {
          const dir=shot?.direction??owner.facing;
          const home=petPosition(e.from.x,e.from.y,dir,previous.width);
          this.petStrikes.push({owner,from:home,to:e.to,start:from,impact:cursor});
        }
      }
      let at = e.kind==='fall'?from:cursor;
      if(e.bullet!==undefined && concealed?.[e.bullet]) at=concealed[e.bullet]!;
      if (this.replay && this.replay.shot.turn === e.turn && e.bullet !== undefined) {
        const shots = this.replay.shot.bullets;
        const bullet = shots[e.bullet];
        if (bullet) at = this.replay.start + arrivalMs(bullet,fallbackMs(this.replay));
      }
      actions.push({ action: e, start: from, end: cursor, at, shown: false });
    }
    // Polling can cross several impacts at once. Apply them in contact
    // order so a slow frame cannot restore HP from an earlier branch.
    actions.sort((a,b)=>a.at-b.at);
    this.playback = { end, actions, cuts, catchupScale };
    this.combo = clearCombo();
    this.noteUntil = 0;
    this.refresh();
  }

  // The escort travels on a raised, foreshortened track. Draw its losses and
  // attack target on that same track rather than over the first player's face.
  private cartX() { return this.arena.origin + cartX; }

  private pointFor(id: string): Point | undefined {
    const p = this.arena.players.find(p => p.id === id);
    if (p) return { x: p.x, y: (p.y??ground) - 55 };
    if (id === 'cart') return { x: this.cartX(), y: ground - 166 };
    if (id === 'ship') return { x: this.arena.origin + 535, y: ground - 145 };
    return this.arena.targets.find(t => t.id === id) ?? this.latest.targets.find(t => t.id === id);
  }

  private tickPlayback(now: number) {
    let refresh = false;
    if (this.playback) {
      const {cuts,actions}=this.playback;
      if(this.latest.terrain) {
        const falls=this.playback.falls??=actions.flatMap(({action:e,at})=>e.kind==='fall' && e.from && e.to ?
          [{at,target:e.target,from:e.from.y,to:e.to.y,fatal:e.after===0}] : []);
        this.applyTerrain(this.latest.terrain,cuts,falls,now);
      }
      for (const t of actions) {
        if (t.shown || now < t.at) continue;
        t.shown = true;
        this.effect(t.action, t.at);
        refresh = true;
      }
      if (now >= this.playback.end) return this.finishPlayback();
    } else if (this.waitingUntil && now >= this.waitingUntil) {
      this.waitingUntil = 0;
      refresh = true;
    }
    if (refresh) this.refresh();
  }

  private finishPlayback() {
    this.waitingUntil = 0;
    this.playback = undefined;
    this.present();
  }

  private petPulse(e:BattleEvent,now:number) {
    if (!e.petSkill) return;
    // Multiple skills resolving together share one pulse at each recipient.
    this.petCasts ??= new Map();
    this.petCasts.set(e.target,{start:now,species:e.petSkill});
  }

  private effect(e: BattleEvent, now: number) {
    this.petPulse(e,now);
    if(e.petStrike==='ram') gameAudio.chime(340,94,.16);
    const p = this.arena.players.find(p => p.id === e.target);
    const t = this.arena.targets.find(t => t.id === e.target);
    if (t && e.kind === 'move' && e.to) {
      t.x = e.to.x;
      this.map.invalidateMarkers();
    }
    if (e.flight && e.text) this.notice(e.text);
    if (p && e.flight && e.to && e.flight.hit) {
      p.x=e.to.x;
      if(this.arena.terrain) p.y=e.to.y;
      this.map.invalidateMarkers();
    }
    if(e.kind==='fall' && e.after===0 && e.text) {
      this.notice(e.text);
      gameAudio.chime(540,84,.54);
    }
    const pos = e.target === 'cart' ? this.pointFor('cart') : e.to ?? this.pointFor(e.target) ?? e.from;
    this.say(npcReaction(this.arena,e));
    const interrupt = e.kind === 'block' && !!e.duration && !!t;
    if (interrupt) {
      this.effects.set(e.target, { start: now, end: now + 380, cue: { kind: 'interrupt', t: 0 } });
      if (e.text) this.notice(e.text);
      return;
    }
    if (e.kind === 'phase' || e.kind === 'summon') {
      if (e.kind === 'summon' && this.playback && !t) {
        const unit = this.latest.targets.find(q => q.id === e.target);
        if (unit) this.arena.targets.push({ ...unit });
      }
      this.effects.set(e.kind === 'summon' ? e.target : e.source,
        { start: now, end: now + 530, cue: { kind: e.kind, t: 0 } });
      if (e.text) this.notice(e.text);
    }
    if (e.kind === 'death') {
      this.effects.delete(e.target);
      if (p && e.text) this.notice(e.text);
      if (this.bubble?.id === e.target) this.bubble = undefined;
    }
    if (e.kind === 'mechanism' || e.kind === 'item' || e.kind === 'skip') {
      if (e.text) this.notice(e.text);
      if (e.kind === 'mechanism' && !e.bubble && /(打断|驱赶|压制|破裂|解除|获救|止风|封住)/.test(e.text ?? '')) {
        const id = this.arena.stage === 1 ? 'mob0' : 'boss';
        this.effects.set(id, { start: now, end: now + 380, cue: { kind: 'interrupt', t: 0 } });
      }
    }
    const hit = e.kind === 'hit', heal = e.kind === 'heal', blocked = e.kind === 'block';
    if (blocked && p) this.effects.set(e.target, { start: now, end: now + 340, cue: { kind: 'hit', t: 0 } });
    if (hit || heal) {
      if (e.after !== undefined && this.playback) {
        if (p) p.hp = e.after;
        if (t && t.maxHp) t.hp = e.after;
        if (e.target === 'cart' || e.target === 'ship') this.arena.durability = e.after;
      }
      this.effects.set(e.target, { start: now, end: now + 295, cue: { kind: heal ? 'heal' : 'hit', t: 0 } });
      if (hit && p) {
        gameAudio.chime(270, 85, .13);
      }
    }
    // Instant feedback belongs in the HUD, clear of the angle readout.
    if (!this.playback && e.kind === 'skill' && e.target === this.selfId && e.text) return this.notice(e.text);
    if (pos && (hit || heal || blocked || e.kind === 'shield' || e.kind === 'skill' || e.kind === 'assist')) {
      const volley = e.bullet !== undefined && this.replay?.shot.turn === e.turn ? this.replay : undefined;
      const n = e.amount ?? Math.abs((e.after ?? 0) - (e.before ?? 0));
      const critical = hit && !!e.critical;
      const text = critical ? String(n) : hit ? (e.source==='poison'?'毒 −':'−') + n : heal ? '+' + n :
        blocked ? '抵挡' + (n || '') : e.text || '护盾';
      const color = critical ? criticalRed : e.source==='poison'?'#e6a8ff':hit ? p || e.target === 'cart' || e.target === 'ship' ? '#ff8064' : '#ffe94e' :
        heal ? healGreen : '#b3faff';
      if (e.bullet !== undefined) {
        const simultaneous = this.floats.find(f => f.id === e.target && f.start === now && f.color === color);
        if (simultaneous) {
          if (hit || heal) {
            simultaneous.amount = simultaneous.amount + n;
            simultaneous.text = text.replace(/\d+$/,String(simultaneous.amount));
          }
          return;
        }
      }
      const near = this.floats.filter(f => Math.abs(f.x - pos.x) < 60 && now - f.start < 440).length;
      const clearance = volley ? projectileStyle(volley.player, !!shotPattern(volley.player.weapon,volley.shot.skill,volley.shot.combo)?.fork).bloom + 16 : 35;
      // Keep healing clear of the aim readout and the player's name at the edges too.
      const side = pos.x - this.camera < 640 ? 1 : -1;
      const angel = heal && p?.offhand==='03' && e.source===p.id && !!e.cast;
      const label:FloatText={ id:e.target, start:now, text, color, amount:n, heal, critical,
        angel:angel ? {x:pos.x,y:p?.y??ground,side} : undefined,
        x:clamp(pos.x + (heal && p ? side*106 : (near % 3 - 1)*18),70,this.arena.width-90),
        y:angel ? (p?.y??ground)-133 : clamp(pos.y-clearance-(near % 3)*38,185,466) };
      spaceCriticalHits(label,this.floats,this.camera,this.arena.width);
      this.floats.push(label);
    }
  }

  private cue(id: string, now: number): ArtCue {
    const t = this.playback?.actions.find(t => {
      const e = t.action;
      if(e.kind==='fall') return false;
      const actor = e.kind === 'death' || e.kind === 'block' || e.kind === 'summon' ? e.target : e.source;
      return actor === id && now >= t.start && now < t.end;
    });
    if (t) {
      const e = t.action;
      const kind = e.kind === 'attack' || e.kind === 'shoot' ? 'attack' : e.kind === 'death' ? 'dead' :
        e.kind === 'phase' || e.kind === 'summon' ? e.kind : e.kind === 'block' ? 'interrupt' : e.kind === 'move' ? 'move' : 'cast';
      // An immediate counterattack must not hide the final impact.
      const reaction=this.effects.get(id);
      const hit = id==='boss' && reaction?.cue.kind==='hit' && now-reaction.start<150;
      if(hit && kind==='attack' && this.art!=='02')
        return {kind:'hit',t:(now-reaction.start)/160};
      const recoil=hit && this.art==='02' ? Math.sin(Math.PI*(now-reaction.start)/150) : undefined;
      const walkBy=kind==='move' && e.from && e.to ? e.to.x-e.from.x : undefined;
      return { kind, recoil, walkBy, spell:e.text, proximity:e.cast==='proximity', party:e.target==='all', t: clamp((now - t.start) / (t.end - t.start)), to: e.target === 'cart' ? this.pointFor('cart') : e.to ?? this.pointFor(e.target) };
    }
    const fx = this.effects.get(id);
    if (fx && now < fx.end) return { ...fx.cue, t: clamp((now - fx.start) / (fx.end - fx.start)) };
    const intent = this.arena.intents.find(i => i.source === id);
    if (intent && !this.playback) return { kind: 'warn', spell:intent.text, t: (now % 1800) / 1800,
      to: intent.target === 'cart' ? this.pointFor('cart') : { x: intent.x, y: ground - 48 } };
    return { kind: 'idle', t: 0 };
  }

  private say(cue?: NpcCue, warning = false) {
    if (!cue) return;
    const current = this.bubble;
    // Several events may resolve in one frame. Let a fresh reaction finish
    // instead of replacing it at once with the next turn's forecast.
    if (current && !current.warning && current.until > performance.now()+750 &&
        this.arena.targets.some(t => t.id === current.id)) {
      if (warning) current.nextWarning = cue;
      return;
    }
    const text = this.speech.choose(cue,this.arena.round);
    if (text) this.bubble = { id:cue.id,text,until:warning ? 0 : performance.now()+2150,warning };
  }

  private showBubble(now:number) {
    const speech = this.bubble, box = this.el('.mb-bubble');
    const head = this.speaker;
    if (speech?.until && now >= speech.until) {
      box.hidden = true;
      this.bubble = undefined;
      if (prefs.warning && this.arena.status === 'playing') this.say(speech.nextWarning,true);
      return;
    }
    if (!speech || !head || !!this.watch || !this.cinematic.hidden ||
        !this.el('.mb-conditions').hidden || this.gesture?.role === 'charge' && !speech.warning) {
      box.hidden = true;
      return;
    }
    // Start only when the introduction clears and the sprite is available.
    if (!speech.until) speech.until = now + 2150;
    if (!speech.normal) {
      box.hidden = false;
      box.textContent = speech.text;
      box.dataset.speaker = speech.id;
      box.classList.remove('compact');
      speech.normal = {width:box.offsetWidth,height:box.offsetHeight};
    }
    const blocked:ScreenRect[] = [
      {left:565,top:93,right:715,bottom:207},
      {left:986,top:0,right:1280,bottom:125},
      {left:0,top:93,right:240,bottom:226},
      this.root.classList.contains('mb-near-right') ? {left:1000,top:209,right:1280,bottom:290} :
        {left:1201,top:248,right:1280,bottom:536},
    ];
    if (this.cartZone) blocked.push(this.cartZone);
    const locator = this.el('.mb-offscreen');
    if (!locator.hidden) {
      const x = locator.offsetLeft;
      blocked.push({left:x-5,top:229,right:x+locator.offsetWidth+5,bottom:281});
    }
    if (now < this.noteUntil) {
      const w = this.el('.mb-note').offsetWidth/2 + 5;
      blocked.push({left:640-w,top:200,right:640+w,bottom:248});
    }
    for (const t of this.arena.targets) if (t.kind === 'mechanism') {
      const x = t.x-this.camera, r = t.radius;
      blocked.push({left:x-r-8,top:t.y-r-38,right:x+r+8,bottom:t.y+r+5});
    }
    const crown = {x:head.x-this.camera,y:head.y};
    let pos = placeBubble(crown,speech.normal.width,speech.normal.height,blocked);
    // Between a lamp and the right-hand skill bar a single line may not fit.
    // Cache both sizes as the NPC can walk/crouch past an obstacle mid-cue.
    const compact = !pos && speech.normal.width > 138;
    box.classList.toggle('compact',compact);
    if (compact) {
      if (!speech.compact) {
        box.hidden = false;
        speech.compact = {width:box.offsetWidth,height:box.offsetHeight};
      }
      pos = placeBubble(crown,speech.compact.width,speech.compact.height,blocked);
    }
    box.hidden = !pos;
    if (!pos) return;
    box.style.left = pos.left+'px';
    box.style.top = pos.top+'px';
    box.style.setProperty('--tail',pos.tail+'px');
  }

  private notice(text: string) {
    if (this.disposed) return;
    this.write('.mb-note', text);
    this.noteUntil = performance.now() + 1800;
    this.el('.mb-note').hidden = false;
  }

  // Match screen pixels without changing the 1280 × 720 input coordinates.
  private fitScene = () => {
    const ratio = clamp(this.board.getBoundingClientRect().width * window.devicePixelRatio / 1280, 1, qualityScale());
    const width = Math.round(1280 * ratio / 16) * 16;
    if (this.board.width === width) return;
    this.board.width = width;
    this.board.height = width / 16 * 9;
  };

  private bind() {
    const opts = { signal: this.listeners.signal };
    this.fitScene();
    window.addEventListener('resize', this.fitScene, opts);
    const onClick = (s: string, f: () => void) => this.el(s).addEventListener('click', f, opts);
    onClick('.mb-gear', () => this.toggleMenu(true));
    const reference = this.el<HTMLDetailsElement>('.mb-power-table');
    reference.addEventListener('toggle', () => {
      if(this.arena) refreshPowerTable(reference,this.dialCenter,referenceRange(this.arena));
    },opts);
    onClick('.mb-item', () => {
      if (!this.ready || this.arena.relicUsed) return;
      const mob = this.arena.targets.find(t => t.id === this.target && t.name.startsWith('芽灵'));
      this.commit({ type: 'item', target: mob?.id });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-combo]').forEach(button =>
      button.onclick = () => this.changeCombo(button.dataset.combo as ComboCard));
    onClick('.mb-return', () => this.toggleMenu(false));
    onClick('.mb-exit', () => this.leave());
    onClick('.ms-close', () => this.toggleMenu(false));
    changes.addEventListener('change', () => {
      this.fitScene();
      if (!this.arena) return;
      const assist = prefs.assist ?? this.arena.difficulty === 'easy';
      if (this.assistAim !== assist) {
        this.assistAim = assist;
        if (!this.active.lastAim) this.restoreAim();
      }
      if (!prefs.warning && this.bubble?.warning) this.bubble = undefined;
      this.refresh();
    }, opts);
    onClick('[data-airlift]',()=>this.useTactic('fly'));
    onClick('[data-grave]',()=>{ this.watch=''; this.manual=viewportX(this.arena.width,this.self.x); });
    this.root.querySelectorAll<HTMLButtonElement>('[data-gift]').forEach(btn=>btn.onclick=()=>{
      const gift=btn.dataset.gift as Gift;
      const q=companion(this.arena,this.self);
      if(!this.self.soul || (q && this.soulBusy)) return;
      const reason=giftReason(this.arena,this.self,q,gift);
      if(reason) return this.notice(reason);
      this.commit({type:'soulGift',gift});
    });
    onClick('.mb-skip', () => this.skipTurn());
    onClick('.mb-ultimate', () => this.select('ultimate'));
    onClick('.mb-lock', () => { this.manual = undefined; this.watch = this.watch ? '' : this.active.id; this.refresh(); });
    onClick('.mb-offscreen', () => {
      const target = this.arena.targets.find(t => t.id === this.locator);
      if (target) this.manual = viewportX(this.arena.width, target.x);
    });
    onClick('.mb-give', () => this.assist());
    this.root.querySelectorAll<HTMLButtonElement>('[data-step]').forEach(button => {
      const dx = Number(button.dataset.step) * stride;
      button.onpointerdown = e => {
        if (!e.isPrimary || e.button !== 0 || !this.canStep) return;
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
        this.walk(e.pointerId, dx);
      };
      button.onlostpointercapture = button.onpointerup = button.onpointercancel = e => {
        if (this.hold?.owner === e.pointerId) this.hold = undefined;
      };
      button.onclick = e => { if (!e.detail) this.step(dx); };
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-aid]').forEach(button =>
      button.onclick = () => this.selectAid(button.dataset.aid as Help));
    this.root.addEventListener('contextmenu', e => e.preventDefault(), opts);
    this.root.addEventListener('pointerdown', e => this.down(e), opts);
    this.root.addEventListener('pointermove', e => this.drag(e), opts);
    this.root.addEventListener('pointerup', e => this.up(e), opts);
    const abort = (e: PointerEvent) => {
      if (e.pointerId===this.gesture?.id) this.cancel();
      else if (this.gesture?.role==='charge' && this.gesture.dial===e.pointerId) delete this.gesture.dial;
    };
    this.root.addEventListener('lostpointercapture', abort, opts);
    this.root.addEventListener('pointercancel', abort, opts);
    window.addEventListener('blur', () => this.cancel(), opts);
    window.addEventListener('pagehide', () => this.cancel(), opts);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.cancel(); }, opts);
    window.addEventListener('keydown', e => this.key(e), opts);
    window.addEventListener('keyup', e => {
      if (this.hold?.owner === e.code) this.hold = undefined;
      if ((e.code === 'Space' && this.gesture?.id === 'space') || (e.code==='KeyF' && this.gesture?.id==='pet')) {
        e.preventDefault();
        this.release();
      }
    }, opts);
  }

  private toggleMenu(open: boolean) {
    this.cancel();
    this.menu = open;
    this.el('.mb-overlay').hidden = !open;
    if (!open) return;
    this.el('.mb-return').focus({ preventScroll: true });
  }

  private skipTurn() {
    if (!this.ready || this.charging || this.predictedWalk || this.hud.menuOpen) return;
    this.hold = undefined;
    this.hud.showConditions(false);
    this.commit({type:'skip'});
  }

  private key(e: KeyboardEvent) {
    if(e.code==='Enter'&&!e.shiftKey) return;
    // Space belongs to combat even after opening the chart; Enter still toggles the summary.
    if (!this.arena || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || !keys.includes(e.code)) return;
    if (document.querySelector('#dialog:not([hidden]), #panel:not([hidden])')) return;
    if (e.code !== 'Escape' && e.target instanceof HTMLElement && (e.target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) return;
    if (this.hud.inspecting || this.hud.menuOpen) {
      if (e.code === 'Escape') { e.preventDefault(); this.hud.close(); }
      return;
    }
    if (this.menu && e.code !== 'Escape') return;
    e.preventDefault();
    if (e.repeat && (!chargeKeys.includes(e.code) || e.code === 'ArrowLeft' || e.code === 'ArrowRight')) return;
    if (e.code === 'Escape') {
      if (this.gesture) this.cancel();
      else if (!this.arena.duel && !this.menu && this.mode !== 'basic') this.select('basic');
      else this.toggleMenu(!this.menu);
      return;
    }
    const digit = Number(e.code.slice(5)) - 1;
    if (this.self.hp <= 0) {
      const skill = (['guide', 'shield', 'heal'] as const)[digit];
      if (skill) this.selectAid(skill);
      if (e.code === 'Enter') this.assist();
      return;
    }
    if (e.code === 'ArrowLeft' || e.code === 'KeyQ') return this.walk(e.code,-stride);
    if (e.code === 'ArrowRight' || e.code === 'KeyE') return this.walk(e.code,stride);
    if (this.gesture?.role==='charge' && this.mine) {
      if (e.code==='ArrowUp' || e.code==='KeyW') this.adjust(1);
      if (e.code==='ArrowDown' || e.code==='KeyS') this.adjust(-1);
      return;
    }
    if (this.canAimDial && (!this.gesture || this.gesture.role === 'dial')) {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') return this.adjust(1);
      if (e.code === 'ArrowDown' || e.code === 'KeyS') return this.adjust(-1);
    }
    if (!this.ready) return;
    const comboCard = cards.find(([,key])=>e.code==='Digit'+key);
    if (comboCard) return this.changeCombo(comboCard[0]);
    switch (e.code) {
      case 'KeyP': this.skipTurn(); break;
      case 'Space':
        if(e.target instanceof HTMLElement && e.target.tagName==='BUTTON' && e.target.classList.contains('mb-pet-shell') && !this.conflict('pet')) this.castPet('space');
        else if (!this.instant) this.start('space');
        break;
      case 'Enter': if (this.instant) this.cast(); break;
      case 'ArrowUp': case 'KeyW': this.adjust(1); break;
      case 'ArrowDown': case 'KeyS': this.adjust(-1); break;
      case 'KeyA': this.adjust(0, -1); break;
      case 'KeyD': this.adjust(0, 1); break;
      case 'KeyF': this.castPet('pet'); break;
      case 'KeyB': this.select('ultimate'); break;
      case 'Backspace': if (!this.arena.duel) this.changeCombo('clear'); break;
      case 'KeyT': {
        const viable = this.arena.targets.filter(targetable);
        const index = viable.findIndex(t => t.id === this.target);
        const pick = viable[(index + 1) % viable.length];
        if (pick) this.choose(pick.id);
        break;
      }
      default: {
        const index=equipmentKeys.findIndex(key=>e.code==='Key'+key);
        if(index<0) break;
        const slot=this.self.skills[index];
        if(slot) this.el<HTMLButtonElement>('.mb-'+slot).click();
        else if(index===3 && this.self.offhand) this.select('offhand');
      }
    }
  }

  private inside(e: PointerEvent) {
    if(this.gesture?.role==='charge' && this.gesture.pet) {
      const r=this.el('.mb-pet-shell').getBoundingClientRect();
      return e.clientX>=r.left-9 && e.clientX<=r.right+9 && e.clientY>=r.top-9 && e.clientY<=r.bottom+9;
    }
    const b = this.fire.getBoundingClientRect();
    return Math.hypot((e.clientX - b.left) / b.width - .5, (e.clientY - b.top) / b.height - .5) <= .5;
  }

  private position(e: PointerEvent) {
    const b = this.board.getBoundingClientRect();
    return { x: this.camera + (e.clientX - b.left) * 1280 / b.width, y: (e.clientY - b.top) * 720 / b.height };
  }

  private down(e: PointerEvent) {
    if (!this.arena || this.menu || this.hud.inspecting || e.button!==0 || !(e.target instanceof Element)) return;
    const hold=this.gesture;
    const knob=e.target.closest('.mb-dial');
    // A second finger (or a mouse with Space held) owns only the angle.
    if (hold?.role==='charge' && knob && this.mine && hold.dial===undefined && hold.id!==e.pointerId) {
      e.preventDefault();
      hold.dial=e.pointerId;
      knob.setPointerCapture(e.pointerId);
      this.aimDial(e);
      return;
    }
    if (hold || !e.isPrimary) return;
    const field = e.target === this.board || (this.arena.duel &&
      !e.target.closest('button, input, label, select, a, [role="button"], .mb-map, .mb-dial, .mb-conditions, .mb-soul, .mb-spirited, .mb-settings, .mb-power-table, .bp-backdrop'));
    if (field) {
      // A press on an enemy can still be the start of a pan. Wait for release
      // before picking a target or aiming at an empty point.
      e.preventDefault();
      this.gesture = { role:'field', id:e.pointerId, x:e.clientX, y:e.clientY,
        camera:this.manual ?? this.camera, canAim:this.ready && !this.instant };
      this.board.setPointerCapture(e.pointerId);
      return;
    }
    if (!this.ready && !(knob && this.canAimDial)) return;
    const pet=e.target.closest('.mb-pet-shell');
    if(pet) {
      e.preventDefault();
      pet.setPointerCapture(e.pointerId);
      this.castPet(e.pointerId);
      return;
    }
    if (e.target.closest('.mb-shoot')) {
      if (!this.inside(e)) return;
      e.preventDefault();
      if (this.instant) { this.cast(); return; }
      this.fire.setPointerCapture(e.pointerId);
      this.start(e.pointerId);
      return;
    }
    if (!knob || (this.instant && !this.canAimDial)) return;
    e.preventDefault();
    this.gesture = { role:'dial', id:e.pointerId };
    knob.setPointerCapture(e.pointerId);
    this.drag(e);
  }

  private up(e: PointerEvent) {
    const g = this.gesture;
    if (g?.role==='charge' && g.dial===e.pointerId) {
      delete g.dial;
      return;
    }
    if (g?.id !== e.pointerId) return;
    if (g.role === 'charge') {
      if (this.inside(e)) this.release();
      else this.cancel();
      return;
    }
    this.gesture = undefined;
    if (g.role === 'field') this.field(g, e, true);
  }

  private drag(e: PointerEvent) {
    if (this.gesture?.role==='charge' && this.gesture.dial===e.pointerId) {
      if(this.mine) this.aimDial(e);
      return;
    }
    if (this.gesture?.id !== e.pointerId) return;
    if (this.gesture.role === 'charge') {
      if (!this.inside(e)) this.cancel();
      return;
    }
    if (this.gesture.role === 'dial') {
      if (this.canAimDial || (this.mine && !this.locked && !this.instant)) this.aimDial(e);
      return;
    }
    this.field(this.gesture, e, false);
  }

  private aimDial(e:PointerEvent) {
    const canvas = this.el<HTMLCanvasElement>('.mb-dial canvas');
    const bounds = canvas.getBoundingClientRect();
    const angle = dialAngle({
      x: (e.clientX - bounds.left) * canvas.width / bounds.width,
      y: (e.clientY - bounds.top) * canvas.height / bounds.height,
    });
    this.setAngle(angle, this.aim.direction);
  }

  private field(g: FieldGesture, e: PointerEvent, released: boolean) {
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    // In the arena a diagonal start must not lock an entire swipe into aim.
    // A vertical swipe still aims on release. The dial updates continuously.
    const slop = e.pointerType === 'touch' ? 8 : 5;
    if (!g.drag && Math.hypot(dx,dy) >= slop) {
      if (this.arena.duel) {
        if (Math.abs(dx) >= slop) g.drag = 'pan';
        else if (released) g.drag = 'aim';
      } else g.drag = Math.abs(dx) >= Math.abs(dy) ? 'pan' : 'aim';
    }
    if (g.drag === 'pan') {
      const width = this.board.getBoundingClientRect().width;
      if (!width) return;
      const span = this.arena.duel ? Math.max(screenWidth, (this.arena.width - screenWidth) * 1.35) : screenWidth;
      g.camera = clamp(g.camera - dx * span / width, 0, this.arena.width - screenWidth);
      g.x = e.clientX;
      this.pan(g.camera, released);
      return;
    }
    if(released && !g.drag && !this.self.hp && this.arena.duel &&
      (this.self.soul || this.latest.players.find(p=>p.id===this.selfId)?.soul)) {
      const {x,y}=this.position(e);
      this.pendingSoulMove={type:'soulMove',x:clamp(x,0,this.arena.width),y:clamp(y,0,720)};
      if(this.soulBusy) this.refresh();
      else this.flushSoulMove();
      return;
    }
    if (!g.canAim || !this.mine || (!released && !g.drag)) return;
    const p = this.position(e);
    if (!g.drag && !this.flying) {
      const near = this.arena.targets.filter(targetable).map(t => ({ t, dist: Math.hypot(t.x - p.x, t.y - p.y) }))
        .filter(({ t, dist }) => dist <= Math.max(52, t.radius + 12)
          || Math.abs(t.x - p.x) < 55 && Math.abs(p.y - (t.kind==='boss' || t.kind==='enemy' ? ground+28 : this.tagY(t))) < 20)
        .sort((a, b) => a.dist - b.dist)[0];
      if (near) { this.choose(near.t.id); return; }
    }
    const horizontal = p.x - this.self.x;
    const vertical = Math.max(0, (this.self.y??ground) - 42 - p.y);
    this.setAngle(Math.round(Math.atan2(vertical, Math.abs(horizontal)) / radians), horizontal > 0 ? 1 : -1);
  }

  private adjust(delta: number, direction = this.aim.direction) {
    this.setAngle((this.canAimDial ? this.dialCenter : this.centerAngle) + delta, direction);
  }

  private setAngle(angle: number, direction: Direction) {
    if (this.canAimVolley) {
      const next=clamp(angle,...angleRange(this.self.weapon));
      if(this.volleyDraft===next) return;
      this.volleyDraft=next;
      this.volleyAimDirty=true;
      gameAudio.angle(this.dialCenter);
      this.flushVolleyAim();
      this.refresh();
      return;
    }
    if (this.canPreAim) {
      const before = this.dialCenter;
      this.nextDuelAngle = clamp(angle, ...angleRange(this.self.weapon));
      if (before !== this.nextDuelAngle) gameAudio.angle(this.nextDuelAngle);
      this.refresh();
      return;
    }
    const before=this.centerAngle;
    this.aim = { ...this.aim, angle: clamp(angle, ...angleRange(this.self.weapon)), direction };
    if(before!==this.centerAngle) gameAudio.angle(this.centerAngle);
    this.auto = false;
    this.target = '';
    this.refresh();
  }

  private restoreAim() {
    const p = this.arena.duel ? this.self : this.active;
    this.target = '';
    this.auto = false;
    const lesson=this.room?.duel?.lesson;
    this.aim = { angle:lesson && !lesson.shots ? 35 : 48, power:50, ...p.lastAim, direction:p.facing };
    if (this.arena.duel && this.nextDuelAngle !== undefined) {
      if (this.active.id === this.self.id) {
        this.aim.angle = this.nextDuelAngle;
        this.nextDuelAngle = undefined;
      }
      return;
    }
    if (!p.lastAim && !p.moved && this.assistAim) this.choose(this.arena.recommended,false);
  }

  private choose(id: string, clicked = true) {
    const a = this.arena;
    const target = a.targets.find(t => t.id === id);
    let predicted = aim(a, id);
    if (predicted && this.pattern.fork && comboAngles(this.self.weapon, predicted.angle, this.pattern)[0] !== predicted.angle) {
      const angle = comboAngles(this.self.weapon, predicted.angle, this.pattern)[0]!;
      const direction = predicted.direction;
      let power = -1;
      for (let i = 0; i <= 100; i++) {
        if (trajectory(a, angle, i, direction).hit === id && (power === -1 || Math.abs(i - predicted.power) < Math.abs(power - predicted.power))) power = i;
      }
      if (power === -1) predicted = null;
      else predicted = { angle, direction, power };
    }
    this.target = id;
    this.auto = !!predicted;
    if (predicted) this.aim = predicted;
    // The visible landing window is only a prediction. The server still times the hold.
    if (predicted) {
      const valid = (power: number) => trajectory(a, predicted.angle, power, predicted.direction).hit === id;
      let low = predicted.power, high = low;
      while (low > 0 && valid(low - 1)) low--;
      while (high < 100 && valid(high + 1)) high++;
      const band = this.el('.mb-power s');
      band.style.left = low + '%';
      band.style.width = (high - low) + '%';
    }
    if (clicked) {
      if (predicted) gameAudio.chime(580, 880, .13);
      else this.notice(target?.kind === 'plate' ? '请用左右移动键踏上光板' : '无法直接瞄准，尝试先移动');
      this.refresh();
    }
  }

  private get reserved() {
    if(!this.flying) return comboCost(this.combo);
    return this.self.soulBuff?.plane ? 0 : tacticInfo('fly',this.self.tacticLevels?.fly).cost;
  }

  private get canStep() {
    return this.ready || (!!this.predictedWalk && this.mine && !this.menu && !this.hud.inspecting && !this.gesture);
  }

  private walk(owner:string | number, dx:number) {
    if (!this.canStep) return;
    this.hold = {owner, dx, next:0};
    this.step(dx);
  }

  private step(dx: number) {
    if (!this.canStep || this.predictedWalk?.full) return;
    const direction = dx < 0 ? -1 : 1;
    if (this.aim.direction !== direction) this.setAngle(this.aim.angle, direction);
    this.manual = undefined;
    if (this.self.rooted > 0) { this.hold = undefined; return this.notice('扎根中，暂不能移动'); }
    const buffer = this.predictedWalk ?? new WalkBuffer(this.arena.turn,this.self);
    const p = buffer.projected;
    if (!availableWalk(p, this.reserved)) {
      this.hold = undefined;
      return this.notice(this.reserved && !this.arena.duel ? '体力不足，可清空组合或取消飞行' : '移动体力不足');
    }
    if (!buffer.enqueue(this.arena,dx,this.reserved)) {
      this.hold = undefined;
      return;
    }
    const start = performance.now();
    const from = this.move?.id === p.id ? crawlX(this.move,crawlProgress(this.move,start)) : p.x;
    const fromY=this.move?.id===p.id?crawlY(this.move,crawlProgress(this.move,start)):p.y;
    this.move = {id:p.id, start, from, to:buffer.projected.x, duration:strideMs,fromY,toY:buffer.projected.y};
    if (this.hold) this.hold.next = start + strideMs - 5;
    if (!this.predictedWalk) {
      this.predictedWalk = buffer;
      void this.sendWalk(buffer);
    }
    this.refresh();
  }

  private async sendWalk(buffer:WalkBuffer) {
    this.locked = true;
    try {
      while (!this.disposed && this.predictedWalk === buffer) {
        const batch = buffer.take();
        if (!batch) break;
        await this.send({type:'move',dx:batch.dx});
        const p = this.self, expected = batch.after;
        if (p.x !== expected.x || p.moved !== expected.moved || p.stamina !== expected.stamina || p.facing !== expected.facing) {
          this.hold = undefined;
          break;
        }
      }
    } catch (error) {
      this.hold = undefined;
      if (!this.disposed) this.notice(error instanceof Error ? error.message : String(error));
    } finally {
      this.locked = false;
      if (this.predictedWalk === buffer) {
        this.predictedWalk = undefined;
        const now = performance.now(), move = this.move;
        if (move && move.to !== this.self.x) {
          this.move = {id:this.self.id,from:crawlX(move,crawlProgress(move,now)),to:this.self.x,start:now,duration:100,fromY:crawlY(move,crawlProgress(move,now)),toY:this.self.y};
          this.aim.direction = this.self.facing;
        }
      }
      if (!this.disposed) this.refresh();
    }
  }

  private conflict(next:Move|'pet'|'combo'|'fly') {
    if(!this.arena.duel) return '';
    if(next==='ultimate' && this.combo.fork) return '三叉不可叠加必杀';
    if(this.flying || this.instant || next!=='combo' && this.mode==='ultimate' ||
      (next==='pet' || next==='offhand' || next==='fly') && this.reserved) return '本回合已选定技能，不能更换';
    return '';
  }

  private selected() {
    if(this.arena.duel && this.room) rememberSelection(this.room.match,this.arena.turn,this.self.id,
      {mode:this.mode,combo:this.combo,flying:this.flying});
    gameAudio.item();
    this.refresh();
  }

  private useTactic(id:TacticId) {
    if(!this.ready) return;
    const {reason}=tacticButtonState(this.arena,this.self,id,this.reserved,this.flying,this.mode!=='basic');
    if(reason) return this.notice(reason);
    if(id!=='fly') return this.commit({type:'tactic',id});
    this.flying=!this.flying;
    if(this.flying) this.target='';
    this.auto=false;
    this.prediction='';
    this.selected();
  }

  private castPet(id:Gesture['id']) {
    if(!this.ready) return;
    const conflict=this.conflict('pet');
    if(conflict) return this.notice(conflict);
    const state=petAttackState(this.self);
    if(!state) return;
    if(state.reason) return this.notice(state.reason);
    this.flying=false;
    this.mode='basic';
    this.combo=clearCombo();
    this.prediction='';
    if(this.target) this.choose(this.target,false);
    gameAudio.chime(630,1210,.19);
    this.start(id,true);
  }

  private select(key: Move) {
    if (!this.ready) return;
    const reason = this.conflict(key) || this.reason(key);
    if (reason) return this.notice(reason);
    this.flying = false;
    if(this.mode===key && key!=='basic') key='basic';
    if(key==='offhand') this.combo=clearCombo();
    if(key==='ultimate' && this.combo.fork) {
      this.combo={...this.combo,fork:false};
      this.notice('已取消三叉 · 必杀使用专属弹道');
    }
    this.mode=key;
    this.prediction='';
    if(this.target) this.choose(this.target,false);
    this.selected();
  }

  private changeCombo(key: ComboCard | 'clear') {
    if (!this.ready) return;
    if(this.arena.duel && key==='clear') return;
    const conflict=this.conflict('combo');
    if(conflict) return this.notice(conflict);
    const candidate = key === 'clear' ? clearCombo() :
      addComboCard(this.combo, key, this.self.stamina, this.mode === 'ultimate', !!this.arena.duel);
    if (!candidate) {
      if (key === 'fork' && this.mode === 'ultimate') return this.notice('必杀不可叠加三叉');
      if (key === 'fork' && this.combo.fork) return this.notice('三叉每回合限用一次');
      if (key === 'boost' && this.combo.boost) return this.notice('已选最高增伤');
      return this.notice('体力不足，已保留原组合');
    }
    this.flying = false;
    const oldFork = this.combo.fork;
    this.combo = candidate;
    if(key==='clear' && this.mode==='ultimate') this.mode='basic';
    if (key !== 'clear' && this.mode === 'offhand') {
      this.mode = 'basic';
      this.notice('已切换为普通投射');
    }
    if (oldFork !== candidate.fork) {
      const shifted = comboAngles(this.self.weapon, this.aim.angle, candidate)[0] !== this.aim.angle;
      if (this.target) this.choose(this.target, false);
      if (shifted) this.notice('三叉自动向内收角，请确认中路');
    }
    if(key==='clear') this.refresh();
    else this.selected();
  }

  private get pattern() {
    return shotPattern(this.self.weapon,this.mode==='ultimate'?'ultimate':'basic',this.combo)!;
  }

  private get centerAngle() {
    return comboAngles(this.self.weapon, this.aim.angle, this.pattern)[0]!;
  }

  private get volleyPattern() {
    const shot=this.room?.volley?.shot;
    return shot ? shotPattern(this.self.weapon,shot.skill,shot.combo) : this.pattern;
  }

  private get dialCenter() {
    if(this.canAimVolley && this.volleyDraft!==undefined)
      return comboAngles(this.self.weapon,this.volleyDraft,this.volleyPattern)[0]!;
    return this.nextDuelAngle ?? this.centerAngle;
  }

  private refreshCards() {
    const a = this.arena;
    const spectator = !this.mine && this.charging && !this.playback;
    const fired = this.room?.volley?.shot ?? (this.playback && this.latest.lastShot?.turn === a.turn ? this.latest.lastShot : undefined);
    const c = fired?.combo ?? (spectator && this.room?.chargingCombo ? this.room.chargingCombo : this.combo);
    const plane = this.flying || (spectator && this.room?.chargingPlane) || this.playback?.actions.some(t => t.action.flight);
    const local=this.gesture?.role==='charge' && this.gesture.pet ? 'pet' : this.mode;
    const skill = fired?.skill ?? (spectator ? this.room?.chargingSkill : this.playback ? undefined : local);
    const used = this.el('.mb-used');
    const extras = comboPicks(c.extra), boosts = comboPicks(c.boost);
    const gifts=activeGifts(a,this.active,this.self,this.playback?this.latest.events:a.events);
    const badges = [skill==='ultimate' && '必杀', this.active.hidden && !gifts.has('hide') && '隐身',
      plane && !gifts.has('plane') && '飞行',
      (this.active.guided || fired?.soul?.guide) && !gifts.has('guide') && '引导',
      this.active.noPit && '免坑 '+this.active.noPit, this.active.weaken && '弱化 −'+this.active.weaken+'%',
      ...extras.map(n => '+' + n), c.fork && '三叉', ...boosts.map(n => n + '%'),
      skill==='pet'?petShell.name:skill==='offhand'&&skills.offhand];
    const cast = this.playback?.actions.find(t => t.action.source === this.active.id && t.action.cast)?.action.cast;
    if (cast && !badges.includes(cast)) badges.push(cast);
    used.replaceChildren();
    // Keep every selected card; the recorded combo already preserves repeated picks.
    for (const label of badges) {
      if (!label) continue;
      const tag = document.createElement('b');
      const icon = label==='必杀'?'ultimate':label==='三叉'?'fork':label==='隐身'?'hide':label==='飞行'?'fly':
        label==='引导'?'guide':label==='+1'?'plus1':label==='+2'?'plus2':/^\d+%$/.test(label)?'boost':undefined;
      if (icon) tag.innerHTML=tile(icon, icon==='boost' ? parseInt(label,10) : 0);
      else tag.textContent = label;
      tag.title=label==='必杀'?'必杀 · '+finisher(this.active.weapon).name:label;
      tag.setAttribute('aria-label',tag.title);
      tag.className = label==='必杀'?'mb-rage-item':label === '三叉' || plane ? 'aqua' : label.startsWith('+') ? 'red' : 'violet';
      used.append(tag);
    }
    appendGiftBadges(used,gifts);
    const cost = comboCost(c);
    const stamina = fired ? this.active.stamina + cost : spectator ? this.active.stamina :
      this.predictedWalk?.projected.stamina ?? this.self.stamina;
    const special=skill==='ultimate';
    if(this.clearButton) this.clearButton.hidden = (!cost && !special) || !this.mine || !!this.gesture;
    const canAdd = this.mine && this.gesture?.role !== 'charge' && !this.conflict('combo');
    for (const [key, hotkey, caption, price] of cards) {
      const button = this.el<HTMLButtonElement>('[data-combo="'+key+'"]');
      const uses = key === 'fork' ? Number(c.fork) : key === 'boost' ? boosts.length :
        extras.filter(level=>level===(key==='plus1'?1:2)).length;
      const next = canAdd ? addComboCard(c, key, stamina, special, !!a.duel) : undefined;
      button.classList.toggle('chosen', uses > 0);
      button.setAttribute('aria-pressed', String(uses > 0));
      button.disabled = !next;
      button.classList.toggle('dim', button.disabled);
      let label: string = caption;
      if (key === 'boost') {
        const plan = next?.boost ?? c.boost;
        const total = comboTotal(plan);
        const levels = comboPicks(plan);
        const needed = next ? comboCost(next) - cost : comboCost({ ...clearCombo(), boost: plan });
        const icon = button.querySelector('b')!;
        if (icon.dataset.power !== String(total)) {
          icon.dataset.power = String(total);
          icon.innerHTML = tile('boost', total);
        }
        button.querySelector('small')!.textContent = needed ? String(needed) : comboPrices.boost[1]+'+';
        const details = levels.length > 1 ? '（' + levels.join('% + ') + '%）' : '';
        if (uses && next) label += ' ' + comboTotal(c.boost) + '% → ' + total + '%' + details + ' · 再用 ' + needed + ' 体力';
        else if (total) label += ' ' + total + '%' + details + ' · 消耗 ' + needed + ' 体力' + (uses ? ' · 已选' : '');
        else if (canAdd) label += ' · 体力不足';
      } else {
        label += ' · ' + price + ' 体力' + (key === 'fork' ? ' · 每回合一次' : ' · 可叠加');
        if (uses) label += ' · 已选 ' + uses + ' 次';
      }
      button.setAttribute('aria-label', label);
      button.title = label + '（' + hotkey + '）';
    }
    this.hud.syncTactics(a,this.self,this.mine,this.reserved,this.flying,this.mode!=='basic');
    this.el('.mb-item').hidden = !a.relic || a.relicUsed || !this.mine;
    if (a.relic) {
      const id = a.relic === '缚藤夹' ? '04' : a.relic === '暖绒灯' ? '05' : '06';
      this.write('.mb-item span', a.relic + ' ×1');
      const img = this.el<HTMLImageElement>('.mb-item img');
      if (!img.src.endsWith(src('relic/' + id))) img.src = src('relic/' + id);
    }
  }

  private chooseFriend(id: string) {
    const friend = this.arena.players.find(p => p.id === id);
    if (!friend?.hp) return this.notice('队友已化成精灵');
    if (this.self.hp <= 0) { this.manual = undefined; this.watch = id; }
    else this.notice(friend.name + ' · 生命 ' + friend.hp + '/' + friend.maxHp);
    this.refresh();
  }

  private reason(key: Move) {
    const p = this.self;
    if (key === 'ultimate') return p.rage >= 100 ? '' : '怒气达到 100 后可用';
    if (key === 'basic') return '';
    if (key === 'offhand') {
      if (!p.uses) return '副手使用次数已用完';
      if (offhandHeal(p.offhand,p.maxHp,this.arena.duel?this.arena.turn:0)>0 && p.hp >= p.maxHp) return '生命已满';
      return '';
    }
    return '';
  }

  private cast() {
    if (!this.ready || this.mode!=='offhand') return;
    const reason = this.reason('offhand');
    if (reason) return this.notice(reason);
    this.commit({type:'skill',skill:'offhand',target:this.self.id});
  }

  private selectAid(key: Help) {
    this.aid = key;
    this.refresh();
  }

  private assistReason(key: Help) {
    const p = this.active;
    if (this.playback || this.waitingUntil || this.arena.status !== 'playing' || !p.hp) return '等待队友行动';
    if (this.self.assisted) return '本轮已助力';
    if (this.charging) return '队友正在蓄力';
    if (this.self.spirit < aidCosts[key]) return '助力能量不足';
    if (key === 'guide' && p.guide) return '队友已有引路';
    if (key === 'shield' && p.barrier > 0) return '队友已有护佑';
    if (key === 'heal' && (p.warmed || p.hp >= p.maxHp)) return p.warmed ? '本轮已治疗' : '队友生命已满';
    return '';
  }

  private assist() {
    if (this.self.hp > 0 || this.menu || this.locked) return;
    const reason = this.assistReason(this.aid);
    if (reason) return this.notice(reason);
    this.commit({ type: 'assist', skill: this.aid, target: this.active.id });
  }

  private start(id: Gesture['id'], pet=false) {
    if (!this.ready || this.instant) return;
    if (comboCost(this.combo) > this.self.stamina) {
      if(this.arena.duel) return this.notice('体力不足，无法使用本回合组合');
      return this.notice('体力还差 ' + (comboCost(this.combo) - this.self.stamina) + ' 点，请调整组合');
    }
    this.hud.showConditions(false);
    const originalDeadline = this.deadline, started = performance.now();
    const hold: Gesture = { role:'charge', id, pet, started, frozen:originalDeadline-started };
    this.gesture = hold;
    // A release near the end of the ten-second window may precede the charge acknowledgement.
    this.deadline=hold.started+chargeCycleMs;
    this.currentPower = 0;
    gameAudio.charge(0);
    this.refresh();
    const skill = pet?'pet':this.mode === 'ultimate' ? this.mode : 'basic';
    void this.send(this.flying ? { type:'charge', plane:true } : { type: 'charge', skill, combo: this.combo }).catch(error => {
      if (this.disposed || hold !== this.gesture) return;
      gameAudio.charge(null);
      this.deadline=originalDeadline;
      this.gesture = undefined;
      this.notice(String(error));
      this.refresh();
    });
  }

  releaseHoldForPanel() {
    this.cancel();
  }

  private cancel() {
    this.hold = undefined;
    const held = this.gesture?.role === 'charge';
    this.gesture = undefined;
    if (held) {
      gameAudio.charge(null);
      this.currentPower = 0;
      // Cancellation rotates the server token. Wait for its replacement before rearming.
      this.commit({ type: 'cancel' });
      this.notice('已取消蓄力');
      this.refresh();
    }
  }

  private release() {
    if (this.gesture?.role !== 'charge') return;
    const skill = this.gesture.pet?'pet':this.mode;
    gameAudio.charge(null);
    this.currentPower = this.power;
    this.gesture = undefined;
    if (this.mine && this.flying) {
      this.commit({type:'fly',angle:this.aim.angle,direction:this.aim.direction,power:this.currentPower});
      return;
    }
    if (this.mine && skill!=='offhand') {
      this.releasingVolley=skill!=='pet';
      this.commit({ type: 'shoot', ...this.aim, power: this.currentPower, skill, combo: this.combo, live:true });
    }
  }

  private get soulBusy() {
    return !!(this.locked || this.room?.volley || this.playback || this.waitingUntil || this.arena.status!=='playing');
  }

  // Coalesce taps during a volley, replay or in-flight command. The server
  // decides whether the next accepted destination moves now or on turn change.
  private flushSoulMove() {
    if(this.pendingSoulMove && this.self.soul && !this.soulBusy && this.deadline>performance.now())
      this.commit(this.pendingSoulMove);
  }

  private commit(action: Input) {
    if (this.locked || this.disposed) return;
    this.locked = true;
    if(action.type==='hide' || action.type==='item' || action.type==='assist') gameAudio.item();
    this.refresh();
    void this.send(action).then(()=>{
      if(!this.disposed && action.type==='soulGift') gameAudio.item();
      if(action.type==='tactic' && !this.disposed) {
        if(action.id==='heal' || action.id==='teamHeal' || action.id==='cleanse') gameAudio.chime(520,1100,.29);
        else if(action.id==='enrage') gameAudio.chime(200,790,.26);
        else if(action.id==='weaken') gameAudio.chime(490,132,.25);
        else gameAudio.item();
      }
    }).catch(error => {
      this.currentPower = 0;
      this.notice(error instanceof Error ? error.message : String(error));
      this.hold = undefined;
    }).finally(() => {
      if(action===this.pendingSoulMove) this.pendingSoulMove=undefined;
      this.locked = false;
      this.releasingVolley=false;
      if(!this.room?.volley) {
        this.volleyDraft=undefined;
        this.volleyAimDirty=false;
      }
      if (!this.disposed) this.refresh();
    });
  }

  private refreshPortraits() {
    const a = this.arena;
    if (this.portraits.size !== a.players.length || a.players.some(player=>!this.portraits.has(player.id))) this.prepare();
    for (const player of a.players) {
      const btn = this.portraits.get(player.id)!;
      const marked = player.hp && !player.hidden && a.intents.some(t => t.target === player.id && !t.radius && !t.all);
      btn.classList.toggle('marked', !!marked && !this.playback);
      btn.classList.toggle('dead', player.hp <= 0);
      btn.classList.toggle('current', player.id === a.active);
      btn.classList.toggle('chosen', this.self.hp <= 0 && player.id === this.watch);
      btn.querySelector('i')!.style.width = hpFraction(player)*100+'%';
      btn.title = (player.vipLevel?'VIP '+player.vipLevel+' · ':'')+player.name+' · '+player.hp+'/'+player.maxHp;
    }
  }

  private refresh() {
    const a = this.arena, p = this.self;
    const holding = this.gesture?.role === 'charge';
    this.refreshCards();
    refreshPowerTable(this.el<HTMLDetailsElement>('.mb-power-table'),this.dialCenter,referenceRange(a));
    this.hud.sync(a,this.target);
    this.root.classList.toggle('mb-wait', !this.mine);
    this.root.classList.toggle('mb-held', holding);
    this.positionTools(a);
    this.root.classList.toggle('mb-simple', this.reduced);
    this.el('.mb-live').hidden = p.hp <= 0;
    this.el('.mb-spirit').hidden = !!a.duel || p.hp > 0;
    this.el('.mb-note').hidden = this.noteUntil <= performance.now();
    this.refreshPortraits();
    syncSoul(this.root,a,p,this.soulBusy,this.flying,this.pendingSoulMove,this.conflict('fly'));
    if(!p.hp && a.duel) return;
    if (!p.hp) {
      const reason = this.assistReason(this.aid);
      this.write('.mb-energy b', '助力能量 ' + p.spirit + ' / 3');
      this.write('.mb-energy small', reason || ({ guide: '显示预计落点', shield: '增加 12 点护盾', heal: '恢复 18 点生命' })[this.aid]);
      this.write('.mb-give', '助力 ' + this.active.name);
      this.write('.mb-lock', this.watch ? '取消锁定 · ' + a.players.find(t => t.id === this.watch)?.name : '锁定视角');
      this.el('.mb-give').classList.toggle('dim', !!reason);
      this.root.querySelectorAll<HTMLButtonElement>('[data-aid]').forEach(item => {
        const key = item.dataset.aid as Help;
        item.classList.toggle('chosen', key === this.aid);
        item.classList.toggle('dim', !!this.assistReason(key));
      });
      return;
    }
    const offhand=this.root.querySelector<HTMLButtonElement>('.mb-actions button');
    if(offhand) {
      const why=this.conflict('offhand') || this.reason('offhand');
      offhand.title=why||this.description('offhand');
      offhand.classList.toggle('chosen',this.mode==='offhand');
      offhand.classList.toggle('dim',!!why && !this.instant);
      offhand.setAttribute('aria-disabled',String(!!why));
      offhand.querySelector('i')!.textContent='×'+p.uses;
    }
    const walker = this.predictedWalk?.projected ?? p;
    const stamina = Math.max(0, walker.stamina - this.reserved);
    const canWalk = availableWalk(walker, this.reserved) > 0;
    syncPetButtons(this.el('.mb-pet-attacks'),p,this.gesture?.role==='charge' && !!this.gesture.pet,this.conflict('pet'));
    this.el('.mb-v2').hidden=!p.pet;
    [p.hp, stamina, p.petEnergy].forEach((v, i) => {
      const max = [p.maxHp, p.maxStamina, 60][i]!;
      this.write('.mb-v' + i + ' b', v + '/' + max);
      this.el('.mb-v' + i + ' i').style.width = clamp(v / max) * 100 + '%';
    });
    const locked=this.conflict('ultimate');
    this.write('.mb-ultimate b', this.mode==='ultimate'?(a.duel?'已选定':'取消'):p.rage===100?(locked?'不可用':'可用'):p.rage+'%');
    this.el('.mb-ultimate').title=locked || '必杀 · 消耗全部怒气 (B)';
    this.el('.mb-ultimate').classList.toggle('fired-up',p.rage===100 && !locked);
    this.el('.mb-ultimate').classList.toggle('dim', p.rage < 100 || !!locked && this.mode!=='ultimate');
    this.el('.mb-ultimate').setAttribute('aria-disabled',String(!!locked || p.rage<100));
    this.el('.mb-ultimate').classList.toggle('chosen', this.mode === 'ultimate');
    this.el('.mb-ultimate').setAttribute('aria-pressed',String(this.mode==='ultimate'));
    this.root.querySelectorAll('[data-step]').forEach(b => b.classList.toggle('dim', !canWalk));
    this.root.classList.toggle('mb-preaim', this.canAimDial);
    this.write('.mb-dial b', this.dialCenter + '°');
    const dial = this.el<HTMLCanvasElement>('.mb-dial canvas');
    const pattern = this.canAimVolley ? this.volleyPattern : this.canPreAim ? clearCombo() : this.pattern;
    drawDial(dial.getContext('2d')!, centerAngleRange(this.self.weapon, pattern), this.dialCenter, p.lastAim?.angle);
    this.write('.mb-shoot span', this.canAimVolley ? '连发中 · 可调角' : !this.mine ? '等待中' : holding ? '松开发射' : this.flying ? '蓄力飞行' : this.instant ? '确认施放' : '按住蓄力');
    this.fire.setAttribute('aria-label', this.el('.mb-shoot span').textContent!);
    const marker = this.el('.mb-power b');
    marker.hidden = !this.auto || this.instant || !this.mine;
    this.el('.mb-power s').hidden = marker.hidden;
    marker.style.left = this.aim.power + '%';
    const previous = this.el('.mb-power em');
    const confirmed=this.playback && this.replay?.player.id===p.id ? this.replay.shot : p.lastAim;
    previous.hidden = !confirmed;
    if (confirmed) previous.style.left = confirmed.power + '%';
    this.previewPower = -1;
    this.refreshPower();
  }

  private description(key: Move) {
    const p = this.self;
    switch (key) {
      case 'offhand': {
        const item=offhands.find(o=>o.id===p.offhand);
        if (!item) return '未装备副手';
        const heal=offhandHeal(item.id,p.maxHp,this.arena.duel?this.arena.turn:0);
        return item.name+' · '+(heal ? '恢复自身 '+Math.min(heal,p.maxHp-p.hp)+' 生命' : this.arena.duel && item.id==='02'?`抵挡下次直伤，最多生命上限的 ${duelRules.wardPercent}%`:item.description);
      }
      case 'ultimate': return finisher(p.weapon).name+' · 消耗全部怒气';
      default: return '按住空格或右侧大圆键蓄力';
    }
  }

  private refreshPower() {
    const power = this.power;
    if (power === this.previewPower) return;
    this.previewPower = power;
    this.el('.mb-power i').style.width = power + '%';
    const confirmed=this.playback && this.replay?.player.id===this.selfId;
    this.write('.mb-shoot b', confirmed ? power+' 力' :
      !this.mine || this.instant ? '' : this.gesture?.role === 'charge' || this.locked ? power+'%' : '');
    if (this.gesture?.role === 'charge' && this.auto && power === this.aim.power) gameAudio.chime(900, 1250, .075);
  }

  private paint = (now: number) => {
    if (this.disposed) return;
    this.frame = requestAnimationFrame(this.paint);
    if (!this.arena || !this.gate.due(now)) return;
    rendered(now);
    this.tickPlayback(now);
    if(this.pendingSoulMove) this.flushSoulMove();
    this.paintLiveTerrain(now);
    if (this.hold && this.canStep && now >= this.hold.next) this.step(this.hold.dx);
    if (this.noteUntil < now && !this.el('.mb-note').hidden) this.el('.mb-note').hidden = true;
    const hold = this.gesture?.role === 'charge' ? this.gesture : undefined;
    gameAudio.charge(hold && this.mine ? this.power : null);
    const frozen = this.charging ? this.room?.remainingMs : hold?.frozen;
    const remaining = frozen ?? (this.deadline - (hold?.started ?? now));
    const seconds = Math.max(0, Math.ceil(remaining / 1000));
    const visible = !this.room?.volley && !this.waitingUntil && this.arena.status === 'playing' && seconds > 0 &&
      (!this.arena.duel || this.active.id === this.selfId);
    this.write('.mb-clock', visible ? String(seconds) : '');
    const skip = this.el('.mb-skip');
    const skipHidden = !visible || !this.ready || !!this.charging || !!this.predictedWalk;
    if (skip.hidden !== skipHidden) skip.hidden = skipHidden;
    this.el('.mb-clock').classList.toggle('urgent', seconds <= 3);
    this.el('.mb-clock').classList.toggle('frozen', !!this.charging || this.gesture?.role==='charge');
    if (visible && this.mine && prefs.countdown && seconds <= 3 && !this.soundedSeconds.has(seconds)) {
      this.soundedSeconds.add(seconds);
      gameAudio.chime(1320 - seconds * 150, 640, .24, true);
      gameAudio.chime(2140 - seconds * 230, 980, .13, true);
    }
    this.refreshPower();
    const scene = this.arena;
    const c = this.ctx;
    const live=this.updateCamera(scene,now);
    // Each frame starts in screen space, even after a resize or a long pan.
    c.setTransform(this.board.width / 1280, 0, 0, this.board.height / 720, 0, 0);
    c.clearRect(0, 0, 1280, 720);
    c.save();
    c.translate(-this.camera,this.lift);
    this.speaker = undefined;
    this.cartZone = undefined;
    if(scene.terrain) this.landscape.draw(c,scene.terrain,this.image(this.scenePath),this.camera,now,this.reduced,this.lift);
    else this.environment(scene, now);
    if (this.flying || this.playback?.actions.some(e=>e.action.flight)) {
      c.save();
      for (const x of walls(this.arena)) {
        const beam=c.createLinearGradient(x-9,0,x+9,0);
        beam.addColorStop(0,'#30b9cc33'); beam.addColorStop(.5,'#ebffff'); beam.addColorStop(1,'#20bce077');
        c.fillStyle=beam;
        c.fillRect(x-9,wallTop,18,ground-wallTop);
        this.label('◆',x,wallTop,25,'#a3fcff','#11688b');
      }
      c.restore();
    }
    for (const t of scene.targets) {
      if (Math.abs(t.x-this.camera-640) < 950 || this.playback) this.drawTarget(t, now);
    }
    if (this.mine && !this.instant && !this.flying && this.self.guide) this.previewLandings();
    const actor = scene.players.find(p => p.id === scene.active);
    for (const p of scene.players) if (p !== actor) this.drawPlayer(p, false, now);
    if (actor) this.drawPlayer(actor, true, now);
    for (const t of scene.targets) {
      if (t.kind === 'plate') {
        this.oval(t.x, t.y + 2, t.radius, 7, t.lit ? '#ffe86140' : '#78cbfe50', t.lit ? '#fff013' : '#92ccff', 3);
        this.label(t.name, t.x, t.y + 15, 17, t.lit ? '#fffd96' : '#adf5ff');
      }
    }
    if(this.petStrikes.length) {
      this.petStrikes=this.petStrikes.filter(fx=>now-fx.impact<360);
      for(const fx of this.petStrikes) drawPetStrike(c,fx,this.image(petArt(fx.owner)),now,this.reduced);
    }
    if (this.replay) this.drawShot(this.replay, now);
    const pending=this.liveVolley;
    const intro=pending && pending.introMs>0 && now<pending.start+pending.introMs
      ? {start:pending.start,end:pending.start+pending.introMs} : undefined;
    const special = intro ?? this.playback?.actions.find(e=>e.action.kind==='ultimate' && now>=e.start && now<e.end);
    if (special && actor) {
      if (this.cinematic.hidden) gameAudio.ultimate();
      this.cinematic.hidden=false;
      paintUltimate(this.cinematic,actor,(now-special.start)/(special.end-special.start),key=>this.image(key),this.reduced);
    } else if (!this.cinematic.hidden) this.cinematic.hidden=true;
    this.drawFloatingText(now);
    c.restore();
    if(live.some(p=>p.y+this.lift<0)) {
      const icon=this.replay?.shot.soul?.nuke ? 'nuke' :
        this.replay ? this.image(projectileStyle(this.replay.player,false).image) : undefined;
      drawFlightGuide(c,live.map(p=>({x:p.x,y:p.y+this.lift})),this.camera,icon);
    }

    for (const p of scene.players) {
      const c = this.portraits.get(p.id)?.querySelector('canvas')?.getContext('2d');
      if (!c || c.canvas.dataset.ready) continue;
      c.clearRect(0, 0, 100, 100);
      if (drawAvatar(c, p.look ?? presetLook(p.outfit), { x: 50, y: 100, height: 100, pose: 'face', time: 0 })) c.canvas.dataset.ready = '1';
    }
    this.showBubble(now);
  };

  private drawFloatingText(now:number) {
    const c=this.ctx;
    this.floats = this.floats.filter(f => now - f.start < floatDuration(f));
    for (const f of this.floats) {
      if (now < f.start) continue;
      const age = (now - f.start) / floatDuration(f);
      if (f.heal) {
        if(f.angel) drawBlessing(c,this.image('offhand/03'),f.angel.x,f.angel.y,f.angel.side,age,this.reduced);
        drawHealNumber(c,f.text,f.x,f.y,age,this.reduced);
        continue;
      }
      if(f.critical) {
        const edge=criticalMargin(f.text);
        const x=f.x-this.camera;
        if(x>=-18 && x<=screenWidth+18)
          drawCriticalNumber(c,f.text,this.camera+clamp(x,edge,screenWidth-edge),f.y,age,this.reduced);
        continue;
      }
      c.save();
      c.globalAlpha = clamp(3 * (1 - age));
      this.label(f.text, f.x, f.y - age * 76, f.text.length > 5 ? 21 : 33, f.color, '#61250e', 170);
      c.restore();
    }
  }

  private sprite(path: string, x: number, y: number, w: number, h: number, flip = false, anchor = 1) {
    const img = this.image(path);
    if (!img.naturalWidth) return;
    const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
    const width = img.naturalWidth * scale, height = img.naturalHeight * scale;
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    if (flip) c.scale(-1, 1);
    c.drawImage(img, -width / 2, -height * anchor, width, height);
    c.restore();
  }

  private oval(x: number, y: number, w: number, h: number, fill: string | CanvasGradient, stroke = '', width = 2) {
    const c = this.ctx;
    c.beginPath(); c.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
    c.fillStyle = fill;
    c.fill();
    if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
  }

  private label(value: string, x: number, y: number, size: number, fill = '#fff9dd', outline = '#41200d', max = 268) {
    const c = this.ctx;
    c.font = '900 ' + size + 'px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = Math.max(3.5, size * .2);
    c.strokeStyle = outline;
    c.strokeText(value, x, y, max);
    c.fillStyle = fill;
    c.fillText(value, x, y, max);
  }

  private glow(x: number, y: number, width: number, color: string) {
    const g = this.ctx.createRadialGradient(x, y, 0, x, y, width);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    this.oval(x, y, width, width, g);
  }

  private environment(a: Arena, now: number) {
    const c = this.ctx;
    const pulse = this.reduced ? 0 : Math.sin(now / 480);
    const boss=a.targets.find(t=>t.kind==='boss'&&t.hp>0);
    if(boss){
      const urgent=!!this.self.hp && inDanger(a,this.self.x);
      dangerZone(c,this.walkingTarget(boss,now).x,pulse,urgent);
      if(urgent && !this.playback){
        const x=clamp(this.self.x,113,a.width-113),y=ground-236;
        c.save();
        c.fillStyle='#b21d15ed';
        c.beginPath();c.roundRect(x-105,y-15,210,30,12);c.fill();
        this.label('近身绝击！立即撤出红圈',x,y,19,'#fff0ba','#821912');
        c.restore();
      }
    }
    // Region attacks are locked to the telegraphed world coordinate. The
    // character can leave the zone without moving its warning marker.
    for (const intent of a.intents) {
      if (!intent.radius && !intent.all) continue;
      if (isMeadow(a) || a.seedTrial==='nursery') {
        // The bell hits the party wherever they stand. Only the dew pool can be dodged.
        if (intent.all) continue;
        const x=intent.x, r=intent.radius;
        c.save();
        c.beginPath();
        c.ellipse(x, ground-3, r, 12+2*pulse, 0, 0, Math.PI*2);
        c.fillStyle='#039cd870'; c.fill();
        c.strokeStyle='#075c8a'; c.lineWidth=5; c.stroke();
        c.strokeStyle='#a5ffff'; c.lineWidth=2; c.stroke();
        for(const edge of [x-r,x+r]) {
          const y=ground-20-3*pulse;
          c.beginPath(); c.moveTo(edge,y-15);
          c.bezierCurveTo(edge-25,y+14,edge+25,y+14,edge,y-15);
          c.fillStyle='#008ddd'; c.fill(); c.strokeStyle='#d9ffff'; c.stroke();
        }
        c.restore();
        continue;
      }
      const width = intent.all ? 1280 : intent.radius * 2;
      const x = intent.all ? this.camera : intent.x - intent.radius;
      const g = c.createLinearGradient(0, 386, 0, ground + 6);
      g.addColorStop(0, '#ff310000');
      g.addColorStop(1, '#fa31069a');
      c.fillStyle = g;
      c.fillRect(x, 386, width, ground - 380);
      c.fillStyle = '#ff5030';
      c.fillRect(x, ground - 2, width, 6);
      for (let dx = 0; dx < width - 8; dx += 15) c.fillRect(x + dx, ground + 4, 8, 4);
    }
    if (a.seedTrial==='canal') canal(c,a,this.reduced?0:now);
    if (!a.seedTrial && a.stage === 1 && this.art === '01' && a.progress) this.sprite('skill/03', a.origin + 525, ground, 58, 58);
    const route = dungeons[this.region]!.route;
    if (a.stage===2 && route?.guest && a.round%3===1) {
      const guest=dungeons.find(d=>d.art===route.guest)!;
      this.glow(a.origin+100,198,54,'#6ddfffbf');
      this.sprite(guest.art==='02'?'boss/02-night':'boss/'+guest.art,a.origin+100,221,80,80,true);
      this.label(guest.boss+'援护',a.origin+100,235,16,'#99fffe');
    }
    if (a.stage===1 && route?.trial==='relay') {
      this.sprite('offhand/02',a.origin+350,ground-60,90,90);
      this.label('星舟 '+a.durability,a.origin+350,ground-48,18,'#a2f8ff');
    }
    if (a.stage === 2 && this.art === '02') {
      const cart: Target = { id: 'cart', name: '蒸汽车长', x: this.cartX(), y: ground - 68,
        kind: 'enemy', hp: a.durability, maxHp: 90, lit: false, radius: 55, burn: 0 };
      const x = cart.x - this.camera;
      this.cartZone = {left:x-80,top:ground-263,right:x+80,bottom:ground-90};
      // The rails are on the raised rear platform. Separate the cart and the
      // first seat visually even when their world x coordinates coincide.
      c.save();
      c.lineWidth = 8; c.lineCap = 'round';
      c.beginPath(); c.moveTo(cart.x - 80, ground - 94); c.lineTo(cart.x + 80, ground - 94);
      c.strokeStyle = '#512407'; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#fed470'; c.stroke();
      c.translate(0, -95);
      this.artboard.enemy(a, cart, this.art, this.cue('cart', now), now, this.reduced);
      c.restore();
      this.label('耐久 ' + a.durability, cart.x, ground - 248, 18, '#fff6a4');
    }
    if (a.stage === 2 && this.art === '06' && a.round<=6) {
      const hit = this.cue('ship', now).kind === 'hit';
      this.label('船体 ' + a.durability, a.origin + 544, ground - 28, hit ? 26 : 19, hit ? '#ff9968' : '#fffcac');
    }
    if (this.reduced || !prefs.petals) return;
    // Faint drifting motes keep the foreground legible even over a dark stage.
    for (let i = 1; i <= 18 * effectScale(); i++) {
      const x = this.camera + (i * 307 + now / 64) % 1280;
      const y = 124 + (i * 79 + now / 109) % 350;
      this.oval(x, y, 2, 2, i % 2 ? '#fff9bb8a' : '#bcffffaa');
    }
  }

  private tagY(t: Target) {
    if (t.kind === 'ground' || t.kind === 'plate') return ground - 72;
    if (t.kind === 'boss') return ground - (t.stance === undefined ? 298 : 257);
    return t.y - t.radius - 23;
  }

  private healthBar(unit: Player | Target, x: number, y: number) {
    const c = this.ctx;
    const enemy = 'kind' in unit;
    const color = enemy || (this.arena.duel && !sameTeam(unit,this.self)) ? '#ff3926' : unit.id === this.selfId ? '#52ed46' : '#29a5ff';
    const width = enemy && unit.kind === 'boss' ? 94 : 68;
    const left = x-width/2, top = y+5;
    c.save();
    c.fillStyle = '#351709';
    c.fillRect(left-3,top-3,width+6,13);
    c.strokeStyle = '#ffd499';
    c.lineWidth = 1;
    c.strokeRect(left-1.5,top-1.5,width+3,10);
    c.fillStyle = color;
    c.fillRect(left,top,width*hpFraction(unit),7);
    c.fillStyle = '#ffffff77';
    c.fillRect(left,top,width*hpFraction(unit),2);
    c.restore();
  }

  private walkingTarget(t: Target, now: number) {
    const walk = this.playback?.actions.find(e=>e.action.kind==='move' && e.action.source===t.id && now>=e.start && now<e.end);
    if (walk?.action.from && walk.action.to) {
      const {from,to} = walk.action;
      return {...t, x:from.x+(to.x-from.x)*clamp((now-walk.start)/(walk.end-walk.start))};
    }
    return t;
  }

  private drawTarget(unitAtRest: Target, now: number) {
    const t=this.walkingTarget(unitAtRest,now);
    const c = this.ctx;
    const selected = t.id === this.target;
    const pulse = this.reduced ? 0 : Math.sin(now / 220);
    const r = t.radius, x = t.x, y = t.y;
    const boss = t.kind === 'boss';
    const unit = boss || t.kind === 'enemy';
    const tag = this.tagY(t);
    c.save();
    if(t.id==='ridge') {
      this.oval(x,ground,r*1.24,11,'#2b172476');
      c.save(); c.translate(x,y); c.scale(r,r);
      for(const side of [-1,1,0]){
        c.save(); c.translate(side*.55,.97); c.rotate(side*.32); c.scale(side?.68:1,side?.68:1);
        c.beginPath(); c.moveTo(-.52,0); c.lineTo(-.65,-1.37); c.lineTo(.06,-2.03);
        c.lineTo(.62,-1.42); c.lineTo(.53,0); c.closePath();
        const ice=c.createLinearGradient(0,-2.03,0,0);
        ice.addColorStop(0,'#eeffff'); ice.addColorStop(.3,'#43c6e8'); ice.addColorStop(1,'#423496');
        c.fillStyle=ice; c.fill(); c.lineWidth=.08; c.strokeStyle='#302567'; c.stroke();
        c.beginPath(); c.moveTo(-.6,-1.36); c.lineTo(.06,-1.04); c.lineTo(.06,-.09);
        c.fillStyle='#80fff673'; c.fill(); c.lineWidth=.05; c.strokeStyle='#e1fffe'; c.stroke();
        c.restore();
      }
      c.restore();
    } else if (unit) {
      const cue = this.cue(t.id, now);
      if(t.poison && t.hp>0) this.label('毒 −'+t.poison.amount+' ×'+t.poison.left,t.x,this.tagY(t)+28,17,'#ffd4ff','#481061');
      if (!t.hp && t.maxHp > 0 && cue.kind !== 'dead' && cue.kind !== 'hit') { c.restore(); return; }
      const head = this.artboard.enemy(this.arena, t, this.art, cue, now, this.reduced);
      if (this.bubble?.id === t.id) this.speaker = head;
      const guarded = boss && t.guarded;
      if (guarded && this.art!=='01') {
        this.oval(x, ground - 128, 144, 133, '#57c7fd31', '#8cf6ff', 4);
        this.sprite('skill/04', x, ground - 34, 50, 50);
      }
      if(boss && !this.playback){
        c.fillStyle='#73190ce6';
        c.beginPath();c.roundRect(x-74,ground-29,148,26,11);c.fill();
        this.label('近身绝击 · 1.5 距',x,ground-16,16,'#fff6bb','#791610');
      }
      this.healthBar(t,x,ground);
      if (t.stance === 0) this.label('已压制', x, tag + 22, 16, '#91fbff');
      if (t.burn) this.label('灼烧 ' + t.burn, x, tag + 25, 17, '#ff9340');
    } else if(seedObject(c,this.arena,t,this.reduced?0:now)) {
      // Keep the shared targeting rings, names and click bounds below.
    } else if (t.kind === 'ground' || t.kind === 'plate') {
      const plate = t.kind === 'plate';
      const highlight = t.lit ? '#fff130' : '#91e4ff';
      const beam = c.createLinearGradient(0, y - 70, 0, y + 8);
      beam.addColorStop(0, 'transparent');
      beam.addColorStop(1, highlight + 'c9');
      c.fillStyle = beam;
      c.fillRect(x - r, y - 70, r * 2, 76);
      this.oval(x, y, r, plate ? 8 : 13, plate ? '#457ab0' : '#65311c', highlight, 4);
      this.oval(x, y, r * .8, 6, t.lit ? '#fbd51a' : '#75dbfc', '#fffbc1');
      if (!plate) {
        c.save();
        c.translate(x, y - 11);
        for (const sign of [-1, 1]) {
          c.save(); c.scale(sign, 1); c.rotate(-.63);
          this.oval(16, 0, 20, 9, t.id === 'left' ? '#9dd613' : '#ffbf17', '#6c4401');
          c.restore();
        }
        c.restore();
      }
    } else if(!twilightSeal(c,this.arena,t,now,this.reduced)) {
      const cy = y + 2 * pulse;
      if (t.lit) this.glow(x, cy, r * 1.65, '#ffde35e6');
      const g = c.createLinearGradient(x, y - r, x, y + r);
      g.addColorStop(0, '#fffcc6'); g.addColorStop(.17, '#f8b827');
      g.addColorStop(.7, '#9b500e'); g.addColorStop(1, '#ffd754');
      this.oval(x, cy, r * .88, r * .88, g, '#854508', 3);
      this.oval(x, cy, r * .74, r * .74, t.lit ? '#93184d' : '#21518a', '#fff3bc');
      if (t.name.includes('方边')) {
        c.lineWidth = 4; c.strokeStyle = '#ffe492';
        c.strokeRect(x - r * .62, cy - r * .62, r * 1.24, r * 1.24);
      }
      const icon = this.mechanism(t);
      if (icon.length > 1) {
        c.save();
        c.beginPath(); c.arc(x, cy, r * .725, 0, 7); c.clip();
        this.sprite(icon, x, cy, r * 1.55, r * 1.55, false, .5);
        c.restore();
      } else this.label(icon, x, cy, 43, '#fff5a2');
    }
    if (selected || t.lit) {
      const radius = r + (boss ? 7 : 1);
      if (t.kind !== 'ground' && t.kind !== 'plate' && !(boss && this.art==='01')) {
        c.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          c.beginPath(); c.arc(x, y, radius + pulse * 2, i * Math.PI / 2 + .4, i * Math.PI / 2 + 1.12);
          c.lineWidth = 7; c.strokeStyle = '#694411b0'; c.stroke();
          c.lineWidth = 4; c.strokeStyle = selected ? '#7affff' : '#fff549'; c.stroke();
        }
      }
      if (tag > 197 && (this.bubble?.id !== t.id || this.el('.mb-bubble').hidden))
        this.label('▼', x, tag - 28 + pulse * 4, 25, selected ? '#7affff' : '#fff14d', '#633813');
    }
    if (unit) this.label(t.name, x, ground + 28, 18, t.guard?'#fff4b2':'#ff5441', '#2b0804', 128);
    else if (t.kind !== 'plate') this.label(t.name, clamp(x, 72, this.arena.width - 72), tag < 170 ? y + r + 21 : tag, 21, t.lit ? '#fff66b' : '#fff', '#41200d', 130);
    c.restore();
  }

  private mechanism(t: Target) {
    if (t.name.includes('月牙')) return '☾';
    if (t.name.includes('根')) return t.name.includes('花') ? '✿' : 'offhand/02';
    if (t.name.includes('羽')) return t.name.includes('收拢') ? '✧' : '≋';
    if (t.name.includes('鳍')) return t.name.includes('缺口') ? '◓' : '◉';
    if (t.name.includes('锁') || t.name.includes('笼')) return 'ui/lock';
    if (t.name.includes('铃')) return 'ui/bell';
    if (t.name.includes('灯')) return 'ui/lantern';
    if (t.name.includes('罐')) return 'ui/hourglass';
    if (t.name.includes('修理')) return 'skill/03';
    if (t.name.includes('夹')) return 'mob/06';
    if (t.name.includes('叶')) return 'offhand/02';
    if (t.name.includes('筐')) return t.id === 'left' ? '●' : '▲';
    if (t.name.includes('台')) return t.id === 'left' ? '♪' : '♫';
    if (t.name.includes('扣')) return 'ui/lock';
    return ['☾', '◆', '✶'][Number(t.id.slice(-1))] ?? '✦';
  }

  private spiritName(p:Player,x:number,y:number,now:number) {
    if(p.vipLevel) battleName(this.ctx,p.vipLevel,p.name,clamp(x,85,this.arena.width-85),y,16,'#0d3267',now,this.reduced);
    else if(this.arena.duel) this.label(p.name,x,y,16,'#d1ffff','#0d3267',100);
    else this.label(p.name,x,y,16,'#a7f6ff','#09284e',94);
  }

  private drawPlayer(p: Player, actor: boolean, now: number) {
    const rival=!!this.arena.duel && !sameTeam(p,this.self);
    if(rival && p.hidden) return;
    if(!p.hp && this.arena.duel && this.cue(p.id,now).kind!=='dead') {
      if(p.soul && this.souls) {
        const at=this.souls.draw(this.ctx,p,p.id===this.selfId,this.reduced?0:now,this.pendingSoulMove);
        this.spiritName(p,at.x,at.y+46,now);
      }
      return;
    }
    if(this.arena.terrain && (p.y??0)>610) return;
    const crawling = this.move?.id === p.id ? this.move : undefined;
    const step = crawling ? crawlProgress(crawling, now) : 1;
    const walking = !this.reduced && crawling && step<1 && crawling.to!==crawling.from;
    let x = crawling ? crawlX(crawling, step) : p.x;
    const feet=crawling?crawlY(crawling,step):p.y??ground;
    // Cull before saving state. Otherwise the frame's restore pops the player
    // state instead of undoing the camera translation. Flights own their path.
    if (!this.playback && Math.abs(x - this.camera - 640) > 960) return;
    const c = this.ctx;
    const bob = this.reduced ? 0 : Math.sin(now / 390);
    const cue = this.cue(p.id, now);
    c.save();
    if (cue.kind === 'dead') {
      c.globalAlpha = 1 - cue.t;
      drawAvatar(c, p.look ?? presetLook(p.outfit), { x: clamp(p.x - 40, 55, this.arena.width - 90), y: feet,
        pose: 'prone', height: 60, hurt: 1, right: p.facing === 1 });
      c.restore();
      return;
    }
    if (!p.hp) {
      const y = 345 + bob * 9;
      this.glow(p.x, y, 60, '#8bfcff');
      c.globalAlpha = .67;
      drawAvatar(c, p.look ?? presetLook(p.outfit), { x: p.x, y: y + 44, height: 70.4, pose: 'stand', time: this.reduced ? 0 : now, spirit: true });
      if (p.pet) this.artboard.pet(p, p.x + 40, y + 10, 1, 34, { kind: 'idle', t: 0 }, now, this.reduced);
      c.restore();
      this.spiritName(p,p.x,y+50,now);
      return;
    }
    const flight=this.playback?.actions.find(e=>e.action.source===p.id && e.action.flight);
    const route=flight?.action.flight;
    let lift=0;
    if (route && flight) {
      const u=flightProgress(route,now-flight.start,flight.end-flight.start);
      const path=route.path, pos=u*(path.length-1);
      const index=Math.min(path.length-2,Math.floor(pos)), from=path[index]!, to=path[index+1]!;
      const xx=from.x+(to.x-from.x)*(pos-index), yy=from.y+(to.y-from.y)*(pos-index);
      if (u<1 && u>0) {
        c.save();
        c.translate(xx,yy);
        c.rotate(Math.atan2(to.y-from.y,to.x-from.x));
        c.shadowBlur=11; c.shadowColor='#58ddff';
        drawPaperPlane(c);
        c.restore();
      }
      // The character follows only a confirmed landing. On wall contact slide vertically.
      if (route.hit && (u===1 || (route.wallIndex !== undefined && pos>=route.wallIndex))) {
        x=flight.action.to!.x;
        lift=feet-(u===1?flight.action.to!.y:yy);
      }
    }
    const replay=this.replay?.shot.playerId===p.id ? this.replay : undefined;
    const cast=replay && !this.reduced ? throwFrame(replay.shot,now-replay.start,{x,y:feet}) : undefined;
    const currentShot = replay && now >= replay.start && (now < replay.impact || !!cast);
    const wave=replay && currentShot ? currentWave(replay,now) : undefined;
    const dir = currentShot ? replay.shot.direction : actor && p.id === this.selfId ? this.aim.direction : p.facing;
    const group = this.arena.players.filter(o => o.hp && Math.abs(p.x - o.x) < 150 && o.id !== this.active.id);
    const nearby = Math.abs(this.active.x - p.x) < 104;
    const offset = actor || this.arena.terrain ? 0 : (nearby ? 37 : 0) + Math.max(0, group.findIndex(o => o.id === p.id)) * 13;
    const y = feet - offset - lift;
    // Keep the face anchored to the hit point even at the arena edges.
    const aiming = actor && this.mine;
    if (aiming) drawAimFan(c, { x, y: y - 42 }, dir, centerAngleRange(this.self.weapon, this.pattern), this.centerAngle, this.arena.width);
    c.save();
    if (p.hidden) c.globalAlpha *= .52;
    const falls=this.playback?.falls ?? this.liveVolley?.track?.falls;
    const breach=falls?.find(f=>f.target===p.id && f.fatal && f.at<=now);
    if(breach && !this.reduced) {
      const fall=clamp((now-breach.at)/(600*(this.playback?.catchupScale??1)));
      c.translate(x,y-34);
      c.rotate(-dir*fall*1.25);
      c.scale(1-.37*fall,1-.37*fall);
      c.translate(-x,34-y);
      c.globalAlpha*=1-fall*fall;
    }
    const charge = actor && (this.gesture?.role === 'charge' || !!this.charging);
    const pulse=this.petCasts?.get(p.id);
    if (pulse) {
      const elapsed=(now-pulse.start)/950;
      if (elapsed>=1) this.petCasts!.delete(p.id);
      else if (elapsed>=0) drawPetCast(c,pulse.species,x,y,elapsed,this.reduced);
    }
    if (p.shield || p.ward || p.barrier || p.rooted || p.protection) {
      this.oval(x + playerLayout(x, dir, this.arena.width).center, y - 35, 68, 46, '#38affc54', '#bdffff', 3);
    }
    const strength = this.gesture?.role === 'charge' ? this.power / 100 : chargePower(now - this.chargeStart) / 100;
    if (!actor && this.arena.players.some(o => o.id === this.active.id && Math.abs(o.x - x) < 35)) c.globalAlpha *= .62;
    const away=p.pet && (replay?.shot.skill==='pet' && now>=replay.start && now<replay.impact ||
      this.petStrikes.some(fx=>fx.owner.id===p.id && now>=fx.start && now<fx.impact));
    if (p.pet && !away) {
      const petCue: ArtCue = pulse && now-pulse.start<640 ? {kind:'cast',t:(now-pulse.start)/640} :
        cue.kind === 'hit' || cue.kind === 'heal' ? cue :
        step < 1 ? { kind: 'move', t: step } : { kind: 'idle', t: 0 };
      const position=petPosition(x,y,dir,this.arena.width);
      this.artboard.pet(p,position.x,position.y,dir,actor?82:54,petCue,now,this.reduced);
    }
    const weapon: ArtCue = charge ? { kind: 'charge', t: strength } :
      cast && cast.t<0 ? {kind:'charge',t:cast.coil} :
      cast ? {kind:'attack',t:cast.t/500} : currentShot ? {kind:'idle',t:0} : {...cue};
    weapon.angle = cast ? cast.bullet.angle + 24*cast.coil - 12*cast.extend :
      wave?.focus.angle ?? (actor && this.canAimVolley ? this.dialCenter : actor ? this.centerAngle : p.lastAim?.angle ?? 38);
    this.playerArt.draw(c, p, x, y, dir, actor, weapon, {
      time: this.reduced ? 0 : now, charge: charge ? strength : 0, walk: walking ? step : undefined,
      hurt: cue.kind === 'hit' ? 1 - cue.t : 0,
      fire: cast?.recoil ?? 0,
      aim: actor ? this.centerAngle / 90 : 0, guard: p.shield || p.protection || p.barrier || p.ward ? 1 : 0,
      victory: this.arena.status === 'won' && (!this.arena.duel || duelWon(this.arena,p.id)) ? 1 : 0,
    }, now, this.reduced, this.arena.width, cast);
    c.restore();
    if(breach || this.arena.terrain && y>520) return;
    this.healthBar(p,x,y);
    const name=p.name+(p.guide?' ✧':'');
    const nameX=clamp(x,85,this.arena.width-85);
    if(this.arena.duel || actor) {
      const nameY=this.arena.duel?y+(p.vipLevel?31:26):y-146-(aiming?46:0);
      const outline=rival?'#911b20':'#003858', size=this.arena.duel?19:20;
      if(p.vipLevel) battleName(c,p.vipLevel,name,nameX,nameY,size,outline,now,this.reduced);
      else this.label(name,nameX,nameY,size,rival?'#ffd2ae':this.arena.duel?'#dbffef':'#eaffff',outline,150);
    }
    if (actor) {
      const liftTag = aiming ? 46 : 0;
      this.label('▼', x, y - 124 - liftTag + bob * 4, 24, rival?'#ff7d78':'#32ceff', rival?'#8c092a':'#083f8a');
      if (aiming) {
        const cx = clamp(x-dir*27,48,this.arena.width-48);
        this.label('上回合 ' + (p.lastAim?.angle ?? 0) + '°', cx, y - 142, 16, '#fff', '#1d1518');
        c.beginPath();
        c.roundRect(cx - 35, y - 129, 70, 37, 8);
        c.fillStyle = '#18141bd6'; c.fill();
        this.label(this.centerAngle + '°', cx, y - 111, 27, '#fff', '#100e0e');
      }
      if (p.poison) this.label('毒 −'+p.poison.amount+' ×'+p.poison.left,clamp(x + dir * 100, 50, this.arena.width - 122),y-164,17,'#f4c6ff','#4a1869');
      if (p.protection) this.label('反击盾 +' + p.protection + (this.arena.round > this.arena.phaseRound ? ' · 本轮' : ' · 下轮'), clamp(x + 128, 84, this.arena.width - 120), y - 191, 17, '#a5ffff', '#17416a');
    }
    c.restore();
  }

  // Optional assistance marks destinations separately from the straight angle indicator.
  private previewLandings() {
    if(this.flying) return;
    const a = this.arena;
    const power = this.gesture?.role === 'charge' || this.locked ? this.power : this.aim.power;
    const { angle, direction } = this.aim;
    const key = [a.turn, a.seq, this.self.x, angle, power, direction, this.pattern.fork].join('-');
    if (this.prediction !== key) {
      this.prediction = key;
      this.predicted = comboAngles(this.self.weapon, angle, this.pattern).map(value => trajectory(a, value, power, direction));
    }
    for (const {path,hit,offMap} of this.predicted) {
      const end=path.at(-1);
      if (end && !offMap) this.oval(end.x, end.y, 12, 12, '#fff4', hit ? '#acff29' : '#ffc24e', 4);
    }
  }

  private drawShot(replay: Replay, now: number) {
    const { shot, player, start } = replay;
    if (now < start) return;
    if (now >= replay.end) { this.replay = undefined; return; }
    const bullets = shot.bullets;
    const elapsed=now-start, fallback=fallbackMs(replay);
    const nuke=!!shot.soul?.nuke;
    if(shot.skill==='pet' && !nuke) {
      drawPetShell(this.ctx,player,shot,this.image(petArt(player)),elapsed,fallback,this.arena.width,this.reduced);
    } else this.artboard.volley(player,bullets,elapsed,fallback,this.reduced,shot.skill,nuke);
    if(shot.soul?.guide) {
      const c=this.ctx;
      c.save();
      c.lineWidth=3;
      c.strokeStyle='#6affff';
      c.shadowBlur=9;c.shadowColor=c.strokeStyle;
      const r=nuke?48:26;
      for(const point of livePoints(replay,now)) {
        c.beginPath();c.arc(point.x,point.y,r,0,Math.PI*2);c.stroke();
        for(let i=0;i<4;i++){
          const angle=i*Math.PI/2;
          c.beginPath();
          c.moveTo(point.x+Math.cos(angle)*(r-7),point.y+Math.sin(angle)*(r-7));
          c.lineTo(point.x+Math.cos(angle)*(r+7),point.y+Math.sin(angle)*(r+7));c.stroke();
        }
      }
      c.restore();
    }
    const wave=currentWave(replay,now);
    if(wave.elapsed>=0 && replay.launched!==wave.index) {
      replay.launched=wave.index;
      if(wave.elapsed<240) gameAudio.launch(player.weapon,shot.skill==='ultimate');
    }
    // Coalesce simultaneous sounds, never suppress a later fork impact.
    let sound=false;
    for(const [i,b] of bullets.entries()) {
      if(b.offMap || (replay.sounded & (1<<i))) continue;
      const after=elapsed-arrivalMs(b,fallback);
      if(after<0) continue;
      replay.sounded|=1<<i;
      if(after<250) sound=true;
    }
    if(sound) gameAudio.impact(player.weapon,shot.skill==='ultimate',nuke);
  }

  private positionTools(a: Arena) {
    const near=a.terrain ? a.players.some(p=>{
      const x=p.x-this.camera;
      return p.hp && (!p.hidden || sameTeam(p,this.self)) && x>1100 && x<1330;
    }) : this.self.x-this.camera>1060;
    this.root.classList.toggle('mb-near-right',near);
  }

  private updateCamera(a: Arena, now: number) {
    const focus = this.watch ? a.players.find(p => p.id === this.watch) ?? this.active : this.active;
    const move = this.move;
    let x = move?.id === focus.id ? crawlX(move,crawlProgress(move,now)) : focus.x;
    const replay = this.replay;
    const flight = this.playback?.actions.find(t => t.action.flight && t.start <= now && t.end >= now);
    const live=replay && now>=replay.start && now<replay.impact ? livePoints(replay,now) : [];
    let tracking = false;
    const launch=replay ? replay.start+replay.shot.bullets[0]!.delay : Infinity;
    if (replay && (a.duel ? replay.start : launch) <= now && replay.end > now && replay.track.length) {
      const wave=currentWave(replay,now,true);
      x=atProgress(wave.focus.path,flightProgress(wave.focus,wave.elapsed,fallbackMs(replay)));
      // Keep a distant impact in view across repeated shots at the same spot.
      if(a.terrain && wave.index>0) {
        const first=replay.track.at(-1)!, next=wave.focus.path.at(-1)!;
        if(Math.abs(first.x-next.x)<320) x=next.x;
      }
      tracking = true;
    } else if (flight) {
      const point=flightPoint(flight.action.flight!,now-flight.start,flight.end-flight.start);
      x=point.x;
      if(now<flight.end) live.push(point);
      tracking = true;
    }
    const ram=this.petStrikes?.find(fx=>now>=fx.start && now<fx.impact+160);
    if(ram) {
      x=ram.to.x;
      tracking=true;
    }
    // An invisible shooter's trajectory cannot guide the camera. Follow
    // visible drops instead, and hold on any breach until the fall ends.
    const falls=this.playback?.falls ?? this.liveVolley?.track?.falls;
    if(falls) for(const fall of falls) {
      if(fall.at>now) break;
      if(!fall.fatal && replay) continue;
      const player=a.players.find(p=>p.id===fall.target);
      if(player) { x=player.x; tracking=true; }
      if(fall.fatal) break;
    }
    if(!tracking && this.self.soul && !this.watch) x=this.self.x;
    const follow = this.watch && this.watch !== this.self.id && !tracking
      ? viewportX(a.width,x) : followX(a,x,tracking);
    // No camera excursion for a shot already visible in the home view.
    // Otherwise ease through the return instead of snapping on the next poll.
    const home=followX(a,focus.x);
    const goal=tracking && a.terrain ? viewportX(a.width,x)
      : tracking && x>=home+67 && x<=home+1160 ? home : follow;
    const dt=now-this.cameraAt;
    const speed=2.2/(this.playback?.catchupScale??1);
    let limit=this.cameraAt?Math.max(1,Math.min(56,dt)*speed):a.width;
    // A spectator can be looking a full screen away. Use the windup
    // to reach the firing hand before the projectile leaves it.
    if(a.duel && replay && now>=replay.start && this.cameraAt<launch)
      limit=Math.max(limit,Math.abs(goal-this.camera)*Math.min(1,dt/(launch-this.cameraAt)));
    // Staggered volleys and souls need a stable view of the landing area.
    // The minimap tracks world coordinates throughout a camera excursion.
    const climb=a.partySize===8 && a.terrain && !this.reduced && this.manual==null && !this.self.soul &&
      !replay?.shot.bullets.some(b=>b.delay!==replay.shot.bullets[0]!.delay);
    this.lift=climb ? highlandLift(this.lift,live,dt) : 0;
    this.cameraAt=now;
    const camera = Math.round(this.manual ?? (this.camera + clamp(goal-this.camera,-limit,limit)));
    if (camera !== this.camera) {
      this.camera = camera;
      this.positionTools(a);
    }
    this.map.paint(a,this.region,camera,this.image(this.scenePath),this.target,this.selfId);
    this.map.flights(a,live);
    const dest = a.targets.find(t => t.id === (this.target || a.recommended));
    const button = this.el('.mb-offscreen');
    const left = dest && dest.x < camera;
    button.hidden = !dest || !!this.playback || (!left && dest.x <= camera + 1280);
    if (!button.hidden && dest) {
      this.locator = dest.id;
      button.classList.toggle('left',!!left);
      this.write('.mb-offscreen',(left?'◀ ':'')+dest.name+(left?'':' ▶'));
    }
    return live;
  }
}
