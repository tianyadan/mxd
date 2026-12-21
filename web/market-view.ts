import { type CatalogData, type Goods, type LineItem, owned, quote, originalQuote, qualities } from '../assets/scripts/online/market';
import { daisyId, sorbetId, starShelf, summerShelf, fashion as fashionSets } from '../assets/scripts/online/fashion';
import { weapons } from '../assets/scripts/online/progression-data';
import { type Profile } from '../assets/scripts/online/progression';
import {
  type Gender, type LookPart, type Look, wearClothes, changePart, pieces, sameLook, defaultLook, genderForPart, isGender, isOutfitOnlyPart, pairedHairIds, pairedHairPartKeys,
  presetLook, wardrobeCategories, type WardrobePart,
} from '../assets/scripts/online/look';
import { avatarHtml } from './avatar';
import { suits, suitLook } from '../assets/scripts/online/suits';
import { stageCostume } from './star-stage';
import { armorBase, fashionBonus } from '../assets/scripts/online/smith';
import { hairIcon, pieceIcon } from './avatar-art';
import { canopy, decorations, knot } from './market-festival';

const wallets = { gold: '金币', pollen: '点券', diamonds: '钻石' } as const;
const money = Object.keys(wallets) as (keyof typeof wallets)[];
const departmentArt = new Map([
  ['服饰', 'dock/outfit'], ['道具', 'market/gift'], ['装备', 'pack/rank'], ['宠物蛋', 'market/egg01'],
]);
const clothing = Object.values(wardrobeCategories);
const isHair = (g: Goods) => g.kind==='hair';
const hairId = (g: Goods) => g.key.slice(5);

export function marketHairOffer(p: Profile, items: readonly Goods[], id: string) {
  if (!pairedHairIds.includes(id)) return undefined;
  const set = fashionSets.find(style=>style.id===id)!;
  const look = presetLook(id);
  const lines = pairedHairPartKeys(look).filter(key=>!p.wardrobe.includes(key))
    .map(key=>({key:'piece:'+key,count:1}));
  const costs = {gold:0,pollen:0,diamonds:0}, originalCosts = {...costs};
  for (const {key} of lines) {
    const item = items.find(g=>g.key===key);
    if (!item?.retired || !item.hairBundle || item.price<=0) return undefined;
    costs[item.currency] += item.price;
    originalCosts[item.currency] += item.originalPrice??item.price;
  }
  const product: Goods = {
    key:'hair:'+id, kind:'hair', name:set.name+'发型', art:'',
    description:'按原版发色试穿。只需购买尚未拥有的发片。',
    quality:set.quality, gender:set.gender, category:'服饰', currency:'pollen', price:0,
    listed:true, shop:true, sell:0, stack:false,
  };
  return {product,look,lines,costs,originalCosts,allowed:set.gender===p.gender};
}
type HairOffer = NonNullable<ReturnType<typeof marketHairOffer>>;
const groups = new Map([['outfit',wardrobeCategories.clothes],['egg','宠物蛋'],['weapon','武器'],['offhand','副手'],
  ['material','材料'],['fragment','碎片'],['shard','宠物碎片'],['petPill','洗髓丹'],['accessory','饰品'],['vipCard','功能卡'],['renameCard','功能卡'],['genderCard','功能卡'],
  ['potion','经验药水'],['trainingPotion','修炼药水'],['cardPack','卡盒'],['smith','铁匠铺'],['orb','宝珠']]);
const escapeHTML = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const img = (path: string, alt = '') =>
  `<img alt="${escapeHTML(alt)}" src="/game-art/${escapeHTML(path)}.webp" draggable="false">`;
const number = (n: number) => n.toLocaleString('zh-CN');
function amountLabel(currency: Goods['currency'], total: number, original: number) {
  const reduced = total < original;
  const old = reduced ? `<del aria-label="原价 ${number(original)}">${number(original)}</del>` : '';
  return `<span class="mk-price" data-large="${total>=10000}" data-stacked="${reduced && original>=1000}"
    data-long="${original>=10000000}">${img('market/'+currency,wallets[currency])}${number(total)}${old}</span>`;
}
function price(p: Profile, g: Goods, count = 1) {
  return amountLabel(g.currency,quote(p,g)*count,originalQuote(p,g)*count);
}

const marketWearer = (p: Profile): Gender =>
  p.gender ?? genderForPart('dress',p.look.dress) ?? genderForPart('top',p.look.top) ?? 'female';
const genderIcon = (gender: Gender) =>
  `<span class="mk-gender ${gender}" role="img" aria-label="${gender==='male'?'男':'女'}">${gender==='male'?'♂':'♀'}</span>`;

// Pair the two clothing collections across the two shelves.
function shelfOrder(items: Goods[]) {
  const sets = items.filter(g=>g.kind==='outfit');
  const featured = [...starShelf,...summerShelf,sorbetId,daisyId].flatMap(id=>sets.filter(g=>g.key==='outfit:'+id));
  const male = sets.filter(g=>g.gender==='male' && !featured.includes(g));
  const female = sets.filter(g=>g.gender==='female' && !featured.includes(g));
  const pairs: Goods[] = [...featured];
  for (let i=0; i<Math.max(male.length,female.length); i++) {
    if (male[i]) pairs.push(male[i]!);
    if (female[i]) pairs.push(female[i]!);
  }
  return [...pairs,...sets.filter(g=>!g.gender),...items.filter(g=>g.kind!=='outfit')];
}
function group(key: string, fallback = '') {
  const [type, part] = key.split(':');
  if (type==='hair') return wardrobeCategories.hair;
  if (type==='piece') {
    const slot=part as LookPart;
    return isOutfitOnlyPart(slot) ? '' : wardrobeCategories[slot];
  }
  return groups.get(type!) || fallback;
}
const fashion = (key: string) => key.startsWith('piece:') || key.startsWith('outfit:') || key.startsWith('hair:');
const has = (p: Profile, g: Goods) => !g.stack && !g.key.startsWith('weapon:') && owned(p,g.key) > 0;
const countOf = (raw: string) => Math.max(1, Math.min(9999, Math.trunc(Number(raw)) || 1));

function pageSlice<T>(rows: T[], requested: number, size: number) {
  const total = rows.length;
  const pages = Math.max(1,Math.ceil(total/size));
  const page = Math.max(1,Math.min(requested,pages));
  return {items:rows.slice((page-1)*size,page*size),total,page,pages};
}

