import { $, el, art, options, matches, notify, playerCard, confirmAction } from './ui.js';
import { createAttachments } from './attachments.js';

const nonce = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');

export function createMail(data, save) {
  const form = $('#mail');
  const { subject, body, order } = form.elements;
  const recipient = $('#recipient'), search = $('#recipient-query');
  const attachments = $('#attachments');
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

  const editor = createAttachments(data, {
    mail: true, list: attachments, counter: $('#attachment-count'), add: $('#add-attachment'),
    onChange(used) {
      $('#mail-empty').hidden = !!attachments.childElementCount;
      $('#payment').hidden = !used.has('currency:diamonds');
      if ($('#payment').hidden) order.value = '';
    },
  });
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
    editor.set();
    pending = undefined;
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
      type: 'mail', id: target.id, subject: subject.value.trim(), body: body.value.trim(), attachments: editor.read(),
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
    editor.refresh();
  }
  async function address(player, itemKey) {
    if (itemKey) {
      const item = itemFor(itemKey);
      if (dirty() && !await confirmAction('替换邮件草稿', '新建邮件', playerCard(player),
        '当前草稿将被清空，并添加一张绑定的' + item.name + '。')) return false;
      clear();
      subject.value = item.name;
      body.value = '请领取附件后在背包中使用。' + item.description;
      editor.set([{ key: item.key, count: 1, bound: true }]);
    } else if (dirty() && player.id !== recipient.value &&
      !await confirmAction('更换草稿收件人', '使用此收件人', playerCard(player), '将保留现有标题、正文与附件。')) return false;
    search.value = '';
    recipients(player.id);
    return true;
  }
  return { render, dirty, address };
}
