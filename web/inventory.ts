import { petTraits, petSkill, dungeons } from '../assets/scripts/online/arena-data';
import { rewards } from '../assets/scripts/online/progression-data';
import {
  type Profile, type ProfileAction, advanceCost, enhanceCost, offhandUses, petStats, starCost,
  stats, weaponDamage, weaponForm, xpNeeded,
} from '../assets/scripts/online/progression';
import {
  type ItemKind, type Attributes, type Currency, catalog, currencies, extensions, limits, outfits, pets, weapons, offhands,
} from '../assets/scripts/online/progression-data';
import { angleRange } from '../assets/scripts/online/arena-aim';
import {
  applyPreset, baseParts, starterLook, starterSets, changePart, lookLabels, lookParts, missingPieces, pieces, presetLook, removable, sameLook, setPrice, wearsPreset,
  type Look, type LookPart, type LookSlot, type Piece,
} from '../assets/scripts/online/look';
import { pieceIcon } from './avatar-art';
import { avatarHtml } from './avatar';

export type Tab = 'bag' | 'outfit' | 'forge' | 'pet' | 'shop' | 'vip';
type Gear = 'weapon' | 'offhand';
type BagPage = 'all' | Gear | 'stats' | 'materials' | 'medals';
type Tone = 'orange' | 'teal' | 'red' | 'cream';
type Popup =
  | { kind: 'gender' }
  | { kind: 'material'; key: Currency }
  | { kind: 'gallery'; id: string; step: number }
  | { kind: 'skills'; id: string; stars: number }
  | { kind: 'gear'; slot: Gear; id: string }
  | { kind: 'preset'; id: string }
  | { kind: 'discard'; leave: () => void }
  | { kind: 'order'; title: string; description: string; lines: string; action: ProfileAction; allowed: boolean };

const nav: Record<Tab, string> = {
  bag: '背包', outfit: '衣橱', forge: '铁匠铺', pet: '宠物', shop: '商城', vip: 'VIP',
};
const names: Record<ItemKind, string> = { weapon: '主手', offhand: '副手', outfit: '时装', pet: '宠物' };
const formNames: Record<string, string[]> = {
  '01': ['茸芽', '金鳞', '花藤', '叶翼', '玉枝', '金冠'],
  '02': ['日种', '花瓣', '八芒', '火翼', '日轮', '日冕'],
  '03': ['月芽', '晶簇', '星角', '新月', '月相', '冰冠'],
  '04': ['云铃', '彩坠', '星铃', '云翼', '虹冠', '虹瀑'],
  '05': ['红蔷', '冠饰', '藤纹', '花冠', '花窗', '花翼'],
  '06': ['琴弦', '星坠', '晶羽', '单环', '双环', '天球'],
};
const steps = ['初始', '+5', '+9', '+12', '进阶一', '进阶二', '进阶三'];
const skills = {
  root: [15, 25, 35], penalty: [15, 12, 10], restore: [20, 28, 36],
};
const statNames: Record<keyof Attributes, string> = {
  attack: '攻击', defense: '防御', agility: '敏捷', luck: '幸运', hp: '生命', damage: '伤害',
};

const escapeText = (value: unknown) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const keys = <K extends string>(table: Record<K, unknown>) => Object.keys(table) as K[];
const img = (path: string, cls = '') =>
  `<img draggable="false" class="${cls}" alt="" src="/game-art/${escapeText(path)}.webp">`;
const ui = (key: string, cls = '') => img(`ui/${key}`, cls);
const artIndex = (step: number) => step >= 5 ? step : step + 1;
const mainArt = (id: string, step: number, vfx = false) =>
  `${vfx ? 'vfx' : 'weapon'}/${id}-0${artIndex(step)}`;
const tag = (label: string, cls = '') => `<span class="inv-tag ${cls}">${label}</span>`;
const meter = (value: number, max: number) =>
  `<span class="inv-meter"><i style="width:${max ? Math.min(100, value / max * 100) : 100}%"></i>
    <b>${max ? `经验　${value} / ${max}` : '已满级'}</b></span>`;
const stars = (n: number) => `<span class="inv-stars">${Array.from({ length: limits.stars },
  (_, i) => ui('star', i < n ? '' : 'inv-faded')).join('')}</span>`;

/** Local selection and previews never mutate a profile. Only the server settles transactions. */
export class Inventory {
  private readonly root = document.createElement('section');
  private player!: Profile;
  private bag: BagPage = 'all';
  private pageIndex = 0;
  private shop: ItemKind = 'weapon';
  private gear: Gear = 'weapon';
  private selected: Record<ItemKind, string> = { weapon: '01', offhand: '01', pet: '01', outfit: '01' };
  private previewStars = 0;
  private draft!: Look;
  private slot: LookSlot = 0;
  private history: Array<{ look: Look; slot: LookSlot }> = [];
  private locks = new Set<LookPart>();
  private part: LookPart | 'set' = 'faceType';
  private pose: 'stand' | 'face' | 'prone' = 'stand';
  private expression: 'idle' | 'blink' | 'charge' | 'hurt' = 'idle';
  private popup: Popup | null = null;
  private pending = false;
  private disposed = false;
  private readonly opener = document.activeElement;
  private flash = '';
  private timer?: number;
  private clicks: Array<() => void> = [];

  constructor(
    host: HTMLElement, private tab: Tab, private submit: (action: ProfileAction) => Promise<void>,
    private close: () => void,
  ) {
    this.root.className = 'inventory';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', '角色与装备');
    this.root.tabIndex = -1;
    this.root.addEventListener('click', this.onClick);
    document.addEventListener('keydown', this.onKey, true);
    host.append(this.root);
    this.root.focus({ preventScroll: true });
  }

  update(profile: Profile): void {
    if (this.disposed) return;
    if (!this.player || (sameLook(this.draft, this.player.look) && this.slot === this.player.activeLook)) {
      this.draft = { ...profile.look };
      this.slot = profile.activeLook;
    }
    if (!this.player) {
      for (const kind of keys(names)) this.selected[kind] = profile[kind] || catalog[kind][0]!.id;
    } else if (this.popup?.kind === 'order' && !this.pending) {
      // Don't submit a price preview computed for a different profile.
      this.popup = null;
      this.notify('背包已更新，请重新确认');
    }
    this.player = profile;
    this.render();
  }