interface MarketFilter {
  category: string;
  query?: string;
  grade?: string;
  gender?: Gender;
  wearer?: Gender;
  filter?: string;
}

// Filter the shared catalog first. Only the visible slice reaches card() and creates image URLs.
export function marketPage(all: Goods[], criteria: MarketFilter, requested = 1) {
  const {category,query,grade} = criteria;
  const results = all.filter(g=>query ? g.name.toLowerCase().includes(query) : g.category===category);
  const section = (g: Goods)=>query ? g.category : group(g.key,g.kind);
  const sections = new Set(results.map(section).filter(Boolean));
  const choices = !query && category==='服饰' ? clothing : [...sections];
  const clothingItem = (g: Goods) => g.category==='服饰' || fashion(g.key);
  const hasGender = (!query && category==='服饰') || results.some(g=>clothingItem(g) && !!g.gender);
  const gender = hasGender ? criteria.gender ?? criteria.wearer : undefined;
  const filter = criteria.filter && choices.includes(criteria.filter) ? criteria.filter : '';
  const matches = results.filter(g=>(!grade || g.quality===grade) &&
    (!gender || !clothingItem(g) || !g.gender || g.gender===gender) && (!filter || section(g)===filter));
  const clothingGrid = !query && category==='服饰' && !!filter;
  return {...pageSlice(matches,requested,clothingGrid ? 20 : 6),choices,hasGender,gender,filter,clothingGrid};
}

const glyphs = {
  prev: '<path d="M15 5 8 12l7 7"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  search: '<circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/>',
  cart: '<path d="M1 3h3l3.2 12.3q.2 1.2 1.5 1.2H19M6 6h16l-2.4 7H7M11 6l.6 7M17 6l-.6 7"/><circle cx="9" cy="20.5" r="1"/><circle cx="18" cy="20.5" r="1"/>',
  hanger: '<path d="M9 6a3 3 0 1 1 3 3v2l-9.5 6a1.6 1.6 0 0 0 1 3h17a1.6 1.6 0 0 0 1-3L12 11"/>',
  undo: '<path d="M3 4v6h6M3.6 9a9 9 0 1 1 1.5 9"/>',
  eye: '<path d="M1 12Q12 -3 23 12 12 27 1 12Z"/><circle cx="12" cy="12" r="3"/>',
  hide: '<path d="M2 3l20 18M7 7a24 24 0 0 0-6 5q6 9 15 6m-5-13q6-1 12 7l-3 4"/>',
  bin: '<path d="M4 6h16M9 6V3h6v3m-9 0 1 15h10l1-15m-8 4v7m4-7v7"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 7v.5M12 11v6"/>',
};
const icon = (name: keyof typeof glyphs) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[name]}</svg>`;
const jewel = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1 22 9 18 19 12 23 3 17 2 8Z"
  stroke="var(--ink)" stroke-width="1.5" fill="var(--gem)"/><path d="m2 8 10-7 10 8-6 1-4-5-5 6Z" fill="#fffc"/>
  <path d="m3 17 4-6 4 6 5-7 6-1-4 10-6 4Z" fill="var(--ink)" opacity=".55"/></svg>`;

// Curved gilt mirror and an oval, bevelled wooden display stand.
const stage = `<svg class="mk-mirror" viewBox="0 0 404 458" aria-hidden="true">
  <defs>
    <radialGradient id="mk-glass" cy=".68" r=".73"><stop stop-color="#fffde9"/><stop offset=".48" stop-color="#fff8cf"/>
      <stop offset=".75" stop-color="#b1e8db"/><stop offset="1" stop-color="#6cc8c8"/></radialGradient>
    <linearGradient id="mk-brass" x2="0" y2="1"><stop stop-color="#ffdc73"/><stop offset=".28" stop-color="#fff3a5"/>
      <stop offset=".63" stop-color="#e59239"/><stop offset=".8" stop-color="#ffc85c"/><stop offset="1" stop-color="#fff8b3"/></linearGradient>
    <linearGradient id="mk-podium"><stop stop-color="#a0492d"/><stop offset=".14" stop-color="#ef923b"/>
      <stop offset=".26" stop-color="#b95532"/><stop offset=".57" stop-color="#ffb551"/><stop offset="1" stop-color="#993727"/></linearGradient>
    <path id="mk-frame" d="M44 413V184C44 -26 360 -26 360 184V413Z"/>
    <clipPath id="mk-glass-clip"><use href="#mk-frame"/></clipPath>
    <g id="mk-star"><path d="M0 -16Q2 -2 11 0Q1 1 0 16Q-2 2 -11 0Q-1 -1 0 -16Z" fill="#fffdf0"/></g>
  </defs>
  <use href="#mk-frame" fill="url(#mk-glass)" stroke="#864126" stroke-width="24"/>
  <use href="#mk-frame" fill="none" stroke="url(#mk-brass)" stroke-width="18"/>
  <g clip-path="url(#mk-glass-clip)" fill="#fff">
    <path d="M292 0h35L0 310V275ZM350 0h88L0 421v-87Z" opacity=".2"/>
    <path d="M430 152v52L160 458H103Z" opacity=".16"/>
    <use href="#mk-frame" fill="none" stroke="#7e553e" stroke-width="6"/>
    <use href="#mk-frame" transform="translate(12 12) scale(.94)" fill="none" stroke="#ffffd6" stroke-width="2"/>
    ${[[121,99,1],[302,140,.7],[89,209,.62],[283,264,.6],[102,304,1.25],[315,336,1.1],[116,329,.5],[284,116,.37],[312,235,.43]].map(([x,y,s])=>
      `<use href="#mk-star" transform="translate(${x} ${y}) scale(${s})"/>`).join('')}
  </g>
  <ellipse cx="202" cy="429" rx="149" ry="27" fill="#6f2c0c" opacity=".29"/>
  <path d="M69 400V418a133 32 0 0 0 266 0v-18Z" stroke="#85380f" stroke-width="4" fill="url(#mk-podium)"/>
  <path d="M69 412a133 32 0 0 0 266 0" fill="none" stroke="#ffcf52" stroke-width="4"/>
  <ellipse cx="202" cy="400" rx="135" ry="32" fill="url(#mk-brass)" stroke="#9f4f24" stroke-width="3"/>
  <ellipse cx="202" cy="398" rx="120" ry="24" fill="#f99767" stroke="#b34225" stroke-width="3"/>
  <ellipse cx="202" cy="398" rx="110" ry="19" fill="#ec6d59" stroke="#ffe69a" stroke-dasharray="5 4" stroke-width="2"/>
  <ellipse cx="202" cy="397" rx="64" ry="9" fill="#93271f" opacity=".38"/>
</svg>`;

