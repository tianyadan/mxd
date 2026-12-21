import { $, $$, el, button, group, art, clone, options, matches, segments, table, confirmAction } from './ui.js';

export const kinds = {
  weapon: '武器', offhand: '副手', accessory: '饰品', outfit: '时装搭配', piece: '时装部件',
  renameCard: '功能卡', genderCard: '功能卡', orb: '宝珠', legacy: '旧版药剂', egg: '宠物蛋', potion: '药剂', trainingPotion: '修炼药水',
  vipCard: 'VIP 体验卡', cardPack: '卡盒', smith: '铁匠铺',
  material: '材料', fragment: '碎片', shard: '宠物碎片', petPill: '洗髓丹', currency: '货币',
};
const currencies = { gold: '金币', pollen: '点券', diamonds: '钻石' };
const qualities = ['普通', '优秀', '精良', '史诗', '卓越', '传说'].map(name => [name, name]);
const typeOf = item => kinds[item.kind] || item.kind;
const canList = item => item.shop && item.kind !== 'egg' && item.kind !== 'gift' && !(item.kind === 'weapon' && item.quality === '传说');
const effectId = item => item.key.split(':').at(-1);
// Match the four enhancement forms before ascension.
const effectPath = (id, level = 0) => 'vfx/' + id + (level >= 12 ? '-04' : level >= 9 ? '-03' : level >= 5 ? '-02' : '-01');
const minimumPrice = (item, currency) => currency === 'gold' ? Math.max(1, item.sell) : 1;

function showShape(node, item) {
  node.dataset.shape = item.craterShape;
  node.textContent = item.craterShape === 'square' ? '方形' : '圆弧形';
}
function craterSummary(item) {
  const depth = item.weapon.craterStars ?? 2;
  const summary = el('div', 'crater-summary');
  const stars = el('span', '', '★'.repeat(depth) + '☆'.repeat(5 - depth));
  stars.setAttribute('role', 'img');
  stars.setAttribute('aria-label', depth + ' 星');
  const shape = el('small', 'crater-shape');
  showShape(shape, item);
  summary.append(stars, shape);
  return summary;
}

function identity(item, details = false) {
  const card = el('div', 'identity');
  const name = el('div');
  name.append(el('strong', '', item.name), el('code', '', item.key));
  if (details) name.append(el('small', '', item.description));
  card.append(art(item.art, 'thumb'), name);
  return card;
}

export function weaponEditor(stats, items, level) {
  const editor = clone('#weapon-template');
  const controls = $$('input', editor);
  [stats.damage, ...stats.base].forEach((n, i) => { controls[i].value = n; });
  const select = $('select', editor);
  options(select, items.filter(item => item.weapon).map(item => [effectId(item), effectId(item) + ' · ' + item.name]), stats.effect);
  const preview = () => { $('img', editor).src = '/game-art/' + effectPath(select.value, Number(level?.value ?? 0)) + '.webp'; };
  select.onchange = preview;
  if (level) level.onchange = preview;
  preview();
  return editor;
}
export function readWeapon(editor) {
  const [damage, ...base] = $$('input', editor).map(input => input.valueAsNumber);
  return { damage, base, effect: $('select', editor).value };
}

