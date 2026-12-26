import { vipPanel } from './vip-panel';
import { playerLabel } from './views';
import { vipCardFor, vipInfo } from '../assets/scripts/online/vip';
import { CardsView, type CardDialog } from './cards-view';
import { cardUnlock, cardStarter, cardPackIds } from '../assets/scripts/online/cards';
import { armorBase, armorGear, armorValue, fashionBonus, fashionGlow, smithGilded, type ArmorPart } from '../assets/scripts/online/smith';
import { SmithView, smithNotice, growthNotice, rateText } from './smith-view';
import { advanceCost, advancePlan, enhancePlan } from '../assets/scripts/online/weapon-growth';
import { TrainingView, type TrainingDialog } from './training-view';
import { trainingDay, trainingNames, trainingUnlock, trainingXp, trainingDaily } from '../assets/scripts/online/training';
import { OrbView, type OrbDialog } from './orb-view';
import { orbUnlock, orbDay, orbRewards, rubyEssence, type OrbAction } from '../assets/scripts/online/orbs';
import { formName, mainArt, steps } from './weapon-forms';
import { owned, bagKind, bagLimits, bagRows, maxSaleRows, quote, originalQuote, doses, type StockRow } from '../assets/scripts/online/market';
import { listings, goods } from './catalog';
import { type Line, traitNames, agilityScale, bestBoosts, comboTotal } from '../assets/scripts/online/combat';
import { comboCost } from '../assets/scripts/online/arena';
import { craterShape, normalizeCraterStars } from '../assets/scripts/online/duel-shapes';
import {
  type Recipe, type Slot, type Study, accessoryFor, gearLines, ornamentLines, bubbles, craftBlock, ingredientCount, ingredientName,
  recipes, slots, studies,
} from '../assets/scripts/online/pack';
import { dungeons, weaponTraits } from '../assets/scripts/online/arena-data';
import {
  type Profile, type ProfileAction, nicknameOf, editProfile, enhanceCost, offhandUses,
  stats, weaponDamage, weaponStats, weaponForm,
} from '../assets/scripts/online/progression';
import {
  type ItemKind, type Attributes, type Currency, type Weapon,
  catalog, currencies, limits, outfits, weapons, offhands, qualityColors, rareDenominator,
} from '../assets/scripts/online/progression-data';
import {
  starterLook, defaultLook, isDefaultId, unequipStyle, starterSets, changePart, hairSlots, isOutfitOnlyPart, pairedHairIds, pairedHairPartKeys,
  pieces, presetLook, wearClothes, ownsClothes, wearingClothes, wardrobeSlots, type WardrobePart,
  genderForPart, genderForSet, compatibleLook, wardrobeCategories as fashion, type Gender, type Look, type Piece,
} from '../assets/scripts/online/look';
import { fashion as fashionSets, isMapleSet, isStarSet, isSummerSet } from '../assets/scripts/online/fashion';
import { hairIcon, pieceIcon } from './avatar-art';
import { suitLook, suits, visibleLook } from '../assets/scripts/online/suits';
import { portrait } from './portrait';
import { avatarHtml } from './avatar';
import { PetView } from './pet-view';
import { levelBadge, xpBar } from './level';

type Tab = 'bag' | 'pet' | 'shop' | 'vip';
type Gear = 'weapon' | 'offhand';
type ForgeTarget = {forge:'armor';part:ArmorPart;tab:'enhance'|'advance'|'gild'} | {forge:'enhance'|'advance'} | {forge:Gear|'material'|'craft'; id:string};
export type EquipmentTarget = Tab | ForgeTarget | {bag:'gear'|'items'} | {bag:'style';part:'hat'|'clothes'};
const categories = {
  gear: { label:'装备', icon:'rank' }, items:{ label:'道具', icon:'gift' },
  style:{ label:'时装', icon:'wedding' }, materials:{ label:'材料', icon:'shard' },
};
type BagPage = keyof typeof categories;
const physicalBag = (page: BagPage) => page === 'materials' ? 'items' : page;
const collectionOnly = (part:WardrobePart) => part==='hair' || part==='clothes' || part==='suits';
const hairName = (id:string, name:string) => id==='04' ? '樱糖' : name+'发型';
const pairedHairs = pairedHairIds.map(id => {
  const set = fashionSets.find(set => set.id === id)!;
  return { id, name: hairName(id,set.name), wearer: set.gender, preset: presetLook(id) };
});
type PairedHair = (typeof pairedHairs)[number];
const pairedHairKeys = (hair: PairedHair) => pairedHairPartKeys(hair.preset);
const pairedHairFor = (piece: Piece) =>
  pairedHairs.find(hair => pairedHairKeys(hair).includes(piece.key));
const wearsPairedHair = (look: Look, hair: PairedHair) =>
  wardrobeSlots.hair.every(slot => look[slot] === hair.preset[slot]);
const withPairedHair = (look: Look, { preset }: PairedHair): Look => ({
  ...look, frontHair: preset.frontHair, backHair: preset.backHair, hairColor: preset.hairColor,
});
// Starter layers have no separate stock entry. Collecting an outfit or buying
// its paired hair also unlocks it here, even if a different hat is worn.
function hairChoices(gender: Gender, p: Profile): PairedHair[] {
  const choices=pairedHairs.filter(hair=>hair.wearer===gender);
  const add=(id:string, name:string, preset:Look)=>{
    if (choices.some(hair=>wearsPairedHair(preset,hair))) return;
    choices.push({id,name:hairName(id,name),wearer:gender,preset});
  };
  add('',starterSets[gender].name,starterLook(gender));
  for (const set of outfits) {
    if (genderForSet(set.id)!==gender) continue;
    const look=presetLook(set.id);
    if (p.outfits.includes(set.id) || hairSlots.every(slot=>p.wardrobe.includes(slot+':'+set.id))) {
      add(set.id,set.name,look);
    }
  }
  return choices;
}

function clothesChoices(gender:Gender, owned:string[]) {
  const starter=starterLook(gender);
  const priority=(id:string)=>isMapleSet(id)?3:isStarSet(id)?2:isSummerSet(id)?1:0;
  const sets=outfits.filter(set=>genderForSet(set.id)===gender)
    .sort((a,b)=>priority(b.id)-priority(a.id))
    .map(set=>({id:set.id,name:set.name,look:presetLook(set.id)}));
  // Both starter variants were always free. The free female separates
  // do not include the paid dress, hat or boots of 月光法师.
  if (gender==='female') sets.splice(1,0,{id:'',name:'月光轻装',look:{...starter,top:'02',bottom:'02'}});
  sets.unshift({id:'',name:starterSets[gender].name,look:starter});
  return sets.map(set=>({...set,owned:ownsClothes(owned,set.look)}));
}

// A clothing card can own several separately stored layers. Show the same
// units in the confirmation as in the grid without changing server ownership.
function styleNames(parts: Piece[]) {
  return [...new Set(parts.map(piece=>{
    if (isMapleSet(piece.id)) return goods('outfit:'+piece.id)?.name ?? '枫糖书信';
    if (isOutfitOnlyPart(piece.part)) {
      const item=goods('outfit:'+piece.id);
      if (item) return piece.part==='frontHair'||piece.part==='backHair' ? hairName(piece.id,item.name) : item.name+'衣服';
    }
    return goods('piece:'+piece.key)?.name ?? piece.name;
  }))];
}

type Grade=Pick<Weapon,'quality'>;
interface StyleEntry {
  name:string;
  look:Look;
  worn:boolean;
  suitId?:string;
  item?:Grade;
  row?:StockRow;
}
const pageSize = 25, stylePageSize = 20;
const sellable = (row: StockRow) => !row.lock && !!goods(row.key)?.sell;
const piecesByKey = new Map(pieces.map(piece => ['piece:' + piece.key, piece]));
const pieceFor = (row: StockRow) => piecesByKey.get(row.key);
const genderIcon = (gender: Gender) => `<span class="inv-sex ${gender}" role="img" aria-label="${starterSets[gender].label}">${gender === 'male' ? '♂' : '♀'}</span>`;
const requirement = (gender?: Gender) => `<span class="inv-requirement">性别：${gender
  ? starterSets[gender].label + ' <span aria-hidden="true">' + genderIcon(gender) + '</span>' : '不限'}</span>`;
const shortCount = new Intl.NumberFormat('zh-CN', {notation:'compact', maximumFractionDigits:1});
type Tone = 'orange' | 'teal' | 'red' | 'cream';
type Popup =
  | { kind:'cards'; view:CardDialog }
  | { kind:'training'; view:TrainingDialog }
  | { kind:'orbs'; view:OrbDialog }
  | { kind:'exchange'; row:StockRow; quantity:number }
  | { kind:'organize'; mixed:StockRow[] }
  | { kind: 'gender' }
  | { kind:'rename'; draft:string; confirm?:string; error?:string }
  | { kind:'gender-card'; target:Gender; bound:boolean }
  | { kind:'pack'; id:string }
  | { kind: 'material'; key: Currency }
  | { kind: 'gallery'; id: string; step: number }
  | { kind: 'gear'; slot: Gear; id: string }
  | { kind:'style'; part:WardrobePart }
  | { kind:'plans' }
  | { kind: 'order'; title: string; description: string; lines: string; action: ProfileAction; allowed: boolean };

const nav: Record<Tab, string> = {
  bag: '背包', pet: '宠物', shop: '商城', vip: 'VIP',
};
const names: Record<ItemKind, string> = { weapon: '武器', offhand: '副手', outfit: '时装', pet: '宠物' };
const statNames: Record<keyof Attributes, string> = {
  attack: '攻击', defense: '防御', agility: '敏捷', luck: '幸运', hp: '生命', damage: '伤害',
};

const escapeText = (value: unknown) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const keys = <K extends string>(table: Record<K, unknown>) => Object.keys(table) as K[];
const img = (path: string, cls = '') =>
  `<img draggable="false" class="${cls}" alt="" src="/game-art/${escapeText(path)}.webp">`;
const packArt = (key:string, cls='') => img('pack/'+key,cls);
const ui = (key: string, cls = '') => img(`ui/${key}`, cls);
const weaponFor = (id: string) => weapons.find(w => w.id === id)!;
const qualityAttr = (item?: Grade) => item
  ? ` data-quality="${item.quality}" style="--inv-grade:${qualityColors[item.quality]}"` : '';
const weaponName = (item: Weapon) =>
  `<span class="inv-weapon-name"${qualityAttr(item)}>${item.name}</span>`;
const itemName = (kind: ItemKind, item: { id: string; name: string }) =>
  kind === 'weapon' ? weaponName(weaponFor(item.id)) : item.name;
const dropSource = (id: string) => id==='19'?'第一颗种子':dungeons.filter(d => d.rare === id).map(d => d.name).join('、');
const dropRule = (id:string) => id==='19'?'首领翻卡':'首领翻卡 · 每张 '+(100/rareDenominator)+'%';
const weaponAngle = (id: string) => weaponTraits(id).angles.join('°～') + '°';
const ultimateName = (item: Weapon) => `${item.ultimate}（${item.fork?'三叉':'单发'}）×${weaponTraits(item.id).ultimate.toFixed(2)}`;
const coreStats = ['attack', 'defense', 'agility', 'luck'] as const;
const statTotal = (s: ReturnType<typeof weaponStats>) => s.attack + s.defense + s.agility + s.luck;
const statStrip = (s: ReturnType<typeof weaponStats>) =>
  `<div class="inv-weapon-stats">${coreStats.map(k => `<span>${statNames[k]} <b>${s[k]}</b></span>`).join('')}</div>`;
const binding=(locked:boolean)=>`<em class="ex-bind${locked?' bound':''}">${locked?'已绑定':'未绑定'}</em>`;
const tag = (label: string, cls = '') => `<span class="inv-tag ${cls}">${label}</span>`;
const stars = (n: number) => `<span class="inv-stars">${Array.from({ length: limits.stars },
  (_, i) => ui('star', i < n ? '' : 'inv-faded')).join('')}</span>`;

/** Local selection and previews never mutate a profile. Only the server settles transactions. */
export class EquipmentDialog {
  private current: Tab | SmithView;
  private readonly root = document.createElement('section');
  private player!: Profile;
  private bag: BagPage = 'gear';
  private cardsView=new CardsView();
  private trainingView=new TrainingView();
  private midnight?:number;
  private orbView=new OrbView();
  private section: Study | '' = '';
  private details: '' | 'stats' | 'medals' = '';
  private filter: WardrobePart = 'clothes';
  private genderFilter: Gender = 'female';
  private rows: StockRow[] = [];
  private selection: Set<StockRow> | null = null;
  private compareSpare=false;
  private compareWorn=false;
  private replaceSlot?: Slot;
  private recipe = 'pendant';
  private pageIndex = 0;
  private medalPage = 0;

  private gear: Gear | 'craft' = 'weapon';
  private selected: Record<ItemKind, string> = { weapon: '', offhand: '', pet: '', outfit: '' };
  private petView = new PetView();
  private popup: Popup | null = null;
  private pending = false;
  private disposed = false;
  private readonly opener = document.activeElement;
  private vipPreview?:number;
  private vipCard?:string;
  private vipDraft='';
  private vipMessage='';
  private flash = '';
  private timer?: number;
  private clicks: Array<() => void> = [];