export class MarketView {
  private readonly root = document.createElement('section');
  private readonly opener = document.activeElement;
  private player!: Profile;
  private revision = -1;
  private products = new Map<string, Goods>();
  private catalogItems: Goods[] = [];
  private hairOffers = new Map<string,HairOffer>();
  private hairState = '';
  private ownedCount(g: Goods) {
    const hair = this.hairOffers.get(g.key);
    return hair ? Number(!hair.lines.length) : owned(this.player,g.key);
  }

  private productPrice(g: Goods, count = 1) {
    const hair = this.hairOffers.get(g.key);
    if (!hair) return price(this.player,g,count);
    if (!hair.lines.length) return '';
    return `<span class="mk-hair-price">${money.filter(k=>hair.costs[k]>0).map(k=>
      amountLabel(k,hair.costs[k],hair.originalCosts[k])).join('')}</span>`;
  }
  private inventory = '';
  private wallet = '';
  private draft!: Look;
  private model?: { gender: Gender; look: Look };
  private page = 1;
  private cartPage = 1;
  private category = '';
  private filter = '';
  private grade = '';
  private query = '';
  private browseGender?: Gender;
  private selected = '';
  private amounts = new Map<string, number>();
  private cart = new Map<string, number>();
  private dialog = '';
  private pending = false;
  private disposed = false;
  private restoreFocus?: HTMLElement;
  private find<T extends HTMLElement = HTMLElement>(selector: string) { return this.root.querySelector<T>(selector)!; }

  constructor(host: HTMLElement, private buy: (lines: LineItem[], revision: number, hairStyle?: string) => Promise<void>,
    private close: () => void, private toast: (message: string) => void, initialGroup?:'cardPack'|'smith'|'material') {
    if(initialGroup) {
      this.category='道具';
      this.filter=groups.get(initialGroup)??'';
    }
    this.root.className = 'market';
    this.root.tabIndex = -1;
    this.root.setAttribute('role','dialog');
    this.root.setAttribute('aria-modal','true');
    this.root.setAttribute('aria-label','商城');
    this.root.innerHTML = `<div class="mk-shop">
      ${canopy}
      <header>
        <button class="mk-back" data-act="back" aria-label="返回">${img('ui/back')}</button>
        <h1 data-title="新春商城">新春商城</h1>
        <label class="mk-search">${icon('search')}<input type="search" aria-label="搜索商品" placeholder="搜索商品名称"
          maxlength="40" autocomplete="off" enterkeyhint="search"></label>
        <div class="mk-wallet"></div>
        <button data-act="cart" class="mk-cart mk-orange">${icon('cart')}购物车<b hidden></b></button>
      </header>
      <div class="mk-discount" hidden></div>
      <div class="mk-board">
        <aside><nav aria-label="商品分类"></nav>${knot}${img('market/shopkeeper')}</aside>
        <section class="mk-showcase" aria-label="试衣间和商品预览">${stage}${decorations}<div class="mk-stage"></div></section>
        <section class="mk-goods">
          <div class="mk-quality" role="group" aria-label="品质筛选">
            ${['',...qualities].map(q=>`<button data-act="quality" data-val="${q}" data-grade="${q}">${q ? jewel+q : '全部品质'}</button>`).join('')}
          </div>
          <div class="mk-filters"></div>
          <div class="mk-list" aria-label="商品列表"></div>
          <div class="mk-pager" role="group" aria-label="商品分页"></div>
        </section>
      </div>
    </div><div class="mk-overlay" hidden></div>`;
    host.append(this.root);
    this.root.addEventListener('click',this.onClick);
    this.root.addEventListener('input',this.onInput);
    this.root.addEventListener('focusout',this.onBlur);
    document.addEventListener('keydown',this.onKey,true);
    this.root.focus({ preventScroll:true });
  }

  destroy() {
    this.disposed = true;
    document.removeEventListener('keydown',this.onKey,true);
    this.root.remove();
    if (this.opener instanceof HTMLElement && this.opener.isConnected) this.opener.focus({preventScroll:true});
  }

  update(p: Profile, catalog: CatalogData) {
    if (this.disposed) return;
    const first = !this.player;
    const changed = first || this.revision !== catalog.revision;
    const reset = first || this.player.gender!==p.gender || !sameLook(this.player.look,p.look);
    const wallet = money.map(k=>p[k]).join(',');
    const balance = this.wallet!==wallet;
    if (!first && marketWearer(this.player)!==marketWearer(p)) this.browseGender = undefined;
    this.player = p;
    if (balance) {
      this.wallet = wallet;
      this.find('.mk-wallet').innerHTML = money.map(k=>
        `<span data-large="${p[k]>=1000000}">${img('market/'+k)}<small>${wallets[k]}</small><b>${number(p[k])}</b></span>`).join('');
    }
    if (reset) {
      this.draft = { ...p.look };
      this.model = undefined;
      this.selected = '';
    }
    if (changed) {
      this.revision = catalog.revision;
      this.catalogItems = catalog.items;
      const sale = catalog.discount, ribbon = this.find('.mk-discount');
      ribbon.hidden = !sale;
      if (sale) {
        const last = new Date(sale.endsAt-1+8*3600_000).toISOString().slice(5,16).replace('T',' ');
        ribbon.textContent = `${sale.name}　限时 ${sale.percent/10} 折　·　截至 ${last}（北京时间）`;
      }
      if (!first && !this.pending) {
        this.closeDialog();
        if (this.cart.size) this.toast('商品已更新，请重新核对购物车');
      }
    }
    const hairState = [p.gender,...p.wardrobe].join('|');
    if (changed || hairState!==this.hairState) {
      this.hairState = hairState;
      const listed = this.catalogItems.filter(g=>g.shop && g.listed && !g.retired &&
        !(g.kind==='weapon' && g.quality==='传说'));
      this.hairOffers = new Map(pairedHairIds.flatMap(id=>{
        const offer = marketHairOffer(p,this.catalogItems,id);
        return offer ? [[offer.product.key,offer] as const] : [];
      }));
      this.products = new Map(shelfOrder([...listed,...Array.from(this.hairOffers.values(),h=>h.product)])
        .map(g=>[g.key,g]));
      const cats = new Set([...this.products.values()].map(g=>g.category));
      if (!cats.has(this.category)) this.category = cats.has('服饰') ? '服饰' : [...cats][0] || '';
      if (this.selected && !this.products.has(this.selected)) {
        this.draft = { ...p.look };
        this.model = undefined;
        this.selected = '';
      }
    }
    // Most network snapshots only change the room. Leave focused controls and the canvas alone.
    const inventory = [p.gender, p.wardrobe, p.trade.reserve.map(a=>a.key),
      [...this.products.values()].map(g=>this.ownedCount(g))].join('|');
    const revised = this.inventory !== inventory;
    this.inventory = inventory;
    if (changed || revised) {
      for (const k of this.cart.keys()) {
        const g = this.products.get(k);
        if (!g || (!this.pending && has(p,g))) this.cart.delete(k);
      }
      this.badge();
      this.render(this.page);
    } else if (reset) this.highlight();
    if (this.dialog && !this.pending && (balance || revised)) this.showDialog(this.dialog);
  }

