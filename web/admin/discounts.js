import { $, $$, confirmAction, el, matches, notify } from './ui.js';

const format = stamp => new Date(stamp + 8 * 3600_000).toISOString().slice(0, 16).replace('T', ' ');
const fields = ['name', 'percent', 'enabled', 'annual', 'start', 'end'];
const currency = {gold: '金币', pollen: '点券', diamonds: '钻石'};

export function createDiscounts(data, request) {
  const root = $('#discounts');
  root.innerHTML = `
    <form class="stack padded">
      <div class="bar">
        <div><h2>限时折扣</h2><p class="discount-period"></p></div>
        <label class="discount-check"><input type="checkbox" name="enabled">启用活动</label>
      </div>
      <div class="discount-fields">
        <label>活动名称<input name="name" required maxlength="20"></label>
        <label>支付比例（%）<span class="discount-rate"><input type="number" name="percent" required min="1" max="99" step="1"><b></b></span></label>
        <label>开始时间（北京）<input type="datetime-local" name="start" required></label>
        <label>结束时间（含当分钟）<input type="datetime-local" name="end" required></label>
      </div>
      <div>
        <label class="discount-check"><input type="checkbox" name="annual">每年重复</label>
        <p class="discount-rule"></p>
      </div>
      <div class="discount-exempt">
        <h2>排除分类</h2>
        <p>勾选的分类保持原价。新上架到这些分类的商品也不打折。</p>
        <div class="discount-categories"></div>
      </div>
      <div>
        <div class="bar">
          <h2>排除商品</h2>
          <label class="discount-check"><input type="checkbox" name="selected">仅看已选商品</label>
        </div>
        <p>整套与散件单独设置。发型按前后发片分别计价。</p>
        <input type="search" name="query" aria-label="查找商品" placeholder="输入商品名称、分类或编号">
        <div class="discount-items"></div>
        <p class="discount-empty" hidden>没有符合条件的商品</p>
      </div>
      <div class="bar discount-actions">
        <small aria-live="polite"></small>
        <div class="actions">
          <button type="button" name="revert">撤销改动</button>
          <button type="submit" class="primary">保存折扣</button>
        </div>
      </div>
    </form>`;
  const form = $('form', root), control = name => form.elements.namedItem(name);
  const save = $('button[type=submit]', root);
  let saved, busy = false;
  const selected = name => $$('input[name=' + name + ']:checked', root).map(box => box.value);
  const values = () => ({
    revision: saved.revision, name: control('name').value, percent: control('percent').valueAsNumber,
    enabled: control('enabled').checked, annual: control('annual').checked,
    start: control('start').value, end: control('end').value,
    excludedCategories: selected('excludedCategories'), excludedKeys: selected('excludedKeys'),
  });
  function dirty() {
    if (!saved) return false;
    const draft = values();
    return fields.some(key => saved[key] !== draft[key]) ||
      ['excludedKeys', 'excludedCategories'].some(key => saved[key].length !== draft[key].length ||
        saved[key].some(v => !draft[key].includes(v)));
  }

  function check(name, value, text) {
    const row = el('label', 'discount-check'), box = el('input');
    box.type = 'checkbox';
    box.name = name;
    box.value = value;
    box.checked = saved[name].includes(value);
    row.append(box, text);
    return row;
  }
  function filter() {
    const query = control('query').value, only = control('selected').checked;
    let visible = 0;
    for (const row of $$('.discount-items label', root)) {
      const box = $('input', row);
      row.hidden = (only && !box.checked) || !matches(query, row.textContent, box.value);
      if (!row.hidden) visible++;
    }
    $('.discount-empty', root).hidden = visible > 0;
    $('.discount-items', root).hidden = !visible;
  }
  function recalc() {
    const draft = values(), changed = dirty();
    $('.discount-rate b', root).textContent = control('percent').validity.valid ? draft.percent / 10 + ' 折' : '—';
    $('.discount-rule', root).textContent = draft.annual
      ? '每年按月日和时分执行，忽略年份。结束月日早于开始月日时跨年。含 2 月 29 日的活动只在对应日期存在时执行。'
      : '仅在指定的起止时间内执行一次。';
    control('end').min = draft.annual ? '' : draft.start;
    $('.discount-actions small', root).textContent = (changed ? '尚未保存' : '已保存') +
      ' · 排除 ' + draft.excludedCategories.length + ' 个分类、' + draft.excludedKeys.length + ' 件商品';
    save.disabled = control('revert').disabled = !changed;
  }
  function populate(config) {
    saved = config;
    for (const key of fields) {
      const node = control(key);
      if (node.type === 'checkbox') node.checked = saved[key];
      else node.value = saved[key];
    }
    const state = !saved.enabled ? '已停用' : saved.active ? '进行中' : Date.now() < saved.startsAt ? '待开始' : '已结束';
    $('.discount-period', root).textContent = state + ' · ' + format(saved.startsAt) + ' 至 ' +
      format(saved.endsAt - 60000) + '（北京时间）';
    const items = data.items.filter(item => item.shop || item.hairBundle);
    const categories = new Set([...items.map(item => item.category), ...saved.excludedCategories]);
    $('.discount-categories', root).replaceChildren(...[...categories].map(c => check('excludedCategories', c, c)));
    $('.discount-items', root).replaceChildren(...items.map(item => {
      const text = el('span', '', item.name);
      const price = item.listed || item.hairBundle ? item.price + ' ' + currency[item.currency] : '未上架';
      text.append(el('small', '', item.category + ' · ' + price + ' · ' + item.key));
      return check('excludedKeys', item.key, text);
    }));
    filter();
    recalc();
  }
  form.oninput = event => {
    const key = event.target.name;
    if (['query', 'selected', 'excludedKeys'].includes(key)) filter();
    if (!['query', 'selected'].includes(key)) recalc();
  };
  control('query').onkeydown = e => { if (e.key === 'Enter') e.preventDefault(); };
  control('revert').onclick = async () => {
    if (await confirmAction('撤销折扣配置改动？', '撤销改动', '所有选项将恢复到上次保存的状态。')) populate(saved);
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (busy || !dirty()) return;
    const draft = values();
    draft.name = draft.name.trim();
    const summary = draft.enabled ? draft.name + ' · ' + draft.percent / 10 + ' 折' : '停用折扣，商品恢复原价';
    if (!await confirmAction('保存商城折扣？', '确认保存', el('strong', '', summary),
      '保存后，玩家需重新确认之前的订单。')) return;
    await load(draft);
  };

  async function load(payload) {
    if (busy) return;
    form.inert = busy = true;
    try {
      populate(await request('discounts', payload));
      if (payload) notify('商城折扣已保存');
    } catch (error) {
      notify(error.message, true);
    } finally {
      busy = false;
      form.inert = !saved;
    }
  }
  async function refresh() {
    if (!dirty() || await confirmAction('刷新折扣配置？', '放弃并刷新', '未保存的改动将丢失。')) await load();
  }
  function render() {
    $('#overview').textContent = '折扣按商品单价向上取整。金币商品受回收价保护，保存后同步到玩家商城和活动页。';
    if (!dirty()) return load();
  }
  return { render, refresh, dirty };
}