  constructor(
    host: HTMLElement, target: EquipmentTarget, private submit: (action: ProfileAction) => Promise<void>,
    private close: () => void, private navigate: (next: EquipmentTarget) => void,
    initialSection: Study | '' = '', private openShop:(group?:'cardPack'|'smith'|'material')=>void=close,
    private visit?:(place:'quests'|'adventure')=>void,
    private now:()=>number=Date.now,
    private activateCode?:(code:string)=>Promise<string>,
  ) {
    this.section = initialSection;
    if (typeof target === 'string') {
      this.current = target;
      if (initialSection==='train') this.bag='items';
    } else if ('bag' in target) {
      this.current = 'bag';
      this.bag = target.bag;
      if(target.bag==='style') this.filter=target.part;
    } else {
      this.current = new SmithView();
      this.selectForge(this.current, target);
    }
    const forge = this.current instanceof SmithView;
    this.root.className = forge ? 'inventory sm-window' : 'inventory';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', forge ? '铁匠铺' : '角色与装备');
    this.root.tabIndex = -1;
    this.root.addEventListener('click', this.onClick);
    document.addEventListener('keydown', this.onKey, true);
    host.append(this.root);
    this.root.focus({ preventScroll: true });
  }

  update(profile: Profile): void {
    if (this.disposed) return;
    if (!this.player || profile.gender !== this.player.gender) {
      this.genderFilter = profile.gender ?? genderForPart('dress', profile.look.dress) ?? genderForPart('top', profile.look.top) ?? 'female';
    }
    if (!this.player) {
      // A gear shortcut can preselect an unequipped item before the first snapshot.
      for (const kind of keys(names)) this.selected[kind] ||= profile[kind] || catalog[kind][0]!.id;
    } else if (!this.pending && (this.selection || this.popup?.kind === 'order' || this.popup?.kind === 'organize' ||
      this.popup?.kind === 'cards' || this.popup?.kind === 'training' || this.popup?.kind === 'exchange' || this.popup?.kind === 'orbs' || this.popup?.kind === 'gender-card' || this.popup?.kind === 'rename' || this.popup?.kind === 'gear' || this.popup?.kind === 'pack' || this.popup?.kind === 'style')) {
      // Reserve indices and prices are only valid for the profile that produced them.
      this.popup = null;
      this.notify('背包已更新，请重新确认');
    }
    this.selection = null;
    this.player = profile;
    this.rows = bagRows(profile, listings.items);
    this.render();
  }

  destroy(): void {
    this.disposed = true;
    window.clearTimeout(this.midnight);
    window.clearTimeout(this.timer);
    document.removeEventListener('keydown', this.onKey, true);
    this.root.removeEventListener('click', this.onClick);
    this.root.remove();
    this.clicks = [];
    if (this.opener instanceof HTMLElement && this.opener.isConnected) this.opener.focus({ preventScroll: true });
  }