  // Custom departments and long category names can exceed one row of buttons.
  private dropdown(action: 'category' | 'filter', names: string[], current: string) {
    const category = action==='category';
    return `<select data-act="${action}" aria-label="${category?'更多分类':'商品子类'}">
      <option value="" ${category?'disabled':''} ${names.includes(current)?'':'selected'}>${category?'更多':'全部'}</option>
      ${names.map(name=>`<option value="${escapeHTML(name)}" ${name===current?'selected':''}>${escapeHTML(name)}</option>`).join('')}
      </select>`;
  }

  private render(requested = 1) {
    const all = [...this.products.values()];
    const categories = new Set(all.map(g=>g.category));
    const sorted = [...new Set([...departmentArt.keys(),...categories])].filter(c=>categories.has(c));
    const nav = this.find('nav');
    const tabs = sorted.length>5 ? sorted.slice(0,4) : sorted;
    nav.innerHTML = tabs.map(c=>`<button data-act="category" data-val="${escapeHTML(c)}" title="${escapeHTML(c)}"
      aria-pressed="${!this.query && this.category===c}">${img(departmentArt.get(c) || 'market/shop')}
      <span>${escapeHTML(c)}</span></button>`).join('') +
      (tabs.length<sorted.length ? this.dropdown('category',sorted.slice(tabs.length),this.query ? '' : this.category) : '');
    const {category,query,grade,filter} = this;
    const shelf = marketPage(all,{category,query,grade,gender:this.browseGender,wearer:marketWearer(this.player),filter},requested);
    const {choices,hasGender,gender:visibleGender,items,page,pages,total} = shelf;
    this.filter = shelf.filter;
    this.page = page;
    this.root.querySelectorAll<HTMLElement>('.mk-quality button').forEach(btn=>
      btn.setAttribute('aria-pressed',String(btn.dataset.val===this.grade)));
    const wardrobeFilters = !query && category==='服饰' && choices.length===clothing.length;
    const filters = !wardrobeFilters && (choices.length>9 || choices.join('').length>18) ?
      this.dropdown('filter',choices,this.filter) :
      ['',...choices].map(f=>`<button data-act="filter" data-val="${escapeHTML(f)}"
        aria-pressed="${this.filter===f}">${escapeHTML(f || '全部')}</button>`).join('');
    this.find('.mk-filters').innerHTML = `<div role="group" aria-label="商品子类" ${wardrobeFilters?'class="mk-wardrobe-filters"':''}>${filters}</div>
      ${hasGender ? `<span class="mk-genders" role="group" aria-label="性别筛选">
        ${(['male','female'] as const).map(gender=>`<button data-act="gender" data-val="${gender}"
          aria-label="${gender==='male'?'男装':'女装'}" aria-pressed="${visibleGender===gender}">${genderIcon(gender)}</button>`).join('')}</span>` : ''}`;
    if (!items.some(g=>g.key===this.selected)) {
      this.selected = items.some(g=>fashion(g.key)) ? '' : items[0]?.key || '';
    }
    const showSuits=wardrobeFilters && this.filter===wardrobeCategories.suits && !grade && !items.length;
    const list=this.find('.mk-list');
    const compact=shelf.clothingGrid && items.length>0;
    list.classList.toggle('mk-clothes',compact);
    list.innerHTML = showSuits ? `<div class="mk-suits">
      ${suits.map(s=>`<figure>${avatarHtml(suitLook(s.id,visibleGender!))}<figcaption>${s.name}</figcaption></figure>`).join('')}
      <p>免费套装 · 四项属性各 +${fashionBonus} · 在背包「时装」页穿戴</p></div>` :
      compact ? items.map(g=>this.clothingCard(g)).join('')+'<div class="mk-clothing-offer" aria-live="polite"></div>' :
      items.map(g=>this.card(g)).join('') || `<div class="mk-empty">
      ${img('market/shop')}${!query && category==='服饰' && this.filter && !all.some(g=>g.category===category && group(g.key)===this.filter) ? '暂无在售'+escapeHTML(this.filter) : all.length ? '没有找到符合条件的商品' : '暂无在售商品'}
      ${all.length ? '<button data-act="clear" class="mk-orange">清除筛选</button>' : ''}</div>`;
    this.find('.mk-pager').innerHTML = total ? this.pager(page,pages,total) : '';
    this.preview();
  }

  private pager(page: number, pages: number, total: number, unit = '件') {
    // Use seven slots on long lists to keep both arrows under the pointer.
    const numbers = Array.from({length:pages},(_,i)=>i+1).filter(n=>
      pages<=7 || n===1 || n===pages ||
      (page<=4 ? n<=5 : page>=pages-3 ? n>=pages-4 : Math.abs(n-page)<=1));
    return `<span role="status" aria-label="第 ${page} 页，共 ${pages} 页">共 ${total} ${unit}</span>
      <button data-act="page" data-val="${page-1}" aria-label="上一页" ${page===1?'disabled':''}>${icon('prev')}上一页</button>
      ${numbers.map((n,i)=>
        (i && n>numbers[i-1]!+1 ? '<span aria-hidden="true">…</span>' : '')+
        `<button data-act="page" data-val="${n}" aria-label="第 ${n} 页" ${n===page?'aria-current="page"':''}>${n}</button>`).join('')}
      <button data-act="page" data-val="${page+1}" aria-label="下一页" ${page===pages?'disabled':''}>下一页${icon('next')}</button>`;
  }

