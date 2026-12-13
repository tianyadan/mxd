import { $, $$, el, art, clone, options, matches, notify, playerCard, confirmAction } from './ui.js';
import { kinds, weaponEditor, readWeapon } from './catalog.js';

const nonce = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');

export function createMail(data, save) {
  const form = $('#mail');
  const { subject, body, order } = form.elements;
  const recipient = $('#recipient'), search = $('#recipient-query'), add = $('#add-attachment');
  const attachments = $('#attachments');
  const rows = () => $$('.attachment', attachments);
  const picker = row => $('.attachment-head select', row);
  const itemFor = key => data.items.find(i => i.key === key);
  const user = () => data.users.find(u => u.id === recipient.value);
  const dirty = () => !!(subject.value || body.value || attachments.childElementCount);
  let pending;

  function playerDetails() {
    const target = user();
    const card = $('#recipient-card');
    card.hidden = !target;
    card.replaceChildren(...(target ? [playerCard(target)] : []));
  }
  function recipients(id = recipient.value) {
    const users = data.users.filter(u => matches(search.value, u.id, u.name));
    const hint = users.length ? '请选择收件人' : '没有符合条件的玩家';
    options(recipient, [['', hint], ...users.map(u => [u.id, u.name + ' · ' + u.id])], id);
    playerDetails();
  }
  recipient.onchange = playerDetails;
  search.oninput = () => recipients('');

  function sync() {
    const entries = rows();
    const used = new Set(entries.map(row => picker(row).value));
    for (const row of entries) {
      const select = picker(row);
      for (const option of select.options) {
        option.disabled = !!option.value && !option.selected && used.has(option.value);
      }
    }
    $('#attachment-count').textContent = entries.length + ' / 8';
    $('#mail-empty').hidden = !!entries.length;
    add.disabled = entries.length >= 8;
    $('#payment').hidden = !used.has('currency:diamonds');
    if ($('#payment').hidden) order.value = '';
  }
  function refreshChoices(row) {
    const select = picker(row), value = select.value;
    const query = $('input[type=search]', row).value;
    const prompt = new Option(value ? '重新筛选' : '请选择物品', '');
    select.replaceChildren(prompt);
    const groups = new Map();
    for (const item of data.items) {
      if (!matches(query, item.name, item.key, kinds[item.kind] || item.kind)) continue;
      if (!groups.has(item.kind)) {
        const group = el('optgroup');
        group.label = kinds[item.kind] || item.kind;
        groups.set(item.kind, group);
        select.append(group);
      }
      groups.get(item.kind).append(new Option(item.name + ' · ' + item.key, item.key));
    }
    if (!groups.size) prompt.textContent = '未找到物品，请更换关键词';
    select.value = itemFor(value) ? value : '';
  }
  function addAttachment() {
    const row = clone('#attachment-template');
    const select = picker(row), count = $('input[type=number]', row), bound = $('.bound', row);
    const level = $('.enhance select', row), customize = $('.customize input', row);
    const query = $('input[type=search]', row);
    query.oninput = () => { refreshChoices(row); sync(); };
    options(level, Array.from({ length: 13 }, (_, i) => [i, '+' + i]));
    refreshChoices(row);
    $('button', row).onclick = () => { row.remove(); sync(); };
    select.onchange = () => {
      const item = itemFor(select.value);
      query.hidden = !!item;
      query.value = '';
      refreshChoices(row);
      $('.thumb', row).replaceChildren(...(item ? [art(item.art)] : []));
      count.disabled = !item?.stack;
      count.value = 1;
      bound.disabled = !item || item.kind === 'currency';
      bound.checked = !bound.disabled;
      $('.enhance', row).hidden = $('.customize', row).hidden = !item?.weapon;
      level.value = 0;
      customize.checked = false;
      $('.weapon', row)?.remove();
      if (item?.weapon) {
        const editor = weaponEditor(item.weapon, data.items, level);
        customize.onchange = () => { editor.hidden = editor.disabled = !customize.checked; };
        customize.onchange();
        row.append(editor);
      }
      sync();
    };
    attachments.append(row);
    select.onchange();
    query.focus();
  }
  add.onclick = addAttachment;

  function read(row) {
    const key = picker(row).value;
    const entry = { key, count: $('input[type=number]', row).valueAsNumber, bound: $('.bound', row).checked };
    if (itemFor(key).weapon) {
      entry.level = Number($('.enhance select', row).value);
      if ($('.customize input', row).checked) entry.custom = readWeapon($('.weapon', row));
    }
    return entry;
  }
  function summary(entry) {
    const item = itemFor(entry.key), stats = entry.custom;
    const line = el('div', 'identity');
    const desc = el('div');
    const title = item.name + (entry.level !== undefined ? ' +' + entry.level : '') + ' × ' + entry.count;
    desc.append(el('strong', '', title + (entry.bound ? '　绑定' : '　未绑定')), el('code', '', item.key));
    if (stats) desc.append(el('small', '', '定制伤害 ' + stats.damage + ' · 攻 / 防 / 敏 / 幸 ' + stats.base.join(' / ') + ' · 特效 ' + stats.effect));
    line.append(art(item.art, 'thumb'), desc);
    return line;
  }
  function clear() {
    form.reset();
    search.value = '';
    recipients('');
    attachments.replaceChildren();
    pending = undefined;
    sync();
  }
  $('#clear-mail').onclick = async () => {
    if (!dirty() || await confirmAction('清空邮件草稿', '确认清空', '收件人、标题、正文和所有附件都将清空。')) clear();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const target = user();
    if (!target) return notify('请选择收件人', true);
    if (!subject.value.trim()) return notify('请填写邮件标题', true);
    if (!body.value.trim() && !attachments.childElementCount) return notify('请填写邮件正文或添加附件', true);
    const mail = {
      type: 'mail', id: target.id, subject: subject.value.trim(), body: body.value.trim(), attachments: rows().map(read),
    };
    if (order.value.trim()) {
      if (mail.attachments.length !== 1) return notify('充值订单只能发放钻石', true);
      mail.order = order.value.trim();
    }
    if (!await confirmAction(mail.order ? '确认已收款 · ' + mail.order : '核对收件人和邮件', '确认发送', playerCard(target),
      el('strong', '', mail.subject), el('p', 'body-preview', mail.body), ...mail.attachments.map(summary))) return;
    // A retry after a lost response must not grant a second set of rewards.
    const content = JSON.stringify(mail);
    if (pending?.content !== content) pending = { content, nonce: nonce() };
    if (await save({ ...mail, nonce: pending.nonce }, '邮件已发送给 ' + target.name)) clear();
  };
  function render() {
    $('#overview').textContent = '按玩家名称或 ID 指定一位收件人，可向离线玩家发放奖励。';
    recipients();
    for (const row of rows()) refreshChoices(row);
    sync();
  }
  async function address(player) {
    if (dirty() && player.id !== recipient.value &&
      !await confirmAction('更换草稿收件人', '使用此收件人', playerCard(player), '将保留现有标题、正文与附件。')) return false;
    search.value = '';
    recipients(player.id);
    return true;
  }
  return { render, dirty, address };
}