export function createCatalog(data, save) {
  const root = $('#catalog');
  const search = $('#goods-query'), category = $('#goods-category'), kind = $('#goods-kind'), quality = $('#goods-quality');
  const dialog = $('#edit-dialog'), form = $('#edit'), fields = form.elements;
  const depth = $('#crater-depth'), scale = $('#crater-scale');
  // Only the shared template has a depth control. Mail uses weaponEditor alone.
  for (let n = 1; n <= 5; n++) {
    const label = el('label'), radio = el('input');
    Object.assign(radio, { type: 'radio', name: 'craterStars', value: n, required: true });
    radio.setAttribute('aria-label', n + ' 星');
    label.append(radio, el('span', '', '★'));
    scale.append(label);
  }
  const showDepth = () => { $('#crater-value').textContent = fields.craterStars.value + ' 星'; };
  scale.onchange = showDepth;
  const shelf = $('#shelf');
  let page = 1, tab, status = '';
  const categories = () => [...new Set(data.items.filter(canList).map(i => i.category))].map(c => [c, c]);
  options(quality, [['', '全部品质'], ...qualities]);
  options(fields.quality, qualities);
  options(fields.currency, Object.entries(currencies));

  function edit(item, list = false) {
    const shop = tab === 'shop';
    const version = data.revision;
    $('#edit-title').textContent = shop ? '编辑商品' : item.weapon ? '编辑武器' : '编辑物品';
    $('#edit-item').replaceChildren(identity(item, true));
    $('#item-fields').disabled = $('#item-fields').hidden = shop;
    $('#shop-fields').disabled = $('#shop-fields').hidden = !shop;
    fields.itemName.value = item.name;
    fields.quality.value = item.quality;
    fields.quality.disabled = fields.currency.disabled = ['genderCard','renameCard'].includes(item.kind);
    fields.sell.value = item.sell;
    fields.sell.disabled = item.kind === 'currency';
    fields.sell.max = item.listed && item.currency === 'gold' ? item.price : 1000000;
    fields.category.value = item.category;
    fields.price.value = item.price;
    fields.currency.value = item.currency;
    fields.listed.value = String(item.listed || list);
    const priceRule = () => {
      const min = minimumPrice(item, fields.currency.value);
      fields.price.min = fields.listed.value === 'true' ? min : 0;
      if (shop) $('#edit-hint').textContent = '可选择已有分类或输入新分类。上架售价至少为 ' + min + ' ' +
        currencies[fields.currency.value] + (min > 1 ? '，不能低于出售所得金币。' : '。');
    };
    fields.currency.onchange = fields.listed.onchange = priceRule;
    priceRule();
    $('#categories').replaceChildren(...categories().map(([value]) => new Option(value, value)));
    const weapons = $('#weapon-fields');
    weapons.replaceChildren();
    if (!shop && item.weapon) weapons.append(weaponEditor(item.weapon, data.items));
    weapons.hidden = !weapons.firstChild;
    depth.disabled = depth.hidden = weapons.hidden;
    if (!depth.hidden) {
      fields.craterStars.value = String(item.weapon.craterStars ?? 2);
      showDepth();
      showShape($('.crater-shape', depth), item);
    }
    if (!shop) $('#edit-hint').textContent = item.weapon ? '传说武器不可上架，改为传说会自动下架。单件定制请用邮件发放。'
      : item.kind === 'currency' ? '货币不能出售。' : '出售所得为单件物品可兑换的金币数。';
    form.onsubmit = async event => {
      event.preventDefault();
      const patch = shop ? {
        listed: fields.listed.value === 'true', category: fields.category.value.trim(),
        price: fields.price.valueAsNumber, currency: fields.currency.value,
      } : { name: fields.itemName.value.trim(), quality: fields.quality.value };
      if (!shop && !fields.sell.disabled) patch.sell = fields.sell.valueAsNumber;
      if (!shop && item.weapon) patch.weapon = { ...readWeapon(weapons), craterStars: Number(fields.craterStars.value) };
      if (await save({ type: 'item', revision: version, key: item.key, patch })) dialog.close();
    };
    dialog.showModal();
    (shop ? fields.price : fields.itemName).focus();
  }

  async function toggle(item) {
    if (!item.listed && item.price < minimumPrice(item, item.currency)) return edit(item, true);
    const listed = !item.listed;
    const verb = listed ? '上架' : '下架';
    const summary = item.category + ' · ' + item.price + ' ' + currencies[item.currency];
    if (await confirmAction(verb + '商品', '确认' + verb, identity(item), summary)) {
      await save({ type: 'item', revision: data.revision, key: item.key, patch: { listed } });
    }
  }

  function row(item) {
    const badge = el('span', 'badge', item.quality);
    badge.dataset.quality = item.quality;
    if (item.kind === 'vipCard') return [identity(item), typeOf(item), badge, '—', '不可上架或出售'];
    const actions = group(button('编辑', () => edit(item)));
    if (tab === 'shop') {
      actions.append(button(item.listed ? '下架' : '上架', () => toggle(item), item.listed ? 'text caramel' : 'text'));
      const price = el('div', 'price');
      const currency = data.items.find(i => i.key === 'currency:' + item.currency);
      if (currency) price.append(art(currency.art));
      price.append(el('b', '', item.price.toLocaleString()), el('small', '', currencies[item.currency]));
      const state = item.listed ? el('span', 'badge active', '已上架') : el('span', 'badge', '未上架');
      return [identity(item), item.category, price, state, actions];
    }
    if (tab === 'weapons') {
      const stats = item.weapon;
      return [identity(item), badge, stats.damage, stats.base.join(' / '), craterSummary(item), art(effectPath(stats.effect), 'effect-thumb'), actions];
    }
    return [identity(item), typeOf(item), badge, item.kind === 'currency' ? '—' : item.sell.toLocaleString(), actions];
  }

  function render() {
    const shop = tab === 'shop', weapons = tab === 'weapons';
    const all = data.items.filter(i => !i.retired && (shop ? canList(i) : weapons ? i.weapon : i.kind !== 'gift'));
    const headings = shop ? ['商品', '分类', '售价', '状态', '操作']
      : weapons ? ['武器', '品质', '基础伤害', '攻击 / 防御 / 敏捷 / 幸运', '地图破坏深度', '打击特效', '操作']
      : ['物品', '类型', '品质', '出售所得金币', '操作'];
    $('#overview').textContent = shop ? '共 ' + all.length + ' 件商品　·　已上架 ' + all.filter(i => i.listed).length + ' 件'
      : weapons ? '共 ' + all.length + ' 种武器　·　调整基础属性、地图破坏深度与打击特效'
      : '共 ' + all.length + ' 种物品　·　调整名称、品质与出售所得金币';
    kind.hidden = shop || weapons;
    quality.hidden = shop;
    category.hidden = shelf.hidden = !shop;
    const types = [...new Set(all.map(i => i.kind))];
    options(kind, [['', '全部类型'], ...types.map(t => [t, kinds[t] || t])]);
    options(category, [['', '全部分类'], ...categories()]);
    segments(shelf, status, next => { status = next; filter(); });
    const filtered = all.filter(i => matches(search.value, i.name, i.key)
      && (!kind.value || i.kind === kind.value) && (!quality.value || i.quality === quality.value)
      && (!category.value || i.category === category.value) && (!status || i.listed === (status === 'listed')));
    page = table(root, headings, filtered, page, n => { page = n; render(); }, row);
  }
  function filter() { page = 1; render(); }
  search.oninput = category.onchange = kind.onchange = quality.onchange = filter;
  return next => {
    if (tab !== next) {
      tab = next;
      page = 1;
      status = search.value = quality.value = category.value = kind.value = '';
    }
    render();
  };
}