  private quantity(g: Goods, count: number, cart = false) {
    return `<div class="mk-qty" data-for="${cart ? 'cart':'goods'}">
      <button data-act="less" aria-label="减少${escapeHTML(g.name)}数量" ${count===1?'disabled':''}>−</button>
      <input inputmode="numeric" pattern="[0-9]*" maxlength="4" aria-label="${escapeHTML(g.name)}数量" value="${count}">
      <button data-act="more" aria-label="增加${escapeHTML(g.name)}数量" ${count===9999?'disabled':''}>+</button></div>`;
  }

  private art(g: Goods) {
    const hair = this.hairOffers.get(g.key);
    if (hair) return hairIcon(hair.look);
    if (g.kind==='outfit') return pieceIcon('clothes',presetLook(g.key.slice('outfit:'.length)));
    if (g.key.startsWith('piece:')) {
      const [,part,id] = g.key.split(':');
      const gender = this.forModel(g);
      const base = gender ? defaultLook(gender) : this.draft;
      return pieceIcon(part as LookPart,changePart(base,part as LookPart,id!));
    }
    return img(g.art);
  }

  private forModel(g: Goods) {
    return g.gender && g.gender!==this.player.gender ? g.gender : undefined;
  }

  private tag(g: Goods, details = false) {
    const kind = escapeHTML(group(g.key,g.kind));
    return g.gender ? kind + (details ? '　性别：'+(g.gender==='male'?'男':'女') : ' ') + genderIcon(g.gender) : kind;
  }

  private action(g: Goods, full = false) {
    const hair = this.hairOffers.get(g.key);
    if (hair) {
      const owned = !hair.lines.length;
      const label = owned?'已拥有':!hair.allowed?'仅预览':'解锁发型';
      return `<button class="mk-add ${owned || !hair.allowed?'mk-done':'mk-orange'}" data-act="info"
        aria-label="${label} · ${escapeHTML(g.name)}" ${owned?'disabled':''}>
        ${full || owned || !hair.allowed ? label : icon('cart')}</button>`;
    }
    const purchased = has(this.player,g);
    const inCart = this.cart.has(g.key) && !g.stack;
    const label = purchased ? '已拥有' : inCart ? '已加入' : '加入购物车';
    return `<button class="mk-add ${purchased || inCart ? 'mk-done':'mk-orange'}"
      data-act="${inCart?'cart':'add'}" aria-label="${label} · ${escapeHTML(g.name)}" ${purchased?'disabled':''}>
      ${purchased || inCart ? label : icon('cart')+(full ? label : '')}</button>`;
  }

  private subtotal(g: Goods) {
    const count = this.amounts.get(g.key)||1;
    return `<span class="mk-subtotal">${this.productPrice(g,count)}${count>1?`<small>共 ${count} 件</small>`:''}</span>`;
  }

  private clothingCard(g: Goods) {
    const label=escapeHTML(g.name);
    const hair=this.hairOffers.get(g.key);
    const collected=hair ? !hair.lines.length : has(this.player,g);
    const currency=hair ? money.find(k=>hair.costs[k]>0)??g.currency : g.currency;
    const mark=collected ? img('ui/check','已拥有') : img('market/'+currency,wallets[currency]);
    return `<article data-key="${escapeHTML(g.key)}" data-grade="${g.quality}" class="mk-card" data-current="${g.key===this.selected}">
      <button class="mk-select" data-act="select" aria-label="${this.forModel(g)?'模特展示':'试穿'}${label}"
        title="${label}">
        ${this.art(g)}${mark}
      </button></article>`;
  }

  private card(g: Goods) {
    const model = this.forModel(g);
    return `<article data-key="${escapeHTML(g.key)}" data-grade="${g.quality}" class="mk-card" data-current="${g.key===this.selected}">
      <button class="mk-select" data-act="select" aria-label="${model?'模特展示':fashion(g.key)?'试穿':'查看'}${escapeHTML(g.name)}">
        <span class="mk-thumb">${this.art(g)}<small>${g.quality}</small></span>
        <span class="mk-name">${escapeHTML(g.name)}</span>
        ${!g.stack ? `<span class="mk-tag">${this.tag(g)}${model && !isHair(g)?' · 可赠送':''}</span>` : ''}
      </button>
      <button class="mk-info" data-act="info" aria-label="${escapeHTML(g.name)}详情">${icon('info')}</button>
      ${g.stack ? this.quantity(g,this.amounts.get(g.key)||1) : ''}
      ${this.productPrice(g,this.amounts.get(g.key)||1)}${this.action(g)}
    </article>`;
  }

