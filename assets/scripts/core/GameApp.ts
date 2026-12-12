import { Actor, GameContent, GameEvent, Loadout, OutfitSlot, Point, Rect, Screen, WeaponEffect } from '../types/GameTypes';
import { StateMachine } from './StateMachine';
import { BattleEngine } from '../battle/BattleEngine';
import { SaveRepository } from '../save/SaveRepository';
import { isUnlocked, nextDungeon } from '../dungeon/DungeonSystem';
import { BattleReward, grantReward } from '../reward/RewardSystem';
import { PALETTE as C, Renderer } from '../ui/Renderer';
import { appearanceFor, resolveLoadout } from '../player/Equipment';
import { createPlayer } from '../player/PlayerFactory';
import { drawWeapon } from '../ui/ChibiArt';
import { drawLandscape } from '../ui/LandscapeArt';
import { mergeLegacyProfile } from '../character/integration/CharacterPersistence';

interface Button extends Rect { id: string; label: string; action: () => void; disabled?: boolean; primary?: boolean }
interface Effect { position: Point; life: number; duration: number; color: string; label?: string; effect?: WeaponEffect }
interface Slider extends Rect { id: 'angle' | 'power'; min: number; max: number; value: number }
const within = (point: Point, rect: Rect): boolean => point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;

