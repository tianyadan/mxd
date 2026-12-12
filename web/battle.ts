import { petSkill,petTraits,aim, angleRange, chargePower, dungeons, ground, trajectory } from '../assets/scripts/online/arena';
import type { Aim, Arena, ArenaAction, Direction, Flight, Player, Point, Shot, Target } from '../assets/scripts/online/arena';

type Command = ArenaAction | { type: 'charge' } | { type: 'cancel' };
type Help = Extract<ArenaAction, { type: 'assist' }>['skill'];
type Move = Extract<ArenaAction, { type: 'skill' }>['skill'] | 'basic' | 'ultimate' | 'fire';
type Replay = { shot: Shot; scene: Arena; start: number; impact: number; sounded: boolean };
type Gesture = { id: number | 'space'; started: number; role: 'charge' | 'dial' | 'field' };
type FloatText = Point & { start: number; text: string; color: string; attacker?: Point };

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
const keys = [...chargeKeys, 'Space', 'Escape', 'Enter', 'KeyT', 'KeyQ', 'KeyE', 'KeyR', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7'];

// The DOM owns the stable control targets; polling must never replace a held button.
const markup = `
  <canvas class="mb-scene" width="1280" height="720" aria-label="战场，点击敌人或机关瞄准"></canvas>
  <div class="mb-map"><b class="mb-title"></b><canvas width="206" height="60"></canvas></div>
  <button class="mb-gear" aria-label="战斗菜单" title="战斗菜单 (Esc)"></button>
  <div class="mb-team"></div>
  <div class="mb-top">
    <div class="mb-portrait"><img alt=""></div><div class="mb-ribbon"></div>
    <div class="mb-gauge"><i></i><b></b></div>
    <div class="mb-turn"><span class="mb-wind"></span><span class="mb-next"></span><b class="mb-clock"></b></div>
  </div>
  <div class="mb-quest"><div><b class="mb-round"></b><b class="mb-stage"></b></div>
    <div class="mb-goal"></div><div class="mb-task"></div><div class="mb-alert"></div>
  </div>
  <div class="mb-note" role="status"></div>
  <div class="mb-live">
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
    <div class="mb-vitals">${['生命', '移动', '能量'].map((name, index) => `<div class="mb-value mb-v${index}"><span>${name}</span><div><i></i><b></b></div></div>`).join('')}</div>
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
      <p>点选目标自动瞄准，拖动角度盘微调。按住蓝色大圆键或空格蓄力，在青色刻线松手。滑出圆键或按 Esc 取消。</p>
      <p>Q / E 移动　← → 转向　↑ ↓ 调角　T 切换目标<br>数字键选技能　R 必杀　Enter 确认即时技能</p>
      <div class="mb-switches"><button class="mb-sound"></button><button class="mb-motion"></button></div>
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
  private arena!: Arena;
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
  private gesture?: Gesture;
  private deadline = 0;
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
    return this.arena?.status === 'playing' && this.self.hp > 0 && this.arena.active === this.self.id;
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

  update(arena: Arena, selfId: string, remainingMs: number, chargingId: string) {
    if (this.disposed) return;
    const self = arena.players.find(p => p.id === selfId);
    if (!self) return;
    const before = this.arena;
    const first = !before || before.dungeonId !== arena.dungeonId || before.stage !== arena.stage;
    const next = first || before.turn !== arena.turn || before.active !== arena.active || before.status !== arena.status;
    const now = performance.now();
    this.deadline = remainingMs > 0 ? now + remainingMs : 0;
    this.charging = chargingId;
    this.arena = arena;
    this.self = self;
    this.active = arena.players.find(p => p.id === arena.active) ?? self;
    if (first) {
      this.region = Math.max(0, dungeons.findIndex(d => d.id === arena.dungeonId));
      this.art = dungeons[this.region]!.art;
      this.replay = undefined;
      this.move = undefined;
      this.floats = [];
      this.noteUntil = 0;
      this.watch = '';
      this.prepare();
      if (chargingId === selfId && this.mine) this.commit({ type: 'cancel' });
    } else {
      this.animateChanges(before, now);
    }
    if (next) {
      // The server has already expired the old turn. Do not cancel the new one.
      this.gesture = undefined;
      this.currentPower = 0;
      this.mode = 'basic';
      this.friend = self.id;
      this.aid = this.active.guide ? 'shield' : 'guide';
      this.choose(arena.recommended, false);
      this.prediction = '';
    } else if (before.players.find(p => p.id === this.active.id)?.x !== this.active.x || before.recommended !== arena.recommended) {
      this.choose(arena.recommended, false);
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
    const scene = 'stage/' + this.art + '-' + a.stage;
    this.root.style.backgroundImage = 'url("' + src(scene) + '")';
    const { y, height } = background(a, this.region);
    this.root.style.backgroundPosition = 'center ' + y + 'px';
    this.root.style.backgroundSize = '1280px ' + height + 'px';
    this.root.classList.toggle('mb-ground', a.targets.some(t => t.kind === 'plate' || t.kind === 'ground'));
    const portrait = (a.stage === 1 ? 'mob/' : 'boss/') + this.art;
    this.el<HTMLImageElement>('.mb-portrait img').src = src(portrait);
    this.write('.mb-title', dungeons[this.region]!.stages[a.stage - 1]!);
    for (const path of [scene, 'mob/' + this.art, 'boss/' + this.art, 'ui/fire-down']) this.image(path);
    const team = this.el('.mb-team');
    team.replaceChildren();
    for (const p of a.players) {
      for (const path of ['prone/' + p.outfit, 'hero/' + p.outfit, 'weapon/' + artKey(p), 'vfx/' + artKey(p)]) this.image(path);
      if (p.pet) this.image('pet/' + p.pet);
      const button = document.createElement('button');
      button.innerHTML = '<img alt=""><span></span><small></small>';
      button.querySelector('img')!.src = src('hero/' + p.outfit);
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

  private animateChanges(previous: Arena, now: number) {
    const a = this.arena;
    const shot = a.lastShot;
    let impact = now;
    if (shot && shot.path.length && (shot.turn !== previous.lastShot?.turn || shot.playerId !== previous.lastShot.playerId)) {
      impact += this.reduced ? 160 : clamp(shot.path.length * 16, 285, 610);
      this.replay = { shot, scene: previous, start: now, impact, sounded: false };
      this.chime(710, 290, .14);
      if (shot.playerId === this.self.id && !shot.hit) {
        const t = previous.targets.find(item => item.id === this.target);
        const end = shot.path[shot.path.length - 1]!;
        if (t && t.kind === 'ground') this.notice((end.x - t.x) * shot.direction < 0 ? '落点偏近，再多蓄一会' : '落点偏远，提前松手');
      }
    }
    for (const p of a.players) {
      const old = previous.players.find(o => o.id === p.id);
      if (!old) continue;
      if (p.x !== old.x) this.move = { id: p.id, start: now, from: old.x, to: p.x };
      const delta = p.hp - old.hp;
      if (delta || p.shield > old.shield || p.barrier > old.barrier || p.guide && !old.guide) {
        const text = delta ? (delta > 0 ? '+' : '') + delta : p.guide && !old.guide ? '引路' : '护盾';
        const attacker = delta < 0 ? previous.targets.find(t => t.kind === 'boss' || t.kind === 'enemy') : undefined;
        this.floats.push({
          x: p.x, y: ground - 104, start: impact + (delta < 0 ? 260 : 0), text, attacker,
          color: delta < 0 ? '#ff8465' : '#b6ff58',
        });
      }
    }
    if (a.message && a.message !== previous.message && !(this.replay?.shot.damage && now < this.replay.impact) && now > this.noteUntil) this.notice(a.message);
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

  private bind() {
    const opts = { signal: this.listeners.signal };
    const onClick = (s: string, f: () => void) => this.el(s).addEventListener('click', f, opts);
    onClick('.mb-gear', () => this.toggleMenu(true));
    onClick('.mb-return', () => this.toggleMenu(false));
    onClick('.mb-exit', () => { this.toggleMenu(false); this.leave(); });
    onClick('.mb-sound', () => { this.mute = !this.mute; this.toggleMenu(true); this.chime(550, 880, .2); });
    onClick('.mb-motion', () => { this.reduced = !this.reduced; this.toggleMenu(true); });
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
    this.el('.mb-overlay').hidden = !open;
    if (!open) return;
    this.write('.mb-motion', this.reduced ? '动态效果 · 低' : '动态效果 · 高');
    this.write('.mb-sound', this.mute ? '音效 · 关' : '音效 · 开');
    this.write('.mb-reminder', this.deadline ? '联机战斗中，菜单不会停止计时' : '本次行动不限时');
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
      case 'KeyQ': this.step(-speed); break;
      case 'KeyE': this.step(speed); break;
      case 'ArrowUp': case 'KeyW': this.adjust(1); break;
      case 'ArrowDown': case 'KeyS': this.adjust(-1); break;
      case 'ArrowLeft': case 'KeyA': this.adjust(0, -1); break;
      case 'ArrowRight': case 'KeyD': this.adjust(0, 1); break;
      case 'KeyR': this.select('ultimate'); break;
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
    if (!dial) {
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
    const predicted = aim(a, id);
    this.target = id;
    this.auto = !!predicted;
    this.aim = predicted ?? this.active.lastAim ?? { angle: 48, power: 50, direction: -1 };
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
    this.commit({ type: 'move', dx: clamp(dx, -this.self.movement, this.self.movement) });
  }

  private select(key: Move) {
    if (!this.ready) return;
    const reason = this.reason(key);
    if (reason) return this.notice(reason);
    this.mode = key;
    if (key === 'dew') {
      const patient = this.arena.players.filter(p => p.hp > 0).sort((p, q) => p.hp / p.maxHp - q.hp / q.maxHp)[0];
      this.friend = patient?.id ?? this.self.id;
    }
    this.chime(440, 770, .13);
    this.refresh();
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
    if (this.arena.status !== 'playing' || !p.hp) return '等待队友行动';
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
    const hold: Gesture = { role: 'charge', id, started: performance.now() };
    this.gesture = hold;
    this.currentPower = 0;
    this.chime(340, 600, .18);
    this.refresh();
    void this.send({ type: 'charge' }).catch(error => {
      if (this.disposed || hold !== this.gesture) return;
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
    if (this.mine && (skill === 'basic' || skill === 'fire' || skill === 'ultimate')) {
      this.commit({ type: 'shoot', ...this.aim, power: this.currentPower, skill });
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
    const boss = a.targets.find(t => t.kind === 'boss');
    const fraction = a.objective.match(/(\d+)\/(\d+)/);
    const ratio = boss ? boss.hp / boss.maxHp : fraction ? Number(fraction[1]) / Number(fraction[2]) : a.status === 'won' ? 1 : 0;
    this.root.classList.toggle('mb-wait', !this.mine);
    this.root.classList.toggle('mb-held', holding);
    this.root.classList.toggle('mb-simple', this.reduced);
    this.el('.mb-live').hidden = p.hp <= 0;
    this.el('.mb-spirit').hidden = p.hp > 0;
    this.el('.mb-note').hidden = this.noteUntil <= performance.now();
    this.el('.mb-gauge').classList.toggle('hp', !!boss);
    this.write('.mb-ribbon', a.stage === 2 ? dungeons[this.region]!.boss : dungeons[this.region]!.name);
    this.write('.mb-gauge b', boss ? '生命 ' + Math.ceil(ratio * 100) + '%' : a.objective);
    this.el('.mb-gauge i').style.width = clamp(ratio) * 100 + '%';
    this.write('.mb-wind', a.wind ? '风力 ' + (a.wind < 0 ? '◀ ' : '▶ ') + Math.abs(a.wind) : '无风');
    this.write('.mb-next', a.status === 'won' ? '关卡完成' : a.status === 'lost' ? '挑战结束'
      : this.mine ? '你的回合' : this.active.name + (this.charging ? ' 蓄力中' : ' 行动中'));
    this.write('.mb-round', '回合  ' + a.round + ' / ' + a.limit);
    this.write('.mb-stage', '第 ' + a.stage + ' 关');
    this.write('.mb-goal', boss ? a.objective : '');
    this.write('.mb-task', a.hint || a.message);
    this.write('.mb-alert', a.warning ? '⚠ ' + a.warning : '');
    this.write('.mb-rule', [a.objective, a.hint, a.warning].filter(Boolean).join(' · '));
    const team = this.el('.mb-team');
    if (team.children.length !== a.players.length) this.prepare();
    a.players.forEach((player, i) => {
      const btn = team.children[i]!;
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
    const maxMove = 90 + Math.min(30, p.agility ?? 0);
    [p.hp, p.movement, p.energy].forEach((v, i) => {
      const max = [p.maxHp, maxMove, 3][i]!;
      this.write('.mb-v' + i + ' b', v + '/' + max);
      this.el('.mb-v' + i + ' i').style.width = clamp(v / max) * 100 + '%';
    });
    this.write('.mb-ultimate b', p.rage === 100 ? '可用' : p.rage + '%');
    this.el('.mb-ultimate').classList.toggle('dim', p.rage < 100);
    this.el('.mb-ultimate').classList.toggle('chosen', this.mode === 'ultimate');
    this.el('.mb-moves').classList.toggle('dim', !p.movement);
    this.write('.mb-dial b', this.aim.angle + '°');
    this.dial();
    this.write('.mb-shoot span', !this.mine ? '等待中' : holding ? '松开发射' : this.instant ? '确认施放' : '按住蓄力');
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
    const tip = a.status !== 'playing' ? a.message : !this.mine ? '等待 ' + this.active.name + ' 行动'
      : this.instant ? this.description(this.mode)
      : stepNeeded ? p.movement ? ('先向' + (plate.x > p.x ? '右' : '左') + '移动到' + plate.name + ' · 移动键或 Q / E')
        : '移动已用完 · 点击跳过，下回合继续移动'
      : this.auto ? (this.mode === 'basic' ? '' : skills[this.mode] + ' · ') + (holding ? '到青色线松手' : '长按大圆键或空格') + ' · 建议力度 ' + this.aim.power
      : a.hint.includes('跳过') ? a.hint : '点击目标瞄准 · 拖动角度盘微调';
    this.write('.mb-prompt', tip);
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
    c.arc(0, 0, 101, Math.PI + min * radians, Math.PI + this.aim.angle * radians);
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
    for (const [index, angle] of [this.self.lastAim?.angle, this.aim.angle].entries()) {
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
    if (this.noteUntil < now && !this.el('.mb-note').hidden) this.el('.mb-note').hidden = true;
    const seconds = this.deadline ? Math.max(0, Math.ceil((this.deadline - now) / 1000)) : 0;
    this.write('.mb-clock', this.deadline && this.arena.status === 'playing' ? seconds + 's' : '');
    this.el('.mb-clock').classList.toggle('urgent', seconds <= 5);
    this.refreshPower();
    const showReplay = this.replay && now < this.replay.impact;
    const scene = showReplay ? this.replay!.scene : this.arena;
    const c = this.ctx;
    c.clearRect(0, 0, 1280, 720);
    c.save();
    if (this.watch && this.self.hp <= 0) {
      const focus = scene.players.find(p => p.id === this.watch);
      if (focus) {
        const shift = clamp(640 - focus.x * 1.25, -320, 0);
        c.translate(shift, -115);
        c.scale(1.25, 1.25);
        const bg = this.image('stage/' + this.art + '-' + scene.stage);
        const { y, height } = background(scene, this.region);
        if (bg.naturalWidth) c.drawImage(bg, 0, y, 1280, height);
      }
    }
    this.environment(scene, now);
    for (const t of scene.targets) this.drawTarget(t, now);
    const actor = scene.players.find(p => p.id === scene.active);
    for (const p of scene.players) if (p !== actor) this.drawPlayer(p, false, now);
    if (actor) this.drawPlayer(actor, true, now);
    for (const t of scene.targets) {
      if (t.kind === 'plate' && t.lit) {
        this.oval(t.x, t.y + 2, t.radius, 7, '#ffe86140', '#fff013', 3);
        this.label(t.name, t.x, t.y + 15, 17, '#fffd96');
      }
    }
    if (!showReplay && this.mine && !this.instant) this.preview(now);
    if (this.replay) this.drawShot(this.replay, now);
    this.floats = this.floats.filter(f => now - f.start < 850);
    for (const f of this.floats) {
      const age = (now - f.start) / 850;
      if (f.attacker && !this.reduced && age < .2) {
        const t = clamp(1 + (now - f.start) / 260);
        const x = f.attacker.x + (f.x - f.attacker.x) * t;
        const y = f.attacker.y + (ground - 39 - f.attacker.y) * t - 92 * Math.sin(Math.PI * t);
        this.glow(x, y, age < 0 ? 40 : 69, '#ff3c02');
        this.oval(x, y, 10, 10, '#ffdc66', '#fff8c0');
        if (age >= 0) this.oval(x, y, 15 + 165 * age, 14 + 160 * age, '#ff57262a', '#fed69f', 4);
      }
      if (age < 0) continue;
      c.save();
      c.globalAlpha = clamp(3 * (1 - age));
      this.label(f.text, f.x, f.y - age * 76, 35, f.color);
      c.restore();
    }
    c.restore();
    this.minimap(scene);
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
    if (a.threat) {
      const x = a.threat === 'left' ? 0 : 640;
      const g = c.createLinearGradient(0, 365, 0, 511);
      g.addColorStop(0, '#ff310000');
      g.addColorStop(1, '#ff1700a0');
      c.fillStyle = g;
      c.fillRect(x, 365, 640, 146);
      c.fillStyle = '#fb5534';
      c.fillRect(x, 508, 640, 6);
      this.label('⚠ 逆潮', x + 320, 380, 24, '#fff496', '#951800');
    }
    if (a.stage === 1) {
      this.sprite('mob/' + this.art, 1184, ground - 1 + 3 * pulse, 110, 118);
      if (dungeons[this.region]!.rule === 'first-seed' && a.progress) this.sprite('skill/03', 525, ground, 58, 58);
    } else if (!a.targets.some(t => t.kind === 'boss')) {
      // Guardians are scenery in puzzle stages, not extra attack targets.
      const cart = dungeons[this.region]!.rule === 'mushroom-crossing';
      const x = cart ? 150 + 320 * a.progress : dungeons[this.region]!.rule === 'sand-workshop' ? 810 : dungeons[this.region]!.rule === 'dew-gallery' ? 1168 : 806;
      const floating = dungeons[this.region]!.rule === 'sky-harbor';
      c.save();
      if (!cart) c.globalAlpha = .92;
      this.sprite('boss/' + this.art, x, (floating ? 328 : ground - 6) + pulse * 4,
        cart ? 160 : 268, cart ? 172 : 250);
      if (cart) this.label('耐久 ' + a.durability, x, ground - 184, 18, '#f7f596');
      c.restore();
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
    if (t.kind === 'boss') return ground - 298;
    return t.y - t.radius - 23;
  }

  private drawTarget(t: Target, now: number) {
    const c = this.ctx;
    const selected = t.id === this.target;
    const pulse = this.reduced ? 0 : Math.sin(now / 220);
    const r = t.radius, x = t.x, y = t.y;
    const hitTime = this.replay?.shot.hit === t.id ? now - this.replay.impact : Infinity;
    const boss = t.kind === 'boss';
    const unit = boss || t.kind === 'enemy';
    const tag = this.tagY(t);
    c.save();
    if (unit) {
      const size = boss ? 288 : 109;
      const stun = hitTime >= 0 && hitTime < 230 && this.replay?.shot.damage;
      const jump = !this.reduced && stun ? Math.sin(hitTime / 230 * Math.PI) * 9 : 0;
      this.oval(x, ground, size * .42, size * .048, '#41150663');
      if (stun) c.filter = 'brightness(145%)';
      this.sprite(boss ? 'boss/' + this.art : 'mob/' + (t.name === '芽灵' ? '01' : this.art),
        x + jump, ground - jump + 2, size * 1.11, size + pulse * 2);
      c.filter = 'none';
      if (boss && (this.arena.phase === 2 || dungeons[this.region]!.rule === 'snow-observatory' && this.arena.progress < 2)) {
        this.oval(x, ground - 128, 144, 133, '#57c7fd31', '#8cf6ff', 4);
        this.sprite('skill/04', x, ground - 34, 50, 50);
      }
      if (!boss) {
        c.fillStyle = '#4a190b'; c.fillRect(x - 44, ground - 8, 88, 10);
        c.fillStyle = '#ff5030'; c.fillRect(x - 42, ground - 6, 84 * t.hp / t.maxHp, 6);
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
      this.label('▼', x, tag - 28 + pulse * 4, 25, selected ? '#7affff' : '#fff14d', '#633813');
    }
    this.label(t.name, x, tag, 21, t.lit ? '#fff66b' : '#fff');
    c.restore();
  }

  private mechanism(t: Target) {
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
    c.save();
    if (!p.hp) {
      const y = 345 + bob * 9;
      this.glow(p.x, y, 60, '#8bfcff');
      c.globalAlpha = .67;
      c.filter = 'grayscale(1) brightness(1.25)';
      this.sprite('hero/' + p.outfit, p.x, y, 88, 88, false, .5);
      c.restore();
      this.label(p.name, p.x, y + 50, 16, '#a7f6ff', '#09284e', 94);
      return;
    }
    const crawling = this.move?.id === p.id && !this.reduced ? this.move : undefined;
    const step = crawling ? clamp((now - crawling.start) / 280) : 1;
    const x = crawling ? crawling.from + step * (crawling.to - crawling.from) : p.x;
    const shot = this.replay?.shot;
    const currentShot = this.replay && shot?.playerId === p.id && now < this.replay.impact;
    const dir = currentShot ? shot!.direction : actor ? this.aim.direction : p.lastAim?.direction ?? 1;
    const group = this.arena.players.filter(o => o.hp && Math.abs(p.x - o.x) < 150 && o.id !== this.active.id);
    const nearby = Math.abs(this.active.x - p.x) < 130;
    const offset = actor ? 0 : (nearby ? 37 : 0) + Math.max(0, group.findIndex(o => o.id === p.id)) * 13;
    const y = ground - offset - Math.sin(step * Math.PI * 2) * 4;
    const width = Math.min(actor ? this.arena.players.length > 1 ? 145 : 187 : 111,
      Math.max(92, (dir === 1 ? x : 1280 - x) + 9));
    const center = clamp(x - dir * (width / 2 - 9), width / 2 + 1, 1279 - width / 2);
    const charge = actor && (this.gesture?.role === 'charge' || !!this.charging);
    this.oval(center, y, width * .46, 8, '#46260964');
    if (actor) this.oval(x, y, 47, 7, '#14abfa44', '#80fcff', 3);
    if (p.shield || p.ward || p.barrier || p.rooted) this.oval(center, y - 42, width / 2 + 8, 58, '#38affc54', '#bdffff', 3);
    const hurting = this.floats.some(f => f.x === p.x && f.text.startsWith('-') && now >= f.start && now < f.start + 220);
    if (hurting) c.filter = 'sepia(.6) saturate(3) brightness(1.4)';
    if (!actor && this.arena.players.some(o => o.id === this.active.id && Math.abs(o.x - x) < 35)) c.globalAlpha = .62;
    this.sprite('prone/' + p.outfit, center, y + 3 + bob, width, 110, dir === 1);
    c.filter = 'none';
    if (p.pet && actor) this.sprite('pet/' + p.pet, clamp(center - dir * (width * .5 + 25), 33, 1247), y - 44 - bob * 4, 54, 54);
    const handX = x + 26 * dir, handY = y - 42;
    if (charge) this.glow(handX, handY, 36 + this.power * .4, '#fff789');
    this.sprite('weapon/' + artKey(p), handX, handY + 10, actor ? 50 : 33, actor ? 49 : 32, dir === -1, .5);
    if (actor) {
      this.label('▼', x, y - 124 + bob * 4, 27, '#32ceff', '#083f8a');
      this.label(p.name + (p.guide ? ' ✧' : ''), x, y - 146, 20, '#eaffff', '#003858', 150);
      if (this.mine && !this.instant) this.label(this.aim.angle + '°', clamp(handX + dir * 45, 31, 1248), y - 104, 26, '#ecffd4', '#264700');
    }
    c.restore();
  }

  private preview(now: number) {
    const a = this.arena;
    const power = this.gesture?.role === 'charge' || this.locked ? this.power : this.aim.power;
    const key = [a.turn, this.self.x, this.aim.angle, power, this.aim.direction].join('-');
    if (this.prediction !== key) {
      this.prediction = key;
      this.predicted = trajectory(a, this.aim.angle, power, this.aim.direction);
    }
    const { path, hit } = this.predicted;
    const count = this.self.guide ? path.length : Math.min(path.length, Math.max(7, Math.floor(path.length * .54)));
    const c = this.ctx;
    if (count < 2) return;
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash([3, 13]);
    c.lineDashOffset = this.reduced ? 0 : -now / 60;
    c.beginPath(); c.moveTo(path[0]!.x, path[0]!.y);
    for (const p of path.slice(1, count)) c.lineTo(p.x, p.y);
    c.strokeStyle = '#975300d9'; c.lineWidth = 7; c.stroke();
    c.strokeStyle = '#fff84c'; c.lineWidth = 4; c.stroke();
    const end = path[count - 1]!;
    c.setLineDash([]);
    if (count === path.length) {
      this.oval(end.x, end.y, 12, 12, '#fff4', hit ? '#acff29' : '#ffc24e', 4);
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
    const { shot, scene, start, impact } = replay;
    const p = scene.players.find(o => o.id === shot.playerId);
    if (!p) { this.replay = undefined; return; }
    const path = shot.path, c = this.ctx;
    const end = path[path.length - 1]!;
    if (now < impact) {
      const cursor = clamp((now - start) / (impact - start)) * (path.length - 1);
      const index = Math.floor(cursor);
      const current = path[index]!, next = path[index + 1] ?? current;
      const x = current.x + (next.x - current.x) * (cursor - index);
      const y = current.y + (next.y - current.y) * (cursor - index);
      c.save();
      c.lineCap = 'round';
      for (let i = 1; i <= Math.min(index, 10); i++) {
        const pos = path[index - i]!;
        this.oval(pos.x, pos.y, 10 - i, 10 - i, '#ffe52aa5');
      }
      this.glow(x, y, 40, '#ffdc24');
      c.translate(x, y); c.rotate((now - start) * .014);
      this.sprite('weapon/' + artKey(p), 0, 0, 46, 46, false, .5);
      c.restore();
      return;
    }
    if (!replay.sounded) {
      replay.sounded = true;
      this.chime(shot.hit ? 420 : 180, shot.hit ? 970 : 82, .26);
    }
    const stage = (now - impact) / 675;
    if (stage > 1) { this.replay = undefined; return; }
    const target = scene.targets.find(t => t.id === shot.hit);
    c.save();
    c.globalAlpha = clamp((1 - stage) * 2);
    const radius = (this.reduced ? .85 : .52 + Math.sin(stage * Math.PI) * .55) * (shot.hit ? 96 + p.form * 8 : 52);
    const color = shot.hit ? '#fff9a0' : '#fff7db';
    this.glow(end.x, end.y, radius, color);
    if (target && shot.damage > 0) this.sprite('vfx/' + artKey(p), end.x, end.y, radius * 2, radius * 2, false, .5);
    else {
      this.oval(end.x, end.y, radius * .6, radius * .27, '#ffffff38', color, 4);
      for (let i = 0; i < 14; i++) {
        const d = (1 + i % 4) * 24 * stage;
        this.oval(end.x + Math.cos(i * 3) * d, end.y - Math.sin(i) * d - 48 * stage, 4, 4, color);
      }
    }
    const value = shot.damage > 0 ? '−' + shot.damage : !target ? '落空' : '';
    if (value) this.label(value, clamp(end.x, 76, 1204), Math.max(168, end.y - 42 - stage * 91), shot.damage ? 46 : 28, '#ffed46', '#7b2004');
    this.label('力度 ' + shot.power, clamp(p.x, 70, 1210), ground - 187, 19, '#fff9bb');
    c.restore();
  }

  private minimap(a: Arena) {
    const c = this.el<HTMLCanvasElement>('.mb-map canvas').getContext('2d')!;
    const bg = this.image('stage/' + this.art + '-' + a.stage);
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