  private preview() {
    const area = this.find('.mk-stage');
    const g = this.products.get(this.selected);
    const offer = this.root.querySelector<HTMLElement>('.mk-clothing-offer');
    if (offer) {
      offer.dataset.key = g?.key ?? '';
      offer.innerHTML = g ? `<b>${escapeHTML(g.name)}</b>${this.forModel(g)?'仅可赠送':''}
        ${this.productPrice(g)}<button class="mk-light" data-act="info">${icon('info')}详情</button>${this.action(g,true)}`
        : icon('hanger')+'选择时装查看详情和价格';
    }
    const display = g && !fashion(g.key);
    if (display) {
      area.innerHTML = `<h2>商品展示</h2><div class="mk-display" data-grade="${g.quality}" data-key="${escapeHTML(g.key)}">
        <div class="mk-sample">${this.art(g)}</div>
        <div class="mk-record">${this.description(g)}</div>
        <div class="mk-offer">${this.subtotal(g)}${this.action(g,true)}</div></div>`;
      return;
    }
    const o = this.model?.look ?? this.draft;
    const base = this.model ? defaultLook(this.model.gender) : this.player.look;
    const column = (list: Exclude<WardrobePart,'suits'>[])=>`<div class="mk-slots">${list.map(part=>{
      if (part==='hair') return `<button data-act="slot" data-val="hair" aria-label="选择发型"
        data-filled="true" data-changed="${o.frontHair!==base.frontHair || o.backHair!==base.backHair || o.hairColor!==base.hairColor}">
        ${hairIcon(o)}<span>发型</span></button>`;
      if (part==='clothes') return `<button data-act="slot" data-val="clothes" aria-label="选择衣服"
        data-filled="true" data-changed="${o.top!==base.top || o.dress!==base.dress || o.coat!==base.coat}">
        ${pieceIcon('clothes',o)}<span>衣服</span></button>`;
      const name = wardrobeCategories[part];
      const piece = pieces.find(p=>p.id===o[part] && p.part===part);
      const hidden = part==='hat' && o.hideHat || part==='back' && o.hideBack || part==='glasses' && o.hideGlasses;
      return `<button data-act="slot" data-val="${part}" title="${escapeHTML(piece?.name || name)}"
        aria-label="选择${name}" data-filled="${!!o[part]}" data-changed="${o[part]!==base[part]}">
        ${o[part]?pieceIcon(part,o):''}<span>${name}</span>${hidden?icon('hide'):''}</button>`;
    }).join('')}</div>`;
    const toggle = (part:'hat'|'back',hidden:boolean)=>
      `<button class="mk-light" data-act="${part==='back'?'backpiece':part}" aria-pressed="${hidden}" ${!o[part]?'disabled':''}>
      ${icon(hidden?'hide':'eye')}${hidden?'显示':'隐藏'}${wardrobeCategories[part]}</button>`;
    if (!area.querySelector('.mk-avatar')) {
      area.innerHTML = '<h2></h2><div class="mk-avatar"></div><div class="mk-rails"></div><div class="mk-caption"></div><div class="mk-tools"></div>';
    }
    this.find('.mk-stage h2').innerHTML = this.model ? '模特展示' : icon('hanger')+(this.player.suit && !this.player.suit.hidden?'基础搭配试穿':'试衣间');
    const avatar = this.find('.mk-avatar');
    const code = JSON.stringify(o);
    if (avatar.dataset.code!==code) {
      avatar.dataset.code = code;
      avatar.innerHTML = avatarHtml(o,'stand','',stageCostume(o)?'idle':'wave');
    }
    this.find('.mk-rails').innerHTML = column(['hat','hair','faceType','face'])+column(['clothes','back','glasses']);
    const status = this.model ? genderIcon(this.model.gender)+(g && isHair(g)?' 仅预览':' 可赠送') : '试穿中';
    this.find('.mk-caption').innerHTML = g ?
      `<button data-key="${escapeHTML(g.key)}" data-act="info"><small>${status}</small><b>${escapeHTML(g.name)}</b>${icon('info')}</button>` :
      this.model ? `<span>${status} · 当前角色无法穿戴</span>` :
      sameLook(o,this.player.look) ? '点击右侧服饰试穿' : '试穿中 · 自由搭配';
    this.find('.mk-tools').innerHTML = toggle('hat',o.hideHat) + toggle('back',o.hideBack) +
      `<button class="mk-light" data-act="restore">${icon('undo')}${this.model?'返回':'还原'}</button>`;
  }

  private select(g: Goods) {
    this.selected = g.key;
    const [type,part,id] = g.key.split(':');
    if (type==='outfit' || type==='piece' || isHair(g)) {
      const gender = this.forModel(g);
      const base = gender ? (this.model?.gender===gender ? this.model.look : defaultLook(gender)) : this.draft;
      const hair = this.hairOffers.get(g.key)?.look;
      const look = hair ? { ...base, frontHair:hair.frontHair, backHair:hair.backHair, hairColor:hair.hairColor } : type==='outfit' ? wearClothes(base,presetLook(part!)) : changePart(base,part as LookPart,id!);
      // The display model never overwrites the player's in-progress outfit.
      this.model = gender ? { gender, look } : undefined;
      if (!gender) this.draft = look;
    }
    this.highlight();
  }

  private highlight() {
    this.root.querySelectorAll<HTMLElement>('.mk-card').forEach(card=>
      card.dataset.current = String(card.dataset.key===this.selected));
    this.preview();
  }

  private description(g: Goods) {
    const stats = g.weapon;
    const reserve = this.player.trade.reserve.reduce((sum,a)=>sum+(a.key===g.key?a.count:0),0);
    return `<h3><small>${g.quality}</small>${escapeHTML(g.name)}</h3>
      <p class="mk-sub">${this.tag(g,true)}　拥有 ${number(this.ownedCount(g)+reserve)}</p>
      ${this.forModel(g)?`<p class="mk-warning">${isHair(g)?'与当前角色性别不符，仅供预览。':'当前角色无法穿戴，可购买后赠送。'}</p>`:''}
      <p>${escapeHTML(g.description)}</p>
      ${fashion(g.key)?`<p>每个穿戴部位的攻击、防御、敏捷、幸运各 +${fashionBonus}。${g.kind==='outfit'||g.key.startsWith('piece:hat:')?'衣服和帽子各有 '+armorBase+' 点基础护甲，可强化至 +12、进阶和镀金。':''}</p>`:''}
      ${stats?`<div class="mk-stats">${['伤害','攻击','防御','敏捷','幸运'].map((s,i)=>
        `<span>${s}<b>${[stats.damage,...stats.base][i]}</b></span>`).join('')}</div>
        <p>特效 · ${escapeHTML(weapons.find(w=>w.id===stats.effect)?.ultimate || stats.effect)}</p>`:''}`;
  }

  private overlap(g: Goods) {
    if (!g.key.startsWith('outfit:')) return '';
    const id = g.key.split(':')[1];
    const shared = pieces.filter(piece=>piece.id===id && piece.price && this.player.wardrobe.includes(piece.key));
    return shared.length && !has(this.player,g) ? `已拥有 ${shared.length} 件，仅需补齐剩余部件` : '';
  }

  private add(g: Goods) {
    if (isHair(g) || has(this.player,g)) return;
    if (!this.cart.has(g.key) && this.cart.size>=20) return this.toast('购物车最多可放 20 种商品');
    if (fashion(g.key)) {
      const set = g.key.startsWith('outfit:');
      for (const key of this.cart.keys()) {
        if (fashion(key) && set!==key.startsWith('outfit:') && key.split(':').pop()===g.key.split(':').pop()) {
          return this.toast('购物车已有相同搭配或部件，请先移除重复商品');
        }
      }
    }
    const count = g.stack ? (this.amounts.get(g.key)||1)+(this.cart.get(g.key)||0) : 1;
    if (count>9999) return this.toast('每种商品最多购买 9999 件');
    this.cart.set(g.key,count);
    this.badge();
    const label = g.stack ? g.name+' × '+(this.amounts.get(g.key)||1) : g.name;
    this.toast(this.overlap(g) || (label+' 已加入购物车'));
    if (this.dialog) this.closeDialog();
    this.refreshCard(g);
  }

  private badge() {
    const badge = this.find('.mk-cart b');
    badge.hidden = !this.cart.size;
    badge.textContent = String([...this.cart.values()].reduce((n,v)=>n+v,0));
  }