/** 应用流程不导入 cc / DOM；同一个控制器驱动原生 Cocos 和快速 Web 预览。 */
export class GameApp {
  readonly state = new StateMachine<Screen>('menu', {
    menu: ['dungeons', 'wardrobe'], wardrobe: ['menu', 'dungeons'], dungeons: ['menu', 'battle', 'wardrobe'], battle: ['dungeons', 'result'], result: ['dungeons', 'battle']
  });
  battle: BattleEngine | null = null;
  reward: BattleReward | null = null;
  paused = false;
  time = 0;
  message = '';
  private messageLife = 0;
  private buttons: Button[] = [];
  private sliders: Slider[] = [];
  private effects: Effect[] = [];
  private unsubscribe?: () => void;
  private dragged: Slider['id'] | null = null;
  private pressedButton: string | null = null;
  private resultDelay = -1;
  private dungeonPage = 0;
  private keys = new Set<string>();
  private sceneListener?: (screen: Screen) => void;
  wardrobeTab: OutfitSlot | 'weapon' = 'clothes';
  draftLoadout: Loadout;
  private wardrobeReturn: 'menu' | 'dungeons' = 'menu';
  private wardrobeSaved = false;
  private trail: Point[] = [];
  constructor(readonly content: GameContent, readonly save: SaveRepository) {
    this.draftLoadout = resolveLoadout(content, save.progress.loadout);
  }
  get loadout(): Loadout { return resolveLoadout(this.content, this.save.progress.loadout); }
  openWardrobe(): void {
    if (this.screen !== 'menu' && this.screen !== 'dungeons') return;
    this.wardrobeReturn = this.screen;
    this.draftLoadout = this.loadout; this.wardrobeSaved = false;
    this.navigate('wardrobe');
  }
  chooseEquipment(id: string): boolean {
    if (this.screen !== 'wardrobe') return false;
    const item = this.content.outfits.find(item => item.id === id);
    if (item) this.draftLoadout = { ...this.draftLoadout, [item.slot]: id };
    else if (this.content.weapons.some(weapon => weapon.id === id)) this.draftLoadout = { ...this.draftLoadout, weapon: id };
    else return false;
    this.wardrobeSaved = false;
    return true;
  }
  saveEquipment(): void {
    if (this.screen !== 'wardrobe') return;
    this.save.persist({ ...this.save.progress, loadout: { ...this.draftLoadout },characterAppearance:mergeLegacyProfile(this.content,this.draftLoadout,this.save.progress.characterAppearance) });
    this.wardrobeSaved = true;
  }
  get screen(): Screen { return this.state.current; }
  get reducedMotion(): boolean { return this.save.progress.settings.reducedMotion; }
  onSceneChange(listener: (screen: Screen) => void): void { this.sceneListener = listener; }
  private navigate(screen: Screen): void {
    this.state.change(screen); this.buttons = []; this.sliders = []; this.keys.clear();
    this.sceneListener?.(screen);
  }
  openDungeons(): void {
    this.paused = false; this.unsubscribe?.(); this.unsubscribe = undefined;
    this.battle = null; this.effects = []; this.resultDelay = -1;
    this.navigate('dungeons');
  }
  startDungeon(id: string): boolean {
    const dungeon = this.content.dungeons.find(item => item.id === id);
    if (!dungeon || !isUnlocked(dungeon, this.save.progress) || !['dungeons', 'result'].includes(this.screen)) return false;
    this.unsubscribe?.();
    this.battle = new BattleEngine(this.content, dungeon, Date.now(), this.loadout);
    this.battle.player.characterAppearance=mergeLegacyProfile(this.content,this.loadout,this.save.progress.characterAppearance);
    this.trail = [];
    this.dungeonPage = Math.floor(this.content.dungeons.indexOf(dungeon) / 3);
    this.unsubscribe = this.battle.events.subscribe(event => this.handleEvent(event));
    this.reward = null; this.effects = []; this.paused = false; this.resultDelay = -1;
    this.message = dungeon.tutorial ? '点击怪物可辅助瞄准；调节角度与力度后，按发射。' : dungeon.description;
    this.messageLife = 7;
    this.navigate('battle');
    return true;
  }
  update(dt: number): void {
    const step = Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.1));
    this.time += step;
    if (this.paused) return;
    this.messageLife = Math.max(0, this.messageLife - step);
    if (this.screen === 'battle' && this.battle) {
      if (this.battle.phase === 'aiming') {
        const vertical = Number(this.keys.has('ArrowUp') || this.keys.has('KeyW')) - Number(this.keys.has('ArrowDown') || this.keys.has('KeyS'));
        const horizontal = Number(this.keys.has('ArrowRight') || this.keys.has('KeyD')) - Number(this.keys.has('ArrowLeft') || this.keys.has('KeyA'));
        this.battle.setAim(this.battle.angle + vertical * step * 32, this.battle.power + horizontal * step * 200);
        const moving = Number(this.keys.has('KeyE')) - Number(this.keys.has('KeyQ'));
        this.battle.movePlayer(moving * step * 110);
      }
      this.battle.update(step);
      if (this.battle.projectile) {
        this.trail.push({ x: this.battle.projectile.x, y: this.battle.projectile.y });
        if (this.trail.length > 18) this.trail.shift();
      } else this.trail = [];
      if (this.resultDelay >= 0) {
        this.resultDelay -= step;
        if (this.resultDelay < 0) this.navigate('result');
      }
    }
    this.effects = this.effects.filter(effect => (effect.life -= step) > 0);
  }
  private handleEvent(event: GameEvent): void {
    if (event.type === 'damage' || event.type === 'heal') {
      this.effects.push({ position: { ...event.position }, life: 1.1, duration: 1.1, color: event.type === 'heal' ? '#bcf2b3' : '#ffce9b', label: `${event.type === 'heal' ? '+' : '−'}${event.value}` });
    } else if (event.type === 'impact') {
      this.effects.push({ position: { ...event.position }, life: 0.7, duration: 0.7, color: event.color, effect: event.effect });
    } else if (event.type === 'message') { this.message = event.text; this.messageLife = 3.5; }
    else if (event.type === 'finished' && this.battle) {
      if (event.victory) this.reward = grantReward(this.save, this.battle.dungeon, this.battle.round, this.battle.player.hp / this.battle.player.maxHp);
      this.resultDelay = 1.2;
    }
  }
  pointerDown(point: Point): void {
    this.pressedButton = [...this.buttons].reverse().find(button => !button.disabled && (!this.paused || ['resume', 'leave'].includes(button.id)) && within(point, button))?.id ?? null;
    if (this.pressedButton || this.paused) return;
    const slider = this.sliders.find(item => within(point, { ...item, y: item.y - 16, height: 40 }));
    if (slider) { this.dragged = slider.id; this.updateSlider(point); return; }
    if (this.screen === 'battle' && this.battle?.phase === 'aiming' && point.y > 150 && point.y < 560) {
      const target = this.battle.livingMonsters.find(actor => Math.abs(actor.x - point.x) < actor.radius * 1.7 && point.y > actor.y + actor.radius - 145 * actor.radius / 28 && point.y < actor.y + actor.radius + 10);
      if (target) { this.battle.aimAt(target); this.message = `已瞄准${target.name}，可继续微调`; this.messageLife = 2; }
      else {
        const origin = this.battle.player;
        const dx = point.x - origin.x, dy = origin.y - point.y;
        if (dx > 0) this.battle.setAim(Math.atan2(dy, dx) * 180 / Math.PI, Math.hypot(dx, dy) * 1.5);
      }
    }
  }
  pointerMove(point: Point): void { if (this.dragged) this.updateSlider(point); }
  pointerUp(point: Point): void {
    const button = this.buttons.find(item => item.id === this.pressedButton);
    this.pressedButton = null; this.dragged = null;
    if (button && !button.disabled && (!this.paused || ['resume', 'leave'].includes(button.id)) && within(point, button)) button.action();
  }
  cancelPointer(): void { this.pressedButton = null; this.dragged = null; this.keys.clear(); }
  keyDown(code: string): void {
    if (this.keys.has(code)) return;
    this.keys.add(code);
    if (code === 'Escape' && this.screen === 'battle') { this.paused = !this.paused; return; }
    if (this.paused) return;
    if (code === 'Escape' && this.screen === 'wardrobe') { this.navigate(this.wardrobeReturn); return; }
    if (this.screen === 'menu' && (code === 'Enter' || code === 'Space')) { this.openDungeons(); return; }
    if (this.screen !== 'battle' || !this.battle) return;
    if (code === 'Space' || code === 'Enter') this.battle.fire();
    if (/^Digit[1-4]$/.test(code)) {
      const skill = this.battle.skills[Number(code.slice(-1)) - 1];
      if (skill) this.battle.selectSkill(skill.id);
    }
    if (code === 'KeyT') {
      const monsters = this.battle.livingMonsters;
      const target = monsters[Math.floor(this.time) % monsters.length];
      if (target) this.battle.aimAt(target);
    }
  }
  keyUp(code: string): void { this.keys.delete(code); }
  private updateSlider(point: Point): void {
    const slider = this.sliders.find(item => item.id === this.dragged);
    if (!slider || !this.battle || this.battle.phase !== 'aiming') return;
    const fraction = Math.max(0, Math.min(1, (point.x - slider.x) / slider.width));
    const value = slider.min + fraction * (slider.max - slider.min);
    this.battle.setAim(slider.id === 'angle' ? value : this.battle.angle, slider.id === 'power' ? value : this.battle.power);
  }
  dispose(): void { this.unsubscribe?.(); this.keys.clear(); }
  render(renderer: Renderer): void {
    this.buttons = []; this.sliders = [];
    renderer.begin();
    this.background(renderer);
    if (this.screen === 'menu') this.renderMenu(renderer);
    else if (this.screen === 'wardrobe') this.renderWardrobe(renderer);
    else if (this.screen === 'dungeons') this.renderDungeons(renderer);
    else if (this.screen === 'battle') this.renderBattle(renderer);
    else this.renderResult(renderer);
    if (this.save.warning) {
      renderer.rect({ x: 200, y: 4, width: 880, height: 30 }, '#553c36', 8);
      renderer.text(this.save.warning, 640, 25, 16, '#ffe3bf', 'center');
    }
    if (this.paused && this.screen === 'battle') this.renderPause(renderer);
    renderer.end();
  }
  private background(renderer: Renderer): void {
    const map = this.screen === 'battle' ? this.battle!.map : this.content.maps['maps/sky-harbor'] ?? Object.values(this.content.maps)[0]!;
    drawLandscape(renderer, map, this.time, this.reducedMotion);
    if (this.screen !== 'battle') renderer.rect({ x: 0, y: 0, width: 1280, height: 720 }, '#27395438');
  }
  private button(renderer: Renderer, spec: Button): void {
    this.buttons.push(spec);
    renderer.rect({ ...spec, y: spec.y + 5 }, '#1b263e99', 14);
    renderer.gradient(spec, spec.disabled ? '#526077' : spec.primary ? '#ffe7a7' : '#62789c', spec.disabled ? '#3e4b61' : spec.primary ? '#edb468' : '#435575', 14);
    renderer.line([{ x: spec.x + 14, y: spec.y + 3 }, { x: spec.x + spec.width - 14, y: spec.y + 3 }], spec.disabled ? '#ffffff12' : '#ffffff55', 1);
    if (spec.id === this.pressedButton) renderer.rect({ x: spec.x + 3, y: spec.y + 3, width: spec.width - 6, height: spec.height - 6 }, '#ffffff18', 12);
    renderer.text(spec.label, spec.x + spec.width / 2, spec.y + spec.height / 2 + 7, 21, spec.disabled ? '#788e8d' : spec.primary ? C.dark : C.ink, 'center', true);
  }
  private renderMenu(renderer: Renderer): void {
    renderer.text('M O S S L I G H T', 70, 66, 18, '#ffffff', 'left', true);
    renderer.text('苔光投手', 67, 123, 46, '#31425b', 'left', true);
    renderer.text('苔光投手', 65, 120, 46, '#fff1cc', 'left', true);
    renderer.rect({ x: 738, y: 132, width: 464, height: 500 }, '#17243c55', 30);
    renderer.gradient({ x: 740, y: 127, width: 460, height: 500 }, '#354968f5', '#222f4bf5', 30);
    renderer.text('换上心情，', 785, 207, 42, C.ink, 'left', true);
    renderer.text('向冒险开炮。', 785, 265, 42, C.accent, 'left', true);
    renderer.text('大头小勇士的奇想弹射之旅', 785, 319, 21, C.muted);
    renderer.text(`${this.content.dungeons.length} 个副本  /  分层换装  /  自选武器`, 785, 357, 18, C.muted);
    this.button(renderer, { id: 'start', x: 785, y: 402, width: 370, height: 64, label: Object.keys(this.save.progress.cleared).length ? '继续森林之旅  →' : '开始森林之旅  →', primary: true, action: () => this.openDungeons() });
    this.button(renderer, { id: 'wardrobe', x: 785, y: 486, width: 226, height: 50, label: '角色衣橱 · 武器库', action: () => this.openWardrobe() });
    this.button(renderer, { id: 'motion', x: 1025, y: 486, width: 130, height: 50, label: this.reducedMotion ? '动态：关' : '动态：开', action: () => this.save.persist({ ...this.save.progress, settings: { ...this.save.progress.settings, reducedMotion: !this.reducedMotion } }) });
    renderer.text('触摸 / 鼠标操作    ·    Enter 开始', 970, 579, 17, C.muted, 'center');
    const mascot: Actor = { ...this.createAvatar({ x: 370, y: 498 }, this.loadout), id: 'cover', radius: 67 };
    renderer.ellipse(370, 581, 200, 32, '#2a405352');
    renderer.ellipse(370, 573, 178, 27, '#617e8d', '#bed9d8');
    renderer.actor(mascot, this.time, false, this.reducedMotion);
    renderer.text(this.content.player.name, 370, 631, 27, C.ink, 'center', true);
    renderer.text(`已装备 · ${appearanceFor(this.content, this.loadout).weapon.name}`, 370, 662, 18, '#f5ecdd', 'center');
    renderer.text('原创 Q 版冒险 · 单人 PVE · 本地存档', 785, 665, 16, '#fff1df');
  }
  private renderWardrobe(renderer: Renderer): void {
    this.button(renderer, { id: 'wardrobe-back', x: 48, y: 40, width: 110, height: 48, label: '← 返回', action: () => this.navigate(this.wardrobeReturn) });
    renderer.text('冒险家的衣橱', 185, 77, 32, C.ink, 'left', true);
    renderer.text('自由搭配 · 装扮不影响属性', 1220, 74, 19, '#fff1da', 'right');
    renderer.gradient({ x: 40, y: 123, width: 410, height: 520 }, '#344b6cdb', '#263753ed', 24);
    renderer.text('MY ADVENTURER', 245, 170, 17, C.accent, 'center', true);
    renderer.ellipse(245, 572, 150, 23, '#15304866');
    renderer.ellipse(245, 563, 135, 20, '#6c8b9b', '#bddbe5');
    const preview = { ...this.createAvatar({ x: 245, y: 503 }, this.draftLoadout), id: 'dressing-room', radius: 58 };
    renderer.actor(preview, this.time, false, this.reducedMotion);
    renderer.text(appearanceFor(this.content, this.draftLoadout).weapon.name, 245, 616, 23, C.accent, 'center', true);
    renderer.gradient({ x: 478, y: 123, width: 762, height: 520 }, '#344966f5', '#25344ef5', 24);
    const tabs: (OutfitSlot | 'weapon')[] = ['clothes', 'hair', 'hat', 'weapon'];
    const names = ['服装', '发型', '头饰', '武器'];
    tabs.forEach((tab, index) => this.button(renderer, { id: `tab-${tab}`, x: 500 + index * 181, y: 142, width: 164, height: 48, label: names[index]!, primary: this.wardrobeTab === tab, action: () => { this.wardrobeTab = tab; } }));
    const items = this.wardrobeTab === 'weapon' ? this.content.weapons : this.content.outfits.filter(item => item.slot === this.wardrobeTab);
    items.forEach((item, index) => {
      const x = 500 + index % 3 * 241, y = 215 + Math.floor(index / 3) * 177;
      const selected = this.draftLoadout[this.wardrobeTab] === item.id;
      renderer.rect({ x, y: y + 4, width: 220, height: 157 }, '#15263a77', 15);
      renderer.gradient({ x, y, width: 220, height: 157 }, selected ? '#698eac' : '#465c7c', selected ? '#466682' : '#344966', 15);
      if (this.wardrobeTab === 'weapon') {
        const weapon = this.content.weapons.find(weapon => weapon.id === item.id)!;
        drawWeapon(renderer, x + 92, y + 65, 1.2, weapon, -0.12);
        renderer.text(`伤害 ${weapon.damage} · 范围 +${weapon.blastBonus}`, x + 110, y + 117, 16, C.muted, 'center');
      } else {
        const draft = { ...this.draftLoadout, [this.wardrobeTab]: item.id };
        renderer.actor({ ...this.createAvatar({ x: x + 110, y: y + 92 }, draft), id: `outfit-${item.id}`, radius: 18 }, this.time, false, true);
      }
      this.button(renderer, { id: `equip-${item.id}`, x: x + 8, y: y + 122, width: 204, height: 32, label: `${selected ? '已选 ' : ''}${item.name}`, primary: selected, action: () => { this.chooseEquipment(item.id); } });
      // 整张卡片均可点击，不要求用户精确点击文字条。
      this.buttons.push({ id: `card-${item.id}`, label: item.name, x, y, width: 220, height: 157, action: () => { this.chooseEquipment(item.id); } });
    });
    const weapon = appearanceFor(this.content, this.draftLoadout).weapon;
    renderer.text(this.wardrobeTab === 'weapon' ? weapon.description : '发型、帽子、衣服可独立组合。预览后点击保存。', 500, 600, 18, C.muted);
    this.button(renderer, { id: 'save-equipment', x: 1032, y: 656, width: 208, height: 44, label: this.wardrobeSaved ? '已保存搭配' : '保存搭配', primary: true, action: () => this.saveEquipment() });
    renderer.text(this.wardrobeSaved ? '已保存，下次进入副本使用这套装备。' : '当前为试穿预览，返回不会自动保存。', 48, 684, 18, '#fff3e1');
  }
  private renderDungeons(renderer: Renderer): void {
    renderer.rect({ x: 24, y: 24, width: 1232, height: 80 }, '#26364be8', 20);
    this.button(renderer, { id: 'home', x: 48, y: 40, width: 100, height: 48, label: '← 返回', action: () => this.navigate('menu') });
    renderer.text('冒险地图', 180, 77, 32, C.ink, 'left', true);
    this.button(renderer, { id: 'dungeon-equipment', x: 844, y: 40, width: 170, height: 48, label: '换装 / 换武器', action: () => this.openWardrobe() });
    renderer.text(`花粉  ${this.save.progress.pollen}`, 1226, 75, 22, C.accent, 'right', true);
    renderer.text(`选择你的旅程   ·   当前武器：${appearanceFor(this.content, this.loadout).weapon.name}`, 64, 150, 22, '#fff5e4');
    const startX = 64, width = 368;
    const pageCount = Math.ceil(this.content.dungeons.length / 3);
    this.dungeonPage = Math.min(this.dungeonPage, pageCount - 1);
    this.content.dungeons.slice(this.dungeonPage * 3, this.dungeonPage * 3 + 3).forEach((dungeon, index) => {
      const x = startX + index * 392;
      const unlocked = isUnlocked(dungeon, this.save.progress);
      const cleared = this.save.progress.cleared[dungeon.id];
      renderer.rect({ x, y: 196, width, height: 414 }, '#1b2a4255', 24);
      renderer.gradient({ x, y: 190, width, height: 414 }, '#415879f5', '#293b57fa', 24);
      const map = this.content.maps[dungeon.mapResource]!;
      drawLandscape(renderer, map, this.time, true, { x: x + 20, y: 210, width: width - 40, height: 145 });
      if (!unlocked) renderer.rect({ x: x + 20, y: 210, width: width - 40, height: 145 }, '#24344888');
      renderer.rect({ x: x + 32, y: 222, width: 94, height: 27 }, '#253952d9', 8);
      renderer.text(dungeon.boss ? 'BOSS' : dungeon.tutorial ? '教学' : dungeon.wind ? '风力挑战' : '遭遇战', x + 79, 242, 16, C.accent, 'center', true);
      renderer.text(`${String(this.dungeonPage * 3 + index + 1).padStart(2, '0')}  /  ${dungeon.boss ? 'BOSS 挑战' : dungeon.tutorial ? '新手教学' : '多怪物战斗'}`, x + 24, 391, 17, C.accent);
      renderer.text(dungeon.name, x + 24, 431, 27, C.ink, 'left', true);
      const breakAt = dungeon.description.length <= 17 ? dungeon.description.length : 14;
      renderer.text(dungeon.description.slice(0, breakAt), x + 24, 467, 17, C.muted);
      renderer.text(dungeon.description.slice(breakAt), x + 24, 492, 17, C.muted);
      renderer.text(cleared ? `已通关  ${'★'.repeat(cleared.stars)}  · 最佳 ${cleared.bestRounds} 回合` : `首通 +${dungeon.reward.pollen} 花粉`, x + 24, 527, 18, C.accent);
      this.button(renderer, { id: dungeon.id, x: x + 24, y: 545, width: width - 48, height: 48,
        label: !unlocked ? '通关前置副本后解锁' : cleared ? '再次挑战  →' : '进入副本  →', primary: unlocked, disabled: !unlocked, action: () => { this.startDungeon(dungeon.id); } });
    });
    if (pageCount > 1) {
      this.button(renderer, { id: 'previous-page', x: 64, y: 634, width: 150, height: 48, label: '← 上一页', disabled: this.dungeonPage === 0, action: () => { this.dungeonPage--; } });
      this.button(renderer, { id: 'next-page', x: 1066, y: 634, width: 150, height: 48, label: '下一页 →', disabled: this.dungeonPage === pageCount - 1, action: () => { this.dungeonPage++; } });
      renderer.text(`${this.dungeonPage + 1} / ${pageCount} 页 · 花粉仅首次通关发放`, 640, 665, 18, C.muted, 'center');
    } else renderer.text('花粉是首通纪念奖励；重复挑战可更新星级，不重复发放花粉。', 640, 665, 18, C.muted, 'center');
  }
  private createAvatar(position:Point,loadout:Loadout):Actor{
    return{...createPlayer(this.content,position,loadout),characterAppearance:mergeLegacyProfile(this.content,loadout,this.save.progress.characterAppearance)};
  }
  private renderBattle(renderer: Renderer): void {
    const battle = this.battle;
    if (!battle) return;
    renderer.gradient({ x: 32, y: 28, width: 1216, height: 86 }, '#3e5474f2', '#25364ef5', 20);
    renderer.text(battle.dungeon.name, 58, 63, 25, C.ink, 'left', true);
    renderer.text(`${battle.map.name} · ${battle.dungeon.victory.type === 'defeatBoss' ? '击败守林者' : '击败全部怪物'}`, 58, 93, 17, C.muted);
    renderer.text(`回合 ${battle.round} / ${battle.dungeon.victory.maxRounds}`, 640, 64, 22, C.accent, 'center', true);
    renderer.text(battle.finished ? (battle.phase === 'victory' ? '森林恢复了平静！' : '休息一下，再出发') : battle.phase === 'aiming' ? '你的回合 · 选择行动' : `${battle.activeActor.name}的行动`, 640, 94, 17, C.muted, 'center');
    this.button(renderer, { id: 'pause', x: 1116, y: 45, width: 106, height: 48, label: '暂停 Ⅱ', action: () => { this.paused = true; this.cancelPointer(); } });
    renderer.text(battle.wind ? `${battle.wind > 0 ? '→ 顺风' : '← 逆风'} ${Math.abs(battle.wind)}` : '无风', 1000, 65, 18, '#ffe2a0', 'center', true);
    renderer.text(`移动余量 ${Math.round(battle.movementLeft)}`, 1000, 92, 16, C.muted, 'center');
    for (const obstacle of battle.map.obstacles) {
      renderer.rect({ ...obstacle, x: obstacle.x + 6, y: obstacle.y + 7 }, '#25334e44', 12);
      renderer.gradient(obstacle, '#9aabc1', '#586b89', 12);
      renderer.rect({ ...obstacle, height: 12 }, battle.map.accent, 7);
      renderer.line([{ x: obstacle.x + 12, y: obstacle.y + 23 }, { x: obstacle.x + 12, y: obstacle.y + obstacle.height - 12 }], '#dfe5e866', 3);
    }
    for (const point of battle.preview()) renderer.circle(point.x, point.y, 3, '#f1edb888');
    for (const actor of battle.actors) {
      renderer.actor({ ...actor, aimAngle: actor.team === 'player' ? battle.angle : undefined }, this.time, battle.activeActorId === actor.id && !battle.finished, this.reducedMotion);
      if (actor.hp <= 0) continue;
      const width = actor.boss ? 150 : 96;
      const topOffset = actor.team === 'player' ? (actor.appearance?.hat.style === 'witch' ? 218 : 194) : actor.boss ? 164 : 153;
      const y = actor.y + actor.radius - topOffset * actor.radius / 28;
      renderer.text(`${actor.name}${actor.boss && actor.hp <= actor.maxHp / 2 ? ' · 狂怒' : ''}`, actor.x, y - 9, 17, C.ink, 'center', true);
      renderer.rect({ x: actor.x - width / 2, y, width, height: 9 }, '#142d33', 4);
      renderer.rect({ x: actor.x - width / 2, y, width: width * actor.hp / actor.maxHp, height: 9 }, actor.team === 'player' ? C.accent : C.danger, 4);
      renderer.text(`${actor.hp} / ${actor.maxHp}`, actor.x, y + 29, 15, C.ink, 'center');
    }
    if (battle.projectile) {
      const projectile = battle.projectile;
      this.trail.forEach((point, index) => renderer.ellipse(point.x, point.y, 1 + index / 18 * 7, 1 + index / 18 * 7, `${projectile.color}${Math.round(30 + index / 18 * 90).toString(16).padStart(2, '0')}`));
      renderer.ellipse(projectile.x, projectile.y, 20, 20, `${projectile.color}30`);
      if (projectile.effect === 'crystal') renderer.polygon([{ x: projectile.x, y: projectile.y - 13 }, { x: projectile.x + 9, y: projectile.y }, { x: projectile.x, y: projectile.y + 13 }, { x: projectile.x - 9, y: projectile.y }], projectile.color);
      else renderer.ellipse(projectile.x, projectile.y, projectile.radius + 1, projectile.radius + 1, projectile.color, '#fff9de');
    }
    for (const effect of this.effects) {
      const progress = 1 - effect.life / effect.duration;
      if (effect.label) renderer.text(effect.label, effect.position.x, effect.position.y - 20 - progress * 40, 30, effect.color, 'center', true);
      else {
        const radius = this.reducedMotion ? 10 : 10 + progress * 65;
        if (effect.effect === 'fire') renderer.ellipse(effect.position.x, effect.position.y, radius * 1.5, radius, '#ffbb7922', '#fff4d5');
        const ring = Array.from({ length: 33 }, (_, index) => ({ x: effect.position.x + Math.cos(index / 32 * Math.PI * 2) * radius, y: effect.position.y + Math.sin(index / 32 * Math.PI * 2) * radius }));
        renderer.line(ring, `${effect.color}88`, Math.max(1, 5 * (1 - progress)));
        for (let index = 0; index < 10; index++) {
          const x = effect.position.x + Math.cos(index / 10 * Math.PI * 2) * radius, y = effect.position.y + Math.sin(index / 10 * Math.PI * 2) * radius;
          const size = Math.max(1, (1 - progress) * 10);
          if (effect.effect === 'crystal') renderer.polygon([{ x, y: y - size }, { x: x + size * 0.5, y }, { x, y: y + size }, { x: x - size * 0.5, y }], effect.color);
          else renderer.ellipse(x, y, effect.effect === 'leaf' ? size : size * 0.7, size * 0.5, effect.color, '#fff2bd');
        }
      }
    }
    if (this.messageLife > 0) {
      renderer.rect({ x: 265, y: 130, width: 750, height: 40 }, '#162f35ed', 14);
      renderer.text(this.message, 640, 156, 18, C.ink, 'center');
    }
    this.renderControls(renderer, battle);
  }
  private renderControls(renderer: Renderer, battle: BattleEngine): void {
    renderer.gradient({ x: 24, y: 575, width: 1232, height: 127 }, '#415575fa', '#23364efa', 20);
    renderer.text(`生命 ${battle.player.hp}/${battle.player.maxHp}`, 46, 604, 17, C.ink, 'left', true);
    renderer.text(`能量 ${'●'.repeat(battle.mana)}${'○'.repeat(battle.content.player.mana - battle.mana)}`, 46, 633, 18, C.accent);
    renderer.text(battle.weapon.name, 46, 673, 16, C.accent);
    battle.skills.forEach((skill, index) => {
      const x = 207 + index * 123;
      const cooldown = battle.cooldowns[skill.id] ?? 0;
      const selected = skill.id === battle.selectedSkill;
      const disabled = battle.phase !== 'aiming';
      this.button(renderer, { id: `skill-${skill.id}`, x, y: 589, width: 113, height: 48,
        label: `${index + 1} ${skill.name}`, primary: selected, disabled, action: () => { battle.selectSkill(skill.id); } });
      renderer.text(cooldown ? `冷却 ${cooldown} 轮` : skill.cost ? `${skill.cost} 能量` : '零消耗', x + 56, 662, 15, cooldown || battle.mana < skill.cost ? C.danger : C.muted, 'center');
    });
    this.slider(renderer, { id: 'angle', x: 733, y: 626, width: 220, height: 5, min: 15, max: 80, value: battle.angle }, `角度 ${Math.round(battle.angle)}°`);
    this.slider(renderer, { id: 'power', x: 733, y: 680, width: 220, height: 5, min: 280, max: 840, value: battle.power }, `力度 ${Math.round(battle.power / 840 * 100)}%`);
    this.button(renderer, { id: 'fire', x: 998, y: 590, width: 234, height: 65, label: battle.currentSkill.type === 'projectile' ? '发射  ↗' : '施放技能', primary: true, disabled: !battle.canUse(), action: () => { battle.fire(); } });
    renderer.text('Space 发射 · T 辅助瞄准', 1115, 683, 15, C.muted, 'center');
    renderer.rect({ x: 362, y: 535, width: 555, height: 28 }, '#26394dcd', 10);
    renderer.text(battle.currentSkill.type === 'projectile' ? `${battle.weapon.name}  ·  伤害 ${Math.round(battle.currentSkill.damage * battle.weapon.damage / battle.skills[0]!.damage)}  ·  范围 ${battle.currentSkill.blastRadius + battle.weapon.blastBonus}` : battle.currentSkill.description, 640, 555, 16, '#fff2d5', 'center');
    this.button(renderer, { id: 'move-left', x: 40, y: 505, width: 52, height: 44, label: '◀', disabled: battle.phase !== 'aiming' || battle.movementLeft < 1, action: () => { battle.movePlayer(-20); } });
    this.button(renderer, { id: 'move-right', x: 106, y: 505, width: 52, height: 44, label: '▶', disabled: battle.phase !== 'aiming' || battle.movementLeft < 1, action: () => { battle.movePlayer(20); } });
    renderer.text('Q / E 移动', 100, 490, 14, '#fff8e7', 'center');
  }
  private slider(renderer: Renderer, slider: Slider, label: string): void {
    this.sliders.push(slider);
    renderer.text(label, slider.x, slider.y - 15, 17, C.ink);
    renderer.rect(slider, '#4c6565', 3);
    const fraction = (slider.value - slider.min) / (slider.max - slider.min);
    renderer.rect({ ...slider, width: slider.width * fraction }, C.accent, 3);
    renderer.circle(slider.x + fraction * slider.width, slider.y + 2, 9, C.accent);
  }
  private renderResult(renderer: Renderer): void {
    const battle = this.battle;
    if (!battle) return;
    const won = battle.phase === 'victory';
    renderer.rect({ x: 330, y: 105, width: 620, height: 530 }, '#19343cf5', 30);
    renderer.text(won ? '森林记住了你的勇气' : '每一颗种子都有下一次机会', 640, 183, 32, C.ink, 'center', true);
    renderer.text(battle.dungeon.name, 640, 229, 23, C.muted, 'center');
    renderer.text(won ? '★'.repeat(this.reward?.stars ?? 1) : '再 试 一 次', 640, 310, 52, won ? C.accent : C.danger, 'center', true);
    renderer.text(won ? `${this.reward?.firstClear ? '首通奖励' : '重玩完成'}  ·  +${this.reward?.received.pollen ?? 0} 花粉` : battle.round > battle.dungeon.victory.maxRounds ? '已达到回合上限，请调整技能搭配。' : '试试回春芽、叶片盾与辅助瞄准。', 640, 369, 22, C.ink, 'center');
    renderer.text(`${Math.min(battle.round, battle.dungeon.victory.maxRounds)} 回合 · 剩余生命 ${battle.player.hp}/${battle.player.maxHp}`, 640, 410, 19, C.muted, 'center');
    const next = won ? nextDungeon(this.content.dungeons, battle.dungeon.id, this.save.progress) : undefined;
    this.button(renderer, { id: 'continue', x: 410, y: 451, width: 460, height: 60, label: next ? '下一关  →' : won ? '再次挑战' : '重新挑战', primary: true, action: () => { this.startDungeon(next?.id ?? battle.dungeon.id); } });
    this.button(renderer, { id: 'selection', x: 410, y: 531, width: 460, height: 52, label: '返回副本选择', action: () => this.openDungeons() });
  }
  private renderPause(renderer: Renderer): void {
    // 模态出现后清空底层命中区，防止穿透点击导致退出或额外发射。
    this.buttons = []; this.sliders = [];
    renderer.rect({ x: 0, y: 0, width: 1280, height: 720 }, '#0b1b24c9');
    renderer.rect({ x: 390, y: 155, width: 500, height: 410 }, C.panel, 26);
    renderer.text('在林间歇一会儿', 640, 218, 30, C.ink, 'center', true);
    renderer.text('↑↓ / W S 调角度    ←→ / A D 调力度', 640, 270, 18, C.muted, 'center');
    renderer.text('1–4 技能  ·  Q/E 移动  ·  Space 发射', 640, 307, 18, C.muted, 'center');
    this.button(renderer, { id: 'resume', x: 450, y: 351, width: 380, height: 60, label: '继续战斗', primary: true, action: () => { this.paused = false; } });
    this.button(renderer, { id: 'leave', x: 450, y: 438, width: 380, height: 54, label: '放弃本次战斗并返回', action: () => this.openDungeons() });
  }
}
