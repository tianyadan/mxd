import { planeRoute, wallTop, wallX } from '../assets/scripts/online/arena-aim';
import { actionDelay, moveRange, toolsCost, comboPrices, perBullet } from '../assets/scripts/online/combat';
import { chargeCycleMs, nextActor, comboAngles, comboCost, petSkill, petTraits, aim, angleRange, chargePower, dungeons, ground, trajectory } from '../assets/scripts/online/arena';
import type { Aim, Arena, ArenaAction, BattleEvent, Combo, Direction, Flight, Player, Point, Shot, Target } from '../assets/scripts/online/arena';

import { tile } from './skill-art';
import { BattleArt, type ArtCue } from './battle-art';
import { drawAvatar } from './avatar';
import { BattlePlayer, playerLayout } from './battle-player';
import { presetLook } from '../assets/scripts/online/look';
import { threatens, projectedLoss } from '../assets/scripts/online/arena-enemies';
import type { Room, Input } from '../assets/scripts/online/protocol';

type Command = Input;
type Help = Extract<ArenaAction, { type: 'assist' }>['skill'];
type Move = Extract<ArenaAction, { type: 'skill' }>['skill'] | 'basic' | 'ultimate' | 'fire';
type Replay = { shot: Shot; player: Player; start: number; impact: number; sounded: boolean };
type TimedEvent = { action: BattleEvent; start: number; end: number; at: number; shown: boolean };
type Presentation = { end: number; actions: TimedEvent[] };
type Bubble = { id: string; text: string; until: number; warning: boolean };
const clearCombo = (): Combo => ({ extra: 0, fork: false, boost: 0 });
const difficultyTitles = { easy: '简单', normal: '普通', hard: '困难' };
const boostLevels = [10, 20, 30, 40, 50];
const cards = [
  ['plus1', 'Z', '+1', '追加', comboPrices.extra[1]!], ['plus2', 'X', '+2', '追加', comboPrices.extra[2]!],
  ['fork', 'C', '⋔', '三叉', comboPrices.fork], ['boost', 'V', '↑', '增伤', 0],
] as const;
type Card = typeof cards[number][0];
type Gesture = { frozen?: number; id: number | 'space'; started: number; role: 'charge' | 'dial' | 'field' };
type FloatText = Point & { start: number; text: string; color: string; id: string };

const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));
const pad = (n: number) => String(n).padStart(2, '0');
const src = (name: string) => '/game-art/' + name + '.webp';
const artKey = (p: Player) => p.weapon + '-' + pad(Math.min(p.form, 4) + (p.form === 6 ? 2 : 1));
const skills: Record<Move, string> = {
  basic: '种子弹', fire: '星火果', heal: '回春芽', shield: '叶片盾', dew: '露滴', pet: '宠物', offhand: '副手', ultimate: '必杀',
};
const aids: Record<Help, string> = { guide: '引路', shield: '微光护佑', heal: '暖芽' };
const costs = { basic: 0, fire: 2, heal: 2, shield: 1, dew: 2 };
const aidCosts = { guide: 1, shield: 1, heal: 2 };
const icons = { basic: '01', fire: '02', heal: '03', shield: '04', dew: '05' };
function background(a: Arena, region: number) {
  const deck = dungeons[region]!.deck[a.stage - 1]!;
  return { y: Math.min(0, ground - deck), height: Math.max(720, Math.round(720 * ground / deck)) };
}
const speed = 45;
const radians = Math.PI / 180;
const chargeKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
const keys = [...chargeKeys, 'Space', 'Escape', 'Enter', 'KeyT', 'KeyQ', 'KeyE', 'KeyR', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'Backspace'];

// The DOM owns the stable control targets; polling must never replace a held button.
const markup = `
  <canvas class="mb-scene" width="1280" height="720" aria-label="战场，点击敌人或机关瞄准"></canvas>
  <div class="mb-map"><b class="mb-title"></b><canvas width="206" height="60"></canvas></div>
  <button class="mb-gear" aria-label="战斗菜单" title="战斗菜单 (Esc)"></button>
  <div class="mb-team"></div>
  <div class="mb-top">
    <div class="mb-portrait"><img alt=""></div><div class="mb-ribbon"></div>
    <div class="mb-gauge"><i></i><b></b><em></em></div>
    <div class="mb-turn"><span class="mb-wind"></span><span class="mb-wind-old"></span><span class="mb-next"></span></div>
  </div>
  <b class="mb-clock" role="timer"></b>
  <div class="mb-used" aria-label="本次技能"></div>
  <div class="mb-quest"><div><b class="mb-round"></b><b class="mb-stage"></b></div>
    <div class="mb-goal"></div><div class="mb-task"></div><div class="mb-alert"></div>
  </div>
  <div class="mb-note" role="status"></div>
  <div class="mb-bubble" hidden></div>
  <button class="mb-recap" hidden>跳过演出</button>
  <div class="mb-live">
    <div class="mb-cards">
      ${cards.map(([key, hotkey, glyph, caption, cost]) => `<button data-combo="${key}" aria-label="${caption} ${glyph}" title="${caption} ${glyph}（${hotkey}）">
        <b>${tile(key)}</b><em>${hotkey}</em><small>${cost || '⌄'}</small></button>`).join('')}
    </div>
    <div class="mb-boost" hidden>
      ${boostLevels.map(boost => `<button data-boost="${boost}" aria-label="增伤 ${boost}%">${tile('boost',boost)}<small>体力 ${comboCost({ ...clearCombo(), boost })}</small></button>`).join('')}
    </div>
    <div class="mb-load"><span></span><button class="mb-clear" title="清空组合 (Backspace)">清空</button></div>
    <button class="mb-item" hidden><img alt=""><span></span></button>
    <button class="mb-fly" title="调整角度后蓄力发射，落地后移动"></button>
    <button class="mb-hide" title="躲避本轮单体点名，范围攻击仍能命中"></button>
    <button class="mb-refill"  hidden>练习满怒</button>
    <div class="mb-moves">
      <button data-step="-1" title="向左移动 (Q)" aria-label="向左移动">◀</button>
      <button class="mb-face" title="切换朝向 (A / D)">转向</button>
      <button data-step="1" title="向右移动 (E)" aria-label="向右移动">▶</button>
    </div>
    <button class="mb-dial" title="拖动调角，也可按 ↑ ↓" aria-label="角度盘">
      <canvas width="190" height="145"></canvas><b></b>
    </button>
    <div class="mb-actions"></div>
    <div class="mb-ruler">
      <div class="mb-scale">
        ${Array.from({ length: 11 }, (_, i) => `<i style="left:${i * 10}%">${i * 10}</i>`).join('')}
      </div>
      <div class="mb-power"><i></i><s></s><b></b><em></em></div>
    </div>
    <div class="mb-vitals">${['生命', '体力', '移动', '能量'].map((name, index) => `<div class="mb-value mb-v${index}"><span>${name}</span><div><i></i><b></b></div></div>`).join('')}</div>
    <button class="mb-skip">跳过 ▶</button>
    <button class="mb-ultimate" title="必杀 (R)"><span>必杀</span><b></b></button>
    <button class="mb-shoot" aria-label="按住蓄力" title="按住蓄力，松开发射 (空格)"><b></b><span></span></button>
  </div>
  <div class="mb-spirit" hidden>
    <div class="mb-energy">精灵助战<b></b><small></small></div>
    ${(['guide', 'shield', 'heal'] as const).map((key, i) => `<button data-aid="${key}"><img src="${src('skill/' + ['05', '04', '03'][i])}" alt="">${aids[key]} · ${aidCosts[key]}</button>`).join('')}
    <div class="mb-helper"><button class="mb-lock"></button><button class="mb-give"></button></div>
  </div>
  <div class="mb-prompt" aria-live="polite"></div>
  <div class="mb-overlay" hidden>
    <section role="dialog" aria-modal="true" aria-label="战斗菜单">
      <h2>战斗手册</h2>
      <p class="mb-rule"></p>
      <p class="mb-instructions"></p>
      <p>Q / E 或 ← → 移动　A / D 转向　↑ ↓ 调角　T 切换目标<br>数字键选技能　R 必杀　Enter 确认即时技能<br>Z / X 追加　C 三叉　V 增伤　退格清空组合<br>连发每多命中一拍削甲 65，三叉同拍只算一次。<br>隐身仅半透明，副本敌人可见，纸飞机消耗本次行动。D 越低越快。</p>
      <div class="mb-switches"><button class="mb-sound"></button><button class="mb-motion"></button><button class="mb-auto"></button></div>
      <div class="mb-log"></div>
      <div class="mb-reminder"></div>
      <footer><button class="mb-exit">退出战斗</button><button class="mb-return">继续战斗</button></footer>
    </section>
  </div>`;

export class BattleView {
  private readonly root = document.createElement('section');
  private readonly listeners = new AbortController();
  private readonly images = new Map<string, HTMLImageElement>();
  private readonly ctx: CanvasRenderingContext2D;
  private readonly board: HTMLCanvasElement;
  private readonly fire: HTMLButtonElement;
  private readonly artboard: BattleArt;
  private readonly playerArt = new BattlePlayer(name => this.image(name));
  private arena!: Arena;
  private latest!: Arena;
  private room?: Room;
  private selfId = '';
  private playback?: Presentation;
  private waitingUntil = 0;
  private combo = clearCombo();
  private bubble?: Bubble;
  private speech = new Map<string, number>();
  private recap: string[] = [];
  private sidePaths: Flight[] = [];
  private scenePath = '';
  private effects = new Map<string, { start: number; end: number; cue: ArtCue }>();

  private flying=false;
  private cardOpen = false;
  private chargeStart = 0;
  private self!: Player;
  private active!: Player;
  private region = 0;
  private art = '';
  private mode: Move = 'basic';
  private options: Move[] = [];
  private aid: Help = 'guide';
  private target = '';
  private friend = '';
  private watch = '';
  private aim: Aim = { angle: 48, power: 50, direction: -1 };
  private predicted: Flight = { path: [], hit: '' };
  private prediction = '';
  private auto = false;
  private assistAim = true;
  private gesture?: Gesture;
  private deadline = 0;
  private soundedSeconds = new Set<number>();
  private charging = '';
  private locked = false;
  private menu = false;
  private mute = false;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private audio?: AudioContext;
  private frame = 0;
  private replay?: Replay;
  private move?: { id: string; from: number; to: number; start: number };
  private floats: FloatText[] = [];
  private noteUntil = 0;
  private previewPower = -1;
  private currentPower = 0;
  private disposed = false;