  private refreshCard(g: Goods) {
    if (g.stack) return;
    this.root.querySelectorAll<HTMLElement>(`.mk-shop [data-key="${CSS.escape(g.key)}"] .mk-add`).forEach(button=>{
      button.outerHTML = this.action(g,!!button.closest('.mk-display, .mk-clothing-offer'));
    });
  }

  private showDialog(id: string) {
    const overlay = this.find('.mk-overlay');
    if (this.dialog!=='cart') this.cartPage = 1;
    const product = this.products.get(id);
    if (!this.dialog && document.activeElement instanceof HTMLElement) this.restoreFocus = document.activeElement;
    this.dialog = id;
    this.find('.mk-shop').inert = true;
    overlay.hidden = false;
    overlay.innerHTML = `<section class="mk-box" role="dialog" aria-modal="true" aria-label="${product?'商品详情':'购物车'}" tabindex="-1">
      <h2>${product?'商品详情':icon('cart')+'购物车'}</h2>
      <button data-act="dismiss" class="mk-close" aria-label="关闭">${img('ui/close')}</button>
      ${product ? this.details(product) : this.basket()}
      </section>`;
    if (!product && this.cart.size) this.totals();
    this.find('.mk-box').focus({preventScroll:true});
  }

  private details(g: Goods) {
    const hair = this.hairOffers.get(g.key);
    const enough = !hair || money.every(k=>this.player[k]>=hair.costs[k]);
    const buyHair = hair && hair.lines.length && hair.allowed ?
      `<button class="mk-orange" data-act="hair-checkout" ${!enough || this.pending?'disabled':''}>
        ${this.pending?'购买中…':enough?'确认购买发型':'余额不足'}</button>` : '';
    const warning = this.overlap(g);
    return `<div data-key="${escapeHTML(g.key)}" class="mk-details" data-grade="${g.quality}">
      <div class="mk-thumb">${this.art(g)}</div>
      <div class="mk-about">${this.description(g)}<em class="ex-bind">购入后未绑定</em>${warning?`<p class="mk-warning">${warning}</p>`:''}</div>
      <footer>${this.subtotal(g)}${g.stack ? this.quantity(g,this.amounts.get(g.key)||1) : ''}
        ${fashion(g.key)?`<button class="mk-light" data-act="select">${this.forModel(g)?'模特展示':'试穿'}</button>`:''}
        ${hair ? buyHair : this.action(g,true)}</footer></div>`;
  }

  private basket() {
    if (!this.cart.size) return `<div class="mk-empty">${img('market/shopkeeper')}购物车还是空的
      <button class="mk-orange" data-act="dismiss">去逛逛</button></div>`;
    const {items,page,pages,total} = pageSlice([...this.cart],this.cartPage,4);
    this.cartPage = page;
    return `<div class="mk-basket">${items.map(([key,count])=>{
      const g = this.products.get(key)!;
      const warning = this.overlap(g);
      return `<div class="mk-row" data-key="${escapeHTML(key)}" data-grade="${g.quality}">
        <span class="mk-thumb">${this.art(g)}</span>
        <div><strong title="${escapeHTML(g.name)}">${escapeHTML(g.name)}</strong><small>${this.tag(g)}${this.forModel(g)?' · 可赠送，无法穿戴':''}</small>
          ${warning?`<small>${warning}</small>`:''}</div>
        ${g.stack ? this.quantity(g,count,true) : '<span>× 1</span>'}${price(this.player,g,count)}
        <button class="mk-remove" data-act="remove" aria-label="移除${escapeHTML(g.name)}">${icon('bin')}</button>
        </div>`;
    }).join('')}</div>
    ${pages>1 ? `<div class="mk-pager" role="group" aria-label="购物车分页">${this.pager(page,pages,total,'种')}</div>` : ''}
    <div class="mk-total"></div>
    <footer><button class="mk-light" data-act="dismiss">继续选购</button>
      <button class="mk-orange" data-act="checkout">确认购买</button></footer>`;
  }

  private totals() {
    const sums = { gold:0, pollen:0, diamonds:0 };
    const saved = { ...sums };
    for (const [key,count] of this.cart) {
      const g = this.products.get(key)!;
      const cost = quote(this.player,g)*count;
      sums[g.currency] += cost;
      saved[g.currency] += originalQuote(this.player,g)*count-cost;
    }
    const short = money.filter(k=>sums[k]>this.player[k]);
    this.find('.mk-total').innerHTML = `<b>合计</b>`+money.map(k=>
      `<div class="${short.includes(k)?'mk-warning':''}">${img('market/'+k)}${wallets[k]} ${number(sums[k])}
      ${saved[k]?`<small class="mk-saved">已省 ${number(saved[k])} ${wallets[k]}</small>`:''}
      <small>${short.includes(k)?'还差 '+number(sums[k]-this.player[k]):'余额 '+number(this.player[k])}</small></div>`).join('');
    const pay = this.find<HTMLButtonElement>('[data-act="checkout"]');
    pay.disabled = !!short.length || this.pending;
    pay.textContent = this.pending ? '购买中…' : short.length ? '余额不足' : '确认购买';
  }

  private closeDialog() {
    if (!this.dialog) return;
    this.dialog = '';
    this.find('.mk-overlay').hidden = true;
    this.find('.mk-overlay').replaceChildren();
    this.find('.mk-shop').inert = false;
    (this.restoreFocus?.isConnected ? this.restoreFocus : this.root).focus({preventScroll:true});
  }

  private async checkout() {
    if (this.pending || !this.cart.size) return;
    this.pending = true;
    this.totals();
    this.find('.mk-box').inert = true;
    try {
      await this.buy([...this.cart].map(([key,count])=>({key,count})),this.revision);
      if (this.disposed) return;
      this.cart.clear();
      this.amounts.clear();
      this.closeDialog();
      this.badge();
      this.render(this.page);
      this.toast('购买成功，商品已放入背包');
    } catch (error) {
      if (!this.disposed) this.toast(error instanceof Error ? error.message : '购买失败，请稍后重试');
    } finally {
      this.pending = false;
      if (!this.disposed && this.dialog) this.showDialog(this.dialog);
    }
  }

  private async checkoutHair(g: Goods) {
    const hair = this.hairOffers.get(g.key);
    if (this.pending || !hair?.allowed || !hair.lines.length || money.some(k=>hair.costs[k]>this.player[k])) return;
    this.pending = true;
    this.showDialog(g.key);
    try {
      await this.buy(hair.lines,this.revision,hairId(g));
      if (this.disposed) return;
      this.closeDialog();
      this.render(this.page);
      this.toast('发型已解锁，可在背包穿戴');
    } catch (error) {
      if (!this.disposed) this.toast(error instanceof Error ? error.message : '购买失败，请稍后重试');
    } finally {
      this.pending = false;
      if (!this.disposed && this.dialog===g.key) this.showDialog(g.key);
    }
  }

