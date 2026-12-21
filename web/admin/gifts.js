import { $, $$, art, button, confirmAction, el, group, matches, notify, options, playerCard, table } from './ui.js';
import { createAttachments } from './attachments.js';

const states = { active: '可兑换', upcoming: '未开始', exhausted: '已领完', expired: '已过期', restricted: '已停用' };
const modeName = batch => batch.vipDays ? 'VIP 激活码' : batch.mode === 'shared' ? '共用码' : '单次码';
const localTime = time => new Date(time - new Date(time).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const displayTime = time => localTime(time).replace('T', ' ');
const nonce = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');

export function createGifts(data, request) {
  const root = $('#gifts');
  root.innerHTML = `
    <div class="sheet" id="gift-batches">
      <div class="filters">
        <input type="search" id="gift-query" aria-label="搜索礼包" placeholder="搜索名称、批次、类型或奖励">
        <select id="gift-state" aria-label="筛选礼包状态"></select>
        <div class="actions">
          <button id="new-gift" class="primary">＋ 生成礼包码</button>
          <button id="new-vip">＋ 生成 VIP 激活码</button>
        </div>
      </div>
      <div id="gift-empty" hidden>
        <img src="/game-art/pack/gift.webp" alt="">
        <h2>还没有兑换码</h2>
        <p>礼包码可发放物品，VIP 激活码可直接开通或续期。</p>
      </div>
      <div id="gift-rows" hidden>
        <div class="scroll"><table><thead></thead><tbody></tbody></table></div>
        <div class="pager"></div>
      </div>
    </div>

    <dialog id="gift-editor" aria-labelledby="gift-editor-title">
      <form id="gift-form" autocomplete="off">
        <header class="bar"><h2 id="gift-editor-title">生成 SDK 礼包码</h2><button type="button" aria-label="关闭">×</button></header>
        <div class="gift-layout">
          <section class="padded stack">
            <h2>发放规则</h2>
            <label>批次名称<input name="giftName" maxlength="48" required></label>
            <div class="fields">
              <label>兑换码类型<select name="mode"><option value="single">单次码</option><option value="shared">共用码</option></select></label>
              <label hidden>VIP 时长（天）<input type="number" name="vipDays" min="1" max="365" value="30" required disabled></label>
              <label><span id="gift-quantity"></span><input type="number" min="1" name="quantity" value="1" required></label>
            </div>
            <p id="gift-rule"></p>
            <h2>兑换有效期</h2>
            <label>开始时间（可选）<input type="datetime-local" name="starts"></label>
            <label>截止时间<input type="datetime-local" name="expires" required></label>
            <small>按本地时间设置。开始时间留空则立即生效，到达截止时间后停止兑换。</small>
            <div class="identity" id="gift-vip" hidden>
              <img src="/game-art/market/vip-card.webp" class="thumb" alt="">
              <small>如需玩家自行选择开通时间，可用邮件或普通礼包码发放 VIP 体验卡。</small>
            </div>
          </section>
          <section class="padded stack" id="gift-rewards">
            <div class="bar">
              <h2>每份奖励 <small id="gift-count"></small></h2>
              <button type="button" id="add-gift">＋ 添加奖励</button>
            </div>
            <div id="gift-items" class="stack"></div>
            <small>可选择装备、时装、道具、金币、点券、钻石等。每种可叠加物品最多 9,999 个，货币不绑定。</small>
          </section>
        </div>
        <footer class="actions"><button type="button">取消</button><button class="primary">核对并生成</button></footer>
      </form>
    </dialog>

    <dialog id="gift-detail" aria-labelledby="gift-title">
      <header class="bar"><h2 id="gift-title"></h2><button type="button" aria-label="关闭">×</button></header>
      <section class="padded stack">
        <div id="gift-info"></div>
        <div class="bar">
          <h2>兑换码</h2>
          <label class="gift-check"><input type="checkbox" id="gift-unused">仅显示未用码</label>
        </div>
        <textarea id="gift-codes" aria-label="兑换码列表" readonly spellcheck="false"></textarea>
        <div class="actions">
          <small id="gift-copy-status" role="status"></small>
          <button id="gift-copy">复制</button><button id="gift-download">下载 TXT</button>
        </div>
        <h2>兑换记录</h2>
        <div id="gift-history"></div>
        <div class="pager"></div>
      </section>
      <footer class="actions">
        <button type="button" id="gift-disable" class="danger">停用本批</button>
        <button type="button" id="gift-reload">刷新记录</button>
        <button type="button" class="primary">完成</button>
      </footer>
    </dialog>`;

  const editor = $('#gift-editor'), form = $('#gift-form'), fields = form.elements;
  const detail = $('#gift-detail'), codes = $('#gift-codes'), unused = $('#gift-unused');
  const query = $('#gift-query'), filter = $('#gift-state'), copyStatus = $('#gift-copy-status');
  const attachments = createAttachments(data, {
    mail: true, list: $('#gift-items'), add: $('#add-gift'), counter: $('#gift-count'),
    onChange() {
      for (const row of $$('#gift-items .attachment')) {
        const search = $('input[type=search]', row);
        search.placeholder = '按名称、编号或类型筛选奖励';
        search.setAttribute('aria-label', '筛选奖励物品');
        $('.attachment-head select', row).setAttribute('aria-label', '奖励物品');
        $('button', row).setAttribute('aria-label', '移除奖励物品');
      }
    },
  });
  for (const b of $$('header button, #gift-form footer [type=button], #gift-detail footer .primary', root)) {
    b.onclick = () => b.closest('dialog').close();
  }
  options(filter, [['', '全部状态'], ...Object.entries(states)]);
  let batches = [], page = 1, offset = 0, busy = false, pending;
  const now = () => Date.now() + offset;
  const item = row => data.items.find(i => i.key === row.key);
  const state = batch => batch.disabled ? 'restricted' : now() < batch.starts ? 'upcoming'
    : now() >= batch.expires ? 'expired' : batch.used >= batch.quantity ? 'exhausted' : 'active';
  const badge = batch => el('span', 'badge ' + state(batch), states[state(batch)]);
  const canDisable = batch => ['active', 'upcoming'].includes(state(batch));

  async function send(payload) {
    if (busy) return;
    const target = $('dialog[open]', root) || root;
    target.inert = busy = true;
    try {
      const result = await request('gifts', payload);
      offset = result.now - Date.now();
      return result;
    } catch (err) {
      if (!root.hidden) notify(err.message, true);
    } finally {
      target.inert = busy = false;
    }
  }
  editor.oncancel = detail.oncancel = event => { if (busy) event.preventDefault(); };

  function rewards(batch, full = false) {
    const list = el('div', 'quest-rewards');
    if (batch.vipDays) {
      list.append(el('span', '', 'VIP 开通或续期 ' + batch.vipDays + ' 天'));
      return list;
    }
    for (const row of batch.rewards) {
      const goods = item(row), line = el('span');
      if (goods) line.append(art(goods.art));
      line.append((goods?.name || row.key) + (row.level ? ' +' + row.level : '') + ' × ' + row.count);
      if (full && goods?.kind !== 'currency') line.append(el('small', '', row.bound ? '绑定' : '未绑定'));
      list.append(line);
      const stats = row.custom;
      if (stats && full) list.append(el('small', '', '定制伤害 ' + stats.damage + ' · 攻 / 防 / 敏 / 幸 ' + stats.base.join(' / ') + ' · 特效 ' + stats.effect));
    }
    return list;
  }
  function row(batch) {
    const name = el('div');
    name.append(el('strong', '', batch.name), el('small', '', '#' + batch.id + ' · ' + modeName(batch)));
    const progress = el('div', 'gift-progress', batch.used + ' / ' + batch.quantity);
    const meter = el('meter');
    meter.max = batch.quantity;
    meter.value = batch.used;
    progress.append(meter);
    const dates = el('div');
    dates.append(badge(batch), el('small', '', displayTime(batch.starts) + ' 起'), el('small', '', displayTime(batch.expires) + ' 止'));
    const actions = group(button('详情', () => inspect(batch.id)));
    if (canDisable(batch)) actions.append(button('停用', () => disable(batch), 'text danger'));
    return [name, rewards(batch), progress, dates, actions];
  }
  function draw() {
    if (root.hidden) return;
    $('#overview').textContent = '共 ' + batches.length + ' 批　·　可兑换 ' + batches.filter(b => state(b) === 'active').length +
      ' 批　·　每个账号每批限领一次';
    $('#gift-empty').hidden = !!batches.length;
    $('#gift-rows').hidden = !batches.length;
    const rows = batches.filter(b => (!filter.value || filter.value === state(b)) &&
      matches(query.value, b.name, '#' + b.id, modeName(b), ...b.rewards.map(r => item(r)?.name || r.key)));
    page = table($('#gift-rows'), ['兑换批次', '每份奖励', '已兑换 / 总数', '状态与有效期', '操作'], rows, page, n => {
      page = n;
      draw();
    }, row);
  }
  query.oninput = filter.onchange = () => { page = 1; draw(); };
  async function render() {
    $('#overview').textContent = '正在读取礼包批次…';
    const result = await send();
    if (result) {
      batches = result.batches;
      draw();
    } else if (!root.hidden) $('#overview').textContent = '请刷新以获取最新的兑换数据';
  }

  function rules() {
    const shared = fields.mode.value === 'shared';
    $('#gift-quantity').textContent = shared ? '总名额' : '生成数量';
    fields.quantity.max = shared ? 100000 : 1000;
    const activation = fields.vipDays.disabled ? '' : '兑换时立即开通或续期 1 至 365 天。';
    $('#gift-rule').textContent = activation + (shared ? '生成 1 张共用码，最多 100,000 人使用。' : '每批生成 1 至 1,000 张独立码，每张只能使用一次。') + '每个账号每批限领一次。';
  }
  fields.mode.onchange = rules;
  function openEditor(vip) {
    form.reset();
    $('#gift-editor-title').textContent = vip ? '生成 VIP 激活码' : '生成 SDK 礼包码';
    fields.giftName.placeholder = vip ? '如 夏日 VIP 活动' : '如 星轨启程礼包';
    fields.mode.disabled = fields.mode.parentElement.hidden = $('#gift-rewards').hidden = vip;
    fields.vipDays.disabled = fields.vipDays.parentElement.hidden = $('#gift-vip').hidden = !vip;
    rules();
    fields.expires.value = localTime(now() + 7 * 86400000);
    attachments.set(vip ? [] : [{}]);
    editor.showModal();
    fields.giftName.focus();
  }
  $('#new-gift').onclick = () => openEditor(false);
  $('#new-vip').onclick = () => openEditor(true);
  form.onsubmit = async event => {
    event.preventDefault();
    const input = {
      type: 'create', name: fields.giftName.value.trim(), mode: fields.mode.value, quantity: fields.quantity.valueAsNumber,
      starts: fields.starts.value ? new Date(fields.starts.value).getTime() : undefined,
      expires: new Date(fields.expires.value).getTime(),
      ...(fields.vipDays.disabled ? { rewards: attachments.read() } : { vipDays: fields.vipDays.valueAsNumber }),
    };
    if (!input.name) return notify('请填写批次名称', true);
    if (input.expires <= Math.max(input.starts || 0, now())) return notify('截止时间须晚于开始时间和当前时间', true);
    if (input.rewards && !input.rewards.length) return notify('请至少添加一项奖励', true);
    const period = (input.starts ? displayTime(input.starts) : '立即生效') + ' 至 ' + displayTime(input.expires);
    if (!await confirmAction(input.vipDays ? '核对 VIP 激活码' : '核对礼包奖励', '确认生成', el('strong', '', input.name),
      modeName(input) + ' · 共 ' + input.quantity + ' 份 · 每个账号限领一次', period, rewards(input, true))) return;
    // Preserve the original nonce across a lost HTTP response.
    const content = JSON.stringify(input);
    if (pending?.content !== content) pending = { content, nonce: nonce() };
    const result = await send({ ...input, nonce: pending.nonce });
    if (!result) return;
    pending = undefined;
    editor.close();
    query.value = filter.value = '';
    page = 1;
    show(result);
  };

  async function disable(batch) {
    if (!await confirmAction('停用整批兑换码', '确认停用', el('strong', '', batch.name),
      '全部未兑换名额将永久失效，已发放的奖励会保留。')) return;
    const result = await send({ type: 'disable', id: batch.id });
    if (result) show(result, detail.open);
  }
  async function inspect(id, page = 1) {
    const result = await send({ type: 'detail', id, page });
    if (result) show(result);
  }
  function show({ batch, codes: issued, claims, page, pageSize }, open = true) {
    const index = batches.findIndex(b => b.id === batch.id);
    if (index < 0) batches.unshift(batch);
    else batches[index] = batch;
    draw();
    if (!open || root.hidden) return;
    $('#gift-title').textContent = batch.name;
    const head = el('div', 'badges');
    head.append(badge(batch), '#' + batch.id + ' · ' + modeName(batch) + ' · 已兑换 ' + batch.used + ' / ' + batch.quantity);
    $('#gift-info').replaceChildren(head, el('small', '', displayTime(batch.starts) + ' 至 ' + displayTime(batch.expires)), rewards(batch, true));
    unused.parentElement.hidden = batch.mode === 'shared';
    if (!detail.open) unused.checked = batch.mode === 'single' && batch.used < batch.quantity;
    unused.onchange = () => {
      const shown = issued.filter(c => !unused.checked || !c.used);
      codes.value = shown.map(c => c.code).join('\n');
      codes.rows = Math.min(5, Math.max(1, shown.length));
      copyStatus.textContent = '共 ' + shown.length + ' 张';
      $('#gift-copy').disabled = $('#gift-download').disabled = !shown.length;
    };
    unused.onchange();
    const history = $('#gift-history');
    history.replaceChildren();
    if (!claims.length) history.append(el('p', '', '暂无兑换记录'));
    for (const claim of claims) {
      const entry = el('div');
      entry.append(playerCard(claim), el('code', '', claim.code), el('small', '', displayTime(claim.created)));
      history.append(entry);
    }
    const last = Math.ceil(batch.used / pageSize);
    const prev = button('上一页', () => inspect(batch.id, page - 1), '');
    const next = button('下一页', () => inspect(batch.id, page + 1), '');
    prev.disabled = page <= 1;
    next.disabled = page >= last;
    const pager = $('.pager', detail);
    pager.replaceChildren(prev, page + ' / ' + last, next);
    pager.hidden = last <= 1;
    $('#gift-disable').hidden = !canDisable(batch);
    $('#gift-disable').onclick = () => disable(batch);
    $('#gift-reload').onclick = () => inspect(batch.id);
    $('#gift-download').onclick = () => {
      const a = el('a');
      a.href = URL.createObjectURL(new Blob([codes.value], { type: 'text/plain' }));
      a.download = 'star-gifts-' + batch.id + '.txt';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    if (!detail.open) {
      detail.showModal();
      detail.scrollTop = 0;
    }
  }
  $('#gift-copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(codes.value);
      copyStatus.textContent = '已复制';
    } catch {
      codes.focus();
      codes.select();
      copyStatus.textContent = '已选中，请手动复制';
    }
  };
  return { render };
}