  constructor(host: HTMLElement, private readonly send: (action: Command) => Promise<void>, private readonly leave: () => void) {
    this.root.className = 'mb';
    this.root.innerHTML = markup;
    host.append(this.root);
    this.board = this.el<HTMLCanvasElement>('.mb-scene');
    this.ctx = this.board.getContext('2d')!;
    this.artboard = new BattleArt(this.ctx, name => this.image(name));
    this.fire = this.el<HTMLButtonElement>('.mb-shoot');
    this.bind();
    this.frame = requestAnimationFrame(this.paint);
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
      item = new Image();
      item.src = src(name);
      this.images.set(name, item);
    }
    return item;
  }

  private get mine() {
    return !this.playback && !this.waitingUntil && this.deadline > performance.now() && this.arena?.status === 'playing' && this.self.hp > 0 && this.arena.active === this.self.id;
  }

  private get ready() {
    return this.mine && !this.locked && !this.menu && !this.gesture;
  }

  private get instant() {
    return this.mode !== 'basic' && this.mode !== 'fire' && this.mode !== 'ultimate';
  }

  private get power() {
    return this.gesture?.role === 'charge' ? chargePower(performance.now() - this.gesture.started) : this.currentPower;
  }

  // The wire snapshot is authoritative. Keep the displayed copy separate while
  // individual effects are applied, so a heal and a hit never collapse to a net delta.
  update(arena: Arena, selfId: string, remainingMs: number, chargingId: string, room?: Room) {
    if (this.disposed || !arena.players.some(p => p.id === selfId)) return;
    const now = performance.now(), previous = this.latest;
    const first = !previous || previous.dungeonId !== arena.dungeonId || previous.stage !== arena.stage ||
      (!!room && room.match !== this.room?.match);
    if (!first && previous.seq > arena.seq) return;
    const fresh = !first && arena.seq > previous.seq;
    const events = fresh ? arena.events.filter(e => e.seq > previous.seq) : [];
    const span = events.reduce((ms, e) => ms + e.duration, 0);
    const left = room?.playbackMs ?? span;
    this.selfId = selfId;
    this.room = room;
    this.latest = arena;
    const actionableMs=chargingId ? chargeCycleMs-(room?.chargeMs ?? 0) : remainingMs;
    this.deadline = actionableMs > 0 ? now + actionableMs + left : 0;
    if (this.charging !== chargingId) this.chargeStart = now - (room?.chargeMs ?? 0);
    this.charging = chargingId;
    this.waitingUntil = left > 0 ? now + left : 0;
    if (first) {
      this.region = Math.max(0, dungeons.findIndex(d => d.id === arena.dungeonId));
      this.art = dungeons[this.region]!.art;
      this.move = this.playback = this.replay = this.bubble = undefined;
      this.floats = [];
      this.recap = [];
      this.assistAim = arena.difficulty === 'easy';
      this.speech.clear();
      this.effects.clear();
      this.noteUntil = 0;
      this.watch = '';
    }
    if (fresh) {
      this.record(events);
      // Ignore missing history after an extended disconnect. Only the current
      // segment can be replayed against the preceding snapshot.
      if (left && span && events[0]?.seq === previous.seq + 1 && span <= left + 1200) {
        this.startPlayback(previous, events, now + left - span, now + left);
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
    if (first && chargingId === selfId && this.mine) this.commit({ type: 'cancel' });
  }

  private present(first = false) {
    const before = this.arena, arena = this.latest;
    const next = first || before.turn !== arena.turn || before.active !== arena.active || before.status !== arena.status;
    this.arena = arena;
    this.self = arena.players.find(p => p.id === this.selfId)!;
    this.active = arena.players.find(p => p.id === arena.active) ?? this.self;
    if (first) this.prepare();
    if (next) {
      this.soundedSeconds.clear();
      this.flying=false;
      this.gesture = undefined;
      this.currentPower = 0;
      this.combo = clearCombo();
      this.cardOpen = false;
      this.mode = 'basic';
      this.friend = this.self.id;
      this.aid = this.active.guide ? 'shield' : 'guide';
      this.choose(this.assistAim ? arena.recommended : '', false);
      this.prediction = '';
      if (first || before.round !== arena.round) this.warn();
    } else {
      const oldX = before.players.find(p => p.id === this.active.id)?.x;
      if (oldX !== undefined && oldX !== this.active.x) {
        this.move = { id: this.active.id, start: performance.now(), from: oldX, to: this.active.x };
      }
      if ((oldX !== this.active.x || before.recommended !== arena.recommended) && !this.gesture) {
        if (this.assistAim || this.target) this.choose(this.assistAim ? arena.recommended : this.target, false);
        this.prediction = '';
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
    this.listeners.abort();
    this.root.remove();
    this.images.clear();
    void this.audio?.close().catch(() => undefined);
  }

  private prepare() {
    const a = this.arena;
    const scene = this.scenePath = 'stage/' + this.art + '-' +
      (a.difficulty === 'hard' && a.stage === 2 && this.art === '02' ? 'night' : a.stage);
    this.root.style.backgroundImage = 'url("' + src(scene) + '")';
    const { y, height } = background(a, this.region);
    this.root.style.backgroundPosition = 'center ' + y + 'px';
    this.root.style.backgroundSize = '1280px ' + height + 'px';
    this.root.classList.toggle('mb-ground', a.targets.some(t => t.kind === 'plate' || t.kind === 'ground'));
    const portrait = (a.stage === 1 ? 'mob/' : 'boss/') + this.art + (this.art === '02' && a.stage === 2 ? '-night' : '');
    this.el<HTMLImageElement>('.mb-portrait img').src = src(portrait);
    this.write('.mb-title', difficultyTitles[a.difficulty] + ' · ' + dungeons[this.region]!.stages[a.stage - 1]!);
    for (const path of [scene, 'mob/' + this.art, 'boss/' + this.art, 'ui/fire-down']) this.image(path);
    const team = this.el('.mb-team');
    team.replaceChildren();
    for (const p of a.players) {
      for (const path of ['prone/' + p.outfit, 'hero/' + p.outfit, 'weapon/' + artKey(p), 'vfx/' + artKey(p)]) this.image(path);
      if (p.pet) this.image('pet/' + p.pet);
      if (p.trial) this.image('relic/' + p.trial);
      const button = document.createElement('button');
      button.innerHTML = '<canvas width="84" height="84"></canvas><span></span><small></small>';
      button.querySelector('span')!.textContent = p.name;
      button.title = p.name;
      button.onclick = () => this.chooseFriend(p.id);
      team.append(button);
    }
    team.hidden = a.players.length === 1;
    const available = this.self.skills;
    this.options = ['basic'];
    for (const name of available ?? ['fire', 'heal', 'shield', 'dew']) {
      if (name === 'fire' || name === 'heal' || name === 'shield' || name === 'dew') this.options.push(name);
    }
    if (this.self.offhand) this.options.push('offhand');
    if (this.self.pet) this.options.push('pet');
    const row = this.el('.mb-actions');
    row.replaceChildren();
    this.options.forEach((key, i) => {
      const item = document.createElement('button');
      const picture = key === 'pet' ? 'pet/' + this.self.pet : key === 'offhand' ? 'offhand/' + this.self.offhand
        : key === 'ultimate' ? 'ui/ultimate' : 'skill/' + icons[key];
      item.innerHTML = '<img alt=""><b></b><i></i><span></span>';
      item.querySelector('img')!.src = src(picture);
      item.querySelector('b')!.textContent = String(i + 1);
      item.querySelector('span')!.textContent = skills[key];
      item.setAttribute('aria-label', skills[key]);
      item.onclick = () => this.select(key);
      row.append(item);
    });
  }

  private startPlayback(previous: Arena, events: BattleEvent[], start: number, end: number) {
    this.gesture = undefined;
    this.flying=false;
    this.cardOpen = false;
    this.currentPower = 0;
    this.arena = { ...previous, players: previous.players.map(p => ({ ...p })), targets: previous.targets.map(t => ({ ...t })) };
    this.self = this.arena.players.find(p => p.id === this.selfId)!;
    this.active = this.arena.players.find(p => p.id === previous.active) ?? this.self;
    this.move = undefined;
    this.bubble = undefined;
    const shot = this.latest.lastShot;
    let cursor = start;
    const actions: TimedEvent[] = [];
    for (const e of events) {
      const from = cursor;
      cursor += e.duration;
      if (e.kind === 'shoot' && shot && shot.turn === e.turn) {
        const shooter = previous.players.find(p => p.id === e.source);
        if (shooter) this.replay = { shot, player: shooter, start: from, impact: cursor, sounded: false };
      }
      let at = cursor;
      if (this.replay && this.replay.shot.turn === e.turn && e.bullet !== undefined) {
        const shots = this.replay.shot.bullets;
        const bullet = shots[e.bullet];
        if (bullet) at = this.replay.impact - shots[shots.length - 1]!.delay + bullet.delay;
      }
      actions.push({ action: e, start: from, end: cursor, at, shown: false });
    }
    this.playback = { end, actions };
    this.combo = clearCombo();
    this.noteUntil = 0;
    this.refresh();
  }

  private record(events: BattleEvent[]) {
    for (const e of events) {
      if ((e.kind === 'move' && !e.flight) || e.kind === 'shoot' || (e.kind === 'miss' && e.text === '已击败')) continue;
      const who = e.source === 'burn' ? '灼烧' : e.source==='poison'?'毒素':this.nameFor(e.source), whom = this.nameFor(e.target);
      const value = e.before !== undefined && e.after !== undefined ? ' ' + e.before + ' → ' + e.after : '';
      const line = [who, whom && whom !== who ? '→ ' + whom : '', e.text ?? e.bubble ?? '', value].filter(Boolean).join(' ');
      if (line) this.recap.push('第' + e.round + '轮　' + line);
    }
    this.recap = this.recap.slice(-12);
    this.write('.mb-log', this.recap.slice(-3).join('\n'));
  }

  private nameFor(id: string) {
    if (id === 'cart') return '蘑菇车';
    if (id === 'ship') return '飞船';
    return this.arena.players.find(p => p.id === id)?.name ??
      this.arena.targets.find(t => t.id === id)?.name ??
      this.latest.targets.find(t => t.id === id)?.name ?? '';
  }

  // The escort travels on a raised, foreshortened track. Draw its losses and
  // attack target on that same track rather than over the first player's face.
  private cartX(step: number) { return 379 + 223 * step; }

  private pointFor(id: string): Point | undefined {
    const p = this.arena.players.find(p => p.id === id);
    if (p) return { x: p.x, y: ground - 55 };
    if (id === 'cart') return { x: this.cartX(this.arena.progress), y: ground - 166 };
    if (id === 'ship') return { x: 535, y: ground - 145 };
    return this.arena.targets.find(t => t.id === id) ?? this.latest.targets.find(t => t.id === id);
  }

  private tickPlayback(now: number) {
    let refresh = false;
    if (this.playback) {
      for (const t of this.playback.actions) {
        if (t.shown || now < t.at) continue;
        t.shown = true;
        this.effect(t.action, t.at);
        refresh = true;
      }
      if (now >= this.playback.end) return this.finishPlayback(false);
    } else if (this.waitingUntil && now >= this.waitingUntil) {
      this.waitingUntil = 0;
      refresh = true;
    }
    if (refresh) this.refresh();
  }

  private finishPlayback(skip: boolean) {
    if (skip) {
      this.replay = undefined;
      this.floats = [];
      this.bubble = undefined;
      this.effects.clear();
    } else this.waitingUntil = 0;
    this.playback = undefined;
    this.present();
  }

  private effect(e: BattleEvent, now: number) {
    const p = this.arena.players.find(p => p.id === e.target);
    const t = this.arena.targets.find(t => t.id === e.target);
    if (t && e.kind === 'move' && e.to) t.x = e.to.x;
    if (e.flight && e.text) this.notice(e.text);
    const pos = e.target === 'cart' ? this.pointFor('cart') : e.to ?? this.pointFor(e.target) ?? e.from;
    if (e.bubble) this.say(e.kind === 'block' ? e.target : e.source, e.bubble);
    else if (this.room?.seats.some(s => s.id === e.source && s.bubble)) {
      if (e.kind === 'assist') this.say(e.source, '加油，我来帮你！');
      if (e.kind === 'shield') this.say(e.source, '交给我守护！');
      if (e.kind === 'heal') this.say(e.source, '恢复一下！');
      if (e.kind === 'shoot') this.say(e.source, '看我的！');
    }
    const interrupt = e.kind === 'block' && !!e.duration && !!t;
    if (interrupt) {
      this.effects.set(e.target, { start: now, end: now + 380, cue: { kind: 'interrupt', t: 0 } });
      if (!e.bubble) this.say(e.target, this.line('interrupt'));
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
      if (t) this.say(e.target, this.line('flee'));
    }
    if (e.kind === 'mechanism' || e.kind === 'item' || e.kind === 'skip') {
      if (e.text) this.notice(e.text);
      if (e.kind === 'mechanism' && !e.bubble && /(打断|驱赶|压制|破裂|解除|获救|止风|封住)/.test(e.text ?? '')) {
        const id = this.arena.stage === 1 ? 'mob0' : 'boss';
        this.effects.set(id, { start: now, end: now + 380, cue: { kind: 'interrupt', t: 0 } });
        this.say(id, this.line('interrupt'));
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
      this.effects.set(e.target, { start: now, end: now + 295, cue: { kind: heal ? 'heal' : 'hit', t: 0, bloom: e.text === '苔团回春' } });
      if (hit && p) {
        this.chime(270, 85, .13);
        if (!this.bubble || this.bubble.until < now) this.say(e.source, this.line('hit'));
      }
    }
    if (pos && (hit || heal || blocked || e.kind === 'miss' || e.kind === 'shield' || e.kind === 'skill' || e.kind === 'assist')) {
      if (e.kind === 'miss' && (e.text === '已击败' || e.bullet !== undefined && e.bullet !== 0)) return;
      const n = e.amount ?? Math.abs((e.after ?? 0) - (e.before ?? 0));
      const text = hit ? (e.source==='poison'?'毒 −':'−') + n : heal ? (e.text==='吸血'?'吸血 +':'+') + n :
        blocked ? '抵挡' + (n || '') : e.kind === 'miss' ? '落空' : e.text || '护盾';
      const color = e.source==='poison'?'#e6a8ff':hit ? p || e.target === 'cart' || e.target === 'ship' ? '#ff8064' : '#ffe94e' :
        heal ? '#c5ff76' : '#b3faff';
      if (e.bullet !== undefined) {
        const simultaneous = this.floats.find(f => f.id === e.target && f.start === now && f.color === color);
        if (simultaneous) {
          if (hit) simultaneous.text = '−' + (Number(simultaneous.text.slice(1)) + n);
          return;
        }
      }
      const near = this.floats.filter(f => Math.abs(f.x - pos.x) < 60 && now - f.start < 440).length;
      this.floats.push({ id: e.target, start: now, text, color,
        x: clamp(pos.x + (near % 3 - 1) * 18, 70, 1190),
        y: clamp(pos.y - 35 - (near % 3) * 38, 185, 466) });
    }
  }

  private cue(id: string, now: number): ArtCue {
    const t = this.playback?.actions.find(t => {
      const e = t.action;
      const actor = e.kind === 'death' || e.kind === 'block' || e.kind === 'summon' ? e.target : e.source;
      return actor === id && now >= t.start && now < t.end;
    });
    if (t) {
      const e = t.action;
      const kind = e.kind === 'attack' || e.kind === 'shoot' ? 'attack' : e.kind === 'death' ? 'dead' :
        e.kind === 'phase' || e.kind === 'summon' ? e.kind : e.kind === 'block' ? 'interrupt' : e.kind === 'move' ? 'move' : 'cast';
      return { kind, t: clamp((now - t.start) / (t.end - t.start)), to: e.target === 'cart' ? this.pointFor('cart') : e.to ?? this.pointFor(e.target) };
    }
    const fx = this.effects.get(id);
    if (fx && now < fx.end) return { ...fx.cue, t: clamp((now - fx.start) / (fx.end - fx.start)) };
    const intent = this.arena.intents.find(i => i.source === id);
    if (intent && !this.playback) return { kind: 'warn', t: (now % 1800) / 1800,
      to: intent.target === 'cart' ? this.pointFor('cart') : { x: intent.x, y: ground - 48 } };
    return { kind: 'idle', t: 0 };
  }

  private line(kind: 'intro' | 'interrupt' | 'lock' | 'hit' | 'flee') {
    const a = this.arena;
    const intro = a.stage === 1
      ? ['那块地，我先看上的！', '蘑菇筐，要换位咯！', '跟着我的铃声唱！', '小心，起风啦！', '灯太亮了，让我扑一扑！', '这根绳我夹定了！', '光板上有谁呀？', '这一拍该谁啦？']
      : ['听，蹄声近了。', '谁也别想过桥！', '第三声，整片林子都会落下。', '左罐还装得下吗？', '再吹一阵，笼子就封死了。', '右舷，接浪！', '看看我的耳朵，再猜一次。', '听见潮声了吗？'];
    const interrupt = ['我的花苞……开了？', '牙都震麻了！', '谁把月铃敲响了？', '齿轮怎么空转了？', '谁融了我的星幕？', '风向变了？', '又少了一面镜子！', '钟声……断了。'];
    if (kind === 'intro') return intro[this.region]!;
    if (kind === 'interrupt' && a.stage === 2) return interrupt[this.region]!;
    return ({
      interrupt: ['咦？刚还在那儿！', '这下得缓一缓了。'], lock: ['我看见你啦！', '这次可要躲好！'],
      hit: ['接住啦！', '这招够快吧？'], flee: ['我先撤啦！', '下次再会！'],
    })[kind][a.round % 2]!;
  }

  private warn() {
    const a = this.arena;
    if (a.status !== 'playing') return;
    const intent = a.intents.find(i => i.all || i.radius > 0) ?? a.intents[0];
    if (a.round === 1) this.say(a.stage === 2 ? 'boss' : 'mob0', this.line('intro'), true);
    else if (intent) {
      const lines: Record<string, string> = {
        啃车: '车轮交给我！', 啃船: '木板脆脆的！', 吐籽: '我瞄准那片叶子啦！', 落枝: '树冠要摇起来了！',
        逆潮: '潮水要漫过' + (a.threat === 'left' ? '左' : '右') + '岸了！',
        卷浪: '抓紧船舷！', 结霜: '冰晶要凝结了！', 回波: '脚下的光会回来的！',
      };
      this.say(intent.source, lines[intent.text] ?? (intent.radius ? this.line('lock') : intent.text + '！'), true);
    }
  }

  private say(id: string, text: string, warning = false) {
    if (!id || !text || (this.bubble?.warning && !warning && this.bubble.until > performance.now())) return;
    if ((this.speech.get(text) ?? -20) + 2 > this.arena.round) return;
    this.speech.set(text, this.arena.round);
    this.bubble = { id, text, until: performance.now() + 1800, warning };
  }

  private notice(text: string) {
    if (this.disposed) return;
    this.write('.mb-note', text);
    this.noteUntil = performance.now() + 1800;
    this.el('.mb-note').hidden = false;
  }

  private chime(from: number, to: number, duration: number) {
    if (this.mute || this.disposed || typeof AudioContext === 'undefined') return;
    try {
      if (!this.audio && !navigator.userActivation?.hasBeenActive) return;
      const audio = this.audio ??= new AudioContext();
      if (audio.state === 'suspended') void audio.resume().catch(() => undefined);
      const sound = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
      sound.frequency.setValueAtTime(from, t);
      sound.frequency.exponentialRampToValueAtTime(to, t + duration);
      gain.gain.setValueAtTime(0.04, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      sound.connect(gain).connect(audio.destination);
      sound.start(t);
      sound.stop(t + duration);
    } catch { /* Audio may be unavailable in an embedded WebView. */ }
  }

  // Match screen pixels without changing the 1280 × 720 input coordinates.
  private fitScene = () => {
    const ratio = clamp(this.board.getBoundingClientRect().width * window.devicePixelRatio / 1280, 1, 2);
    const width = Math.round(1280 * ratio);
    if (this.board.width === width) return;
    this.board.width = width;
    this.board.height = Math.round(720 * ratio);
    this.ctx.setTransform(width / 1280, 0, 0, this.board.height / 720, 0, 0);
  };

  private bind() {
    const opts = { signal: this.listeners.signal };
    this.fitScene();
    window.addEventListener('resize', this.fitScene, opts);
    const onClick = (s: string, f: () => void) => this.el(s).addEventListener('click', f, opts);
    onClick('.mb-gear', () => this.toggleMenu(true));
    onClick('.mb-clear', () => this.changeCombo('clear'));
    onClick('.mb-hide',()=>{
      if(!this.ready) return;
      this.flying=false;
      if(this.self.stamina<toolsCost.hide+comboCost(this.combo)) return this.notice('请先减少组合消耗');
      this.commit({type:'hide'});
    });
    onClick('.mb-fly',()=>{
      if(!this.ready) return;
      if(this.mode!=='basic' || comboCost(this.combo)) return this.notice('请先选择普通投射并清空组合');
      this.flying=!this.flying;
      if (this.flying) this.target='';
      this.auto=false;
      this.cardOpen=false;
      this.prediction='';
      this.chime(650,1120,.12);
      this.refresh();
    });
    onClick('.mb-refill', () => {
      if (this.ready && this.arena.practice) this.commit({ type: 'rage' });
    });
    onClick('.mb-item', () => {
      if (!this.ready || this.arena.relicUsed) return;
      const mob = this.arena.targets.find(t => t.id === this.target && t.name.startsWith('芽灵'));
      this.commit({ type: 'item', target: mob?.id });
    });
    onClick('.mb-recap', () => this.finishPlayback(true));
    this.root.querySelectorAll<HTMLButtonElement>('[data-combo]').forEach(button =>
      button.onclick = () => this.changeCombo(button.dataset.combo as Card));
    this.root.querySelectorAll<HTMLButtonElement>('[data-boost]').forEach(button =>
      button.onclick = () => this.changeCombo('boost', Number(button.dataset.boost)));
    onClick('.mb-return', () => this.toggleMenu(false));
    onClick('.mb-exit', () => this.leave());
    onClick('.mb-sound', () => { this.mute = !this.mute; this.toggleMenu(true); this.chime(550, 880, .2); });
    onClick('.mb-motion', () => { this.reduced = !this.reduced; this.toggleMenu(true); });
    onClick('.mb-auto', () => {
      this.assistAim = !this.assistAim;
      this.choose(this.assistAim ? this.arena.recommended : '', false);
      this.toggleMenu(true);
      this.refresh();
    });
    onClick('.mb-face', () => this.adjust(0, this.aim.direction === 1 ? -1 : 1));
    onClick('.mb-skip', () => { if (this.ready) this.commit({ type: 'skip' }); });
    onClick('.mb-ultimate', () => this.select('ultimate'));
    onClick('.mb-lock', () => { this.watch = this.watch ? '' : this.active.id; this.refresh(); });
    onClick('.mb-give', () => this.assist());
    this.root.querySelectorAll<HTMLButtonElement>('[data-step]').forEach(button =>
      button.onclick = () => this.step(Number(button.dataset.step) * speed));
    this.root.querySelectorAll<HTMLButtonElement>('[data-aid]').forEach(button =>
      button.onclick = () => this.selectAid(button.dataset.aid as Help));
    this.root.addEventListener('contextmenu', e => e.preventDefault(), opts);
    this.root.addEventListener('pointerdown', e => this.down(e), opts);
    this.root.addEventListener('pointermove', e => this.drag(e), opts);
    this.root.addEventListener('pointerup', e => {
      if (this.gesture?.id !== e.pointerId) return;
      if (this.gesture.role === 'charge') {
        if (this.inside(e)) this.release();
        else this.cancel();
      } else this.gesture = undefined;
    }, opts);
    const abort = (e: PointerEvent) => { if (e.pointerId === this.gesture?.id) this.cancel(); };
    this.root.addEventListener('lostpointercapture', abort, opts);
    this.root.addEventListener('pointercancel', abort, opts);
    window.addEventListener('blur', () => this.cancel(), opts);
    window.addEventListener('pagehide', () => this.cancel(), opts);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.cancel(); }, opts);
    window.addEventListener('keydown', e => this.key(e), opts);
    window.addEventListener('keyup', e => {
      if (e.code === 'Space' && this.gesture?.id === 'space') {
        e.preventDefault();
        this.release();
      }
    }, opts);
  }

  private toggleMenu(open: boolean) {
    this.cancel();
    this.menu = open;
    this.cardOpen = false;
    this.el('.mb-boost').hidden = true;
    this.el('.mb-overlay').hidden = !open;
    if (!open) return;
    this.write('.mb-auto', this.assistAim ? '瞄准 · 自动' : '瞄准 · 手动');
    this.write('.mb-instructions',
      (this.assistAim ? '自动模式会预选目标。' : '手动模式请先拖动角度盘，再看力度尺选择松手时机。') +
      '按住大圆键或空格蓄力，松开发射。点选目标可辅助瞄准，出现青色刻线时可参考它松手。蓄力暂停倒计时，回零跳过。滑出圆键或按 Esc 取消。');
    this.write('.mb-motion', this.reduced ? '动态效果 · 低' : '动态效果 · 高');
    this.write('.mb-sound', this.mute ? '音效 · 关' : '音效 · 开');
    this.write('.mb-reminder', '菜单不会暂停 10 秒倒计时');
    this.write('.mb-log', this.recap.slice(-3).join('\n'));
    this.el('.mb-return').focus({ preventScroll: true });
  }

  private key(e: KeyboardEvent) {
    if (!this.arena || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || !keys.includes(e.code)) return;
    if (document.querySelector('#dialog:not([hidden])')) return;
    if (e.target instanceof HTMLElement && (e.target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) return;
    if (this.menu && e.code !== 'Escape') return;
    e.preventDefault();
    if (e.repeat && !chargeKeys.includes(e.code)) return;
    if (e.code === 'Escape') {
      if (this.gesture) this.cancel();
      else if (this.cardOpen) { this.cardOpen = false; this.refresh(); }
      else if (!this.menu && this.mode !== 'basic') this.select('basic');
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
    if (!this.ready) return;
    switch (e.code) {
      case 'Space': if (!this.instant) this.start('space'); break;
      case 'Enter': if (this.instant) this.cast(); break;
      case 'ArrowLeft': case 'KeyQ': this.step(-speed); break;
      case 'ArrowRight': case 'KeyE': this.step(speed); break;
      case 'ArrowUp': case 'KeyW': this.adjust(1); break;
      case 'ArrowDown': case 'KeyS': this.adjust(-1); break;
      case 'KeyA': this.adjust(0, -1); break;
      case 'KeyD': this.adjust(0, 1); break;
      case 'KeyR': this.select('ultimate'); break;
      case 'KeyZ': this.changeCombo('plus1'); break;
      case 'KeyX': this.changeCombo('plus2'); break;
      case 'KeyC': this.changeCombo('fork'); break;
      case 'KeyV': this.changeCombo('boost', (this.combo.boost + 10) % 60); break;
      case 'Backspace': this.changeCombo('clear'); break;
      case 'KeyT': {
        const viable = this.arena.targets.filter(t => t.kind !== 'plate');
        const index = viable.findIndex(t => t.id === this.target);
        const pick = viable[(index + 1) % viable.length];
        if (pick) this.choose(pick.id);
        break;
      }
      default: if (this.options[digit]) this.select(this.options[digit]!);
    }
  }

  private inside(e: PointerEvent) {
    const b = this.fire.getBoundingClientRect();
    return Math.hypot((e.clientX - b.left) / b.width - .5, (e.clientY - b.top) / b.height - .5) <= .5;
  }

  private position(e: PointerEvent) {
    const b = this.board.getBoundingClientRect();
    return { x: (e.clientX - b.left) * 1280 / b.width, y: (e.clientY - b.top) * 720 / b.height };
  }

  private down(e: PointerEvent) {
    if (!this.ready || e.button !== 0 || !e.isPrimary || !(e.target instanceof Element)) return;
    if (this.cardOpen && !e.target.closest('.mb-boost, .mb-cards')) {
      this.cardOpen = false;
      this.el('.mb-boost').hidden = true;
    }
    if (e.target.closest('.mb-shoot')) {
      if (!this.inside(e)) return;
      e.preventDefault();
      if (this.instant) { this.cast(); return; }
      this.fire.setPointerCapture(e.pointerId);
      this.start(e.pointerId);
      return;
    }
    if (this.instant) return;
    const dial = e.target.closest('.mb-dial');
    if (!dial && e.target !== this.board) return;
    if (!dial && !this.flying) {
      const p = this.position(e);
      const near = this.arena.targets.map(t => ({ t, dist: Math.hypot(t.x - p.x, t.y - p.y) }))
        .filter(({ t, dist }) => dist <= Math.max(52, t.radius + 12)
          || Math.abs(t.x - p.x) < 55 && Math.abs(p.y - this.tagY(t)) < 20)
        .sort((a, b) => a.dist - b.dist)[0];
      if (near) { this.choose(near.t.id); return; }
    }
    e.preventDefault();
    this.gesture = { role: dial ? 'dial' : 'field', id: e.pointerId, started: performance.now() };
    (dial ?? this.board).setPointerCapture(e.pointerId);
    this.drag(e);
  }

  private drag(e: PointerEvent) {
    if (this.gesture?.id !== e.pointerId) return;
    if (this.gesture.role === 'charge') {
      if (!this.inside(e)) this.cancel();
      return;
    }
    const point = this.position(e);
    const dial = this.gesture.role === 'dial';
    const dx = point.x - (dial ? 164 : this.self.x);
    const dy = (dial ? 652 : ground - 42) - point.y;
    const direction = dial ? this.aim.direction : dx > 0 ? 1 : -1;
    const value = Math.round(Math.atan2(Math.max(0, dy), dial ? Math.max(0, -dx) : Math.abs(dx)) / radians);
    this.setAngle(value, direction);
  }

  private adjust(delta: number, direction = this.aim.direction) {
    if (this.ready) this.setAngle(this.aim.angle + delta, direction);
  }

  private setAngle(angle: number, direction: Direction) {
    this.aim = { ...this.aim, angle: clamp(angle, ...angleRange(this.self.weapon)), direction };
    this.auto = false;
    this.target = '';
    this.refresh();
  }

  private choose(id: string, clicked = true) {
    const a = this.arena;
    const target = a.targets.find(t => t.id === id);
    let predicted = aim(a, id);
    if (predicted && this.combo.fork && comboAngles(this.self.weapon, predicted.angle, this.combo)[0] !== predicted.angle) {
      const angle = comboAngles(this.self.weapon, predicted.angle, this.combo)[0]!;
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
    this.aim = predicted ?? this.active.lastAim ?? { angle: 48, power: 50, direction: 1 };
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
      if (predicted) this.chime(580, 880, .13);
      else this.notice(target?.kind === 'plate' ? '请用左右移动键踏上光板' : '无法直接瞄准，尝试先移动');
      this.refresh();
    }
  }

  private step(dx: number) {
    if (!this.ready) return;
    if (this.self.rooted > 0) return this.notice('扎根中，暂不能移动');
    if (this.self.movement <= 0) return this.notice('本轮移动已用完');
    const requested = clamp(dx, -this.self.movement, this.self.movement);
    const nextCost = Math.ceil((this.self.moved + Math.abs(requested)) / 3) - Math.ceil(this.self.moved / 3);
    if (comboCost(this.combo) + nextCost > this.self.stamina) this.notice('移动后体力可能不足，请调整组合');
    this.commit({ type: 'move', dx: requested });
  }

  private select(key: Move) {
    if (!this.ready) return;
    this.flying = false;
    const reason = this.reason(key);
    if (reason) return this.notice(reason);
    if (key !== 'basic' && comboCost(this.combo)) {
      this.notice(skills[key] + ' 独立使用，已清空投射组合');
      this.combo = clearCombo();
    }
    this.mode = key;
    if (key === 'dew') {
      const patient = this.arena.players.filter(p => p.hp > 0).sort((p, q) => p.hp / p.maxHp - q.hp / q.maxHp)[0];
      this.friend = patient?.id ?? this.self.id;
    }
    this.chime(440, 770, .13);
    this.refresh();
  }

  private changeCombo(key: Card | 'clear', boost?: number) {
    if (!this.ready) return;
    this.flying = false;
    if (key === 'boost' && boost === undefined) {
      this.cardOpen = !this.cardOpen;
      this.refresh();
      return;
    }
    this.cardOpen = false;
    const candidate = this.nextCombo(key, boost);
    const cost = comboCost(candidate);
    if (cost > this.self.stamina && cost >= comboCost(this.combo)) {
      this.refresh();
      return this.notice('体力还差 ' + (cost - this.self.stamina) + ' 点，已保留原组合');
    }
    const oldFork = this.combo.fork;
    this.combo = candidate;
    if (key !== 'clear' && this.mode !== 'basic') {
      this.mode = 'basic';
      this.notice('已切换为普通投射');
    }
    if (oldFork !== candidate.fork) {
      const shifted = comboAngles(this.self.weapon, this.aim.angle, candidate)[0] !== this.aim.angle;
      if (this.target) this.choose(this.target, false);
      if (shifted) this.notice('三叉自动向内收角，请确认中路');
    }
    this.chime(540, cost ? 920 : 380, .1);
    this.refresh();
  }

  private nextCombo(key: Card | 'clear', boost = 0): Combo {
    const c = this.combo;
    switch (key) {
      case 'plus1': return { ...c, extra: c.extra === 1 ? 0 : 1 };
      case 'plus2': return { ...c, extra: c.extra === 2 ? 0 : 2 };
      case 'fork': return { ...c, fork: !c.fork };
      case 'boost': return { ...c, boost: c.boost === boost ? 0 : boost };
      default: return clearCombo();
    }
  }

  private get centerAngle() {
    return comboAngles(this.self.weapon, this.aim.angle, this.combo)[0]!;
  }

  private refreshCards() {
    const a = this.arena;
    const spectator = !this.mine && this.charging && !this.playback;
    const fired = this.playback && this.latest.lastShot?.turn === a.turn ? this.latest.lastShot : undefined;
    const c = fired?.combo ?? (spectator && this.room?.chargingCombo ? this.room.chargingCombo : this.combo);
    const plane = this.flying || (spectator && this.room?.chargingPlane) || this.playback?.actions.some(t => t.action.flight);
    const skill = fired?.skill ?? (spectator ? this.room?.chargingSkill : this.playback ? undefined : this.mode);
    const used = this.el('.mb-used');
    const badges = [this.active.hidden && '隐身', plane && '飞行', c.extra && '+' + c.extra,
      c.fork && '三叉', c.boost && c.boost + '%', skill && skill !== 'basic' && skills[skill]];
    const cast = this.playback?.actions.find(t => t.action.source === this.active.id && t.action.cast)?.action.cast;
    if (cast && !badges.includes(cast)) badges.push(cast);
    used.replaceChildren();
    for (const label of badges) if (label) {
      const tag = document.createElement('b');
      const icon = label==='三叉'?'fork':label==='隐身'?'hide':label==='飞行'?'fly':
        label==='+1'?'plus1':label==='+2'?'plus2':label.endsWith('%')?'boost':undefined;
      if (icon) tag.innerHTML=tile(icon, c.boost);
      else tag.textContent = label;
      tag.title=label;
      tag.className = label === '三叉' || plane ? 'aqua' : label.startsWith('+') ? 'red' : 'violet';
      used.append(tag);
    }
    const cost = comboCost(c);
    const stamina = spectator || fired ? this.active.stamina : this.self.stamina;
    const count = (1 + c.extra) * (c.fork ? 3 : 1);
    const info = [count+' 枚 × '+Number((perBullet(c)*100).toFixed(1))+'%', '体力 '+stamina+' → '+(stamina-cost),
      actionDelay(this.active,c)+' D'];
    this.write('.mb-load span', info.join(' · '));
    this.el('.mb-load').hidden = !cost;
    this.el('.mb-clear').hidden = !this.mine || !!this.gesture;
    this.el('.mb-load').classList.toggle('low', cost > stamina);
    this.el('.mb-boost').hidden = !this.cardOpen || !this.mine;
    this.root.querySelectorAll<HTMLButtonElement>('[data-combo], [data-boost]').forEach(button => {
      const key = button.dataset.combo as Card | undefined;
      const boost = Number(button.dataset.boost);
      const chosen = key === 'fork' ? c.fork : key === 'plus1' ? c.extra === 1 : key === 'plus2' ? c.extra === 2 :
        key === 'boost' ? !!c.boost : c.boost === boost;
      const needed = comboCost(this.nextCombo(key ?? 'boost', key === 'boost' ? c.boost || 10 : boost));
      button.classList.toggle('chosen', chosen);
      button.setAttribute('aria-pressed', String(chosen));
      button.classList.toggle('dim', !chosen && needed > this.self.stamina);
      if (key === 'boost') button.querySelector('b')!.innerHTML = tile('boost',c.boost);
    });
    for(const k of ['fly','hide'] as const) {
      const btn=this.el<HTMLButtonElement>('.mb-'+k), p=this.self;
      const cd=(k==='fly'?p.flyAt:p.hideAt)-p.turns;
      btn.hidden=!this.mine;
      btn.classList.toggle('selected',k==='fly' ? this.flying : p.hidden);
      btn.disabled=cd>0 || p.stamina<toolsCost[k] || (k==='fly'?!!p.rooted:p.hidden);
      const label=k==='fly'?(this.flying?'取消飞行':'纸飞机'):'隐身';
      btn.setAttribute('aria-label',label);
      if(k==='hide') btn.title='隐身 · PVE 中仅变为半透明，敌人仍能锁定';
      btn.innerHTML=tile(k)+(cd>0?'<strong>'+cd+'</strong>':'');
      btn.dataset.cost=String(toolsCost[k]);
    }
    this.el('.mb-refill').hidden = !a.practice || !this.mine || this.self.rage === 100;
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
    if (this.self.hp <= 0) this.watch = id;
    else if (this.ready && this.mode === 'dew') this.friend = id;
    else this.notice(friend.name + ' · 生命 ' + friend.hp + '/' + friend.maxHp);
    this.refresh();
  }

  private reason(key: Move) {
    const p = this.self;
    if (key === 'ultimate') return p.rage >= 100 ? '' : '怒气达到 100 后可用';
    if (key === 'basic') return '';
    if (key === 'offhand') {
      if (!p.uses) return '副手使用次数已用完';
      if (p.offhand === '01' && p.hp >= p.maxHp) return '生命已满';
      return '';
    }
    if (p.cooldown[key] > 0) return '冷却还剩 ' + p.cooldown[key] + ' 轮';
    if (key === 'pet' ? p.petEnergy < 30 : p.energy < costs[key]) return key === 'pet' ? '需要 30 宠物能量' : '需要 ' + costs[key] + ' 点能量';
    if ((key === 'heal' || key === 'pet' && petSkill(p.pet) === 'heal') && p.hp >= p.maxHp) return '生命已满';
    if (key === 'dew' && !this.arena.players.some(t => t.hp > 0 && t.hp < t.maxHp)) return '全队生命已满';
    return '';
  }

  private cast() {
    const skill = this.mode;
    if (!this.ready || skill === 'basic' || skill === 'fire' || skill === 'ultimate') return;
    const reason = this.reason(skill);
    if (reason) return this.notice(reason);
    const target = skill === 'dew' ? this.friend : this.self.id;
    const p = this.arena.players.find(t => t.id === target);
    if (!p || p.hp <= 0 || skill === 'dew' && p.hp >= p.maxHp) return this.notice('请选择受伤的队友');
    this.commit({ type: 'skill', skill, target });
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

  private start(id: Gesture['id']) {
    if (!this.ready || this.instant) return;
    if (this.mode === 'basic' && comboCost(this.combo) > this.self.stamina) {
      return this.notice('体力还差 ' + (comboCost(this.combo) - this.self.stamina) + ' 点，请调整组合');
    }
    this.cardOpen = false;
    const hold: Gesture = { role: 'charge', id, started: performance.now() };
    this.gesture = hold;
    // A release near the end of the ten-second window may precede the charge acknowledgement.
    const originalDeadline=this.deadline;
    hold.frozen=originalDeadline-hold.started;
    this.deadline=hold.started+chargeCycleMs;
    this.currentPower = 0;
    this.chime(340, 600, .18);
    this.refresh();
    const skill = this.mode === 'ultimate' || this.mode === 'fire' ? this.mode : 'basic';
    void this.send(this.flying ? { type:'charge', plane:true } : { type: 'charge', skill, combo: skill === 'basic' ? this.combo : undefined }).catch(error => {
      if (this.disposed || hold !== this.gesture) return;
      this.deadline=originalDeadline;
      this.gesture = undefined;
      this.notice(String(error));
      this.refresh();
    });
  }

  private cancel() {
    const held = this.gesture?.role === 'charge';
    this.gesture = undefined;
    if (held) {
      this.currentPower = 0;
      // Cancellation rotates the server token. Wait for its replacement before rearming.
      this.commit({ type: 'cancel' });
      this.notice('已取消蓄力');
      this.refresh();
    }
  }

  private release() {
    if (this.gesture?.role !== 'charge') return;
    const skill = this.mode;
    this.currentPower = this.power;
    this.gesture = undefined;
    if (this.mine && this.flying) {
      this.commit({type:'fly',angle:this.aim.angle,direction:this.aim.direction,power:this.currentPower});
      return;
    }
    if (this.mine && (skill === 'basic' || skill === 'fire' || skill === 'ultimate')) {
      this.commit({ type: 'shoot', ...this.aim, power: this.currentPower, skill, combo: skill === 'basic' ? this.combo : undefined });
    }
  }

  private commit(action: ArenaAction | {type: 'cancel'}) {
    if (this.locked || this.disposed) return;
    this.locked = true;
    this.refresh();
    void this.send(action).catch(error => {
      this.currentPower = 0;
      this.notice(error instanceof Error ? error.message : String(error));
    }).finally(() => {
      this.locked = false;
      if (!this.disposed) this.refresh();
    });
  }

  private refresh() {
    const a = this.arena, p = this.self;
    const holding = this.gesture?.role === 'charge';
    this.refreshCards();
    this.el('.mb-recap').hidden = !this.playback;
    const leader = a.targets.find(t => t.kind === 'boss');
    const boss = leader?.maxHp ? leader : undefined;
    const fraction = a.objective.match(/(\d+)\/(\d+)/);
    const ratio = boss ? boss.hp / boss.maxHp : fraction ? Number(fraction[1]) / Number(fraction[2]) : a.status === 'won' ? 1 : 0;
    this.root.classList.toggle('mb-wait', !this.mine);
    this.root.classList.toggle('mb-held', holding);
    this.root.classList.toggle('mb-simple', this.reduced);
    this.el('.mb-live').hidden = p.hp <= 0;
    this.el('.mb-spirit').hidden = p.hp > 0;
    this.el('.mb-note').hidden = this.noteUntil <= performance.now();
    this.el('.mb-gauge').classList.toggle('hp', !!boss);
    this.write('.mb-ribbon', leader?.name ?? (a.stage === 2 ? dungeons[this.region]!.boss : dungeons[this.region]!.name));
    const phaseLine = this.art === '08' ? 65 : this.art === '05' ? 60 : 50;
    const hpLabel = boss ? boss.hp + ' / ' + boss.maxHp + '　' + Math.ceil(ratio * 100) + '%' : '';
    const badge = this.el('.mb-gauge em');
    badge.hidden = !boss || a.phase > 1;
    badge.style.left = phaseLine + '%';
    this.write('.mb-gauge b', boss ? hpLabel : a.objective);
    this.el('.mb-gauge i').style.width = clamp(ratio) * 100 + '%';
    this.write('.mb-wind', a.wind ? '风力 ' + (a.wind < 0 ? '◀ ' : '▶ ') + Math.abs(a.wind) : '无风');
    this.write('.mb-wind-old', a.round > 1 ? '上轮 ' + (a.prevWind < 0 ? '◀ ' : a.prevWind ? '▶ ' : '') + Math.abs(a.prevWind) : '');
    this.write('.mb-next', this.waitingUntil ? '战斗演出中' : a.status === 'won' ? '关卡完成' : a.status === 'lost' ? '挑战结束'
      : this.mine ? '你行动 → '+nextActor(a,this.combo) : this.active.name + (this.charging ? ' 蓄力中' : ' 行动中'));
    this.write('.mb-round', '回合  ' + (a.round + a.roundOffset) + ' / ' + (a.limit + a.roundOffset));
    this.write('.mb-stage', '第 ' + a.stage + ' 关');
    this.write('.mb-goal', boss ? a.objective.replace(boss.name + ' ' + boss.hp + '/' + boss.maxHp, '击败' + boss.name) : '');
    this.write('.mb-task', a.hint || a.message);
    const danger = a.warning || a.intents[0]?.text;
    this.write('.mb-alert', danger ? '⚠ ' + danger : '');
    this.el('.mb-quest').classList.toggle('dense', (danger?.length ?? 0) + a.hint.length + (boss ? a.objective.length : 0) > 59);
    this.write('.mb-rule', [a.objective, a.hint, a.warning].filter(Boolean).join(' · '));
    const team = this.el('.mb-team');
    if (team.children.length !== a.players.length) this.prepare();
    a.players.forEach((player, i) => {
      const btn = team.children[i]!;
      const marked = player.hp && a.intents.some(t => t.target === player.id && !t.radius);
      btn.classList.toggle('marked', !!marked && !this.playback);
      btn.classList.toggle('dead', !player.hp);
      btn.classList.toggle('current', player.id === a.active);
      btn.classList.toggle('chosen', p.hp <= 0 ? player.id === this.watch : this.mode === 'dew' && player.id === this.friend);
      btn.querySelector('small')!.textContent = player.hp > 0 ? player.hp + '/' + player.maxHp : '精灵';
    });
    if (!p.hp) {
      const reason = this.assistReason(this.aid);
      this.write('.mb-energy b', '助力能量 ' + p.spirit + ' / 3');
      this.write('.mb-energy small', reason || ({ guide: '显示完整弹道', shield: '增加 12 点护盾', heal: '恢复 18 点生命' })[this.aid]);
      this.write('.mb-give', '助力 ' + this.active.name);
      this.write('.mb-lock', this.watch ? '取消锁定 · ' + a.players.find(t => t.id === this.watch)?.name : '锁定视角');
      this.el('.mb-give').classList.toggle('dim', !!reason);
      this.root.querySelectorAll<HTMLButtonElement>('[data-aid]').forEach(item => {
        const key = item.dataset.aid as Help;
        item.classList.toggle('chosen', key === this.aid);
        item.classList.toggle('dim', !!this.assistReason(key));
      });
      this.write('.mb-prompt', reason || '选择助战技能，帮助行动中的队友');
      return;
    }
    this.options.forEach((key, i) => {
      const btn = this.el('.mb-actions').children[i] as HTMLButtonElement;
      const reason = this.reason(key);
      btn.title = reason || this.description(key);
      btn.classList.toggle('chosen', this.mode === key);
      btn.classList.toggle('dim', !!reason);
      const cd = key === 'basic' || key === 'offhand' || key === 'ultimate' ? 0 : p.cooldown[key];
      btn.querySelector('i')!.textContent = cd ? '冷却 ' + cd : key === 'pet' ? p.petEnergy + '/60' :
        key === 'offhand' ? '×' + p.uses : key !== 'basic' && key !== 'ultimate' ? '◆' + costs[key] : '';
    });
    const maxMove = moveRange(p.agility);
    [p.hp, p.stamina, p.movement, p.energy].forEach((v, i) => {
      const max = [p.maxHp, p.maxStamina, maxMove, 3][i]!;
      this.write('.mb-v' + i + ' b', v + '/' + max);
      this.el('.mb-v' + i + ' i').style.width = clamp(v / max) * 100 + '%';
    });
    this.write('.mb-ultimate b', p.rage === 100 ? '可用' : p.rage + '%');
    this.el('.mb-ultimate').classList.toggle('dim', p.rage < 100);
    this.el('.mb-ultimate').classList.toggle('chosen', this.mode === 'ultimate');
    this.el('.mb-moves').classList.toggle('dim', !p.movement);
    this.write('.mb-dial b', this.centerAngle + '°');
    this.dial();
    this.write('.mb-shoot span', !this.mine ? '等待中' : holding ? '松开发射' : this.flying ? '蓄力飞行' : this.instant ? '确认施放' : '按住蓄力');
    this.fire.setAttribute('aria-label', this.el('.mb-shoot span').textContent!);
    const marker = this.el('.mb-power b');
    marker.hidden = !this.auto || this.instant || !this.mine;
    this.el('.mb-power s').hidden = marker.hidden;
    marker.style.left = this.aim.power + '%';
    const previous = this.el('.mb-power em');
    previous.hidden = !p.lastAim;
    if (p.lastAim) previous.style.left = p.lastAim.power + '%';
    this.previewPower = -1;
    this.refreshPower();
    const plate = a.targets.find(t => t.kind === 'plate' && t.lit);
    const stepNeeded = plate && !a.players.some(player => player.hp > 0 && Math.abs(player.x - plate.x) <= plate.radius);
    const tip = this.waitingUntil ? (this.playback ? '' : '演出即将结束') :
      a.status !== 'playing' ? a.message : !this.mine ? this.charging && this.room?.chargingSkill ?
        this.active.name + ' · ' + (this.room.chargingPlane ? '纸飞机' : skills[this.room.chargingSkill]) + ' 蓄力中' : '等待 ' + this.active.name + ' 行动'
      : comboCost(this.combo) ? (this.auto ? '建议力度 ' + this.aim.power + ' · ' : '') +
        (holding ? this.auto ? '到青色刻线松手' : '看力度尺 · 松开发射' : '按住蓄力')
      : this.instant ? this.description(this.mode)
      : stepNeeded ? p.movement ? ('先向' + (plate.x > p.x ? '右' : '左') + '移动到' + plate.name + ' · 移动键或 Q / E')
        : '移动已用完 · 点击跳过，下回合继续移动'
      : this.auto ? (this.mode === 'basic' ? '' : skills[this.mode] + ' · ') + (holding ? '到青色线松手' : '长按大圆键或空格') + ' · 建议力度 ' + this.aim.power
      : holding ? '观察力度尺 · 松开发射，滑出取消'
      : a.hint.includes('跳过') ? a.hint : '拖动调角 · 按住蓄力 · 点目标可辅助瞄准';
    this.write('.mb-prompt',this.flying?'纸飞机 · 调角蓄力发射，出界留在原位':tip);
    this.el('.mb-prompt').classList.toggle('with-combo', comboCost(this.combo) > 0 || !!(this.charging && comboCost(this.room?.chargingCombo)));
  }

  private description(key: Move) {
    const p = this.self;
    switch (key) {
      case 'dew': return '点队友头像选人 · 恢复 ' + (this.arena.players.find(t => t.id === this.friend)?.name ?? '目标') + ' 30 生命';
      case 'shield': return '叶片盾 · 两轮内直接伤害降低 55%';
      case 'heal': return '回春芽 · 恢复自身 38 生命';
      case 'pet': return petTraits(p.pet).label + (petSkill(p.pet)==='root'?' · 减少受伤，无法移动，降低攻击':' · 恢复自身生命');
      case 'offhand': return p.offhand === '01' ? '晨露铃 · 恢复自身 30 生命' : '叶脉护符 · 本轮减免 4 点直接伤害';
      case 'fire': return '星火果 · 范围伤害并附加灼烧';
      case 'ultimate': return '必杀 · 消耗全部怒气';
      default: return '种子弹 · 按住空格或右侧大圆键蓄力';
    }
  }

  private refreshPower() {
    const power = this.power;
    if (power === this.previewPower) return;
    this.previewPower = power;
    this.el('.mb-power i').style.width = power + '%';
    this.write('.mb-shoot b', !this.mine || this.instant ? '' : this.gesture?.role === 'charge' || this.locked ? power + '%' : '');
    if (this.gesture?.role === 'charge' && this.auto && power === this.aim.power) this.chime(900, 1250, .075);
  }

  private dial() {
    const c = this.el<HTMLCanvasElement>('.mb-dial canvas').getContext('2d')!;
    c.clearRect(0, 0, 190, 145);
    c.save();
    c.translate(150, 125);
    const [min, max] = angleRange(this.self.weapon);
    c.fillStyle = '#3f291ecd';
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 104, Math.PI, 1.5 * Math.PI);
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = '#ffebba';
    c.stroke();
    c.fillStyle = '#85df00a8';
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 101, Math.PI + min * radians, Math.PI + this.centerAngle * radians);
    c.fill();
    for (let i = 0; i <= 90; i += 5) {
      c.strokeStyle = i >= min && i <= max ? '#fffade' : '#ba8f61';
      c.lineWidth = i % 15 ? 2 : 4;
      c.beginPath();
      c.moveTo(-103, 0);
      c.lineTo(i % 15 ? -97 : -89, 0);
      c.stroke();
      c.rotate(5 * radians);
    }
    c.restore();
    for (const [index, angle] of [this.self.lastAim?.angle, this.centerAngle].entries()) {
      if (angle == null) continue;
      const x = 150 - Math.cos(angle * radians) * 94, y = 125 - Math.sin(angle * radians) * 94;
      c.strokeStyle = index ? '#fffadd' : '#ffb970';
      c.lineWidth = index ? 5 : 2;
      c.beginPath(); c.moveTo(150, 125); c.lineTo(x, y); c.stroke();
      c.fillStyle = index ? '#b7ff07' : '#593122';
      c.beginPath(); c.arc(x, y, index ? 7 : 5, 0, 7); c.fill(); c.stroke();
    }
  }

  private paint = (now: number) => {
    if (this.disposed) return;
    this.frame = requestAnimationFrame(this.paint);
    if (!this.arena) return;
    this.tickPlayback(now);
    if (this.playback) {
      const step = this.playback.actions.find(t => t.start <= now && now < t.end)?.action;
      if (step?.text) {
        const actor = step.kind === 'death' ? '' : this.nameFor(step.source);
        this.write('.mb-next', actor && !step.text.startsWith(actor) ? actor + ' · ' + step.text : step.text);
      }
    }
    if (this.noteUntil < now && !this.el('.mb-note').hidden) this.el('.mb-note').hidden = true;
    const frozen = this.charging ? this.room?.remainingMs : this.gesture?.frozen;
    const remaining = frozen ?? (this.deadline - (this.gesture?.role==='charge'?this.gesture.started:now));
    const seconds = Math.max(0, Math.ceil(remaining / 1000));
    const visible = !this.waitingUntil && this.arena.status === 'playing' && seconds > 0;
    this.write('.mb-clock', visible ? String(seconds) : '');
    this.el('.mb-clock').classList.toggle('urgent', seconds <= 3);
    this.el('.mb-clock').classList.toggle('frozen', !!this.charging || this.gesture?.role==='charge');
    if (visible && this.mine && seconds <= 3 && !this.soundedSeconds.has(seconds)) {
      this.soundedSeconds.add(seconds);
      this.chime(1320 - seconds * 150, 640, .24);
      this.chime(2140 - seconds * 230, 980, .13);
    }
    this.refreshPower();
    const scene = this.arena;
    const c = this.ctx;
    c.clearRect(0, 0, 1280, 720);
    c.save();
    if (this.watch && this.self.hp <= 0) {
      const focus = scene.players.find(p => p.id === this.watch);
      if (focus) {
        const shift = clamp(640 - focus.x * 1.25, -320, 0);
        c.translate(shift, -115);
        c.scale(1.25, 1.25);
        const bg = this.image(this.scenePath);
        const { y, height } = background(scene, this.region);
        if (bg.naturalWidth) c.drawImage(bg, 0, y, 1280, height);
      }
    }
    this.environment(scene, now);
    if (this.flying || this.playback?.actions.some(e=>e.action.flight)) {
      c.save();
      for (const x of wallX) {
        const beam=c.createLinearGradient(x-9,0,x+9,0);
        beam.addColorStop(0,'#30b9cc33'); beam.addColorStop(.5,'#ebffff'); beam.addColorStop(1,'#20bce077');
        c.fillStyle=beam;
        c.fillRect(x-9,wallTop,18,ground-wallTop);
        this.label('◆',x,wallTop,25,'#a3fcff','#11688b');
      }
      c.restore();
    }
    for (const t of scene.targets) this.drawTarget(t, now);
    if (this.mine && !this.instant) this.preview(now);
    const actor = scene.players.find(p => p.id === scene.active);
    for (const p of scene.players) if (p !== actor) this.drawPlayer(p, false, now);
    if (actor) this.drawPlayer(actor, true, now);
    for (const t of scene.targets) {
      if (t.kind === 'plate') {
        this.oval(t.x, t.y + 2, t.radius, 7, t.lit ? '#ffe86140' : '#78cbfe50', t.lit ? '#fff013' : '#92ccff', 3);
        this.label(t.name, t.x, t.y + 15, 17, t.lit ? '#fffd96' : '#adf5ff');
      }
    }
    if (this.replay) this.drawShot(this.replay, now);
    this.floats = this.floats.filter(f => now - f.start < 850);
    for (const f of this.floats) {
      const age = (now - f.start) / 850;
      if (age < 0) continue;
      c.save();
      c.globalAlpha = clamp(3 * (1 - age));
      this.label(f.text, f.x, f.y - age * 76, f.text.length > 5 ? 21 : 33, f.color, '#61250e', 170);
      c.restore();
    }
    c.restore();
    this.minimap(scene);
    if (scene.players.length > 1) {
      const buttons = this.el('.mb-team').children;
      scene.players.forEach((p, i) => {
        const c = buttons[i]?.querySelector('canvas')?.getContext('2d');
        if (!c) return;
        c.clearRect(0, 0, 84, 84);
        drawAvatar(c, p.look ?? presetLook(p.outfit), { x: 42, y: 84, height: 84, pose: 'face', time: 0 });
      });
    }
    const speech = this.bubble;
    const box = this.el('.mb-bubble');
    const anchor = speech && this.pointFor(speech.id);
    box.hidden = !speech || !anchor || now >= speech.until || !!this.watch || this.gesture?.role === 'charge' && !speech.warning;
    if (!box.hidden && anchor && speech) {
      this.write('.mb-bubble', speech.text);
      box.dataset.skin = this.room?.seats.find(s => s.id === speech.id)?.bubble ?? '';
      box.classList.toggle('friend', speech.id === 'cart');
      const boss = speech.id === 'boss';
      const nearRight = anchor.x > 955;
      let x = clamp(anchor.x - (nearRight ? 172 : boss ? 193 : 62), 337, 1060);
      const y = boss ? 205 : clamp(anchor.y - 194, 208, 269);
      const blocks = (x: number, y: number) => scene.targets.some(t => t.kind === 'mechanism' &&
        Math.abs(t.x - x) < 125 + t.radius && Math.abs(t.y - y) < 66 + t.radius);
      if (blocks(x, y)) {
        const space = [anchor.x - 228, anchor.x + 226, 808, 495, 347, 640].find(candidate =>
          candidate > 308 && candidate < 1080 && !blocks(candidate, y) && Math.abs(candidate - anchor.x) > 130);
        if (space) x = space;
        else box.hidden = true;
      }
      box.style.left = x + 'px';
      box.style.top = y + 'px';
    }
  };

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
    // Region attacks are locked to the telegraphed world coordinate. The
    // character can leave the zone without moving its warning marker.
    for (const intent of a.intents) {
      if (!intent.radius && !intent.all) continue;
      const width = intent.all ? 1280 : intent.radius * 2;
      const x = intent.all ? 0 : intent.x - intent.radius;
      const g = c.createLinearGradient(0, 386, 0, ground + 6);
      g.addColorStop(0, '#ff310000');
      g.addColorStop(1, '#fa31069a');
      c.fillStyle = g;
      c.fillRect(x, 386, width, ground - 380);
      c.fillStyle = '#ff5030';
      c.fillRect(x, ground - 2, width, 6);
      for (let dx = 0; dx < width - 8; dx += 15) c.fillRect(x + dx, ground + 4, 8, 4);
      c.strokeStyle = '#ff4d22'; c.lineWidth = 3;
      c.beginPath();
      for (const edge of [x, x + width]) {
        c.moveTo(edge, ground); c.lineTo(edge, ground - 66);
        c.lineTo(edge - 7, ground - 55); c.moveTo(edge, ground - 66); c.lineTo(edge + 7, ground - 55);
      }
      c.stroke();
    }
    if (a.stage === 1 && this.art === '01' && a.progress) this.sprite('skill/03', 525, ground, 58, 58);
    if (a.stage === 2 && this.art === '02') {
      const cart: Target = { id: 'cart', name: '蒸汽车长', x: this.cartX(a.progress), y: ground - 68,
        kind: 'enemy', hp: a.durability, maxHp: 90, lit: false, radius: 55, burn: 0 };
      const moving = this.playback?.actions.find(t => t.action.kind === 'mechanism' && t.action.source === 'cart' && now >= t.start && now < t.end);
      if (moving) cart.x += 223 * clamp((now - moving.start) / moving.action.duration);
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
    if (a.stage === 2 && this.art === '06') {
      const hit = this.cue('ship', now).kind === 'hit';
      this.label('船体 ' + a.durability, 544, ground - 28, hit ? 26 : 19, hit ? '#ff9968' : '#fffcac');
    }
    if (this.reduced) return;
    // Faint drifting motes keep the foreground legible even over a dark stage.
    for (let i = 1; i <= 18; i++) {
      const x = (i * 307 + now / 64) % 1280;
      const y = 124 + (i * 79 + now / 109) % 350;
      this.oval(x, y, 2, 2, i % 2 ? '#fff9bb8a' : '#bcffffaa');
    }
  }

  private tagY(t: Target) {
    if (t.kind === 'ground' || t.kind === 'plate') return ground - 72;
    if (t.kind === 'boss') return ground - (t.stance === undefined ? 298 : 257);
    return t.y - t.radius - 23;
  }

  private drawTarget(t: Target, now: number) {
    const walk = this.playback?.actions.find(e=>e.action.kind==='move' && e.action.source===t.id && now>=e.start && now<e.end);
    if (walk?.action.from && walk.action.to) {
      const {from,to} = walk.action;
      t = {...t, x:from.x+(to.x-from.x)*clamp((now-walk.start)/(walk.end-walk.start))};
    }
    const c = this.ctx;
    const selected = t.id === this.target;
    const pulse = this.reduced ? 0 : Math.sin(now / 220);
    const r = t.radius, x = t.x, y = t.y;
    const boss = t.kind === 'boss';
    const unit = boss || t.kind === 'enemy';
    const tag = this.tagY(t);
    c.save();
    if (unit) {
      const cue = this.cue(t.id, now);
      if(t.poison && t.hp>0) this.label('毒 −'+t.poison.amount+' ×'+t.poison.left,t.x,this.tagY(t)+28,17,'#ffd4ff','#481061');
      if (!t.hp && t.maxHp > 0 && cue.kind !== 'dead' && cue.kind !== 'hit') { c.restore(); return; }
      const artTarget = boss && t.stance !== undefined ? { ...t, x: 1142 } : t;
      this.artboard.enemy(this.arena, artTarget, this.art, cue, now, this.reduced);
      const guarded = boss && (this.arena.phase === 2 ||
        this.art === '05' && this.arena.progress < 2 || this.art === '01' && this.arena.progress < 2);
      if (guarded) {
        this.oval(x, ground - 128, 144, 133, '#57c7fd31', '#8cf6ff', 4);
        this.sprite('skill/04', x, ground - 34, 50, 50);
      }
      if (t.behavior) this.label(t.behavior === 'melee' ? '近战' : '远程',x,ground - 22,15,t.behavior==='melee'?'#ffcb95':'#bcfaff');
      if (!boss && t.maxHp) {
        c.fillStyle = '#4a190b'; c.fillRect(x - 44, ground - 8, 88, 10);
        c.fillStyle = '#ff5030'; c.fillRect(x - 42, ground - 6, 84 * t.hp / t.maxHp, 6);
      }
      if (t.stance !== undefined) {
        this.label(t.stance ? boss && this.art !== '02' ? '◆ 架势' : '◆ 可压制' : '◇ 已压制', clamp(x, 60, 1155), tag + 22, 16, t.stance ? '#ffcc66' : '#91fbff');
      }
      if (t.burn) this.label('灼烧 ' + t.burn, x, tag + 25, 17, '#ff9340');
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
    } else {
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
      if (t.kind !== 'ground' && t.kind !== 'plate') {
        c.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          c.beginPath(); c.arc(x, y, radius + pulse * 2, i * Math.PI / 2 + .4, i * Math.PI / 2 + 1.12);
          c.lineWidth = 7; c.strokeStyle = '#694411b0'; c.stroke();
          c.lineWidth = 4; c.strokeStyle = selected ? '#7affff' : '#fff549'; c.stroke();
        }
      }
      if (tag > 197) this.label('▼', x, tag - 28 + pulse * 4, 25, selected ? '#7affff' : '#fff14d', '#633813');
    }
    if (t.kind !== 'plate') this.label(t.name, clamp(x, 72, 1151), tag < 170 ? y + r + 21 : tag, 21, t.lit ? '#fff66b' : '#fff', '#41200d', 130);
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

  private drawPlayer(p: Player, actor: boolean, now: number) {
    const c = this.ctx;
    const bob = this.reduced ? 0 : Math.sin(now / 390);
    const cue = this.cue(p.id, now);
    c.save();
    if (cue.kind === 'dead') {
      c.globalAlpha = 1 - cue.t;
      drawAvatar(c, p.look ?? presetLook(p.outfit), { x: clamp(p.x - 40, 55, 1190), y: ground,
        pose: 'prone', height: 75, hurt: 1, right: p.lastAim?.direction !== -1 });
      c.restore();
      return;
    }
    if (!p.hp) {
      const y = 345 + bob * 9;
      this.glow(p.x, y, 60, '#8bfcff');
      c.globalAlpha = .67;
      drawAvatar(c, p.look ?? presetLook(p.outfit), { x: p.x, y: y + 44, height: 88, pose: 'stand', time: this.reduced ? 0 : now, spirit: true });
      if (p.pet) this.artboard.pet(p, p.x + 40, y + 10, 1, 34, { kind: 'idle', t: 0 }, now, this.reduced);
      c.restore();
      this.label(p.name, p.x, y + 50, 16, '#a7f6ff', '#09284e', 94);
      return;
    }
    const crawling = this.move?.id === p.id && !this.reduced ? this.move : undefined;
    const step = crawling ? clamp((now - crawling.start) / 280) : 1;
    const flight=this.playback?.actions.find(e=>e.action.source===p.id && e.action.flight);
    const route=flight?.action.flight;
    const u=flight ? clamp((now-flight.start)/(flight.end-flight.start)) : 0;
    let x=crawling ? crawling.from + step * (crawling.to - crawling.from) : p.x;
    let lift=0;
    if (route && flight) {
      const path=route.path, pos=u*(path.length-1);
      const index=Math.min(path.length-2,Math.floor(pos)), from=path[index]!, to=path[index+1]!;
      const xx=from.x+(to.x-from.x)*(pos-index), yy=from.y+(to.y-from.y)*(pos-index);
      if (u<1 && u>0) {
        c.save();
        c.translate(xx,yy);
        c.rotate(Math.atan2(to.y-from.y,to.x-from.x));
        c.shadowBlur=11; c.shadowColor='#58ddff';
        c.fillStyle='#fffef1'; c.strokeStyle='#1c669c'; c.lineWidth=2;
        c.beginPath(); c.moveTo(25,0); c.lineTo(-20,-15); c.lineTo(-11,0); c.lineTo(-20,15); c.closePath(); c.fill(); c.stroke();
        c.fillStyle='#6fd6ff'; c.beginPath(); c.moveTo(-11,0); c.lineTo(22,0); c.lineTo(-13,8); c.fill();
        c.restore();
      }
      // The character follows only a confirmed landing. On wall contact slide vertically.
      if (route.hit && (u===1 || (route.wallIndex !== undefined && pos>=route.wallIndex))) {
        x=flight.action.to!.x;
        lift=ground-yy;
      }
    }
    if(p.hidden) c.globalAlpha*=.52;
    const shot = this.replay?.shot;
    const currentShot = this.replay && shot?.playerId === p.id && now >= this.replay.start && now < this.replay.impact;
    const dir = currentShot ? shot!.direction : actor ? this.aim.direction : p.lastAim?.direction ?? 1;
    const group = this.arena.players.filter(o => o.hp && Math.abs(p.x - o.x) < 150 && o.id !== this.active.id);
    const nearby = Math.abs(this.active.x - p.x) < 130;
    const offset = actor ? 0 : (nearby ? 37 : 0) + Math.max(0, group.findIndex(o => o.id === p.id)) * 13;
    const y = ground - offset - lift;
    // Keep the face anchored to the hit point even at the arena edges.
    const charge = actor && (this.gesture?.role === 'charge' || !!this.charging);
    if (p.shield || p.ward || p.barrier || p.rooted || p.protection) {
      this.oval(x + playerLayout(x, dir).center, y - 42, 85, 58, '#38affc54', '#bdffff', 3);
    }
    const strength = this.gesture?.role === 'charge' ? this.power / 100 : chargePower(now - this.chargeStart) / 100;
    if (!actor && this.arena.players.some(o => o.id === this.active.id && Math.abs(o.x - x) < 35)) c.globalAlpha *= .62;
    // Pet spells can travel to world-space targets outside the player layer.
    if (p.pet) {
      const casting = this.playback?.actions.some(t => t.action.source === p.id && t.action.text === petTraits(p.pet).label &&
        now >= t.start && now < t.end);
      const petCue: ArtCue = casting || cue.kind === 'hit' || cue.kind === 'heal' ? cue :
        step < 1 ? { kind: 'move', t: step } : { kind: 'idle', t: 0 };
      this.artboard.pet(p, clamp(x - dir * 83, 34, 1246), y - 115,
        dir, actor ? 60 : 39, petCue, now, this.reduced);
    }
    const handX = x + 26 * dir;
    const weapon: ArtCue = charge ? { kind: 'charge', t: strength } : {...cue};
    weapon.angle = actor ? this.centerAngle : p.lastAim?.angle ?? 38;
    this.playerArt.draw(c, p, x, y, dir, actor, weapon, {
      time: this.reduced ? 0 : now, charge: charge ? strength : 0, walk: step < 1 ? step : 0,
      hurt: cue.kind === 'hit' ? 1 - cue.t : 0,
      fire: currentShot && !this.reduced ? clamp(1 - (now - this.replay!.start) / 260) : 0,
      aim: actor ? this.centerAngle / 90 : 0, guard: p.shield || p.protection || p.barrier || p.ward ? 1 : 0,
      victory: this.arena.status === 'won' ? 1 : 0,
    }, now, this.reduced);
    if (actor) {
      this.label('▼', x, y - 124 + bob * 4, 24, '#32ceff', '#083f8a');
      this.label(p.name + (p.guide ? ' ✧' : ''), x, y - 146, 20, '#eaffff', '#003858', 150);
      if (this.mine && !this.instant) {
        const cx = clamp(handX + dir * 54, 56, 1160);
        this.label(this.centerAngle + '°', cx, y - 101, 26, '#ecffd4', '#264700');
        if (p.lastAim) this.label('上次 ' + p.lastAim.angle + '°', cx, y - 127, 15, '#fff');
      }
      if (p.poison) this.label('毒 −'+p.poison.amount+' ×'+p.poison.left,x,y-110,17,'#f4c6ff','#4a1869');
      if (p.protection) this.label('反击盾 +' + p.protection + (this.arena.round > this.arena.phaseRound ? ' · 本轮' : ' · 下轮'), clamp(x + 128, 84, 1160), y - 153, 17, '#a5ffff', '#17416a');
    }
    const focused = this.arena.intents.filter(i => threatens(p,i));
    if (focused.length && !this.playback && actor) {
      this.label((focused.some(i => i.radius) ? '危险 −' : '锁定 −') + projectedLoss(this.arena,p,focused), clamp(x + 16, 68, 1158), y - (actor ? 173 : 90), 16, '#ffefa8', '#a72400');
    }
    c.restore();
  }

  private preview(now: number) {
    const a = this.arena;
    const power = this.gesture?.role === 'charge' || this.locked ? this.power : this.aim.power;
    const key = [a.turn, this.self.x, this.aim.angle, power, this.aim.direction, this.combo.fork, this.flying].join('-');
    if (this.prediction !== key) {
      this.prediction = key;
      const angles = comboAngles(this.self.weapon, this.aim.angle, this.combo);
      this.predicted = this.flying ? planeRoute(a,this.aim.angle,power,this.aim.direction) : trajectory(a, angles[0]!, power, this.aim.direction);
      this.sidePaths = angles.slice(1).map(angle => trajectory(a, angle, power, this.aim.direction));
    }
    const { path, hit } = this.predicted;
    const count = this.flying || this.self.guide ? path.length : Math.min(path.length, Math.max(7, Math.floor(path.length * .54)));
    const c = this.ctx;
    if (count < 2) return;
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash([3, 13]);
    c.lineDashOffset = this.reduced ? 0 : -now / 60;
    for (const route of this.sidePaths) {
      c.beginPath();
      c.moveTo(route.path[0]!.x, route.path[0]!.y);
      for (const p of route.path.slice(1, this.self.guide ? undefined : count)) c.lineTo(p.x, p.y);
      c.strokeStyle = '#256169b0'; c.lineWidth = 6; c.stroke();
      c.strokeStyle = '#adfff9'; c.lineWidth = 3; c.stroke();
    }
    c.beginPath(); c.moveTo(path[0]!.x, path[0]!.y);
    for (const p of path.slice(1, count)) c.lineTo(p.x, p.y);
    c.strokeStyle = '#975300d9'; c.lineWidth = 7; c.stroke();
    c.strokeStyle = '#fff84c'; c.lineWidth = 4; c.stroke();
    const end = path[count - 1]!;
    c.setLineDash([]);
    if (count === path.length) {
      this.oval(end.x, end.y, 12, 12, '#fff4', hit ? '#acff29' : '#ffc24e', 4);
      if (this.flying) {
        this.label(hit==='wall'?'沿墙落地':hit?'可落地':'无法落地',clamp(end.x,84,1190),clamp(end.y-26,215,475),19,hit?'#acff8b':'#ffbe81');
      }
    } else {
      const prev = path[count - 2]!;
      c.translate(end.x, end.y);
      c.rotate(Math.atan2(end.y - prev.y, end.x - prev.x));
      c.beginPath(); c.moveTo(-9, -8); c.lineTo(9, 0); c.lineTo(-9, 8);
      c.strokeStyle = '#713a00'; c.lineWidth = 8; c.stroke();
      c.strokeStyle = '#fff65a'; c.lineWidth = 5; c.stroke();
    }
    c.restore();
  }

  private drawShot(replay: Replay, now: number) {
    const { shot, player, start, impact } = replay;
    if (now < start) return;
    if (now >= impact + 650) { this.replay = undefined; return; }
    const bullets = shot.bullets;
    const flight = impact - start - bullets[bullets.length - 1]!.delay;
    let finale = 0;
    bullets.forEach((b, index) => { if (b.damage || b.hit) finale = index; });
    for (const [index, b] of bullets.entries()) {
      const elapsed = now - start - b.delay;
      if (elapsed < 0 || elapsed > flight + 650) continue;
      this.artboard.projectile(player, b.path, clamp(elapsed / flight), elapsed - flight,
        !!b.hit || !!b.damage, this.reduced, index !== finale);
    }
    if (now < impact) return;
    if (!replay.sounded) {
      replay.sounded = true;
      this.chime(shot.hit || shot.damage ? 420 : 180, shot.hit || shot.damage ? 970 : 82, .24);
      if (!shot.hit && !shot.damage && shot.playerId === this.selfId && this.latest.message.includes('蓄')) this.notice(this.latest.message);
    }
    if (shot.critical && shot.damage) {
      const p = shot.path[shot.path.length - 1]!;
      this.label('暴击', clamp(p.x + 46, 75, 1160), clamp(p.y - 126, 182, 378), 31, '#ffee52', '#9e250a');
    }
  }

  private minimap(a: Arena) {
    const c = this.el<HTMLCanvasElement>('.mb-map canvas').getContext('2d')!;
    const bg = this.image(this.scenePath);
    c.clearRect(0, 0, 206, 60);
    if (bg.naturalWidth) {
      c.globalAlpha = .38;
      c.drawImage(bg, 0, -8, 206, 72);
      c.globalAlpha = 1;
    }
    c.fillStyle = '#ffc75c'; c.fillRect(0, 46, 206, 2);
    for (const t of [...a.targets, ...a.players]) {
      c.save();
      const friend = !('kind' in t);
      c.translate(t.x / 1280 * 206, friend ? 42 : t.y / ground * 42);
      c.fillStyle = friend ? t.hp > 0 ? '#0ec5ff' : '#9699b9' : t.lit ? '#ffc800' : '#ff4532';
      c.strokeStyle = 'white';
      c.lineWidth = (friend ? t.id === this.self.id : t.id === this.target) ? 2.5 : 1;
      c.beginPath();
      if (friend) c.arc(0, 0, 4, 0, 7);
      else { c.rotate(Math.PI / 4); c.rect(-4, -4, 8, 8); }
      c.fill(); c.stroke();
      c.restore();
    }
  }
}