  private adjust(qty: HTMLElement, count: number) {
    const key = qty.closest<HTMLElement>('[data-key]')!.dataset.key!;
    const g = this.products.get(key)!;
    const updateButtons = (node: HTMLElement) => node.querySelectorAll('button').forEach(b=>
      b.disabled = b.dataset.act==='less' ? count<=1 : count>=9999);
    updateButtons(qty);
    if (qty.dataset.for==='cart') {
      this.cart.set(key,count);
      qty.parentElement!.querySelector('.mk-price')!.outerHTML = price(this.player,g,count);
      this.badge();
      this.totals();
    } else {
      this.amounts.set(key,count);
      if (!this.dialog && this.selected!==key) this.select(g);
      this.root.querySelectorAll(`[data-key="${CSS.escape(key)}"] .mk-subtotal`).forEach(node=>
        node.outerHTML = this.subtotal(g));
      const field = this.root.querySelector<HTMLInputElement>(`.mk-card[data-key="${CSS.escape(key)}"] input`);
      const cardPrice = field?.closest('.mk-card')?.querySelector('.mk-price');
      if (cardPrice) cardPrice.outerHTML = price(this.player,g,count);
      if (field && !qty.contains(field)) {
        field.value = String(count);
        updateButtons(field.parentElement!);
      }
    }
  }

  private onInput = (event: Event) => {
    const input = event.target;
    if (input instanceof HTMLSelectElement) {
      if (input.dataset.act==='category') {
        this.category = input.value;
        this.clearFilters();
      } else this.filter = input.value;
      return this.render();
    }
    if (input instanceof HTMLInputElement) {
      if (input.type==='search') {
        this.query = input.value.trim().toLowerCase();
        this.filter = this.grade = '';
        this.render();
      } else {
        input.value = input.value.replace(/\D/g,'');
        this.adjust(input.parentElement!,countOf(input.value));
      }
    }
  };

  private onBlur = (event: FocusEvent) => {
    if (event.target instanceof HTMLInputElement && event.target.type==='text') {
      event.target.value = String(countOf(event.target.value));
    }
  };

  private clearFilters() {
    this.filter = this.grade = this.query = '';
    this.find<HTMLInputElement>('.mk-search input').value = '';
  }

  private slot(part: WardrobePart) {
    const label = wardrobeCategories[part];
    this.clearFilters();
    this.category = '服饰';
    this.filter = label;
    this.render();
  }

  private onClick = (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof Element) || this.pending) return;
    if (target===this.find('.mk-overlay')) return this.closeDialog();
    const button = target.closest<HTMLButtonElement>('button[data-act]');
    if (!button || button.disabled) return;
    const key = button.closest<HTMLElement>('[data-key]')?.dataset.key || '';
    const product = this.products.get(key);
    const value = button.dataset.val || '';
    switch (button.dataset.act) {
      case 'back': return this.close();
      case 'dismiss': return this.closeDialog();
      case 'page': {
        if (button.hasAttribute('aria-current')) return;
        const label = button.getAttribute('aria-label');
        if (this.dialog==='cart') {
          this.cartPage = +value;
          this.showDialog('cart');
        } else this.render(+value);
        const pager = this.find(this.dialog ? '.mk-box .mk-pager' : '.mk-goods .mk-pager');
        const next = pager.querySelector<HTMLButtonElement>(`[aria-label="${label}"]:enabled`);
        (next || pager.querySelector<HTMLElement>('[aria-current]'))?.focus({preventScroll:true});
        return;
      }
      case 'category':
        this.category = value;
        this.clearFilters();
        return this.render();
      case 'clear': this.clearFilters(); return this.render();
      case 'quality': this.grade = value; return this.render();
      case 'filter': this.filter = value; return this.render();
      case 'gender':
        if (!isGender(value) || (this.browseGender ?? marketWearer(this.player))===value) return;
        this.browseGender = value;
        this.model = undefined;
        this.selected = '';
        this.render();
        this.find(`[data-act="gender"][data-val="${value}"]`).focus({preventScroll:true});
        return;
      case 'slot': return this.slot(value as WardrobePart);
      case 'restore':
        this.selected = '';
        if (this.model) this.model = undefined;
        else this.draft = {...this.player.look};
        return this.highlight();
      case 'hat':
      case 'backpiece': {
        const look = this.model?.look ?? this.draft;
        if (button.dataset.act==='hat') look.hideHat = !look.hideHat;
        else look.hideBack = !look.hideBack;
        return this.preview();
      }
      case 'select':
        this.closeDialog();
        if (product) this.select(product);
        return;
      case 'more':
      case 'less': {
        const input = button.parentElement!.querySelector('input')!;
        const count = countOf(String(countOf(input.value)+(button.dataset.act==='more'?1:-1)));
        input.value = String(count);
        return this.adjust(button.parentElement!,count);
      }
      case 'info': if (product) this.showDialog(key); return;
      case 'cart': return this.showDialog('cart');
      case 'add': if (product) this.add(product); return;
      case 'remove':
        this.cart.delete(key);
        this.badge();
        if (product) this.refreshCard(product);
        return this.showDialog('cart');
      case 'hair-checkout': return product && void this.checkoutHair(product);
      case 'checkout': return void this.checkout();
    }
  };

  private onKey = (event: KeyboardEvent) => {
    if (this.disposed || event.isComposing) return;
    if (event.key==='Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (this.pending) return;
      if (this.dialog) this.closeDialog();
      else if (this.query) { this.clearFilters(); this.render(); }
      else this.close();
    }
    if (event.key==='Enter' && event.target instanceof HTMLInputElement) event.target.blur();
    if (event.key==='Tab') {
      const area = this.dialog ? this.find('.mk-box') : this.find('.mk-shop');
      const nodes = area.querySelectorAll<HTMLElement>('button:enabled,input:not([hidden]),select');
      const first = nodes[0], last = nodes[nodes.length-1];
      if (first && last && (!area.contains(document.activeElement) || document.activeElement===area ||
        document.activeElement===(event.shiftKey?first:last))) {
        event.preventDefault();
        (event.shiftKey ? last:first).focus();
      }
    }
  };
}
