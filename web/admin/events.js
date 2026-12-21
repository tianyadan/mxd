import { $, $$, art, button, confirmAction, el, group, matches, notify, options, table } from './ui.js';
import { createAttachments } from './attachments.js';
import { kinds } from './catalog.js';

const positions = ['左上', '右上', '左下', '右下'];
const links = { detail: '活动详情', shop: '商城', pvp: '竞技场', adventure: '冒险大厅', farm: '宠物农场', vip: 'VIP', quests: '任务', redeem: '礼包兑换' };
const states = { active: '进行中', upcoming: '未开始', ended: '已结束', restricted: '已停用' };
const status = a => !a.enabled ? 'restricted' : a.start > Date.now() ? 'upcoming' : a.end && Date.now() >= a.end ? 'ended' : 'active';
const badge = state => el('span', 'badge ' + state, states[state]);
const beijing = ms => ms ? new Date(ms + 8 * 3600000).toISOString().slice(0, 16) : '';
const display = ms => beijing(ms).replace('T', ' ');
function timestamp(value, original) {
  // Retain sub-minute precision when editing unrelated fields.
  if (beijing(original) === value) return original;
  return value ? Date.parse(value + '+08:00') : 0;
}

async function jpeg(file) {
  const bitmap = await createImageBitmap(file).catch(() => { throw Error('无法读取图片，请使用 JPG、PNG 或 WebP'); });
  try {
    const height = Math.min(bitmap.width / 2, bitmap.height);
    const canvas = el('canvas');
    canvas.height = Math.max(1, Math.floor(Math.min(height, 600)));
    canvas.width = canvas.height * 2;
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = '#fffefa';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, bitmap.width / 2 - height, (bitmap.height - height) / 2, height * 2, height,
      0, 0, canvas.width, canvas.height);
    const image = canvas.toDataURL('image/jpeg', .88);
    if (image.length * .75 > 1024 * 1024) throw Error('压缩后海报超过 1 MB，请更换图片');
    return image;
  } finally {
    bitmap.close();
  }
}

function poster(url, sale = false) {
  const image = art(sale ? 'town' : 'sky-garden', 'event-poster');
  if (url) image.src = url;
  image.alt = url ? '已上传海报' : '内置海报';
  return image;
}