  private onKey = (event: KeyboardEvent) => {
    if (this.disposed) return;
    if (event.key==='Enter' && !event.isComposing && event.target instanceof HTMLInputElement &&
        event.target.hasAttribute('data-vip-code')) {
      event.preventDefault();
      this.root.querySelector<HTMLButtonElement>('[data-vip="redeem"]')?.click();
      return;
    }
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
    } else if (this.selection) {
      this.selection = null;
      this.render();
    } else this.close();
  }

  private onClick = (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const vip=target.closest<HTMLButtonElement>('button[data-vip]');
    if(vip && this.current==='vip' && !this.popup && !this.pending && !vip.disabled)
      return void this.vipAction(vip.dataset.vip!);
    const button = target.closest<HTMLButtonElement|HTMLInputElement>('button[data-inv],input[data-inv]');
    if (!button || button.disabled || this.pending) return;
    this.clicks[Number(button.dataset.inv)]?.();
  };

  private button(content: string, callback: () => void, cls: string, label = '', disabled = false, selected?: boolean, weapon?: Grade, stockKey?:string): string {
    const index = this.clicks.push(callback) - 1;
    return `<button type="button" data-inv="${index}"${stockKey?' data-stock="'+escapeText(stockKey)+'"':''} class="${cls}"${qualityAttr(weapon)}${label ? ` aria-label="${escapeText(label)}"` : ''}
      ${selected === undefined ? '' : `aria-pressed="${selected}"`} ${disabled ? 'disabled' : ''}>${content}</button>`;
  }

  private action(label: string, callback: () => void, color: Tone = 'orange', disabled = false): string {
    return this.button(label, callback, `inv-action inv-${color}`, '', disabled || this.pending);
  }

  private go(tab: Tab): void {
    if (tab === this.current) {
      this.popup = null;
      this.render();
      return;
    }
    this.selection = null;
    if (tab === 'bag') { this.section = ''; this.details = ''; }
    if(tab==='shop') return this.openShop();
    this.current = tab;
    this.popup = null;
    this.flash = '';
    this.render();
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
    const before=this.player;
    const renaming=this.popup?.kind==='rename'?this.popup:undefined;
    this.pending = true;
    this.popup = null;
    this.flash = '';
    this.render();
    try {
      await this.submit(action);
      if (this.disposed) return;
      if (action.type === 'sellMany') this.selection = null;
      if (action.type === 'organize') this.pageIndex = 0;
      const delivered=(this.player.trade.trainingPotions??0)-(before.trade.trainingPotions??0);
      const purchased=action.type==='checkout' && action.lines.find(line=>line.key==='trainingPotion');
      const trainingMessage=action.type!=='training' ? '' : action.op==='daily'
        ? '修炼药水 ×'+trainingDaily+(delivered?' 已领取':' 已寄至邮箱')
        : trainingNames[action.stat]+'修炼 +'+action.count*trainingXp+' 经验　'+this.player.training!.tracks[action.stat].level+'级';
      if(action.type==='cards' && (action.op==='open'||action.op==='starter')) {
        this.cardsView.selectPack(action.op==='open'?action.pack:'any');
        if(action.op==='open') this.popup={kind:'cards',view:{page:'result'}};
      }
      if(action.type==='cards' && action.op==='upgrade') {
        this.popup={kind:'cards',view:{page:'card',id:action.id}};
      }
      if (action.type==='petCare' && action.op==='hatch') this.current='pet';
      if (action.type==='star') this.petView.select(action.id);
      this.notify({
        vipClaim:'今日 VIP 奖励已领取',vipActivate:'已激活 VIP '+this.player.vip?.trial?.level+' 体验特权',
        equipTactics:'战斗道具已保存', upgradeTactic:'战斗道具升级成功',
        petCare:action.type==='petCare'?this.petView.success(this.player,before,action):'',
        cards: action.type==='cards' ? {
          starter:(this.player.trade.supplies?.['cardPack:any']??0)>(before.trade.supplies?.['cardPack:any']??0)
            ? '已领取星轨卡盒 ×'+cardStarter : '卡盒已寄至邮箱',
          open:'',equip:'已装备卡牌',remove:'已卸下卡牌',upgrade:'卡牌升级成功',
        }[action.op] : '',
        smith:action.type==='smith'?smithNotice(before,this.player,action):'',
        training:trainingMessage,
        sellMany: '已批量出售，金币已入账',
        organize: action.type === 'organize' && action.bind ? '整理完成，已绑定并合并选定道具' : '整理完成，同类同状态道具已合并',
        orbs:action.type==='orbs'?this.orbNotice(action):'',
        orb:action.type==='orb'?'已提炼珠尘 +'+action.count*rubyEssence:'',checkout:purchased&&!delivered?'购买成功，药水已寄至邮箱':'购买成功',sell:'已出售，金币已入账',selectCopy:'已切换装备',potion:'已使用经验药水',
        drinkXp: '已使用星露经验剂 · 角色经验已增加',
        wear: action.type==='wear' && !action.id ? '已卸下' : '已穿戴',
        swapGear:'已换装', duplicate:'异纹装备已收入背包', temper:'饰品强化成功', bubble: '泡泡已更新', study:'培养成功',
        craft: action.type==='craft' ? '合成成功 · '+recipes.find(r=>r.id===action.id)?.name : '',
        use: '已打开补给礼盒',
        rename:'昵称已更改为「'+this.player.name+'」',
        changeGender:'性别已更换，请重新登录',
        suit: !this.player.suit?'已卸下套装':'',
        chooseGender: '角色性别已保存，可在背包中换装',
        buy: '购买成功，已收入背包', equip: action.type==='equip' && action.kind==='pet' ? (action.id?'宠物已出战':'宠物已休息') :
          'id' in action && action.id ? '已保存搭配' : '已卸下',
        buyPart: '单件已解锁，可保存搭配', saveLook: '已保存方案 ' + (this.player.activeLook + 1),
        wearLook: this.player.suit && !this.player.suit.hidden && before.look.back===this.player.look.back &&
          before.look.hideBack===this.player.look.hideBack ? '基础装扮已更新，隐藏套装可查看' : '',
        switchLook: '已切换至方案 ' + (this.player.activeLook + 1),
        activate: '图鉴已点亮', star: '升星成功',
        enhance: action.type==='enhance'?growthNotice(before,this.player,action):'',
        advance: action.type==='advance'?growthNotice(before,this.player,action):'',
      }[action.type]);
    } catch (err) {
      const message=err instanceof Error ? err.message : '操作未完成，请重试';
      if(renaming && !this.disposed) this.popup={kind:'rename',draft:renaming.draft,error:message};
      else if (!this.disposed) this.notify(message);
    } finally {
      this.pending = false;
      if (!this.disposed) this.render();
    }
  }

  private render(): void {
    this.clicks = [];
    window.clearTimeout(this.midnight);
    if(this.current==='vip' || (this.current==='bag' && (this.player.vip || this.player.level>=trainingUnlock))) {
      const now=this.now();
      const info=vipInfo(this.player,now), until=info.trial?.until??info.until;
      const next=Math.min((trainingDay(now)+1)*86400000-8*3600000,until && until>now?until:Infinity,info.nextDecayAt??Infinity);
      this.midnight=window.setTimeout(()=>{
        if(this.popup?.kind==='training') this.popup=null;
        if(info.trial && info.trial.until<=this.now()) this.vipPreview=undefined;
        if(!this.disposed) this.render();
      },next-now+50);
    }
    const focused = this.root.contains(document.activeElement)
      ? (document.activeElement as HTMLElement).dataset.inv : null;
    this.root.setAttribute('aria-label', this.current==='vip'?'VIP 特权':this.current==='pet' ? '宠物背包' : this.current instanceof SmithView ? '铁匠铺' : '角色与装备');
    const wallet = this.current==='pet' || this.current==='vip' ? '' : keys(currencies).filter(key=>key==='gold'||key==='pollen'||key==='diamonds').map(key => this.button(this.icon(key) + this.player[key],
      () => this.showMaterial(key), 'inv-wallet', currencies[key].name + this.player[key])).join('');
    this.root.innerHTML = `
      ${this.current instanceof SmithView ? this.forgeWindow(this.current, wallet) : this.inventoryWindow(this.current, wallet)}
      ${this.popup ? this.modal(this.popup) : ''}
      ${this.pending || this.flash ? `<div class="inv-toast" role="status">${this.pending ? '正在保存…' : escapeText(this.flash)}</div>` : ''}`;
    if(this.current==='vip') {
      const input=this.root.querySelector<HTMLInputElement>('[data-vip-code]')!;
      const card=this.root.querySelector<HTMLSelectElement>('[data-vip-card]');
      if(card) card.onchange=()=>{this.vipCard=card.value;this.vipPreview=undefined;this.render();};
      input.value=this.vipDraft;
      input.oninput=()=>{this.vipDraft=input.value;};
      input.disabled=this.pending;
      const status=this.root.querySelector<HTMLElement>('[data-vip-message]');
      if(status && this.vipMessage) status.textContent=this.vipMessage;
      if(this.popup) this.root.firstElementChild?.setAttribute('inert','');
    }
    const qty=this.root.querySelector<HTMLInputElement>('.ex-qty input');
    if(qty) {
      const modal=this.popup;
      if(modal?.kind==='exchange') {
        qty.oninput=()=>{
          modal.quantity=Math.min(+qty.max,Math.max(1,Math.floor(+qty.value)||1));
          this.root.querySelectorAll<HTMLElement>('[data-mult]').forEach(el=>{
            el.textContent=String(Number(el.dataset.mult)*modal.quantity);
          });
        };
        qty.onchange=()=>{qty.value=String(modal.quantity)};
      }
    }
    const rename=this.popup;
    const nickname=this.root.querySelector<HTMLInputElement>('[name="new-nickname"]');
    if(nickname && rename?.kind==='rename') {
      nickname.oninput=()=>{ rename.draft=nickname.value; };
      nickname.onkeydown=event=>{
        if(event.key!=='Enter'||event.isComposing||event.keyCode===229) return;
        event.preventDefault();
        this.root.querySelector<HTMLButtonElement>('.inv-rename .inv-orange')?.click();
      };
      nickname.focus({preventScroll:true});
      nickname.setSelectionRange(nickname.value.length,nickname.value.length);
    } else if (focused != null) {
      const area = this.root.querySelector('.inv-overlay') ?? this.root;
      const next = area.querySelector<HTMLButtonElement>(`[data-inv="${focused}"]:enabled`)
        ?? area.querySelector<HTMLButtonElement>('button:enabled');
      next?.focus({ preventScroll: true });
    }
  }

  private inventoryWindow(tab: Tab, wallet: string): string {
    if(tab==='vip') return vipPanel(this.player,this.vipPreview,this.now(),this.vipCard);
    const pages = {
      bag: () => this.bagPage(),
      pet: () => this.petPage(), shop: () => '',
    };
    const header = () => {
      if (tab === 'bag') return this.header(wallet);
      if (tab === 'pet') return `<div class="inv-top pn-head"><h2>宠物背包</h2>${this.closeButton()}</div>`;
      const buttons = keys(nav).map(key => this.button(nav[key], () => this.go(key),
        'inv-nav', '', false, key === tab)).join('');
      return `<div class="inv-top">${buttons}<div class="inv-purse">${wallet}</div>${this.closeButton()}</div>`;
    };
    return `<div class="inv-shell ${tab==='bag'?'pack-shell':tab==='pet'?'pn-shell':''}" ${this.popup ? 'inert' : ''}>
      ${header()}<div class="inv-body">${pages[tab]()}</div>
    </div>`;
  }

  private closeButton(): string {
    return this.button(ui('close'), () => this.back(), 'inv-close', '关闭');
  }

  private icon(key: Currency): string {
    return img('market/'+key, `inv-resource inv-r-${key}`);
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
    if (action.type === 'checkout' || action.type === 'craft' || action.type === 'duplicate') {
      const product = action.type === 'checkout' ? action.lines[0]!.key : '';
      const category = product ? bagKind(product) : action.type === 'craft' && action.id === 'sand' ? 'items' : 'gear';
      const owned = this.rows.filter(row => bagKind(row.key) === category).length;
      const needed = product.startsWith('outfit:') ? pieces.filter(piece => piece.id === product.slice(7) &&
        piece.price && !isMapleSet(piece.id) && !isOutfitOnlyPart(piece.part) && !this.player.wardrobe.includes(piece.key)).length :
        action.type==='checkout' && action.lines.every(line=>line.key.startsWith('piece:')) ? action.lines.filter(line=>!goods(line.key)?.retired).length : 1;
      if (owned + needed > bagLimits[category]) {
        description += '<br><span class="inv-short">背包放不下的物品会寄至邮箱。</span>';
      }
    }
    const variable = action.type === 'advance' && (action.count ?? 1) > 1;
    const lines = charges.map(([label, have, due]) => `<div class="inv-line"><b>${label}</b>
      <span>${variable?'持有 '+have+' · 最多用 '+due:have+' − '+due}</span><strong class="${due > have ? 'inv-short' : ''}">
        ${due > have ? `还差 ${due - have}` : `${variable?'至少':''}剩余 ${have - due}`}</strong></div>`).join('');
    this.popup = { kind: 'order', title, description, action, lines, allowed: charges.every(([, have, due]) => have >= due) };
    this.render();
  }

  private owned(kind: ItemKind, id: string): boolean {
    const p = this.player;
    if (kind === 'outfit') return p.outfits.includes(id);
    return !!(kind === 'weapon' ? p.weapons[id] : kind === 'offhand' ? p.offhands[id] : p.pets[id]);
  }

  private purchase(key:string) {
    const item=goods(key);
    if(!item?.listed) return this.action('未上架',()=>{},'cream',true);
    const price=quote(this.player,item), original=originalQuote(this.player,item), money=item.currency, revision=listings.revision;
    const discount=price<original ? `<br>活动价 ${price} ${currencies[money].name}　<del>原价 ${original}</del>` : '';
    return this.action((item.kind==='outfit'?'补齐 ':'购买 ')+this.icon(money)+price,()=>{
      this.order('确认购买',escapeText(item.name)+' × 1　·　'+escapeText(item.description)+(item.gender?'<br>'+requirement(item.gender):'')+discount,
        {type:'checkout',revision,lines:[{key,count:1}]},[[currencies[money].name,this.player[money],price]]);
    });
  }

  private buyButton(kind:Gear,id:string) {
    return this.purchase(kind+':'+id);
  }

  private wear(action: ProfileAction, name: string, binds: boolean): void {
    if (binds) {
      this.order('确认穿戴', name + '<br>穿戴后将永久绑定，无法再赠送。', action, []);
    } else void this.perform(action);
  }

  private equipButton(kind: Gear, id: string): string {
    if (!this.owned(kind, id)) return this.buyButton(kind, id);
    const equipped = id === this.player[kind];
    const locked = equipped && kind === 'weapon';
    const item = goods(kind + ':' + id)!;
    const state = kind === 'weapon' ? this.player.weapons[id] : this.player.offhands[id];
    return this.action(locked ? '已装备' : equipped ? '卸下' : '装备',
      () => this.wear({ type: 'equip', kind, id: equipped ? '' : id }, escapeText(item.name), !equipped && !state?.bound),
      equipped ? 'cream' : 'teal', locked);
  }

  private activateButton(kind: Gear, id: string): string {
    const p = this.player;
    if (!this.owned(kind, id)) return '';
    const item = catalog[kind].find(entry => entry.id === id)!;
    const active = kind === 'weapon' ? p.weapons[id]!.active : p.offhands[id]!.active;
    const label = active ? '已激活' : item.activation ? `激活 ${this.icon(item.currency)}${item.activation}` : '免费激活';
    return this.action(label, () => {
      const action = { type: 'activate', kind, id } as const;
      if (!item.activation) return this.perform(action);
      this.order('激活图鉴', `${itemName(kind, item)}　·　永久获得${item.bonus}`, action,
        [[currencies[item.currency].name, p[item.currency], item.activation]]);
    }, active ? 'cream' : 'orange', !!active);
  }

  private step(id: string): number {
    const item = this.player.weapons[id];
    return item ? weaponForm(item) : 0;
  }

  private picture(kind: ItemKind, id: string): string {
    return kind === 'weapon' ? mainArt(id, this.step(id)) : `${kind === 'outfit' ? 'hero' : kind}/${id}`;
  }

  private cards(kind: Gear): string {
    const p = this.player, items = catalog[kind];
    const size = kind === 'weapon' ? 10 : 3;
    const page = Math.floor(Math.max(0,items.findIndex(item => item.id===this.selected[kind]))/size);
    const count = Math.ceil(items.length/size);
    const turn = (to:number) => {
      this.selected[kind] = items[to*size]!.id;
      this.render();
    };
    const pager = count>1 ? `<nav class="inv-pages inv-forge-pages" aria-label="强化翻页">
      ${this.button('‹ 上一页',()=>turn(page-1),'inv-sub','上一页',page===0)}
      <b>${page+1} / ${count}</b>
      ${this.button('下一页 ›',()=>turn(page+1),'inv-sub','下一页',page+1>=count)}
    </nav>` : '';
    return `<div class="inv-grid inv-grid-${kind}">${items.slice(page*size,(page+1)*size).map(item => {
      const { id, name } = item;
      const offer=goods(kind+':'+id);
      const owned = this.owned(kind, id);
      const weapon = kind === 'weapon' ? weaponFor(id) : undefined;
      const equipped = id === p[kind];
      const gear = kind === 'weapon' ? p.weapons[id] : p.offhands[id];
      const state = !owned ? (weapon?.dropOnly ? '副本限定' : offer?.listed ? this.icon(offer.currency)+quote(p,offer) : '未上架')
        : equipped ? '使用中' : '已拥有';
      return this.button(`<span class="inv-cell">${img(this.picture(kind, id))}
        ${equipped ? ui('check', 'inv-check') : !owned ? ui('lock', 'inv-check') : ''}
        ${gear ? `<b>+${gear.level}</b>` : ''}</span>
        <span>${name}</span><small class="${equipped ? 'inv-green' : ''}">${state}</small>`,
        () => { this.selected[kind] = id; this.render(); }, 'inv-card', name, false, this.selected[kind] === id, offer??item);
    }).join('')}</div>${pager}`;
  }

  private fashionTabs(): string {
    return `<div class="inv-strip fashion-tabs" role="group" aria-label="时装分类">${keys(fashion).map(part =>
      this.button(fashion[part], () => {
        this.filter=part; this.switchBag('style');
      }, 'inv-sub', '', !!this.selection && collectionOnly(part), part===this.filter)).join('')}</div>`;
  }

  private switchBag(page: BagPage): void {
    this.flash = '';
    this.bag = page;
    if (this.selection && page==='style' && collectionOnly(this.filter)) this.filter='hat';
    this.pageIndex = 0;
    this.section = '';
    this.details = '';
    this.popup = null;
    this.render();
  }

  private header(wallet: string): string {
    const tabs = [{ id: '', name: '个人资料' }, ...studies] as const;
    const orbHint=this.player.level<orbUnlock?'<small class="ob-lvl">20级</small>':
      (this.player.orbs?.day??0)<orbDay(Date.now())?'<i class="ob-dot"></i>':'';
    const cardHint=this.player.level<cardUnlock?'<small class="ob-lvl">15级</small>':
      this.player.cards?.claimed?'':'<i class="ob-dot"></i>';
    const trainHint=this.player.level<trainingUnlock?'<small class="ob-lvl">25级</small>':
      this.player.training?.day===trainingDay(this.now()) && this.player.training.claimed?'':'<i class="ob-dot"></i>';
    return `<div class="pack-head"><strong>背包</strong>
      ${this.section || this.details ? '' : this.bagTools()}
      <div class="inv-purse">${wallet}</div>${this.closeButton()}</div>
      <div class="pack-nav" ${this.selection ? 'inert' : ''}>${tabs.map(t => this.button(t.name+(t.id==='jewel'?orbHint:t.id==='train'?trainHint:t.id==='card'?cardHint:''), () => {
        this.flash = ''; this.section = t.id; this.details = '';
        if(t.id==='train') { this.bag='items'; this.pageIndex=0; }
        this.render();
      }, 'inv-nav', t.name, false, this.section === t.id)).join('')}</div>`;
  }

  private gearPopup(slot: Gear, id: string, spare=false) {
    this.flash='';
    this.compareWorn=false;
    this.compareSpare=spare;
    this.selected[slot] = id;
    this.popup = { kind:'gear', slot, id };
    this.render();
  }

  private accessoryPopup(id: string,slot?:Slot) {
    this.flash='';
    this.compareWorn=false;
    this.replaceSlot=slot;
    this.popup = { kind:'pack', id };
    this.render();
  }

  private nickname() {
    const p=this.player;
    return playerLabel(p.name,p.vip ? vipInfo(p,this.now()).level : undefined);
  }

  private hero(): string {
    const p = this.player, style = this.bag === 'style' && !this.section;
    const gender = p.gender ? genderIcon(p.gender) :
      this.button('选性别', () => { this.popup = { kind:'gender' }; this.render(); }, 'inv-sub');
    const tile = (label: string, art: string, click: () => void, weapon?: Grade) =>
      this.button((art || label), click, 'pack-slot', label, false, undefined, weapon);
    const slot = (key: Slot) => {
      const id = p.pack.worn[key];
      const item = accessoryFor(p.pack,id);
      const name = slots[key];
      return tile(name, item ? packArt(item.id) : '', () => {
        if (item && id) return this.accessoryPopup(id);
        const available = p.pack.owned.find(uid=>accessoryFor(p.pack,uid)?.fits.includes(key)
          && !Object.values(p.pack.worn).includes(uid));
        if (available) return this.accessoryPopup(available,key);
        if (key === 'necklace') return this.openCraft('pendant');
        if (p.pack.gift) return this.accessoryPopup('gift');
        if (key.startsWith('ring') || key.startsWith('bracelet')) return this.openCraft(key.startsWith('ring') ? 'ruby' : 'jade');
        this.notify('暂无可穿戴的' + name);
        this.render();
      },item?goods('accessory:'+item.id):undefined);
    };
    const gear = (kind: Gear) => {
      const id = p[kind], state = kind === 'weapon' ? p.weapons[id] : p.offhands[id];
      return tile(names[kind], state ? img(this.picture(kind,id)) + `<b>+${state.level}</b>` : '', () => {
        if (id) return this.gearPopup(kind,id);
        const available = offhands.find(entry => p.offhands[entry.id]);
        if (available) return this.gearPopup('offhand',available.id);
        this.go('shop');
      },goods(kind+':'+id));
    };
    const wear = (part:WardrobePart) => {
      const entry=this.equippedStyle(part);
      const gear=part==='clothes'||part==='hat'?armorGear(p,part==='hat'?'hat':'body'):undefined;
      const mark=gear?.level?'<b>+'+gear.level+'</b>':'';
      return tile(fashion[part],entry?this.styleArt(part,entry)+mark:'',()=>{
        if(entry) return this.showStyle(part);
        this.genderFilter=this.wearer();
        this.filter=part;
        this.switchBag('style');
      },entry?.item);
    };
    const left = style ? wear('hat') + wear('hair') + wear('faceType') + wear('face') :
      slot('bracelet1') + slot('bracelet2') + slot('necklace') + slot('flight');
    const right = style ? wear('glasses') + wear('back') + wear('clothes') + wear('suits') :
      slot('ring1') + slot('ring2') + slot('wedding') + slot('rank');
    const bottom = style ? '' : gear('weapon') + gear('offhand');
    const badge = style ? '' : '战力 ' + stats(p).power;
    return `<div class="inv-lead pack-lead" ${this.selection ? 'inert' : ''}>
      <div class="inv-id">${style ? this.button('保存方案',()=>this.perform({type:'saveLook',slot:p.activeLook,look:p.look}),'inv-save-plan inv-teal','保存方案',!p.gender) : levelBadge(p.level)}<b title="${escapeText(p.name)}">${this.nickname()}</b>
        ${this.button('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 17 12-12 4 4L7 21l-5 1zM17 3l1-1q1-1 2 0l2 2q1 1 0 2l-1 1z" fill="currentColor"/><path d="M11 21h11" stroke="currentColor" stroke-width="2"/></svg>',
          ()=>this.openRename(),'inv-pencil','修改昵称')}${gender}
        ${this.button('方案 ' + (p.activeLook + 1) + ' ▾', () => { this.flash=''; this.popup={kind:'plans'}; this.render(); }, 'inv-sub', '切换方案', !p.gender)}</div>
      <div class="pack-stage">
        <div class="pack-rail">${left}</div>
        <div class="pack-center">
          <div class="inv-stage">${portrait(visibleLook(p),{weaponLevel:p.weapons[p.weapon]!.level,form:weaponForm(p.weapons[p.weapon]!),fashionGlow:fashionGlow(p)},p.pack.worn.flight)}</div>
          ${style?this.visibilityControls():`<div class="inv-power">${badge}</div>`}${bottom ? `<div class="pack-feet">${bottom}</div>` : ''}
        </div>
        <div class="pack-rail">${right}</div>
      </div>
      <div class="inv-actions">
        ${this.action(this.details ? '返回背包' : '属性', () => {
          this.section = ''; this.details = this.details ? '' : 'stats'; this.render();
        })}
        ${this.action(style ? '装备' : '时装', () => this.switchBag(style ? 'gear' : 'style'), 'teal')}
        ${this.action('铁匠铺', () => this.navigate({forge:'enhance'}), 'red')}
      </div></div>`;
  }

  private worn(row: StockRow): boolean {
    const [kind, id = ''] = row.key.split(':');
    const p = this.player;
    if (row.slot !== undefined && row.slot >= 0) return false;
    if (kind === 'weapon' || kind === 'offhand') return row.slot === undefined && p[kind] === id;
    if (kind === 'accessory') return Object.values(p.pack.worn).includes(id + (row.slot === -1 ? '-2' : ''));
    if (kind !== 'piece') return false;
    const piece = pieceFor(row)!;
    const part = piece.part;
    return p.look[part] === piece.id && !(p.look.dress && (part === 'top' || part === 'bottom')) &&
      !(part === 'hat' && p.look.hideHat || part === 'glasses' && p.look.hideGlasses || part === 'back' && p.look.hideBack);
  }

  private variant(row: StockRow): string {
    if (row.slot !== undefined && row.slot >= 0) return '备用';
    const [kind, id = ''] = row.key.split(':');
    const primary = kind === 'weapon' ? this.player.weapons[id] : kind === 'offhand' ? this.player.offhands[id] : undefined;
    if (row.slot === -1) return primary?.alternate ? '原纹' : '异纹';
    return primary?.alternate ? '异纹' : '';
  }

  private rowName(row: StockRow): string {
    const variant = this.variant(row);
    const index = row.slot !== undefined && row.slot >= 0 ? ' ' + (row.slot + 1) : '';
    return goods(row.key)!.name + (row.level !== undefined ? ' +' + row.level : '') +
      (variant ? ' · ' + variant + index : '') + (row.custom ? ' · 定制' : '');
  }

  private rowArt(row: StockRow): string {
    const item = goods(row.key)!;
    const id = row.key.split(':')[1]!;
    if (item.kind === 'weapon') return img(mainArt(id, weaponForm({level: row.level ?? 0, tier: row.tier ?? 0})));
    if (item.kind === 'fragment') return this.fragmentArt(id as Recipe['ingredient']);
    if (item.kind === 'piece') {
      const piece = pieceFor(row)!;
      return pieceIcon(piece.part, changePart(this.player.look, piece.part, piece.id));
    }
    return img(item.art);
  }

  private openRow(row: StockRow): void {
    this.flash = '';
    const [kind, id = ''] = row.key.split(':');
    if (row.slot === undefined || row.slot === -1) {
      if (kind === 'weapon' || kind === 'offhand') return this.gearPopup(kind, id, row.slot === -1);
      if (kind === 'accessory') return this.accessoryPopup(id + (row.slot === -1 ? '-2' : ''));
      if (kind === 'gift') return this.accessoryPopup('gift');
    }
    this.popup = {kind:'exchange', row, quantity:1};
    this.render();
  }

  private categoryRows() {
    // Materials are a filtered view of the same 75 prop slots.
    const bag = physicalBag(this.bag);
    return this.rows.filter(row => bagKind(row.key) === bag);
  }

  private filteredRows() {
    return this.categoryRows().filter(row => {
      const item = goods(row.key)!;
      if (this.bag === 'materials') return ['material', 'fragment', 'shard', 'smith'].includes(item.kind);
      if (this.bag !== 'style') return true;
      if (item.gender && item.gender !== this.genderFilter) return false;
      const piece = pieceFor(row);
      return piece ? piece.part === this.filter : item.kind==='outfit' && this.filter==='clothes';
    }).sort((a,b)=>this.section==='train'
      ? Number(b.key==='trainingPotion')-Number(a.key==='trainingPotion')
      : Number(this.worn(b))-Number(this.worn(a)));
  }

  private pageRows() {
    const size=this.bag==='style'?stylePageSize:pageSize;
    const start = this.pageIndex * size;
    return this.filteredRows().slice(start,start+size);
  }

  private bagTools(): string {
    const selected = this.selection;
    if (this.bag==='style' && collectionOnly(this.filter) && !selected) return '';
    if (!selected) {
      const bag = physicalBag(this.bag);
      const full = this.categoryRows().length >= bagLimits[bag];
      return `<div class="pack-tools${this.bag==='items'?' pack-item-tools':''}">
        ${this.action('整理', () => this.organize(), 'cream')}
        ${this.action('多选', () => { this.selection = new Set(); this.render(); }, 'orange')}
        ${this.bag==='items' ? this.action('发言泡泡',()=>this.accessoryPopup('bubbles'),'teal') : ''}
        ${full ? `<span class="pack-full">${categories[bag].label}栏已满，多余寄至邮箱</span>` :
          '<span><i class="ex-dot bound"></i>已绑定</span><span><i class="ex-dot"></i>未绑定</span>'}
      </div>`;
    }
    const available = this.pageRows().filter(sellable);
    const all = available.length > 0 && available.every(row => selected.has(row));
    return `<div class="pack-tools">
      ${this.action('取消', () => this.back(), 'cream')}
      ${this.action(all ? '取消本页' : '全选本页', () => this.toggleRows(available, all), 'teal', !available.length)}
      ${this.action(this.icon('gold') + '批量出售 (' + selected.size + ')',
        () => this.confirmSale([...selected]), 'orange', !selected.size)}
    </div>`;
  }

  private toggleRows(rows: StockRow[], remove: boolean): void {
    const selected = this.selection!;
    const added = rows.filter(row => !selected.has(row));
    if (remove) rows.forEach(row => selected.delete(row));
    else if (selected.size + added.length > maxSaleRows) this.notify('每次最多出售 ' + maxSaleRows + ' 格物品');
    else added.forEach(row => selected.add(row));
    this.render();
  }

  private bagCell(row: StockRow): string {
    const item = goods(row.key)!;
    const label = this.rowName(row);
    const bound = row.bound ? '已绑定' : '未绑定';
    const badge = `<i class="ex-dot${row.bound ? ' bound' : ''}" title="${bound}"></i>`;
    const used = this.worn(row);
    const checked = this.selection?.has(row);
    const disabled = !!this.selection && !sellable(row);
    const mark = this.selection
      ? disabled ? ui('lock', 'inv-tick') : `<i class="ex-check">${checked ? '✓' : ''}</i>`
      : used ? ui('check', 'inv-tick') : '';
    const variant = this.variant(row);
    const amount = row.count > 999999 ? shortCount.format(row.count) : String(row.count);
    const value = item.stack ? '×' + amount : row.level === undefined ? '' : '+' + row.level;
    const count = [variant, value].filter(Boolean).join(' ');
    const badgeText = count ? `<b${count.length > 6 ? ' class="ex-large"' : ''}>${count}</b>` : '';
    const labelText = label + '，' + bound + '，数量 ' + row.count + (disabled ? '，' + (row.lock || '不可出售') : '');
    return this.button(this.rowArt(row) + badge + mark + (item.gender ? genderIcon(item.gender) : '') +
      badgeText, () => {
        if (this.selection) this.toggleRows([row], !!checked);
        else this.openRow(row);
      }, 'inv-square', labelText, disabled, checked, item, row.key);
  }

  // Only return owned layers. A suit overrides the portrait, but never changes the
  // individual slots under it. Spare copies remain separately sellable stock.
  private styleEntries(part:WardrobePart, gender:Gender):StyleEntry[] {
    const p=this.player, look=p.look;
    const entries:StyleEntry[]=[];
    if(part==='suits') {
      for(const suit of suits) entries.push({name:suit.name, suitId:suit.id, look:suitLook(suit.id,gender), worn:p.suit?.id===suit.id});
    } else if(part==='hair') {
      for(const h of hairChoices(gender,p)) {
        if(!pairedHairKeys(h).every(k=>k.endsWith(':00') || p.wardrobe.includes(k))) continue;
        entries.push({name:h.name, look:withPairedHair(look,h), worn:wearsPairedHair(look,h), item:goods('outfit:'+h.id)});
      }
    } else if(part==='clothes') {
      for(const set of clothesChoices(gender,p.wardrobe)) {
        if(set.owned) entries.push({name:set.name, look:wearClothes(look,set.look), worn:wearingClothes(look,set.look), item:goods('outfit:'+set.id)});
      }
    } else {
      for(const piece of pieces) {
        if(piece.part!==part || genderForPart(part,piece.id)!==gender || !p.wardrobe.includes(piece.key)) continue;
        const key='piece:'+piece.key;
        const row=this.rows.find(r=>r.key===key && r.slot===undefined);
        entries.push({name:piece.name, look:changePart(look,part,piece.id), worn:look[part]===piece.id, item:goods(key), row});
      }
    }
    return entries;
  }

  private equippedStyle(part:WardrobePart):StyleEntry|undefined {
    const p=this.player, look=p.look;
    const current=part==='suits'?p.suit?.id:part==='clothes'?look.dress||look.top:part==='hair'?look.frontHair:look[part];
    if(!current || isDefaultId(current)) return;
    const entry=this.styleEntries(part,this.wearer()).find(e=>e.worn);
    if(entry) return {...entry,look:part==='suits'?entry.look:look};
    // Older accounts may have mixed front/back hair or individual clothing layers.
    if(part==='hair' || part==='clothes') {
      const id=part==='hair'?look.frontHair:look.dress||look.top;
      if(!isDefaultId(id)) return {name:'自定义'+fashion[part],look,worn:true};
    }
  }

  private styleArt(part:WardrobePart, entry:StyleEntry) {
    return part==='suits' ? avatarHtml(entry.look) : part==='hair' ? hairIcon(entry.look) : pieceIcon(part,entry.look);
  }

  private applyLook(look:Look) {
    const p=this.player;
    if(!p.gender) { this.popup={kind:'gender'}; return this.render(); }
    const unbound=pieces.filter(piece=>piece.price>0 && look[piece.part]===piece.id &&
      p.wardrobe.includes(piece.key) && !p.trade.bound['piece:'+piece.key]);
    this.wear({type:'wearLook',look},styleNames(unbound).map(escapeText).join('、'),!!unbound.length);
  }

  private showStyle(part:WardrobePart) {
    this.flash='';
    this.popup={kind:'style',part};
    this.render();
  }

  private styleInfo(part:WardrobePart) {
    const p=this.player, entry=this.equippedStyle(part);
    if(!entry) return '<p>该部位已卸下</p>';
    const hidden=part==='suits'?p.suit?.hidden:part==='hat'?p.look.hideHat:
      part==='glasses'?p.look.hideGlasses:part==='back' && p.look.hideBack;
    const state=hidden?'已隐藏':part!=='suits' && part!=='back' && p.suit && !p.suit.hidden?'套装覆盖中':'已穿戴';
    const remove=()=>{
      if(part==='suits') return this.perform({type:'suit',id:'',hidden:false});
      this.applyLook(unequipStyle(p.look,this.wearer(),part));
    };
    const slot=part==='clothes'?'body':part==='hat'?'hat':undefined;
    const gear=slot?armorGear(p,slot):undefined, gild=slot&&smithGilded(p)[slot];
    const forge=(tab:'enhance'|'advance'|'gild')=>{if(slot)this.openForge({forge:'armor',part:slot,tab});};
    const armor=gear?`<p>护甲 +${armorValue(gear,gild)}（基础 ${armorBase}） · 强化 +${gear.level} · 进阶 ${gear.tier} / 3${gild?' · 已镀金':''}</p>`:'';
    const upgrades=gear?this.action(gear.level===limits.enhance?'进阶':'强化',
      ()=>forge(gear.level===limits.enhance?'advance':'enhance'),'teal',gear.tier===limits.tier)+
      (gear.level===limits.enhance&&!gild?this.action('镀金',()=>forge('gild'),'orange'):''):'';
    return `<div class="inv-title">${escapeText(entry.name)}</div>
      <div class="inv-style-detail"><div class="inv-style-art"${qualityAttr(entry.item)}>${this.styleArt(part,entry)}</div>
        <div><b>${fashion[part]}${entry.item?' · '+entry.item.quality:''}</b>
        <p>${state}</p>${requirement(this.wearer())}</div></div>
      <div class="inv-info">攻击、防御、敏捷、幸运各 +${fashionBonus}${armor}</div>
      <div class="inv-actions">${upgrades}${this.action('卸下',remove,'orange')}</div>`;
  }

  private plans() {
    const p=this.player, gender=this.wearer();
    return `<div class="inv-title">装扮方案</div><div class="inv-plan-list">${([0,1,2] as const).map(slot=>{
      const saved=p.looks[slot];
      const look=visibleLook({gender,look:saved??defaultLook(gender),suit:p.savedSuits?.[slot]});
      const label='方案 '+(slot+1);
      return this.button(avatarHtml(look)+'<b>'+label+'</b><small>'+(saved?'已保存':'默认装扮')+'</small>',
        ()=>this.perform({type:'switchLook',slot}),'inv-plan',label,false,slot===p.activeLook);
    }).join('')}</div><p>切换会载入已保存的装扮。空方案使用默认装扮。</p>`;
  }

  private visibilityControls() {
    const p=this.player, suit=p.suit, active=suit && !suit.hidden, visible=visibleLook(p);
    const options=['hat','glasses','suits','back'] as const;
    return `<div class="inv-visibility" role="group" aria-label="勾选隐藏时装"><b>隐藏</b>${options.map(part=>{
      const flag=part==='hat'?'hideHat':part==='glasses'?'hideGlasses':'hideBack';
      const owner=part==='back'?p.look:visible;
      const hidden=part==='suits'?suit?.hidden:owner[flag];
      const enabled=part==='suits'?!!suit:!!owner[part];
      const toggle=()=>{
        if(part==='suits' && suit) return this.perform({type:'suit',...suit,hidden:!suit.hidden});
        if(active && part!=='back') return this.perform({type:'suit',...suit,[flag]:!hidden});
        this.applyLook({...p.look,[flag]:!hidden});
      };
      return `<label><input type="checkbox" data-inv="${this.clicks.push(toggle)-1}" aria-label="隐藏${fashion[part]}"
        ${hidden?'checked':''} ${enabled && !this.pending?'':'disabled'}>${fashion[part]}</label>`;
    }).join('')}</div>`;
  }

  private styleCollection(part:WardrobePart, gender:string) {
    const wearer=this.genderFilter, matches=this.wearer()===wearer;
    const entries=this.styleEntries(part,wearer);
    if(!collectionOnly(part)) {
      for(const row of this.filteredRows()) {
        if(row.slot===undefined) continue;
        const piece=pieceFor(row);
        if(piece) entries.push({name:this.rowName(row),look:changePart(this.player.look,piece.part,piece.id),worn:false,item:goods(row.key),row});
      }
    } else if(part==='clothes') {
      for(const row of this.filteredRows()) {
        if(row.slot!==undefined) entries.push({name:this.rowName(row),look:presetLook(row.key.slice(7)),worn:false,item:goods(row.key),row});
      }
    }
    const pages=Math.max(1,Math.ceil(entries.length/stylePageSize));
    this.pageIndex=Math.min(this.pageIndex,pages-1);
    const start=this.pageIndex*stylePageSize;
    const cards=entries.slice(start,start+stylePageSize).map(entry=>{
      const {row,name,suitId}=entry;
      const worn=matches && entry.worn, spare=row?.slot!==undefined;
      const label=(spare?'备用':worn?'已穿戴':'穿戴')+name;
      const binding=row?`<i class="ex-dot${row.bound?' bound':''}"></i>`:'';
      const mark=worn?`<span class="inv-clothing-mark">${ui('check')}</span>`:spare?'<small class="inv-clothing-spare">备用</small>':'';
      const click=()=>{
        if(spare) return this.openRow(row);
        if(!this.player.gender) { this.popup={kind:'gender'}; return this.render(); }
        if(worn) return this.showStyle(part);
        if(suitId) return this.perform({type:'suit',id:suitId,hidden:false});
        this.applyLook(entry.look);
      };
      return this.button(`<span class="inv-piece-art" title="${escapeText(name)} · 攻击、防御、敏捷、幸运各 +${fashionBonus}${part==='clothes'||part==='hat'?' · 基础护甲 +'+armorBase:''}">${this.styleArt(part,entry)}</span>`+binding+mark,
        click,'inv-outfit',label,!matches && !spare,worn,entry.item,row?.key);
    });
    const flip=(delta:number)=>{ this.pageIndex+=delta; this.render(); };
    return `<div class="inv-outfits" data-part="${part}">${cards.join('')}${'<i aria-hidden="true"></i>'.repeat(stylePageSize-cards.length)}
        ${entries.length?'':'<span class="inv-none">暂无此类时装</span>'}</div>
      <div class="inv-pages"><span>已收集 ${entries.length} 件</span>
        ${this.button('◀',()=>flip(-1),'inv-turn','上一页',!this.pageIndex)}
        <b>${this.pageIndex+1} / ${pages}</b>
        ${this.button('▶',()=>flip(1),'inv-turn','下一页',this.pageIndex+1===pages)}
        ${gender}</div>`;
  }

  private bagGrid(): string {
    const flip = (delta:number) => { this.pageIndex += delta; this.render(); };
    const style = this.bag === 'style';
    const filters = style ? this.fashionTabs() : '';
    const part = style ? this.filter : undefined;
    const gender = keys(starterSets).map(g => this.button(genderIcon(g), () => {
      this.genderFilter = g;
      this.switchBag('style');
    },'pack-gender ' + g, starterSets[g].label + '款', false, this.genderFilter === g)).join('');
    if (part && !this.selection) return filters+this.styleCollection(part,gender);
    const size=style ? stylePageSize : pageSize;
    const pages=style ? Math.max(1, Math.ceil(this.filteredRows().length/size)) : bagLimits[physicalBag(this.bag)] / size;
    this.pageIndex=Math.min(this.pageIndex,pages-1);
    const page = this.pageRows();
    const link = this.section==='train' ? '买药水' : this.bag === 'materials' ? '合成' : '商城';
    const usage = (this.bag === 'materials' ? '道具 ' : '已用 ') + this.categoryRows().length + ' / ' + bagLimits[physicalBag(this.bag)];
    const empty = this.pageIndex ? '本页为空' : style ? '暂无此类时装' : '暂无物品';
    return `${filters}<div class="inv-contents${style?' inv-style-selection':''}"${!page.length ? ` data-empty="${empty}" aria-label="${empty}"` : ''}>
      ${page.map(row => this.bagCell(row)).join('')}${'<i aria-hidden="true"></i>'.repeat(size-page.length)}</div>
      <div class="inv-pages"><span>${usage}</span>
        ${this.button('◀',() => flip(-1),'inv-turn','上一页', !this.pageIndex)}
        <b>${this.pageIndex+1} / ${pages}</b>
        ${this.button('▶',() => flip(1),'inv-turn','下一页',this.pageIndex+1 === pages)}
        ${style ? gender : this.selection ? '<span>已选 ' + this.selection.size + ' 格</span>' : this.action(link,() => {
          if (this.section==='train') this.trainingUI().open({page:'buy',count:1});
          else if (this.bag === 'materials') this.openCraft('pendant');
          else this.go('shop');
        },'cream')}</div>`;
  }

  private organize(): void {
    const bound = new Set(this.rows.filter(row => row.bound && goods(row.key)?.stack).map(row => row.key));
    const mixed = this.rows.filter(row => !row.bound && bound.has(row.key));
    if (!mixed.length) { void this.perform({type:'organize', bind:false}); return; }
    this.popup = {kind:'organize', mixed};
    this.render();
  }

  private organizeDialog(mixed: StockRow[]): string {
    return `<div class="inv-title">整理背包</div>
      <p>相同道具按绑定状态自动叠加。<br>是否将以下 ${mixed.length} 种道具的未绑定部分也转为已绑定？</p>
      <div class="ex-receipt">${mixed.map(row => {
        const bound = this.rows.find(r => r.key === row.key && r.bound)!;
        return `<div><b>${escapeText(this.rowName(row))}</b>
          ${binding(true)} × ${bound.count}　+　${binding(false)} × ${row.count}
          <strong>→ ${bound.count + row.count}</strong></div>`;
      }).join('')}</div>
      <p class="inv-short">绑定后无法赠送，此操作不可撤销。</p>
      <div class="inv-actions">
        ${this.action('仅整理，保留分组', () => this.perform({type:'organize', bind:false}), 'cream')}
        ${this.action('确认全部绑定', () => this.perform({type:'organize', bind:true}), 'red')}
      </div>`;
  }

  private confirmSale(rows: StockRow[], quantity?: number): void {
    const lines = rows.map(({key, bound, slot, count}) => ({key, bound, slot, count: quantity ?? count}));
    const batch = quantity === undefined;
    const total = lines.reduce((sum, line) => sum + goods(line.key)!.sell * line.count, 0);
    const revision = listings.revision;
    const receipt = rows.map((row, index) => `<div>
      <b>${escapeText(this.rowName(row))}</b>${binding(row.bound)}
      <span>× ${lines[index]!.count}</span><strong>+${goods(row.key)!.sell * lines[index]!.count}</strong>
    </div>`).join('');
    this.popup = {
      kind:'order', title:batch ? '确认批量出售' : '确认出售', allowed:true,
      description:`${batch ? '共 ' + rows.length + ' 格，' : ''}出售后无法找回。可获得 ${this.icon('gold')} <strong>${total.toLocaleString('en-US')}</strong> 金币`,
      lines:`<div class="ex-receipt" tabindex="0">${receipt}</div>${rows.length > 7 ? '<small>滑动清单可查看全部物品</small>' : ''}`,
      action:batch ? {type:'sellMany', revision, lines} : {type:'sell', revision, ...lines[0]!},
    };
    this.render();
  }

  private gearSale(key: string, second = false): string {
    const row = this.rows.find(r => r.key === key && r.slot === (second ? -1 : undefined));
    if (!row || !sellable(row)) return '';
    return this.action('出售', () => this.confirmSale([row], 1), 'cream');
  }

  private fragmentArt(key: Recipe['ingredient']): string {
    const icon = key === 'metal' ? img(mainArt('04',0)) : key === 'dust' ? packArt('crystal') :
      key === 'gem' ? packArt('pendant') : key === 'spirit' ? '' : img('pet/'+key);
    return `<span class="pack-frag">${packArt('shard')}${icon}</span>`;
  }

  private exchangeView(view: Extract<Popup, {kind:'exchange'}>): string {
    const { row } = view;
    const item = goods(row.key)!, id = row.key.split(':')[1]!;
    const max = row.count;
    const quantity = () => Math.max(1, Math.min(max, Math.floor(view.quantity) || 1));
    const set = (n:number) => { view.quantity = n; this.render(); };
    const tune = row.custom ?? item.weapon;
    let use = '', extra = '';
    if (item.kind === 'potion') {
      const cap = this.player.level >= limits.level;
      use = this.action(cap ? '已满级' : '使用药水', () => {
        if (quantity() > 9999) { this.notify('每次最多使用 9999 瓶，请减少数量'); this.render(); return; }
        void this.perform({type:'potion', id:+id, count:quantity(), bound:row.bound});
      }, 'teal', cap);
    } else if (item.kind==='cardPack') {
      const pack=cardPackIds.find(k=>k===id);
      const locked=this.player.level<cardUnlock;
      use=this.action(locked?'15 级开放':'去抽卡',()=>{
        if(!pack) return;
        this.cardsView.selectPack(pack);
        this.section='card';this.pageIndex=0;this.popup=null;this.render();
      },'teal',locked||!pack);
    } else if (item.kind==='smith') {
      use=this.action('前往铁匠铺',()=>this.navigate({forge:'material',id}),'teal');
    } else if (item.kind==='trainingPotion') {
      const locked=this.player.level<trainingUnlock;
      use=this.action(locked?'25 级开放':'前往修炼',()=>{
        this.bag='items';this.section='train';this.pageIndex=0;this.popup=null;this.render();
      },'teal',locked);
    } else if (item.kind==='vipCard') {
      const active=vipInfo(this.player,this.now()).active;
      use=this.action(active?'VIP 生效中':'使用体验卡',()=>this.useVipCard(item.key),'teal',active);
    } else if (item.kind==='renameCard') {
      use=this.action('修改昵称',()=>this.openRename(),'teal');
    } else if (item.kind==='genderCard') {
      use=this.action(this.player.gender?'使用变性卡':'请先选择性别',()=>{
        this.popup={kind:'gender-card',target:this.player.gender==='female'?'male':'female',bound:row.bound};
        this.render();
      },'teal',!this.player.gender);
    } else if (item.kind === 'orb') {
      const locked=this.player.level<orbUnlock;
      use=this.action(locked?'20 级开放':'提炼珠尘',()=>{
        const count=quantity();
        this.order('提炼珠尘','消耗 '+count+' 颗赤焰宝珠，获得 '+count*rubyEssence+' 点珠尘。',{type:'orb',refine:true,bound:row.bound,count},[]);
      },'teal',locked);
    } else if (item.kind === 'legacy') {
      const cap = this.player.level >= limits.level;
      if (!cap) {
        const preview = {...this.player, pack:{...this.player.pack}};
        editProfile(preview, {type:'drinkXp'});
        extra = `<br>使用 1 瓶后 · ${preview.level} 级 ${xpBar(preview.level, preview.xp)}`;
      }
      use = this.action(cap ? '已满级' : '使用 1 瓶', () => this.perform({type:'drinkXp', bound:row.bound}), 'teal', cap);
    } else if (item.kind === 'material') {
      use = this.action('铁匠铺', () => this.navigate({forge:id==='stones'?'advance':'enhance'}), 'teal');
    } else if (item.kind === 'fragment') {
      const recipe = recipes.find(r => r.ingredient === id);
      use = recipe ? this.action('前往合成', () => this.openCraft(recipe.id), 'teal') : this.action('前往培养', () => {
        this.section = 'core'; this.popup = null; this.render();
      }, 'teal');
    } else if (item.kind === 'egg') {
      use = this.action('孵化 1 枚', () => this.petView.hatch(this.player,row,this.order.bind(this)), 'teal');
    } else if (item.kind === 'petPill') {
      const target = this.player.pet || Object.keys(this.player.pets)[0];
      use = this.action(target ? '前往洗髓' : '请先孵化宠物', () => {
        this.petView.select(target!, 'growth'); this.go('pet');
      }, 'teal', !target);
    } else if (item.kind === 'shard') {
      const pet = this.player.pets[id];
      use = this.action(pet ? '前往升星' : '请先孵化宠物', () => {
        this.petView.select(id, 'star'); this.go('pet');
      }, 'teal', !pet);
    } else if (item.kind === 'weapon' || item.kind === 'offhand') {
      use = this.action('切换装备', () => this.wear({type:'selectCopy', slot:row.slot!}, escapeText(item.name), !row.bound), 'teal');
      if (row.invested) extra = '<br>本'+(row.level===limits.enhance?'阶已投进阶石':'级已投强化石')+' '+row.invested+' 颗';
    } else if (item.kind === 'piece' || item.kind === 'outfit') {
      const mismatch = item.gender !== undefined && item.gender !== this.player.gender;
      const piece = pieceFor(row);
      const reserve = row.slot !== undefined;
      use = this.action(!this.player.gender ? '请先选择性别' : mismatch ? '性别不符' : reserve ? '备用时装' : '穿戴', () => {
        const hair = piece && pairedHairFor(piece);
        const look=this.player.look;
        this.applyLook(hair ? withPairedHair(look,hair) : piece ? changePart(look,piece.part,piece.id) : wearClothes(look,presetLook(id)));
      }, 'teal', mismatch || reserve || !this.player.gender);
    }
    const sale = this.action('出售', () => this.confirmSale([row], quantity()), 'orange', !sellable(row));
    const value = item.kind === 'potion' ? doses[+id-1]! : 0;
    const controls = item.stack && !['vipCard','renameCard','genderCard','trainingPotion','cardPack','smith','egg','petPill'].includes(item.kind) ? `<div class="ex-qty">${this.button('−', () => set(quantity()-1), 'inv-sub','减少')}
      <input type="number" inputmode="numeric" aria-label="数量" min="1" max="${max}" value="${quantity()}">
      ${this.button('＋', () => set(quantity()+1), 'inv-sub','增加')}${this.button('全部', () => set(max), 'inv-sub')}
      ${value ? `<span>经验 +<b data-mult="${value}">${value*quantity()}</b></span>` : ''}</div>` : '';
    return `<div class="inv-title">物品详情</div>
      <div class="ex-focus">
        <div class="ex-item">
          <div class="ex-art"${qualityAttr(item)}>${this.rowArt(row)}</div>
          <div><strong>${escapeText(this.rowName(row))}</strong>
            <div>${binding(row.bound)} × ${row.count}</div>
            <div class="ex-meta">${escapeText(item.category)} ${bagKind(item.key) === 'items' ? '· '+item.quality : requirement(item.gender)}</div>
          </div>
        </div>
        <p>${escapeText(item.description)}${tune ? '<br>' + (row.custom ? '定制 · ' : '') + '基础伤害 ' + tune.damage + '　攻防敏幸 ' + tune.base.join(' / ') : ''}${extra}</p>
        ${controls}
        <div class="ex-total">${row.lock || (!item.sell ? '不可出售' : '出售可得 ' + this.icon('gold') + '<b data-mult="' + item.sell + '">' + item.sell*quantity() + '</b>')}</div>
        <div class="inv-actions">${use}${sale}</div>
      </div>`;
  }

  private packDetails(id: string): string {
    const p = this.player, b = p.pack;
    const detail = (title:string, art:string, note:string, actions:string) =>
      `<div class="inv-title">${title}</div><div class="pack-detail">${art}<p>${note}</p></div>
        <div class="inv-actions">${actions}</div>`;
    if (id === 'gift') return detail('冒险补给礼盒',packArt(id),
      '戒指 × 2、手镯 × 2、婚戒、军衔、飞饰各一件。另含武器碎片 × 10、项链碎片 × 6、强化石碎片 × 4、星辉碎片 × 5。',
      this.action('打开礼盒',() => this.perform({ type:'use',id }),'orange',!b.gift));
    if (id === 'bubbles') {
      const choices = keys(bubbles).map(key => {
        const equipped = b.bubble === key;
        return this.button(packArt(key) + bubbles[key] + (equipped ? ' · 卸下' : ''),
          () => this.perform({type:'bubble', id:equipped ? '' : key}), 'inv-sub', bubbles[key], false, equipped);
      });
      return `<div class="inv-title">发言泡泡</div><p>改变组队房间和战斗中的发言气泡。</p>
        <div class="inv-actions pack-bubbles">${choices.join('')}</div>`;
    }
    return this.ornamentDetail(id);
  }

  private cardUI() {
    return {
      button:this.button.bind(this),shop:()=>this.openShop('cardPack'),
      send:(action:ProfileAction)=>this.perform(action),
      open:(view?:CardDialog)=>{this.popup=view?{kind:'cards',view}:null;this.flash='';this.render();},
    };
  }

  private trainingUI() {
    return {
      button:this.button.bind(this),now:this.now(),
      send:(action:ProfileAction)=>this.perform(action),
      open:(view?:TrainingDialog)=>{this.popup=view?{kind:'training',view}:null;this.flash='';this.render();},
    };
  }

  private orbUI() {
    return {
      button:this.button.bind(this), visit:this.visit,
      send:(action:OrbAction)=>this.perform(action),
      open:(view?:OrbDialog)=>{this.popup=view?{kind:'orbs',view}:null;this.render();},
    };
  }

  private orbNotice(a:OrbAction) {
    const b=this.player.orbs!;
    if(a.op==='fuse') {
      this.popup={kind:'orbs',view:{page:'item',id:b.next-1}};
      return '进阶成功，成品已自动锁定';
    }
    if(a.op==='recycle') return '钻头已提炼，珠尘已入账';
    if(a.op==='level'||a.op==='lock') {
      this.popup={kind:'orbs',view:{page:a.op==='level'?'level':'item',id:a.id}};
      const o=b.items.find(it=>it.id===a.id)!;
      if(a.op==='lock') return o.locked?'已锁定，无法分解或作为材料':'已解锁';
      return o.xp?'已注入珠尘':'宝珠升至 '+o.level+' 级';
    }
    if(a.op==='drill') {
      if(b.progress) this.popup={kind:'orbs',view:{page:'drill'}};
      return b.progress?'开孔进度已保存':'100% · 第 '+b.open+' 孔已开启';
    }
    return {set:'镶嵌成功',remove:'已卸下宝珠',daily:`星辉礼 · 3 级宝珠 ×${orbRewards.daily.count}　钻头 +${orbRewards.daily.drills}　珠尘 +${orbRewards.daily.xp}`,salvage:'分解成功，珠尘已入账'}[a.op];
  }

  private studyPage(): string {
    const s = studies.find(t=>t.id===this.section)!;
    const b = this.player.pack, lv = b.studies[s.id], need = lv+1;
    const stat = statNames[s.attribute];
    const value=s.value*(s.attribute==='agility'?agilityScale:1);
    return `<div class="inv-title">${s.title}</div>
      <div class="pack-study">${packArt(s.art)}${stars(lv)}<strong>${s.name} Lv.${lv}</strong></div>
      <div class="inv-info">当前加成　${stat} +${lv*value}　${lv<5?'→　'+stat+' +'+need*value:'已满级'}<br>
        星辉碎片可从副本翻卡获得，圣核和刻印共用。</div>
      <div class="inv-actions">${this.action(lv<5?'提升 · 星辉碎片 '+b.fragments.spirit+' / '+need:'已满级',
        ()=>this.order('提升'+s.name,s.title+'　'+stat+' +'+value,{type:'study',id:s.id},
          [['星辉碎片',b.fragments.spirit,need]]),'orange',lv>=5||b.fragments.spirit<need)}</div>`;
  }

  private bagPage(): string {
    if(this.section==='card') return this.cardsView.pageHtml(this.player,this.cardUI());
    if(this.section==='jewel') return this.orbView.pageHtml(this.player,this.orbUI());
    const training=this.section==='train';
    const right = training ? '' : this.section ? this.studyPage() : this.details === 'medals' ? this.medals() :
      this.details === 'stats' ? this.attributes() +
        `<div class="inv-actions">${this.action('纪念章', () => { this.details = 'medals'; this.render(); }, 'teal')}</div>` : '';
    if (right) return this.hero() + '<div class="inv-panel">'+right+'</div>';
    const tabs = keys(categories).map(k=>this.button(
      `${packArt(categories[k].icon)}<span>${categories[k].label}</span>`,()=>this.switchBag(k),
      'pack-category' + (k==='items' && this.player.pack.gift ? ' pack-unopened' : ''),categories[k].label,false,this.bag===k)).join('');
    const ui=this.trainingUI();
    return `${training?this.trainingView.wheel(this.player,ui):this.hero()}<div class="pack-right"><div class="inv-panel">
      ${training?this.trainingView.supply(this.player,ui):''}${this.bagGrid()}</div>
      <div class="pack-categories">${tabs}</div></div>`;
  }

  private medals(): string {
    const { normal, hard } = this.player.records;
    const size = 8, pages = Math.ceil(dungeons.length / size), start = this.medalPage * size;
    const flip = (delta: number) => { this.medalPage += delta; this.render(); };
    return `<div class="inv-medals">${dungeons.slice(start, start + size).map(dungeon => {
      const medal = (title: string, earned: boolean) => `<span class="${earned ? '' : 'inv-missing'}">${ui('star')}${title}</span>`;
      return `<div><b>${dungeon.name}</b>${medal('银章', !!normal[dungeon.id])}${medal('金章', !!hard[dungeon.id])}</div>`;
    }).join('')}</div><div class="inv-info">普通首通点亮银章，困难首通点亮金章。
      <br>${hard['mushroom-crossing']?.ticket ? '<strong>★ 已获得夜班车票章</strong>' :
        '夜班车票章 · 困难铃桥矿谷通关时，保留至少 70 点车体耐久。'}</div>
      <div class="inv-pages">
        ${this.button('◀', () => flip(-1), 'inv-turn', '上一页', !start)}
        <b>${this.medalPage + 1} / ${pages}</b>
        ${this.button('▶', () => flip(1), 'inv-turn', '下一页', this.medalPage + 1 === pages)}
        ${this.action('角色属性', () => { this.details = 'stats'; this.render(); }, 'teal')}
      </div>`;
  }

  private gearCard(label:string, art:string, name:string, base:string, lines:Line[], note:string,key:string,bound?:boolean) {
    return `<article class="gear-paper"${qualityAttr(goods(key))}><header>${art}<div><small>${label} ${bound===undefined?'':binding(bound)}</small><b>${name}</b><small>${requirement()}</small></div></header>
      <div class="gear-main">${base}</div>
      <div class="gear-lines">${lines.map(([k,v])=>`<div>${traitNames[k]}<b>+${v}</b></div>`).join('')}</div>
      <footer>${note}</footer></article>`;
  }

  private weaponCard(id: string, label: string, spare: boolean): string {
    const item = weaponFor(id), owned = this.player.weapons[id];
    const instance = spare ? owned?.spare : owned;
    const alternate = spare ? !owned?.alternate : owned?.alternate;
    const level = instance?.level ?? 0, tier = instance?.tier ?? 0;
    const step = weaponForm({ level, tier });
    const tune=instance?.custom??this.player.tuning?.[id];
    const depth=normalizeCraterStars(this.player.tuning?.[id]?.craterStars);
    const current = weaponStats(id, level, tier,tune);
    const added = current.damage - weaponDamage(id, 0,0,tune);
    const lines = gearLines('weapon', id, level, alternate);
    const cost = enhancePlan(instance ?? {level}), rank = advancePlan(instance ?? {level,tier});
    const upgrade = cost.gold ? `升至 +${level + 1} 还需 ${cost.sand} 强化石 · ${cost.gold} 金币` :
      rank.remaining ? `${steps[4 + tier]} · 下次 ${rateText(rank.rate)} · ${rank.remaining} 颗内必成` : '强化与进阶已满';
    const stages = [[0, 0], [10, 0], [limits.enhance, 0], [limits.enhance, 1], [limits.enhance, 2], [limits.enhance, 3]] as const;
    const rows = stages.map(([lv, rank]) => {
      const values = weaponStats(id, lv, rank,tune);
      const title = rank ? steps[3 + rank] : lv ? '+' + lv : '基础';
      return `<tr${instance && level === lv && tier === rank ? ' aria-current="true"' : ''}>
        <th scope="row">${title}</th><td>${values.damage}</td>
        ${coreStats.map(k => `<td>${values[k]}</td>`).join('')}<td>${statTotal(values)}</td></tr>`;
    }).join('');
    return `<article class="gear-paper weapon-paper"${qualityAttr(item)}>
      <header>${img(mainArt(id, step))}
        <div><small>${label} ${instance?binding(!!instance.bound):''}${instance?.custom?' 定制':''} · ${alternate ? '异纹' : '原纹'}${tier ? ' · ' + steps[step] : ''}</small>
        <b>${item.name} +${level}<span class="weapon-crater">${craterShape(id)==='square'?'方形':'圆弧形'}坑 · 深度 ${depth} 星</span></b>
        <small>类型　${item.style}　·　角度 ${weaponAngle(id)}　${requirement()}</small></div>
      </header>
      <div class="weapon-rating"><span>伤害 <b>${current.damage}</b>${added ? ` <small>(+${added})</small>` : ''}</span>
        <span>四维合计 <b>${statTotal(current)}</b></span>
        <span>必杀　${ultimateName(item)}</span></div>
      ${statStrip(current)}
      <table class="weapon-growth" aria-label="${item.name}强化与进阶属性对比">
        <thead><tr><th>阶段</th><th>伤害</th>${coreStats.map(k => `<th>${statNames[k]}</th>`).join('')}<th>四维合计</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="gear-lines">${lines.map(([k,v]) => `<div>${traitNames[k]}<b>+${v}</b></div>`).join('')}</div>
      <footer>图鉴　${item.bonus} · ${owned?.active ? '已激活' : '未激活'} <span>${upgrade}</span></footer>
      ${item.dropOnly ? `<div class="weapon-source">副本限定　${dropSource(id)}　${dropRule(id)}</div>` : ''}
    </article>`;
  }

  private compare(card:string, preview:Profile, actions:string, select='', wornCard='') {
    const before=stats(this.player), after=stats(preview);
    const diff=([['战力','power'],['投射','shot'],['体力','maxStamina'],['延迟','delay']] as const).map(([label,k])=>{
      const x=before[k], y=after[k];
      const cls=x===y?'':(y>x)===(k!=='delay')?'higher':'lower';
      return `<span>${label} <b class="${cls}">${x===y?x:x+' → '+y}</b></span>`;
    }).join('');
    const boost=comboTotal(bestBoosts(after.maxStamina-comboCost({extra:2,fork:true,boost:0})));
    const toggle=wornCard?this.button(this.compareWorn?'收起对比':'对比当前装备',()=>{
      this.compareWorn=!this.compareWorn;
      this.render();
    },'gear-compare','',false,this.compareWorn):'';
    return `<div class="gear-pair">${this.compareWorn?wornCard:''}${card}</div>${select}
      <div class="gear-diff">${diff}</div>
      <div class="gear-note">${toggle}满体力可用　+2 · 三叉${boost?' · 增伤 '+boost+'%':''}</div>
      <div class="inv-actions">${actions}</div>`;
  }

  private ornamentDetail(id:string) {
    const p=this.player, b=p.pack, a=accessoryFor(b,id)!;
    const item=b.instances[id]!, worn=a.fits.find(k=>b.worn[k]===id);
    const slot=worn??this.replaceSlot??a.fits.find(k=>!b.worn[k])??a.fits[0]!;
    const card=(uid:string,label:string)=>{
      const piece=b.instances[uid]!, def=accessoryFor(b,uid)!;
      const bonus=(Object.keys(def.bonus) as (keyof Attributes)[]).map(k=>statNames[k]+' +'+def.bonus[k]!*(k==='agility'?agilityScale:1)).join('　');
      const second=uid!==def.id;
      return this.gearCard(label,packArt(def.id),def.name+' +'+piece.level,bonus,ornamentLines(piece),
        (second?'异纹':'原纹')+' · '+slots[slot]+'　'+(piece.level===5?'强化已满':'强化提升附加属性'),'accessory:'+def.id,!!piece.bound);
    };
    const select=!worn && a.fits.length>1 ? '<div class="gear-select">'+a.fits.map(k=>this.button(slots[k],
      ()=>{this.replaceSlot=k;this.render();},'inv-sub','比较'+slots[k],false,k===slot)).join('')+'</div>':'';
    const preview={...p,pack:{...b,worn:{...b.worn}}};
    if(worn) delete preview.pack.worn[slot];
    else preview.pack.worn[slot]=id;
    const old=b.worn[slot];
    const cards=card(id,worn?'已装备 · 卸下预览':'候选装备');
    const cost=item.level+1;
    const actions=this.action(worn?'卸下':(old?'替换':'穿戴')+slots[slot],
      ()=>this.wear({type:'wear',slot,id:worn?'':id},escapeText(a.name),!worn && !item.bound),'teal')+
      (item.level<5?this.action('强化 · '+cost+' 强化石',()=>this.order('强化饰品',a.name+' +'+item.level+' → +'+cost,
        {type:'temper',id},[['强化石',p.sand,cost]]),'orange',p.sand<cost):'');
    return this.compare(cards,preview,actions + this.gearSale('accessory:' + a.id, id !== a.id), select,!worn && old ? card(old,'当前装备'):'');
  }

  private gearDetail(slot: Gear, id: string): string {
    const p=this.player, current=p[slot];
    const card=(key:string,label:string,spare=false)=>{
      if (slot === 'weapon') return this.weaponCard(key, label, spare);
      const item=catalog[slot].find(i=>i.id===key)!;
      const state=p.offhands[key];
      const instance=spare?state?.spare:state;
      const alternate=spare?!state?.alternate:state?.alternate;
      const level=instance?.level??0;
      const picture=this.picture(slot,key);
      const detail='每场可用 '+offhandUses(level)+' 次<br>'+item.description.split(' · ')[0];
      return this.gearCard(label+' · '+names[slot]+(alternate?' · 异纹':' · 原纹'),img(picture),item.name+' +'+level,detail,gearLines(slot,key,level,alternate),
        '图鉴 '+item.bonus+' · '+(state?.active?'已激活':'未激活'),'offhand:'+key,instance?!!instance.bound:undefined);
    };
    const selected=slot==='weapon'?p.weapons[id]:p.offhands[id];
    const dropOnly = slot === 'weapon' && weaponFor(id).dropOnly;
    if (!selected && slot === 'weapon') {
      // Preview the unowned weapon at its base level without unlocking any collection bonus.
      const preview = { ...p, weapon:id, weapons:{ ...p.weapons, [id]:{ level:0, tier:0, active:false } } };
      return this.compare(card(id,'未获得 · 预览'), preview,
        this.action('返回', () => this.back(), 'cream') +
        this.action('形态预览', () => this.showGallery(id), 'teal') + this.buyButton(slot, id),'',card(current,'当前装备'));
    }
    if(this.compareSpare && selected?.spare) {
      const preview=JSON.parse(JSON.stringify(p)) as Profile;
      const action={type:'swapGear',kind:slot,id} as const;
      editProfile(preview,action);
      return this.compare(card(id,'候选装备',true),preview,
        this.action('装备并切换培养目标',()=>this.wear(action,escapeText(goods(slot + ':' + id)!.name),!selected.spare!.bound),'teal') +
        this.gearSale(slot + ':' + id, true),'',current?card(current,'当前装备'):'');
    }
    const cards=card(id,current!==id?'候选装备':slot==='weapon'?'已装备':'已装备 · 卸下预览');
    const actions=this.equipButton(slot,id)+this.activateButton(slot,id)+
      (slot==='weapon'?this.action('形态预览',()=>this.showGallery(id)):'')+
      this.action(slot === 'weapon' && selected?.level === limits.enhance ? '铁匠铺' : '强化',()=>this.openForge({forge:slot,id}),'red');
    const next=current===id && slot==='offhand'?'':id;
    const duplicate=selected?.spare?this.action('另一件',()=>this.gearPopup(slot,id,true),'teal'):dropOnly ? '' :
      this.action('合成异纹',()=>this.order('合成第二件','异纹拥有独立强化等级和附加属性，同款图鉴共用。',
        {type:'duplicate',kind:slot,id},[['武器碎片',p.pack.fragments.metal,10]]),'teal');
    return this.compare(cards,{...p,[slot]:next},actions + duplicate + this.gearSale(slot + ':' + id),
      '',current && current!==id ? card(current,'当前装备'):'');
  }

  private attributes(): string {
    const p=this.player, values=stats(p);
    const xp = this.rows.find(row => row.key === 'legacy' && row.bound) ?? this.rows.find(row => row.key === 'legacy');
    const fields={...statNames, ...traitNames, shot:'投射',maxStamina:'体力',delay:'延迟',uses:'副手次数',power:'战力'};
    return `<div class="inv-title">角色属性</div>
      <div class="pack-experience">${xpBar(p.level, p.xp)}
        ${xp ? this.button(packArt('xp') + '经验剂 × ' + xp.count,
          () => this.openRow(xp), 'inv-sub', '查看星露经验剂') : ''}</div>
      <div class="inv-stats">${keys(fields).map(key=>`<div><span>${fields[key]}</span><b>${values[key]??0}</b></div>`).join('')}</div>
      <div class="gear-guide">每 30 敏捷提升 1 体力，每次行动回满。<br>暴击、吸血、减伤等为评级，战力按三种模拟对手估算。</div>`;
  }

  private wearer(): Gender {
    const p = this.player;
    return p.gender ?? genderForPart('dress', p.look.dress) ?? genderForPart('top', p.look.top) ?? 'female';
  }

  private openCraft(id:string) {
    this.openForge({forge:'craft',id});
  }

  private openForge(target: ForgeTarget): void {
    if (!(this.current instanceof SmithView)) return this.navigate(target);
    this.popup = null;
    this.flash = '';
    this.selectForge(this.current, target);
    this.render();
  }

  private selectForge(smith: SmithView, target: ForgeTarget): void {
    switch (target.forge) {
      case 'craft':
        this.recipe = target.id;
        this.gear = 'craft';
        return smith.open('craft');
      case 'material': return smith.material(target.id);
      case 'armor': return smith.openArmor(target.part,target.tab);
      case 'weapon': case 'offhand':
        this.gear = target.forge;
        this.selected[target.forge] = target.id;
        return smith.open('enhance');
      default:
        this.gear = 'weapon';
        return smith.open(target.forge);
    }
  }

  private workshop(): string {
    const p = this.player;
    const r = recipes.find(entry=>entry.id===this.recipe)!;
    const icon = (entry:Recipe) => entry.kind==='weapon' ? img(mainArt(entry.output,0)) :
      packArt(entry.kind==='sand'?'crystal':entry.id);
    const count = ingredientCount(p,r.ingredient);
    const material = ingredientName(r.ingredient);
    const reason = craftBlock(p,r);
    const weapon = r.kind === 'weapon' ? weaponFor(r.output) : undefined;
    const title = weapon ? weaponName(weapon) : r.name;
    const target = r.kind==='sand' ? 'items' : 'gear';
    const confirm = () => this.order('确认合成',title+'　·　合成后收入'+categories[target].label+'栏',
      {type:'craft',id:r.id},[[material,count,r.cost]]);
    const cards = recipes.filter(entry => entry.kind !== 'egg').map(entry => {
      const status = craftBlock(p,entry);
      const output = entry.kind === 'weapon' ? weaponFor(entry.output) : undefined;
      if (output?.dropOnly) return '';
      return this.button(`${icon(entry)}<b>${entry.name}</b>
        <small class="${!status?'inv-green':''}">${status && status!=='碎片不足'?status:ingredientCount(p,entry.ingredient)+' / '+entry.cost}</small>`,
        () => this.openCraft(entry.id),'pack-recipe',entry.name,false,entry===r,output);
    }).join('');
    return `<div class="inv-lead inv-forge">
      <div class="inv-title">${title}</div>
      <div class="inv-comparison">
        <div class="inv-model">${this.fragmentArt(r.ingredient)}<strong>${material}</strong>${tag(count+' / '+r.cost)}</div>
        <b>➜</b><div class="inv-model"${qualityAttr(weapon)}>${icon(r)}<strong>${r.name}</strong>${tag(categories[target].label)}</div>
      </div>
      <div class="inv-info">碎片可从副本翻卡获得。<br>合成成功率 100%，不消耗金币。</div>
      <div class="inv-actions">${this.action('查看'+categories[target].label,()=>this.navigate({bag:target}),'teal')}
        ${this.action(reason||'立即合成',confirm,'orange',!!reason)}</div></div>
      <div class="inv-panel"><div class="pack-recipes">${cards}</div>
      <div class="inv-info">同名戒指和手镯可合成第二件异纹，拥有独立词条。</div></div>`;
  }

  private forgeWindow(smith: SmithView, wallet: string): string {
    return smith.window(this.player, {
      wallet, close: this.closeButton(), inert: !!this.popup,
      button:this.button.bind(this),order:this.order.bind(this),refresh:()=>this.render(),
      shop:group=>this.openShop(group),bag:()=>this.navigate({bag:'gear'}),wardrobe:part=>this.navigate({bag:'style',part:part==='hat'?'hat':'clothes'}),
      legacy:tab=>tab==='craft'?this.workshop():this.upgradePage(smith),
      kind:this.gear,selected:this.selected.weapon,chooseWeapon:id=>{this.selected.weapon=id;},select:k=>{this.gear=k;},
    });
  }

  private upgradePage(smith: SmithView): string {
    if (this.gear === 'craft') return this.workshop();
    const kind = this.gear;
    const id = this.selected[kind];
    const p = this.player;
    const main = kind === 'weapon';
    const item = catalog[kind].find(entry => entry.id === id)!;
    const weapon = main ? weaponFor(id) : undefined;
    const gear = main ? p.weapons[id] : p.offhands[id];
    const level = gear?.level ?? 0;
    const tier = main ? p.weapons[id]?.tier ?? 0 : 0;
    const growth = main && gear && level < limits.enhance
      ? smith.enhancement(p,id,{button:this.button.bind(this),refresh:()=>this.render()}) : undefined;
    const cost = growth?.plan ?? enhanceCost(level, kind);
    const canAdvance = main && level === limits.enhance && tier < limits.tier;
    const rank = canAdvance ? advancePlan(p.weapons[id]!) : undefined;
    const capped = !cost.gold && !canAdvance;
    const upgrade = () => {
      if (canAdvance) return this.openForge({forge:'advance'});
      if (growth) return this.order('确认强化', itemName(kind, item)+(gear?.alternate?' · 异纹':'')+' +'+level+'<br>'+growth.confirm,
        {type:'enhance',kind,id,count:cost.sand}, [['强化石',p.sand,cost.sand],['金币',p.gold,cost.gold]]);
      void this.perform({ type: 'enhance', kind, id });
    };
    const comparison = (after: boolean) => {
      const lv = after && cost.gold ? level + 1 : level;
      const rank = after && canAdvance ? tier + 1 : tier;
      const step = main ? weaponForm({ level: lv, tier: rank }) : 0;
      const picture = main ? mainArt(id, step) : this.picture(kind, id);
      const values = main ? weaponStats(id,lv,rank,gear?.custom??p.tuning?.[id]) : undefined;
      const stat = values ? '伤害 ' + values.damage : '每场可用 ' + offhandUses(lv) + ' 次';
      return `<div class="inv-model"${qualityAttr(goods(kind+':'+id)??item)}>${img(picture, 'inv-model-img')}
        ${tag(step > 3 ? `+12　${steps[step]}` : '+' + lv)}<strong>${stat}</strong>
        ${values ? statStrip(values) + `<small>四维合计　${statTotal(values)}</small>` : ''}</div>`;
    };
    const reason = rank ? `进阶保留 +12　下次 ${rateText(rank.rate)} · ${rank.remaining} 颗内必成` :
      main ? '换形 +5 / 9 / 12　光圈 +5 / 8 / 12 / 进阶三' : '强化至 +5、+10 各增加 1 次使用机会';
    const info = !gear ? (weapon?.dropOnly ? `<div class="inv-drop">副本限定　${dropSource(id)}<br>${dropRule(id)}</div>` : '未持有，可在下方购买')
      : capped ? (main ? '进阶三 · 已满阶' : '已满级') :
      canAdvance ? this.cost('stones', advanceCost(tier)) : this.cost('sand', cost.sand) + this.cost('gold', cost.gold);
    const shortage = p.sand < cost.sand || p.gold < cost.gold;
    const missing = [cost.sand > p.sand ? `强化石还差 ${cost.sand - p.sand} 颗` : '',
        cost.gold > p.gold ? `金币还差 ${cost.gold - p.gold} 枚` : ''].filter(Boolean).join('，');
    return `<div class="inv-lead inv-forge">
      <div class="inv-title">${itemName(kind, item)}${gear?.alternate?' · 异纹':''}</div>
      <div class="inv-comparison">${comparison(false)}${!capped ? '<b>➜</b>' + comparison(true) : ''}</div>
      ${growth?.controls??''}
      ${growth && !shortage ? '' : `<div class="inv-rule">${gear && shortage ? missing : reason}</div>`}
      <div class="inv-info inv-need">${info}</div>
      <div class="inv-actions">
        ${main ? this.action('形态预览', () => this.showGallery(id), 'teal') : ''}
        ${main ? this.action('属性对比', () => this.gearPopup('weapon', id), 'cream') : ''}
        ${!gear ? this.buyButton(kind, id) : capped ? '' :
          this.action(shortage ? '材料不足' : canAdvance ? '前往进阶' : '强化', upgrade, 'orange', shortage)}
      </div>
      </div>
      <div class="inv-panel">
        ${this.cards(kind)}
        <div class="inv-info"><strong>装备图鉴　${item.bonus}</strong><br>${weapon ?
          `${weapon.style}　角度 ${weaponAngle(id)}　必杀 ${ultimateName(weapon)}` : item.description}</div>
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
    const weapon = weaponFor(id);
    const active = this.step(id) === step && this.owned('weapon', id);
    const fx = mainArt((this.player.weapons[id]?.custom??this.player.tuning?.[id])?.effect??id, step, true);
    return `<div class="inv-title">${weaponName(weapon)} · ${formName(id, step)}　${active ? '当前' : '预览'}</div>
      <div class="inv-showcase${id==='08'?' inv-bamboo':''}"${qualityAttr(weapon)}>
        ${img(mainArt(id, step), 'inv-demo')}${img(fx, 'inv-hit')}${step === 5 ? img(fx, 'inv-hit inv-echo') : ''}
      </div>
      <div class="inv-thumbs">${steps.map((label, i) =>
        this.button(img(mainArt(id, i)) + label, () => { this.popup = { kind: 'gallery', id, step: i }; this.render(); },
          'inv-thumb', label, false, step === i, weapon)).join('')}</div>
      <div class="inv-row"><span>进阶一、二共用造型，二阶追加光环余波。</span>
      ${this.action('重播特效', () => this.render(), 'teal')}</div>`;
  }

  private petPage(): string {
    return this.petView.page(this.player,{
      button:this.button.bind(this),order:this.order.bind(this),perform:action=>void this.perform(action),
      refresh:()=>this.render(),
    });
  }

  private useVipCard(key:string) {
    const card=vipCardFor(key);
    if(!card || vipInfo(this.player,this.now()).active) return;
    this.vipPreview=undefined;
    this.order('体验 VIP '+card.level,
      `立即享受 VIP ${card.level} 特权 ${card.days} 天。体验期间保留原成长值，暂停成长。优先消耗绑定卡。`,
      {type:'vipActivate',key},[['VIP '+card.level+' 体验卡',owned(this.player,key),1]]);
  }

  private async vipAction(key:string) {
    if(key==='close') return this.back();
    this.vipMessage='';
    if(/^([1-9]|1[0-4])$/.test(key)) {
      this.vipPreview=Number(key);
      return this.render();
    }
    this.vipPreview=undefined;
    if(key==='claim') return this.perform({type:'vipClaim'});
    if(key==='card') {
      const card=this.root.querySelector<HTMLSelectElement>('[data-vip-card]');
      if(card) this.useVipCard(card.value);
      return;
    }
    if(key!=='redeem' || !this.activateCode) return;
    const code=this.vipDraft.trim();
    if(!code) {
      this.vipMessage='请先输入 VIP 激活码';
      this.render();
      this.root.querySelector<HTMLInputElement>('[data-vip-code]')?.focus();
      return;
    }
    this.pending=true;
    this.render();
    try {
      this.vipMessage=await this.activateCode(code);
      this.vipDraft='';
    } catch(error) {
      this.vipMessage=error instanceof Error?error.message:'激活失败，请重试';
    } finally {
      this.pending=false;
      if(!this.disposed) this.render();
    }
  }

  private openRename() {
    this.flash='';
    this.popup={kind:'rename',draft:''};
    this.render();
  }

  private renameDialog(view:Extract<Popup,{kind:'rename'}>) {
    const card=goods('renameCard')!, count=this.player.trade.renameCards??0;
    const price=quote(this.player,card);
    const purchase=count?undefined:{revision:listings.revision,price};
    const unavailable=!count && (!card.listed || !card.shop || card.currency!=='diamonds');
    const shortage=!count && this.player.diamonds<price;
    const original=card.originalPrice?`<del>${card.originalPrice}</del>`:'';
    const cost=count?`已有 ${count} 张 · 消耗 1 张${this.player.trade.bound.renameCard?'绑定卡':''}`:
      unavailable?'改名卡暂未上架':`快捷购买 ${img('market/diamonds')} ${price}${original} · 持有 ${this.player.diamonds}`;
    const next=()=>{
      try {
        const name=nicknameOf(view.draft);
        if(name.toLowerCase()===this.player.name.toLowerCase()) throw Error('请输入不同的新昵称');
        this.popup={kind:'rename',draft:name,confirm:name};
      } catch(error) { view.error=(error as Error).message; }
      this.render();
    };
    const confirm=view.confirm;
    const submit=()=>confirm?this.perform({type:'rename',nickname:confirm,purchase}):next();
    return `<div class="inv-title">${confirm?'确认新昵称':'修改昵称'}</div>
      <div class="rename-offer">${img(card.art)}<div><b>${escapeText(card.name)}</b><span>${cost}</span></div></div>
      <label class="rename-line">当前昵称<b>${this.nickname()}</b></label>
      <label class="rename-line">新昵称${confirm?`<strong>${escapeText(confirm)}</strong>`:
        `<input name="new-nickname" placeholder="1–12 个字" autocomplete="off" spellcheck="false" maxlength="12" value="${escapeText(view.draft)}">`}</label>
      <p class="rename-hint" role="status">${escapeText(view.error || (unavailable?'请稍后再试':shortage?'钻石不足，请先补充钻石':
        confirm?'仅更改角色昵称，登录账号保持不变。':'支持汉字、字母、数字、下划线和短横线。'))}</p>
      <div class="inv-actions">
        ${this.action(confirm?'返回修改':'取消',()=>{if(!confirm) return this.back();delete view.confirm;this.render();},'cream')}
        ${this.action(confirm?(count?'使用并改名':price+' 钻石购买并改名'):'下一步',submit,'orange',unavailable||shortage)}
      </div>`;
  }

  private modal(view: Popup): string {
    let body: string;
    if (view.kind === 'gender') {
      const cards = keys(starterSets).map(gender => {
        const { label, name } = starterSets[gender];
        return this.button(`${avatarHtml(starterLook(gender))}<strong>${genderIcon(gender)} ${name}</strong>`,
          () => this.order('确认选择 ' + genderIcon(gender), '以后可使用变性卡更改性别。搭配中性别不符的部件将换为新手款，已拥有的物品会保留。',
            { type:'chooseGender', gender }, []), 'inv-newcomer', label + '角色');
      });
      body = `<div class="inv-title">选择角色性别</div>
        <p>选择后可在背包搭配对应性别的时装。</p>
        <div class="inv-actions">${cards.join('')}</div>`;
    }
    else if(view.kind==='cards') body=this.cardsView.dialog(this.player,view.view,this.cardUI());
    else if(view.kind==='training') body=this.trainingView.dialog(this.player,view.view,this.trainingUI());
    else if(view.kind==='orbs') body=this.orbView.dialog(this.player,view.view,this.orbUI());
    else if(view.kind==='rename') body=this.renameDialog(view);
    else if(view.kind==='gender-card') {
      const {target,bound}=view;
      const current=this.player.gender!;
      const next=visibleLook({gender:target,suit:this.player.suit,look:compatibleLook(this.player.look,target)});
      body=`<div class="inv-title">确认使用变性卡</div>
        <div class="shift-preview">
          <div>${avatarHtml(visibleLook(this.player))}<b>${genderIcon(current)} 当前角色</b></div>
          <div>${img('market/gender-card')}<small>史诗 × 1</small><i>➜</i></div>
          <div>${avatarHtml(next)}<b>${genderIcon(target)} 更换后</b></div>
        </div>
        <p>将消耗 1 张变性卡，角色变为<strong>${starterSets[target].label}性</strong>。<br>
        已购时装全部保留，三套搭配中不适用的部件将自动换下。</p>
        <div class="shift-warning">确认后所有设备将下线，需重新输入密码登录。</div>
        <div class="inv-actions">${this.action('取消',()=>this.back(),'cream')}
        ${this.action('确认更换并下线',()=>this.perform({type:'changeGender',target,bound}),'orange')}</div>`;
    }
    else if(view.kind==='exchange') body=this.exchangeView(view);
    else if(view.kind==='organize') body=this.organizeDialog(view.mixed);
    else if (view.kind === 'pack') body = this.packDetails(view.id);
    else if (view.kind === 'gallery') body = this.gallery(view.id, view.step);
    else if (view.kind === 'gear') body = this.gearDetail(view.slot, view.id);
    else if (view.kind === 'style') body = this.styleInfo(view.part);
    else if (view.kind === 'plans') body = this.plans();
    else if (view.kind === 'order') {
      const sale = view.action.type === 'sell' || view.action.type === 'sellMany';
      body = `<div class="inv-title">${view.title}</div><p>${view.description}</p>${view.lines}
        <div class="inv-actions">${this.action('取消', () => this.back(), 'cream')}
        ${this.action(view.allowed ? sale ? '确认出售' : '确认' : '余额不足', () => this.perform(view.action), sale ? 'red' : 'orange', !view.allowed)}</div>`;
    } else {
      const { name, description } = currencies[view.key];
      const material = view.key==='sand' || view.key==='stones';
      const action = material && !(this.current instanceof SmithView)
        ? this.action('铁匠铺', () => this.navigate({forge:view.key==='stones'?'advance':'enhance'}))
        : this.action(material ? '返回工位' : '知道了', () => this.back());
      body = `<div class="inv-title">${this.icon(view.key)} ${name} × ${this.player[view.key]}</div>
        <p>${description}</p><div class="inv-actions">${action}</div>`;
    }
    const weaponWindow = view.kind === 'gear' && view.slot === 'weapon' ? ' weapon-window' : '';
    return `<div class="inv-overlay"><div role="dialog" aria-modal="true" class="inv-dialog inv-${view.kind}${body.includes('gear-pair')?' gear-window':''}${weaponWindow}">
      ${this.closeButton()}${body}</div></div>`;
  }
}