  destroy(): void {
    this.disposed = true;
    window.clearTimeout(this.timer);
    document.removeEventListener('keydown', this.onKey, true);
    this.root.removeEventListener('click', this.onClick);
    this.root.remove();
    this.clicks = [];
    if (this.opener instanceof HTMLElement && this.opener.isConnected) this.opener.focus({ preventScroll: true });
  }

  private onKey = (event: KeyboardEvent) => {
    if (this.disposed) return;
    if (event.key === 'Tab') {
      const area = this.root.querySelector('.inv-overlay') ?? this.root;
      const buttons = area.querySelectorAll<HTMLButtonElement>('button:enabled');
      const first = buttons[0], last = buttons[buttons.length - 1];
      if (first && last && (!area.contains(document.activeElement) || document.activeElement === this.root ||
        document.activeElement === (event.shiftKey ? first : last))) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus({ preventScroll: true });
      }
      return;
    }
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    this.back();
  };

  private back(): void {
    if (this.pending) return;
    if (this.popup) {
      this.popup = null;
      this.render();
    } else this.leaveWardrobe(this.close);
  }

  private leaveWardrobe(leave: () => void): void {
    if (this.tab !== 'outfit' || sameLook(this.draft, this.player.look)) return leave();
    this.popup = { kind: 'discard', leave: () => {
      this.resetDraft();
      leave();
    } };
    this.render();
  }

  private resetDraft(): void {
    this.draft = { ...this.player.look };
    this.slot = this.player.activeLook;
    this.history = [];
  }

  private onClick = (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest<HTMLButtonElement>('button[data-inv]');
    if (!button || button.disabled || this.pending) return;
    this.clicks[Number(button.dataset.inv)]?.();
  };

  private button(content: string, callback: () => void, cls: string, label = '', disabled = false, selected?: boolean): string {
    const index = this.clicks.push(callback) - 1;
    return `<button type="button" data-inv="${index}" class="${cls}"${label ? ` aria-label="${escapeText(label)}"` : ''}
      ${selected === undefined ? '' : `aria-pressed="${selected}"`} ${disabled ? 'disabled' : ''}>${content}</button>`;
  }

  private action(label: string, callback: () => void, color: Tone = 'orange', disabled = false): string {
    return this.button(label, callback, `inv-action inv-${color}`, '', disabled || this.pending);
  }

  private go(tab: Tab): void {
    if (tab === this.tab) {
      this.popup = null;
      this.render();
      return;
    }
    this.leaveWardrobe(() => {
      this.tab = tab;
      this.popup = null;
      this.previewStars = 0;
      this.flash = '';
      this.render();
    });
  }

  private notify(message: string): void {
    window.clearTimeout(this.timer);
    this.flash = message;
    this.timer = window.setTimeout(() => {
      this.flash = '';
      this.root.querySelector('.inv-toast')?.remove();
    }, 2300);
  }

  private async perform(action: ProfileAction): Promise<void> {
    if (this.pending) return;
    this.pending = true;
    this.popup = null;
    this.flash = '';
    this.render();
    try {
      await this.submit(action);
      if (this.disposed) return;
      this.previewStars = 0;
      if (action.type === 'saveLook' || (action.type === 'equip' && action.kind === 'outfit')) this.resetDraft();
      this.notify({
        chooseGender: '角色性别已保存，可前往衣橱试穿新手装',
        buy: '购买成功，已收入背包', equip: 'id' in action && action.id ? '已保存搭配' : '已卸下',
        buyPart: '单件已解锁，可保存搭配', saveLook: '已穿戴并保存至方案 ' + (this.slot + 1),
        activate: '图鉴已点亮', star: '升星成功', enhance: '强化成功', advance: '进阶成功',
      }[action.type]);
    } catch (err) {
      if (!this.disposed) this.notify(err instanceof Error ? err.message : '操作未完成，请重试');
    } finally {
      this.pending = false;
      if (!this.disposed) this.render();
    }
  }

  private render(): void {
    this.clicks = [];
    const pages = {
      bag: () => this.bagPage(), outfit: () => this.wardrobe(), forge: () => this.forgePage(),
      pet: () => this.petPage(), shop: () => this.shopPage(), vip: () => this.vipPage(),
    };
    const focused = this.root.contains(document.activeElement)
      ? (document.activeElement as HTMLElement).dataset.inv : null;
    const navButtons = keys(nav).map(key => this.button(nav[key], () => this.go(key),
      'inv-nav', '', false, key === this.tab)).join('');
    const wallet = keys(currencies).map(key => this.button(this.icon(key) + this.player[key],
      () => this.showMaterial(key), 'inv-wallet', currencies[key].name + this.player[key])).join('');
    this.root.innerHTML = `
      <div class="inv-shell" ${this.popup ? 'inert' : ''}>
        <div class="inv-top">${navButtons}<div class="inv-purse">${wallet}</div>${this.closeButton()}</div>
        <div class="inv-body">${pages[this.tab]()}</div>
      </div>
      ${this.popup ? this.modal(this.popup) : ''}
      ${this.pending || this.flash ? `<div class="inv-toast" role="status">${this.pending ? '正在保存…' : escapeText(this.flash)}</div>` : ''}`;
    if (focused != null) {
      const area = this.root.querySelector('.inv-overlay') ?? this.root;
      const next = area.querySelector<HTMLButtonElement>(`[data-inv="${focused}"]:enabled`)
        ?? area.querySelector<HTMLButtonElement>('button:enabled');
      next?.focus({ preventScroll: true });
    }
  }

  private closeButton(): string {
    return this.button(ui('close'), () => this.back(), 'inv-close', '关闭');
  }

  private icon(key: Currency): string {
    return ui(currencies[key].icon, `inv-resource inv-r-${key}`);
  }

  private showMaterial(key: Currency): void {
    this.popup = { kind: 'material', key };
    this.render();
  }

  private cost(key: Currency, cost: number): string {
    const have = this.player[key];
    return `<span class="inv-cost ${have < cost ? 'inv-short' : ''}">${this.icon(key)}
      ${currencies[key].name} <b>${have} / ${cost}</b></span>`;
  }

  private order(title: string, description: string, action: ProfileAction,
    charges: [string, number, number][]): void {
    const lines = charges.map(([label, have, due]) => `<div class="inv-line"><b>${label}</b>
      <span>${have} − ${due}</span><strong class="${due > have ? 'inv-short' : ''}">
        ${due > have ? `还差 ${due - have}` : `剩余 ${have - due}`}</strong></div>`).join('');
    this.popup = { kind: 'order', title, description, action, lines, allowed: charges.every(([, have, due]) => have >= due) };
    this.render();
  }

  private owned(kind: ItemKind, id: string): boolean {
    const p = this.player;
    if (kind === 'outfit') return p.outfits.includes(id);
    return !!(kind === 'weapon' ? p.weapons[id] : kind === 'offhand' ? p.offhands[id] : p.pets[id]);
  }

  private buyButton(kind: ItemKind, id: string): string {
    const item = catalog[kind].find(entry => entry.id === id)!;
    const key = item.currency;
    const due = kind === 'outfit' ? setPrice(this.player.wardrobe, id) : item.price;
    return this.action(`${kind === 'outfit' ? '补齐' : '购买'} ${this.icon(key)}${due}`, () => {
      const description = kind === 'outfit' ?
        item.name + ' · 包含选配饰品，已抵扣 ' + (item.price - due) + ' 花粉' :
        item.name + ' × 1　·　购买后可自由穿戴';
      this.order('确认购买', description, { type: 'buy', kind, id },
        [[currencies[key].name, this.player[key], due]]);
    });
  }

  private equipButton(kind: ItemKind, id: string): string {
    if (!this.owned(kind, id)) return this.buyButton(kind, id);
    const equipped = id === this.player[kind];
    const locked = equipped && (kind === 'weapon' || kind === 'outfit');
    const text = equipped
      ? { weapon: '已装备', offhand: '卸下', outfit: '穿戴中', pet: '休息' }
      : { weapon: '装备', offhand: '装备', outfit: '保存搭配', pet: '出战' };
    return this.action(text[kind], () => this.perform({ type: 'equip', kind, id: equipped ? '' : id }),
      equipped ? 'cream' : 'teal', locked);
  }

  private activateButton(kind: Gear | 'pet', id: string): string {
    const p = this.player;
    if (!this.owned(kind, id)) return '';
    const item = catalog[kind].find(entry => entry.id === id)!;
    const active = kind === 'weapon' ? p.weapons[id]!.active : kind === 'offhand' ?
      p.offhands[id]!.active : p.pets[id]!.active >= p.pets[id]!.stars;
    const label = active ? '已激活' : item.activation ? `激活 ${this.icon(item.currency)}${item.activation}` : '免费激活';
    return this.action(label, () => {
      const action = { type: 'activate', kind, id } as const;
      if (!item.activation) return this.perform(action);
      this.order('激活图鉴', `${item.name}　·　永久获得${item.bonus}`, action,
        [[currencies[item.currency].name, p[item.currency], item.activation]]);
    }, active ? 'cream' : 'orange', !!active);
  }

  private route(kind: ItemKind, id: string): void {
    this.selected[kind] = id;
    if (kind === 'outfit' || kind === 'pet') return this.go(kind);
    this.bag = kind;
    this.go('bag');
  }

  private step(id: string): number {
    const item = this.player.weapons[id];
    return item ? weaponForm(item) : 0;
  }

  private picture(kind: ItemKind, id: string): string {
    return kind === 'weapon' ? mainArt(id, this.step(id)) : `${kind === 'outfit' ? 'hero' : kind}/${id}`;
  }

  private cards(kind: ItemKind): string {
    const p = this.player;
    return `<div class="inv-grid inv-grid-${kind}">${catalog[kind].map(item => {
      const { id, name } = item;
      const price = kind === 'outfit' ? setPrice(p.wardrobe, id) : item.price;
      const owned = this.owned(kind, id);
      const equipped = kind === 'outfit' ? wearsPreset(p.look, id) : id === p[kind];
      const gear = kind === 'weapon' ? p.weapons[id] : kind === 'offhand' ? p.offhands[id] : undefined;
      const state = !owned ? this.icon(item.currency) + price
        : equipped ? '使用中' : '已拥有';
      return this.button(`<span class="inv-cell">${kind === 'outfit' ? avatarHtml(presetLook(id)) : img(this.picture(kind, id))}
        ${equipped ? ui('check', 'inv-check') : !owned ? ui('lock', 'inv-check') : ''}
        ${gear ? `<b>+${gear.level}</b>` : ''}</span>
        <span>${name}</span><small class="${equipped ? 'inv-green' : ''}">${state}</small>`,
        () => { this.selected[kind] = id; this.render(); }, 'inv-card', name, false, this.selected[kind] === id);
    }).join('')}</div>`;
  }

  private strip<K extends string>(options: Record<K, string>, selected: K, change: (key: K) => void): string {
    return `<div class="inv-strip">${keys(options).map(key => this.button(options[key], () => {
      change(key);
      this.render();
    }, 'inv-sub', '', false, key === selected)).join('')}</div>`;
  }

  private hero(): string {
    const p = this.player;
    const slot = (kind: Exclude<ItemKind, 'outfit'>, n: number) => this.button(img(this.picture(kind, p[kind])),
      () => this.route(kind, p[kind]), `inv-rail-slot inv-slot-${n}`, '当前' + names[kind]);
    const wear = (part: LookPart, n: number) => this.button(pieceIcon(part, p.look), () => {
      this.selectPart(part);
      this.go('outfit');
    }, `inv-rail-slot inv-slot-${n}`, lookLabels[part]);
    const gender = p.gender ? tag(starterSets[p.gender].label) :
      this.button('选性别', () => { this.popup = { kind:'gender' }; this.render(); }, 'inv-sub');
    const head = !p.look.hideHat && p.look.hat ? 'hat' : 'frontHair';
    const empty = (kind: 'offhand' | 'pet') => this.button(`＋<small>${names[kind]}</small>`,
      () => this.route(kind, '01'), 'inv-empty-slot', `选择${names[kind]}`);
    return `<div class="inv-lead">
      <div class="inv-id">${tag('Lv.' + p.level, 'inv-lv')}<b>${escapeText(p.name)}</b>${gender}${meter(p.xp, xpNeeded(p.level))}</div>
      <div class="inv-stage">
        <div class="inv-rail">${slot('weapon', 1)}
          ${wear(head, 2)}${wear(p.look.dress ? 'dress' : 'top', 3)}</div>
        <div class="inv-halo"></div>${avatarHtml(p.look, 'stand', 'inv-hero')}
        <div class="inv-rail">${p.offhand ? slot('offhand', 4) : empty('offhand')}
          ${p.pet ? slot('pet', 5) : empty('pet')}
          ${wear('shoes', 6)}</div>
      </div>
      <div class="inv-power">战力 ${stats(p).power}</div>
      <div class="inv-actions">
        ${this.action(this.bag === 'stats' ? '装备' : '角色属性', () => { this.bag = this.bag === 'stats' ? 'weapon' : 'stats'; this.render(); })}
        ${this.action('时装', () => this.go('outfit'), 'teal')}
        ${this.action('形态图鉴', () => this.showGallery(this.selected.weapon), 'red')}
      </div></div>`;
  }

  private bagGrid(): string {
    const p = this.player;
    const cells: (() => string)[] = [];
    const add = (label: string, art: () => string, click: () => void, used = false, count = '') => {
      cells.push(() => this.button(art() + (used ? ui('check', 'inv-tick') : '') + (count ? `<b>${count}</b>` : ''),
        click, 'inv-square', label));
    };
    for (const kind of ['weapon', 'offhand', 'pet'] as const) {
      for (const { id, name } of catalog[kind]) {
        if (!this.owned(kind, id)) continue;
        const level = kind === 'pet' ? p.pets[id]!.stars + '★' :
          '+' + (kind === 'weapon' ? p.weapons[id] : p.offhands[id])!.level;
        add(name, () => img(this.picture(kind, id)), () => this.route(kind, id), p[kind] === id, level);
      }
    }
    for (const key of keys(currencies)) {
      if (p[key]) add(currencies[key].name, () => this.icon(key), () => this.showMaterial(key), false, String(p[key]));
    }
    for (const { key, part, id, name } of pieces) {
      if (!p.wardrobe.includes(key)) continue;
      const look = changePart(p.look, part, id);
      add(lookLabels[part] + ' · ' + name, () => pieceIcon(part, look), () => {
        this.selectPart(part);
        this.tab = 'outfit';
        this.tryLook(look);
      }, p.look[part] === id && !(p.look.dress && (part === 'top' || part === 'bottom')) &&
        !(part === 'hat' && p.look.hideHat || part === 'back' && p.look.hideBack));
    }
    const size = 25;
    const pages = Math.max(1, Math.ceil(cells.length / size));
    this.pageIndex = Math.min(this.pageIndex, pages - 1);
    const start = this.pageIndex * size;
    const page = cells.slice(start, start + size).map(draw => draw());
    const flip = (delta: number) => { this.pageIndex += delta; this.render(); };
    return `<div class="inv-contents">${page.join('')}${'<i aria-hidden="true"></i>'.repeat(size - page.length)}</div>
      <div class="inv-pages"><span>持有 ${cells.length} 件</span>
        ${this.button('◀', () => flip(-1), 'inv-turn', '上一页', !start)}
        <b>${this.pageIndex + 1} / ${pages}</b>
        ${this.button('▶', () => flip(1), 'inv-turn', '下一页', this.pageIndex + 1 === pages)}
        <span>${ui('check')} 已穿戴</span></div>`;
  }

  private bagPage(): string {
    const tabs: Record<BagPage, string> = { all: '全部', weapon: '主手', offhand: '副手', stats: '属性', materials: '材料', medals: '纪念章' };
    return `${this.hero()}<div class="inv-panel">
      ${this.strip(tabs, this.bag, key => { this.bag = key; })}
      ${this.bag === 'all' ? this.bagGrid() : this.bag === 'stats' ? this.attributes() : this.bag === 'materials' ? this.materialList() :
        this.bag === 'medals' ? this.medals() : this.gearList(this.bag)}</div>`;
  }

  private medals(): string {
    const { normal, hard } = this.player.records;
    return `<div class="inv-medals">${dungeons.map(dungeon => {
      const medal = (title: string, earned: boolean) => `<span class="${earned ? '' : 'inv-missing'}">${ui('star')}${title}</span>`;
      return `<div><b>${dungeon.name}</b>${medal('银章', !!normal[dungeon.id])}${medal('金章', !!hard[dungeon.id])}</div>`;
    }).join('')}</div><div class="inv-info">普通首通点亮银章，困难首通点亮金章。
      <br>${hard['mushroom-crossing']?.ticket ? '<strong>★ 已获得夜班车票章</strong>' :
        '夜班车票章 · 困难铃桥矿谷通关时，保留至少 70 点车体耐久。'}</div>`;
  }

  private gearList(kind: Gear): string {
    const id = this.selected[kind];
    const item = catalog[kind].find(it => it.id === id)!;
    const p = this.player;
    const value = kind === 'weapon' ? '伤害 ' + weaponDamage(id, p.weapons[id]?.level ?? 0) :
      '每关 ' + offhandUses(p.offhands[id]?.level ?? 0) + ' 次';
    return `${this.cards(kind)}
      ${this.button(`<span class="inv-row"><strong>${item.name}　${value}</strong><span>图鉴　${item.bonus}</span></span>
        ${item.description}<b class="inv-more">详情 ›</b>`, () => {
          this.popup = { kind: 'gear', slot: kind, id }; this.render();
        }, 'inv-info inv-detail', item.name + '详情')}
      <div class="inv-actions">${this.equipButton(kind, id)}
        ${this.owned(kind, id) ? this.activateButton(kind, id) : this.bundle(kind, id)}
        ${this.action('前往强化', () => { this.gear = kind; this.go('forge'); }, 'red')}
      </div>`;
  }

  private gearDetail(slot: Gear, id: string): string {
    const p = this.player;
    const item = catalog[slot].find(i => i.id === id)!;
    const state = slot === 'weapon' ? p.weapons[id] : p.offhands[id];
    const level = state?.level ?? 0;
    const [min, max] = angleRange(id);
    const detail = slot === 'weapon'
      ? `伤害 ${weaponDamage(id, level)}　·　角度 ${min}°–${max}°<br>大招倍率 ${id === '04' ? '1.60' : '1.50'}　·　${steps[this.step(id)]}`
      : `每关可用 ${offhandUses(level)} 次　·　+5、+10 各增加 1 次`;
    return `<div class="inv-title">${item.name} +${level}</div>
      <div class="inv-line">${img(this.picture(slot, id))}<span>${detail}</span></div>
      <p>${item.description}</p>
      <div class="inv-info">图鉴　${item.bonus}　·　${state?.active ? '已激活' :
        item.activation ? '激活需 ' + item.activation + ' ' + currencies[item.currency].name : '可免费激活'}</div>
      <div class="inv-actions">${this.equipButton(slot, id)}
        ${slot === 'weapon' ? this.action('形态预览', () => this.showGallery(id)) :
          this.action('前往强化', () => { this.gear = slot; this.go('forge'); })}</div>`;
  }

  private attributes(): string {
    const p = this.player;
    const values = stats(p);
    const fields = { ...statNames, shot: '投射伤害', uses: '副手次数' };
    const activated = [...Object.values(p.weapons), ...Object.values(p.offhands)].filter(s => s.active).length;
    return `<div class="inv-title">角色属性</div>
      <div class="inv-stats">${keys(fields).map(key => `<div><span>${fields[key]}</span><b>${values[key]}</b></div>`).join('')}</div>
      <div class="inv-info"><div class="inv-row"><b>装备图鉴　${activated} / ${weapons.length + offhands.length}</b>
        <b>宠物图鉴　${Object.values(p.pets).reduce((n, v) => n + v.active, 0)} / ${pets.length * limits.stars} 星</b></div>
        <span>图鉴加成永久生效，出战宠物另有属性加成。</span></div>`;
  }

  private materialList(): string {
    const p = this.player;
    return `<div class="inv-materials">${keys(currencies).map(k => this.button(
      `${this.icon(k)}<span>${currencies[k].name}</span><b>× ${p[k]}</b>`, () => this.showMaterial(k), 'inv-material')).join('')}
      ${pets.map(item => this.button(`${img('pet/' + item.id)}<span>${item.name}碎片</span><b>× ${p.shards[item.id] ?? 0}</b>`,
        () => this.route('pet', item.id), 'inv-material')).join('')}</div>
      <div class="inv-info">点击资源查看用途与来源，点击宠物碎片前往升星。</div>`;
  }

  private tryLook(look: Look, slot: LookSlot = this.slot): void {
    if (this.slot !== slot || !sameLook(this.draft, look)) {
      this.history.push({ look: this.draft, slot: this.slot });
      if (this.history.length > 50) this.history.shift();
      this.draft = look;
      this.slot = slot;
    }
    this.popup = null;
    this.render();
  }

  private buyPart(piece: Piece): void {
    this.order('解锁单件', lookLabels[piece.part] + ' · ' + piece.name + '　永久持有，套装自动抵扣',
      { type: 'buyPart', part: piece.part, id: piece.id }, [['花粉', this.player.pollen, piece.price]]);
  }

  private mirror(): string {
    const p = this.player;
    const missing = missingPieces(this.draft, p.wardrobe);
    const wearing = sameLook(this.draft, p.look);
    const poses = this.strip({ stand: '站姿', prone: '战斗趴姿', face: '头像' }, this.pose, pose => { this.pose = pose; });
    const expressions = this.strip({ idle: '待机', blink: '眨眼', charge: '蓄力', hurt: '受击' },
      this.expression, value => { this.expression = value; });
    const slots = ([0, 1, 2] as const).map(slot => {
      const saved = p.looks[slot];
      const label = '方案 ' + (slot + 1) + (p.activeLook === slot ? ' · 当前' : saved ? '' : ' · 空');
      return this.button(label, () => this.tryLook({ ...(saved ?? this.draft) }, slot),
        'inv-sub', label, false, this.slot === slot);
    }).join('');
    const save = () => {
      if (missing.length) {
        this.part = missing[0]!.part;
        return this.buyPart(missing[0]!);
      }
      void this.perform({ type: 'saveLook', slot: this.slot, look: { ...this.draft } });
    };
    return `<div class="inv-lead inv-fitting">
      ${poses}
      <div class="inv-stage">
        <div class="inv-halo"></div>
        ${avatarHtml(this.draft, this.pose, 'inv-hero', this.expression)}
        ${this.button('新手装', () => { this.pose = 'stand'; this.tryLook(starterLook(p.gender)); }, 'inv-starter')}
        ${tag(wearing ? '已穿戴' : '试穿中', 'inv-try')}
      </div>
      ${expressions}
      <div class="inv-strip">${slots}</div>
      <div class="inv-actions">
        ${this.action('撤销', () => {
          const last = this.history.pop()!;
          this.draft = last.look;
          this.slot = last.slot;
          this.render();
        }, 'cream', !this.history.length)}
        ${this.action('还原', () => { this.resetDraft(); this.render(); }, 'cream', wearing && this.slot === p.activeLook)}
        ${this.action(missing.length ? '未购 ' + missing.length + ' 件' : '保存并穿戴', save, missing.length ? 'orange' : 'teal',
          wearing && this.slot === p.activeLook)}
      </div></div>`;
  }

  private trySet(id: string): void {
    this.selected.outfit = id;
    this.part = 'set';
    this.tab = 'outfit';
    this.popup = { kind: 'preset', id };
    this.render();
  }

  private presetDialog(id: string): string {
    const preset = outfits.find(item => item.id === id)!;
    const next = applyPreset(this.draft, id, this.locks);
    const locks = lookParts.map(part => {
      const locked = this.locks.has(part);
      const changed = next[part] !== this.draft[part] || (part === 'hat' && next.hideHat !== this.draft.hideHat) ||
        (part === 'back' && next.hideBack !== this.draft.hideBack);
      return this.button((locked ? ui('lock') : '') + lookLabels[part], () => {
        if (locked) this.locks.delete(part);
        else this.locks.add(part);
        this.render();
      }, 'inv-lock' + (changed ? ' inv-change' : ''), (locked ? '解锁' : '锁定') + lookLabels[part], false, locked);
    }).join('');
    return `<div class="inv-title">${preset.name}</div>
      <div class="inv-preset-preview">${avatarHtml(next, 'stand')}
      <div><p>橙色部位将被替换。点击可锁定或解锁。</p>
      <div class="inv-locks">${locks}</div></div></div>
      <div class="inv-actions">
        ${this.action('取消', () => this.back(), 'cream')}
        ${this.action('应用试穿', () => this.tryLook(next), 'teal')}
      </div>`;
  }

  private selectPart(part: LookPart | 'set'): void {
    this.part = part;
    if (['faceType', 'skin', 'face', 'glasses'].includes(part)) {
      this.pose = 'face';
    } else if (part === 'set' || (this.pose === 'face' && ['top','bottom','dress','coat','shoes','back'].includes(part))) {
      this.pose = 'stand';
    }
  }

  private wardrobe(): string {
    const p = this.player, draft = this.draft;
    const part = this.part;
    const controls = this.strip({ set: '套装', ...lookLabels }, part, key => this.selectPart(key));
    const tile = (label: string, look: Look, selected: boolean, worn: boolean, price: number, select: () => void) => {
      const state = worn ? '已穿戴' : price ? this.icon('pollen') + price : '已拥有';
      return this.button(`<span class="inv-piece-art">${part === 'set' ? avatarHtml(look) : pieceIcon(part, look)}</span>
        <span>${label}<small class="${worn ? 'inv-green' : ''}">${state}</small></span>`,
      select, 'inv-outfit', '试穿' + label, false, selected);
    };
    let cards: string, line: string, footer: string;
    if (part === 'set') {
      const selected = this.selected.outfit;
      cards = outfits.map(set => {
        const look = presetLook(set.id);
        return tile(set.name, look, wearsPreset(draft, set.id), wearsPreset(p.look, set.id),
          setPrice(p.wardrobe, set.id), () => this.trySet(set.id));
      }).join('');
      line = sameLook(draft, starterLook(p.gender)) ? `新手装 · ${starterSets[p.gender ?? 'female'].name}　可自由更换单件` : '点击套装预览，可锁定不想替换的部位。';
      footer = tag('已收集 ' + p.outfits.length + ' / ' + outfits.length) +
        (sameLook(draft, starterLook(p.gender)) ? tag('基础装免费') :
        (this.owned('outfit', selected) ? this.action('查看搭配', () => this.trySet(selected), 'teal') :
          this.buyButton('outfit', selected)));
    } else {
      const choices = pieces.filter(piece => piece.part === part);
      const piece = choices.find(option => option.id === draft[part]);
      const locked = this.locks.has(part);
      const removablePart = removable.includes(part);
      cards = choices.map(option => {
        const next = changePart(draft, part, option.id);
        return tile(option.name, next, piece === option, p.look[part] === option.id,
          p.wardrobe.includes(option.key) ? 0 : option.price, () => this.tryLook(next));
      }).join('');
      const hide = part === 'hat' ? 'hideHat' : part === 'back' ? 'hideBack' : null;
      line = `<b>${lookLabels[part]} · ${piece?.name ?? (draft[part] === '00' ? '橘花款' : '无')}</b>` +
        (part === 'dress' ? '脱下后恢复上下装' : (part === 'top' || part === 'bottom') && draft.dress ?
          '选择后切换为上下装' : locked ? '套装已锁定此部位' : '');
      footer = this.button(locked ? '取消锁定' : '套装锁定', () => {
        if (locked) this.locks.delete(part);
        else this.locks.add(part);
        this.render();
      }, 'inv-sub', '', false, locked);
      if (baseParts.includes(part)) footer += this.action('橘花款',
        () => this.tryLook(changePart(draft, part, '00')), 'cream', draft[part] === '00' && !(draft.dress && (part === 'top' || part === 'bottom')));
      if (removablePart) footer += this.action(part === 'dress' || part === 'coat' ? '脱下' : '摘除',
        () => this.tryLook(changePart(draft, part, '')), 'cream', !piece);
      if (hide) footer += this.action(draft[hide] ? '显示' : '隐藏',
        () => this.tryLook({ ...draft, [hide]: !draft[hide] }), 'teal', !piece);
      if (piece && !p.wardrobe.includes(piece.key)) {
        footer += this.action('购买 ' + this.icon('pollen') + piece.price, () => this.buyPart(piece));
      } else if (piece) footer += tag('已拥有');
    }
    return `${this.mirror()}<div class="inv-panel inv-closet">
      ${controls}
      <div class="inv-outfits">${cards}</div>
      <div class="inv-row inv-piece-summary">${line}</div>
      <div class="inv-actions">${footer}</div>
    </div>`;
  }

  private forgePage(): string {
    const kind = this.gear;
    const id = this.selected[kind];
    const p = this.player;
    const main = kind === 'weapon';
    const item = catalog[kind].find(entry => entry.id === id)!;
    const gear = main ? p.weapons[id] : p.offhands[id];
    const level = gear?.level ?? 0;
    const tier = main ? p.weapons[id]?.tier ?? 0 : 0;
    const cost = enhanceCost(level, kind);
    const canAdvance = main && level === limits.enhance && tier < limits.tier;
    const due = advanceCost(tier);
    const capped = !cost.gold && !canAdvance;
    const upgrade = () => {
      if (canAdvance) {
        this.order('确认进阶', item.name + '　·　' + steps[4 + tier] + '　·　保留强化 +12',
          { type: 'advance', id }, [['进阶石', p.stones, due]]);
      } else void this.perform({ type: 'enhance', kind, id });
    };
    const comparison = (after: boolean) => {
      const lv = after && cost.gold ? level + 1 : level;
      const step = main ? weaponForm({ level: lv, tier: after && canAdvance ? tier + 1 : tier }) : 0;
      const picture = main ? mainArt(id, step) : this.picture(kind, id);
      const stat = main ? '伤害 ' + weaponDamage(id, lv) : '每关可用 ' + offhandUses(lv) + ' 次';
      return `<div class="inv-model">${img(picture, 'inv-model-img')}
        ${tag(step > 3 ? `+12　${steps[step]}` : '+' + lv)}<strong>${stat}</strong></div>`;
    };
    const reason = canAdvance ? '进阶只改变外观与特效，保留伤害' :
      main ? '强化至 +5、+9、+12 换形，+12 后可进阶' : '强化至 +5、+10 各增加 1 次使用机会';
    const info = !gear ? '未持有，可在下方购买' : capped ? (main ? '进阶三 · 已满阶' : '已满级') :
      canAdvance ? this.cost('stones', due) : this.cost('sand', cost.sand) + this.cost('gold', cost.gold);
    const shortage = canAdvance ? p.stones < due : p.sand < cost.sand || p.gold < cost.gold;
    const missing = canAdvance ? `进阶石还差 ${due - p.stones} 颗` :
      [cost.sand > p.sand ? `晶砂还差 ${cost.sand - p.sand} 份` : '',
        cost.gold > p.gold ? `金币还差 ${cost.gold - p.gold} 枚` : ''].filter(Boolean).join('，');
    return `<div class="inv-lead inv-forge">
      <div class="inv-title">${item.name}${gear && tier ? ' · ' + steps[tier + 3] : ''}</div>
      <div class="inv-comparison">${comparison(false)}${!capped ? '<b>➜</b>' + comparison(true) : ''}</div>
      <div class="inv-rule">${gear && shortage ? missing : reason}</div>
      <div class="inv-info inv-need">${info}</div>
      <div class="inv-actions">
        ${main ? this.action('形态预览', () => this.showGallery(id), 'teal') : ''}
        ${!gear ? this.buyButton(kind, id) : capped ? '' :
          this.action(shortage ? '材料不足' : canAdvance ? '进阶' : '强化', upgrade, 'orange', shortage)}
      </div>
      </div>
      <div class="inv-panel">
        ${this.strip({ weapon: '主手强化', offhand: '副手强化' }, kind, k => { this.gear = k; })}
        ${this.cards(kind)}
        <div class="inv-info"><strong>装备图鉴　${item.bonus}</strong><br>${item.description}</div>
        <div class="inv-actions">${gear ? this.equipButton(kind, id) + this.activateButton(kind, id) : ''}
          ${this.action('材料来源', () => this.showMaterial(canAdvance ? 'stones' : p.gold < cost.gold ? 'gold' : 'sand'), 'cream')}</div>
      </div>`;
  }

  private showGallery(id: string): void {
    this.flash = '';
    this.popup = { kind: 'gallery', id, step: this.step(id) };
    this.render();
  }

  private gallery(id: string, step: number): string {
    const title = weapons.find(w => w.id === id)!.name;
    const art = artIndex(step);
    const active = this.step(id) === step && this.owned('weapon', id);
    const fx = mainArt(id, step, true);
    return `<div class="inv-title">${title} · ${formNames[id]?.[art - 1] ?? '形态 '+art}　${active ? '当前' : '预览'}</div>
      <div class="inv-showcase">
        ${img(mainArt(id, step), 'inv-demo')}${img(fx, 'inv-hit')}${step === 5 ? img(fx, 'inv-hit inv-echo') : ''}
      </div>
      <div class="inv-thumbs">${steps.map((label, i) =>
        this.button(img(mainArt(id, i)) + label, () => { this.popup = { kind: 'gallery', id, step: i }; this.render(); },
          'inv-thumb', label, false, step === i)).join('')}</div>
      <div class="inv-row"><span>进阶一、二共用造型，二阶追加光环余波。</span>
      ${this.action('重播特效', () => this.render(), 'teal')}</div>`;
  }

  private petPage(): string {
    const p = this.player;
    const id = this.selected.pet;
    const item = pets.find(entry => entry.id === id)!;
    const pet = p.pets[id];
    const level = pet?.level ?? 1;
    const rank = pet?.stars ?? 1;
    const preview = this.previewStars || rank;
    const totals = petStats(id, { level, stars: preview });
    const cost = starCost(rank);
    const fragments = p.shards[id] ?? 0;
    const short = fragments < cost.shards || cost.gold > p.gold;
    const skillLevel = Math.ceil(preview / 2);
    const passive = Math.floor(preview / 2);
    const grow = () => this.order('确认升星', item.name + '　' + rank + ' 星 → ' + (rank + 1) + ' 星',
      { type: 'star', id }, [['专属碎片', fragments, cost.shards], ['金币', p.gold, cost.gold]]);
    const list = pets.map(entry => this.button(img('pet/' + entry.id) + entry.name +
      `<small>${p.pet === entry.id ? '出战中' : p.pets[entry.id] ? '休息中' : '未获得'}</small>`, () => {
      this.selected.pet = entry.id; this.previewStars = 0; this.render();
    }, 'inv-species', entry.name, false, id === entry.id)).join('');
    const activeEffect = petSkill(id) === 'root' ? '扎根　减伤 ' + skills.root[skillLevel - 1] + '%' :
      '流光　恢复 ' + skills.restore[skillLevel - 1] + ' 生命';
    const passiveEffect = petTraits(id).passive==='none'?'无被动':!passive ? '二星解锁被动' : petTraits(id).passive==='bloom' ? '嫩芽　受击回血 +' + passive * 2 :
      '微光　命中回能 +' + passive * 3;
    return `<div class="inv-lead inv-pet-lead">
      <div class="inv-species-list">${list}</div>
      <div class="inv-pedestal">${stars(pet?.stars ?? 0)}
        <div class="inv-stage"><div class="inv-halo"></div>${img('pet/' + id, 'inv-pet-art')}</div>
        <div class="inv-title">${item.name}　${pet ? 'Lv.' + level : '未获得'}</div>
        ${pet ? meter(pet.xp, level < limits.petLevel ? limits.petXp : 0) : ''}
        <div class="inv-actions">${this.equipButton('pet', id)}</div></div>
      </div>
      <div class="inv-panel inv-pet">
        <div class="inv-row"><strong>${item.description}</strong>${tag(preview !== rank || !pet ? '预览' : '当前')}</div>
        <div class="inv-strip">${Array.from({ length: limits.stars }, (_, i) => this.button(
          (i + 1) + ' 星', () => { this.previewStars = i + 1; this.render(); }, 'inv-sub', '预览' + (i + 1) + '星', false, i + 1 === preview)).join('')}</div>
        <div class="inv-pet-data"><div class="inv-table">
          <div><b>属性</b><b>总值</b><b>资质</b><b>带入</b></div>
          ${keys(totals).map(key => `<div><span>${statNames[key]}</span><b>${totals[key]}</b>
            <span>${(item.growth[key] * (9 + preview) / 10).toFixed(2)}</span>
            <strong>+${Math.floor(totals[key] / 5)}</strong></div>`).join('')}</div>
          ${this.button(`<strong>${activeEffect}</strong>
            <span>${petSkill(id) === 'root' ? '持续两轮，定身且降低输出' : '为自己恢复生命'}</span>
            <strong>${passiveEffect}</strong>
            <span class="inv-more">技能详情 ›</span>`, () => {
              this.popup = { kind: 'skills', id, stars: preview }; this.render();
            }, 'inv-skills', '技能详情')}
        </div>
        <div class="inv-info"><div class="inv-row"><b>图鉴　${item.bonus}</b><b>已激活 ${pet?.active ?? 0} 星</b></div>
        ${cost.gold ? `<div class="inv-row"><span>升至 ${rank + 1} 星　<span class="${fragments < cost.shards ? 'inv-short' : ''}">碎片 ${fragments} / ${cost.shards}</span></span>${this.cost('gold', cost.gold)}</div>` : '已达最高星级'}</div>
        <div class="inv-actions">${this.action('碎片来源', () => {
          const drops=dungeons.filter(d=>rewards[d.id]?.shards?.[id]).map(d=>d.name);
          this.notify(drops.length ? drops.join('、')+'掉落':'暂无掉落');
          this.render();
        }, 'cream')}${pet ? this.activateButton('pet', id) +
          this.action(!cost.gold ? '已满星' : short ? '材料不足' : '升星', grow, 'orange', short || !cost.gold) : this.bundle('pet', id)}</div>
      </div>`;
  }

  private skillDetail(id: string, rank: number): string {
    const root = petSkill(id) === 'root';
    const level = Math.ceil(rank / 2);
    const table = skills.root.map((rate, i) => `<div class="inv-line ${level === i + 1 ? 'inv-green' : ''}">
      <b>${i * 2 + 1} 星 · Lv.${i + 1}</b>
      <span>${root ? `减伤 ${rate}%　输出 −${skills.penalty[i]}%` : `为自己恢复 ${skills.restore[i]} 生命`}</span>
    </div>`).join('');
    return `<div class="inv-title">${petTraits(id).label}　${rank} 星</div>
      <p>主动技能　·　消耗 30 宠物能量　·　冷却 2 轮</p>
      ${table}
      <div class="inv-info">${root ? '扎根持续两轮，期间无法移动。' : '流光最多恢复到生命上限。'}<br>
      ${petTraits(id).passive==='none'?'无被动':petTraits(id).passive==='bloom' ? '嫩芽　每轮首次受伤后存活，回复 2 / 4 生命。' : '微光　投射造成伤害，宠物能量 +3 / +6。'}<br>
      ${petTraits(id).passive==='none'?'':'二星解锁被动，四星增强。'}出战胜利可得 25 经验。</div>
      <div class="inv-actions">${this.action('返回', () => this.back())}</div>`;
  }

  private bundle(kind: Exclude<ItemKind, 'outfit'>, id: string): string {
    const item = catalog[kind].find(entry => entry.id === id)!;
    const unit = currencies[item.currency].name;
    return this.action('购买并激活', () => this.order('购买并激活',
      `${item.name} × 1　·　商品 ${item.price} ${unit} + 激活 ${item.activation} ${unit}`,
      { type: 'buy', kind, id, activate: true }, [[unit, this.player[item.currency], item.price + item.activation]]), 'teal');
  }

  private shopPage(): string {
    const kind = this.shop;
    const id = this.selected[kind];
    const item = catalog[kind].find(i => i.id === id)!;
    const owned = this.owned(kind, id);
    const money = item.currency;
    const price = kind === 'outfit' ? setPrice(this.player.wardrobe, id) : item.price;
    const more = kind === 'outfit' ? '可拆分混搭，每件花粉抵扣整套价格' :
      '图鉴加成　' + catalog[kind].find(i => i.id === id)!.bonus;
    const actions = kind === 'outfit' ?
      (owned ? '' : this.buyButton(kind, id)) + this.action('试穿套装', () => this.trySet(id), 'teal') +
        this.action('挑选单件', () => { this.part = 'hat'; this.go('outfit'); }, 'cream') :
      this.equipButton(kind, id) + (!owned ? this.bundle(kind, id) :
        this.action('查看详情', () => this.route(kind, id), 'cream'));
    return `<div class="inv-lead inv-product">
        <div class="inv-title">${item.name}　${tag(owned ? '已拥有' : '预览')}</div>
        <div class="inv-stage"><div class="inv-halo"></div>${kind === 'outfit'
          ? avatarHtml(presetLook(id), 'stand', 'inv-product-art') : img(this.picture(kind, id), 'inv-product-art')}</div>
        <div class="inv-info"><strong>${item.description}</strong><br>${more}</div>
        <div class="inv-actions">${actions}</div>
      </div>
      <div class="inv-panel">${this.strip(names, kind, k => { this.shop = k; })}
        ${this.cards(kind)}
        <div class="inv-info"><div class="inv-row"><b>${kind === 'outfit' ? '补齐' : '单价'}　${this.icon(money)} ${price} ${currencies[money].name}</b>
        ${tag(owned ? '已收集' : '限购 1 件')}</div>
        ${owned ? '已永久拥有，可前往对应页面管理。' : '购买后收入背包，穿戴后生效。'}</div></div>`;
  }

  private vipPage(): string {
    return `<div class="inv-vip">${ui('star')}<div class="inv-title">${extensions.vip.name}</div>
      <b>${extensions.vip.description}</b>
      <p>通关副本可获得金币与花粉，兑换装备、宠物和永久时装。</p>
      <div class="inv-actions">${this.action('前往商城', () => this.go('shop'))}</div></div>`;
  }

  private modal(view: Popup): string {
    let body: string;
    if (view.kind === 'gender') {
      const cards = keys(starterSets).map(gender => {
        const { label, name } = starterSets[gender];
        return this.button(`${avatarHtml(starterLook(gender))}<strong>${label}角色 · ${name}</strong>`,
          () => this.order('确认选择' + label + '角色', '确认后无法再次修改，现有穿搭和装备将保留。',
            { type:'chooseGender', gender }, []), 'inv-newcomer', label + '角色');
      });
      body = `<div class="inv-title">选择角色性别</div>
        <p>选择后可在衣橱试穿对应的新手装，原有方案保持不变。</p>
        <div class="inv-actions">${cards.join('')}</div>`;
    }
    else if (view.kind === 'gallery') body = this.gallery(view.id, view.step);
    else if (view.kind === 'skills') body = this.skillDetail(view.id, view.stars);
    else if (view.kind === 'gear') body = this.gearDetail(view.slot, view.id);
    else if (view.kind === 'preset') body = this.presetDialog(view.id);
    else if (view.kind === 'discard') {
      body = `<div class="inv-title">试穿尚未保存</div><p>离开会舍弃当前试穿，已购买的部件会保留。</p>
        <div class="inv-actions">${this.action('继续编辑', () => this.back(), 'teal')}
        ${this.action('舍弃试穿', view.leave, 'cream')}</div>`;
    }
    else if (view.kind === 'order') {
      body = `<div class="inv-title">${view.title}</div><p>${view.description}</p>${view.lines}
        <div class="inv-actions">${this.action('取消', () => this.back(), 'cream')}
        ${this.action(view.allowed ? '确认' : '余额不足', () => this.perform(view.action), 'orange', !view.allowed)}</div>`;
    } else {
      const { name, description } = currencies[view.key];
      body = `<div class="inv-title">${this.icon(view.key)} ${name} × ${this.player[view.key]}</div>
        <p>${description}</p><div class="inv-actions">${this.action('知道了', () => this.back())}</div>`;
    }
    return `<div class="inv-overlay"><div role="dialog" aria-modal="true" class="inv-dialog inv-${view.kind}">
      ${this.closeButton()}${body}</div></div>`;
  }
}