export function createEvents(data, request) {
  const root = $('#events');
  root.innerHTML = `
    <section class="padded stack" id="event-layout" hidden>
      <div class="bar">
        <h2>登录四宫格</h2>
        <span id="event-draft" role="status"></span>
      </div>
      <div class="event-board">
        <div id="event-slots" class="fields"></div>
        <div class="stack event-settings">
          <p>每格选择一个活动，可重复选择。未上线的自定义活动会显示为「暂无活动」。</p>
          <div class="stack event-sale">
            <div class="badges"><h2>商城折扣海报</h2><span id="event-sale-state"></span></div>
            <div id="event-sale-info"></div>
            <div id="sale-poster"></div>
          </div>
          <div class="actions">
            <button id="event-reset">撤销改动</button>
            <button id="event-save" class="primary">保存四宫格</button>
          </div>
        </div>
      </div>
    </section>
    <section id="event-list" hidden>
      <div class="filters">
        <h2>自定义活动</h2>
        <input id="event-query" type="search" placeholder="搜索活动名称、编号或规则" aria-label="搜索活动">
        <select id="event-status" aria-label="筛选活动状态"></select>
        <button id="new-event" class="primary">＋ 新建活动</button>
        <small>活动上线后即在活动中心展示，无需配置四宫格。停用后隐藏。</small>
      </div>
      <div class="scroll"><table><thead></thead><tbody></tbody></table></div>
      <div class="pager"></div>
    </section>
    <dialog id="event-editor" aria-labelledby="event-title">
      <form id="event-form" autocomplete="off">
        <header class="bar"><h2 id="event-title"></h2><button type="button" aria-label="关闭">×</button></header>
        <div class="event-columns">
          <section class="stack padded">
            <div class="bar">
              <h2>活动信息</h2>
              <label class="event-check"><input name="enabled" type="checkbox">启用活动</label>
            </div>
            <label>活动名称<input name="title" required maxlength="32" placeholder="最多 32 个字符"></label>
            <div id="event-poster"></div>
            <label>活动规则<textarea name="rules" required maxlength="1000" rows="4" placeholder="填写玩家可见的活动说明，最多 1,000 个字符"></textarea></label>
          </section>
          <section class="stack padded">
            <label>活动入口<select name="link"></select></label>
            <div class="bar"><h2>生效时间</h2><small>北京时间，留空不限</small></div>
            <label>开始时间<input name="start" type="datetime-local" min="1970-01-01T08:01" max="9999-12-31T23:59"></label>
            <label>结束时间（到时下线）<input name="end" type="datetime-local" min="1970-01-01T08:01" max="9999-12-31T23:59"></label>
            <div class="bar">
              <h2>领奖设置</h2>
              <label class="event-check"><input name="claim" type="checkbox">开放领奖</label>
            </div>
            <p id="event-claim-info"></p>
            <fieldset id="event-claim" class="stack">
              <div class="fields">
                <label>最低等级<input name="minLevel" type="number" required min="0" max="70"></label>
                <label>累计通关次数<input name="wins" type="number" required min="0" max="9999"></label>
                <label class="wide">通关副本<select name="dungeon"></select></label>
              </div>
              <small>等级和次数填 0 表示不限。只累计活动期间的通关次数，所有条件均满足后才可领取。</small>
              <label class="event-check"><input name="exchange" type="checkbox">领奖时消耗物品或货币</label>
              <fieldset id="event-exchange" class="fields">
                <input class="wide" name="searchCost" type="search" placeholder="按名称、编号或类型筛选" aria-label="搜索消耗物品">
                <label>消耗物品<select name="cost" required></select></label>
                <label>消耗数量<input name="amount" type="number" required min="1" max="9999"></label>
              </fieldset>
              <div class="bar">
                <h2>奖励 <small id="event-count"></small></h2>
                <button type="button" id="add-event-item">＋ 添加奖励</button>
              </div>
              <div id="event-items" class="stack"></div>
              <small>最多 8 种，每种可叠加物品最多 9,999 个。货币不绑定。</small>
            </fieldset>
          </section>
        </div>
        <footer class="actions"><button type="button">取消</button><button class="primary">保存活动</button></footer>
      </form>
    </dialog>`;

  const editor = $('#event-editor'), form = $('#event-form'), fields = form.elements;
  const list = $('#event-list'), query = $('#event-query'), filter = $('#event-status');
  const saveSlots = $('#event-save'), resetSlots = $('#event-reset');
  let saved, slots, page = 1, busy = false;
  const layoutChanged = () => !!saved && (salePoster.value !== saved.sale.poster || slots.some((id, index) => id !== saved.slots[index]));
  const dirty = () => layoutChanged() || editor.open && editorChanged();
  options(filter, [['', '全部状态'], ...Object.entries(states)]);
  options(fields.link, Object.entries(links));

  async function run(action) {
    if (busy) return;
    const target = editor.open ? editor : root;
    target.inert = busy = true;
    try {
      return await action();
    } catch (error) {
      if (!root.hidden) notify(error.message, true);
    } finally {
      target.inert = busy = false;
    }
  }

  function posterField(node, sale) {
    node.className = 'event-upload';
    const preview = el('div'), input = el('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp';
    input.hidden = true;
    const upload = button('上传海报', () => input.click(), '');
    const restore = button('恢复内置', () => change(''));
    node.append(preview, input, group(upload, restore), el('small', '', '建议 1200 × 600 像素，自动居中裁切。'));
    const field = {
      value: '',
      set(url) {
        field.value = url;
        upload.textContent = url ? '更换海报' : '上传海报';
        restore.hidden = !url;
        preview.replaceChildren(poster(url, sale), el('span', '', url ? '自定义' : '内置'));
      },
    };
    function change(url) {
      field.set(url);
      if (sale) drawSlots();
    }
    input.onchange = async () => {
      const file = input.files[0];
      input.value = '';
      if (!file) return;
      upload.textContent = '上传中…';
      const result = await run(async () => request('posters', { image: await jpeg(file) }));
      change(result?.url ?? field.value);
    };
    return field;
  }
  const salePoster = posterField($('#sale-poster'), true);
  const eventPoster = posterField($('#event-poster'), false);

  const selectors = positions.map((name, index) => {
    const label = el('label'), frame = el('span', 'event-frame'), select = el('select');
    select.setAttribute('aria-label', name + '活动');
    label.append(frame, select);
    $('#event-slots').append(label);
    select.onchange = () => {
      slots[index] = select.value || null;
      drawSlots();
    };
    return { frame, select };
  });

  function drawSlots() {
    const { sale, events } = saved;
    const saleName = sale.name + ' · ' + sale.percent / 10 + ' 折';
    const saleState = sale.active ? 'active' : sale.enabled === false ? 'restricted' : sale.startsAt > Date.now() ? 'upcoming' : 'ended';
    const choices = [['', '暂无活动'], ['sale', '跟随商城折扣'], ...events.map(a => [a.id, a.title + ' · ' + a.id.slice(0, 8)])];
    selectors.forEach(({ frame, select }, i) => {
      const id = slots[i], event = events.find(a => a.id === id);
      options(select, choices, id || '');
      frame.replaceChildren(el('span', 'event-position', positions[i]));
      if (!id) {
        frame.append('暂无活动');
        return;
      }
      const name = event ? event.title : saleName;
      const state = event ? status(event) : saleState;
      frame.append(poster(event ? event.poster : salePoster.value, !event), el('strong', '', name));
      if (state !== 'active') frame.append(el('span', 'event-off', !event && state === 'upcoming' ? '预告中' : states[state]));
    });
    const changed = layoutChanged(), draft = $('#event-draft');
    draft.textContent = changed ? '未保存' : '已保存';
    draft.className = 'badge ' + (changed ? 'upcoming' : 'active');
    saveSlots.disabled = resetSlots.disabled = !changed;
    $('#event-sale-state').replaceChildren(badge(saleState));
    $('#event-sale-info').replaceChildren(el('strong', '', saleName), el('small', '',
      [display(sale.startsAt), display(sale.endsAt - 1)].filter(Boolean).join(' 至 ') + '（北京时间）'));
  }

  function resetLayout() {
    slots = saved.slots.slice();
    salePoster.set(saved.sale.poster);
    drawSlots();
  }
  resetSlots.onclick = async () => {
    if (await confirmAction('撤销四宫格改动？', '撤销改动', '四个活动位与商城海报将恢复至上次保存的配置。')) resetLayout();
  };
  saveSlots.onclick = () => save({ slots, salePoster: salePoster.value }, '四宫格已保存');

  const itemName = key => data.items.find(item => item.key === key)?.name || key;
  function row(event) {
    const info = el('div'), identity = el('div', 'identity');
    info.append(el('strong', '', event.title), el('small', '', links[event.link]), el('code', '', event.id));
    identity.append(poster(event.poster), info);
    const time = el('div', 'event-time');
    time.append(badge(status(event)));
    if (event.start) time.append(el('small', '', display(event.start) + ' 起'));
    if (event.end) time.append(el('small', '', display(event.end) + ' 止'));
    if (!event.start && !event.end) time.append(el('small', '', '不限时间'));
    const conditions = el('div');
    if (event.minLevel) conditions.append(el('small', '', event.minLevel + ' 级及以上'));
    if (event.wins) {
      const dungeon = saved.dungeons.find(d => d.id === event.dungeon)?.name || '任意副本';
      conditions.append(el('small', '', dungeon + '累计通关 ' + event.wins + ' 次'));
    }
    if (event.cost) conditions.append(el('small', '', '消耗 ' + itemName(event.cost.key) + ' × ' + event.cost.count));
    if (!conditions.childElementCount) conditions.append(event.rewards.length ? '不限条件' : '—');
    const rewards = el('div', 'quest-rewards');
    for (const prize of event.rewards) {
      const item = data.items.find(item => item.key === prize.key), entry = el('span');
      if (item) entry.append(art(item.art));
      entry.append(itemName(prize.key) + ' × ' + prize.count + (prize.bound ? '（绑）' : ''));
      rewards.append(entry);
    }
    if (!event.rewards.length) rewards.append('无奖励');
    return [identity, time, conditions, rewards, group(button('编辑', () => edit(event)),
      button(event.enabled ? '停用' : '启用', () => toggle(event), event.enabled ? 'text danger' : 'text'))];
  }
  async function toggle(event) {
    const verb = event.enabled ? '停用' : '启用';
    if (!await confirmAction(verb + '活动？', '确认' + verb, el('strong', '', event.title),
      event.enabled ? '活动将从四宫格和活动中心隐藏，领取记录保留。' : '活动将在设定的时间内上线，领取记录不变。')) return;
    await save({ event: { ...event, enabled: !event.enabled } }, '活动已' + verb);
  }
  function drawList() {
    const events = saved.events.slice().reverse();
    if (!root.hidden) $('#overview').textContent = '自定义活动 ' + events.length + ' 项　·　进行中 ' +
      events.filter(a => status(a) === 'active').length + ' 项　·　北京时间';
    const rows = events.filter(a => matches(query.value, a.title, a.id, a.rules) && (!filter.value || filter.value === status(a)));
    page = table(list, ['活动 / 入口', '状态与时间', '领奖条件', '奖励（每人一次）', '操作'], rows, page, n => {
      page = n;
      drawList();
    }, row);
    if (!events.length) $('td.empty', list).textContent = '还没有自定义活动，点击「新建活动」开始配置。';
  }
  query.oninput = filter.onchange = () => { page = 1; drawList(); };

  async function save(change, message) {
    const next = await run(() => request('events', { revision: saved.revision, ...change }));
    if (!next) return;
    saved = next;
    if (editor.open) editor.close();
    // Activity edits and the four login slots are saved independently.
    if (change.event) {
      if (!change.event.id) {
        query.value = filter.value = '';
        page = 1;
      }
      drawSlots();
    } else resetLayout();
    drawList();
    if (!root.hidden) notify(message);
  }
  async function render(pageName) {
    if (busy || editor.open) return;
    if (layoutChanged()) {
      if (pageName) return drawList();
      if (!await confirmAction('刷新活动？', '放弃并刷新', '四宫格与商城海报未保存的改动将丢失。')) return;
    }
    $('#overview').textContent = '正在读取活动…';
    const next = await run(() => request('events'));
    if (!next) {
      if (!root.hidden) $('#overview').textContent = '读取活动失败，请刷新后重试';
      return;
    }
    saved = next;
    $('#event-layout').hidden = list.hidden = false;
    resetLayout();
    drawList();
  }

  // The mail picker includes currencies. Omit weapon metadata to offer only base items.
  const catalog = { items: [] };
  const attachments = createAttachments(catalog, {
    mail: true, list: $('#event-items'), counter: $('#event-count'), add: $('#add-event-item'),
    onChange() {
      for (const row of $$('#event-items .attachment')) {
        const search = $('input[type=search]', row);
        search.placeholder = '按名称、编号或类型筛选奖励';
        search.setAttribute('aria-label', '筛选奖励物品');
        $('.attachment-head select', row).setAttribute('aria-label', '奖励物品');
        $('button', row).setAttribute('aria-label', '移除奖励物品');
      }
    },
  });
  function costs(key) {
    const items = data.items.filter(item => item.stack && !item.retired && item.kind !== 'egg' &&
      matches(fields.searchCost.value, item.name, item.key, kinds[item.kind] || item.kind));
    options(fields.cost, [['', items.length ? '请选择物品或货币' : '未找到物品'], ...items.map(i => [i.key, i.name + ' · ' + i.key])], key);
    fields.searchCost.hidden = !!fields.cost.value;
  }
  fields.searchCost.oninput = () => costs('');
  fields.cost.onchange = () => {
    fields.searchCost.value = '';
    costs(fields.cost.value);
  };

  const claim = $('#event-claim'), exchange = $('#event-exchange');
  function conditions() {
    claim.disabled = claim.hidden = !fields.claim.checked;
    fields.dungeon.disabled = !fields.wins.valueAsNumber;
    exchange.disabled = exchange.hidden = !fields.exchange.checked;
    $('#event-claim-info').textContent = claim.hidden ? '仅展示活动内容和入口，不设领奖条件，也不扣除物品。' :
      '每人限领一次。修改活动或重新启用都不会重置领取记录。';
  }
  fields.claim.onchange = () => {
    conditions();
    if (!claim.hidden && !attachments.read().length) attachments.set([{}]);
  };
  fields.wins.oninput = fields.exchange.onchange = conditions;

  let original, initial;
  function read() {
    const rewards = fields.claim.checked;
    const wins = rewards ? fields.wins.valueAsNumber : 0;
    return {
      id: original.id, enabled: fields.enabled.checked, title: fields.title.value.trim(), rules: fields.rules.value.trim(),
      poster: eventPoster.value, link: fields.link.value, start: timestamp(fields.start.value, original.start),
      end: timestamp(fields.end.value, original.end), minLevel: rewards ? fields.minLevel.valueAsNumber : 0,
      wins, dungeon: wins ? fields.dungeon.value : '',
      cost: rewards && fields.exchange.checked ? { key: fields.cost.value, count: fields.amount.valueAsNumber } : null,
      rewards: rewards ? attachments.read() : [],
    };
  }
  function editorChanged() {
    return initial !== JSON.stringify(read());
  }
  async function closeEditor() {
    if (busy) return;
    if (!editorChanged() || await confirmAction('放弃活动改动？', '放弃改动', '本次编辑的内容不会保存。')) editor.close();
  }
  $('header button', form).onclick = $('footer [type=button]', form).onclick = closeEditor;
  editor.oncancel = event => {
    event.preventDefault();
    closeEditor();
  };

  function edit(event) {
    original = event;
    form.reset();
    $('#event-title').textContent = event.id ? '编辑活动' : '新建活动';
    for (const name of ['title', 'rules', 'link', 'minLevel', 'wins']) fields[name].value = event[name];
    fields.enabled.checked = event.enabled;
    fields.start.value = beijing(event.start);
    fields.end.value = beijing(event.end);
    eventPoster.set(event.poster);
    options(fields.dungeon, [['', '任意副本'], ...saved.dungeons.map(d => [d.id, d.name])], event.dungeon);
    fields.claim.checked = !!event.rewards.length;
    fields.exchange.checked = !!event.cost;
    fields.amount.value = event.cost?.count ?? 1;
    costs(event.cost?.key ?? '');
    catalog.items = data.items.map(({ weapon, ...item }) => item);
    attachments.set(event.rewards);
    conditions();
    initial = JSON.stringify(read());
    editor.showModal();
    for (const section of $$('.event-columns, .event-columns section', editor)) section.scrollTop = 0;
    fields.title.focus();
  }
  $('#new-event').onclick = () => edit({
    id: '', title: '', rules: '', poster: '', enabled: true, link: 'detail', start: 0, end: 0,
    minLevel: 0, wins: 0, dungeon: '', cost: null, rewards: [],
  });
  form.onsubmit = async event => {
    event.preventDefault();
    const next = read();
    if (!next.title || !next.rules) return notify('请填写活动名称和活动规则', true);
    if (next.end && next.end <= next.start) return notify('结束时间须晚于开始时间', true);
    if (fields.claim.checked && !next.rewards.length) return notify('请至少添加一项奖励，或关闭领奖', true);
    if (original.wins && (next.dungeon !== original.dungeon || next.start !== original.start) &&
      !await confirmAction('重置本次活动进度？', '确认保存', '修改开始时间或通关副本会清零未领奖玩家的累计通关次数。已领取的奖励和记录保留。')) return;
    await save({ event: next }, '活动已保存');
  };
  return { render, dirty };
}
