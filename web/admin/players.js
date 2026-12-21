import { $, el, button, group, matches, segments, table, options, playerCard, confirmAction } from './ui.js';
import { createVipEditor, vipStatus } from './vip.js';

const modes = { mute: '禁言', pve: '禁止 PVE', pvp: '禁止 PVP', login: '禁止登录' };
const active = user => Object.keys(modes).filter(mode => user.until[mode] > Date.now());
const timestamp = time => new Date(time).toLocaleString('zh-CN', { hour12: false });

export function createPlayers(data, save, compose) {
  const editVip = createVipEditor(data, save);
  const chosenCards = new Map();
  const search = $('#player-query'), form = $('#restrict'), dialog = $('#restrict-dialog');
  const { mode, duration, unit } = form.elements;
  let status = '', page = 1;
  options(mode, Object.entries(modes));

  async function restrict(user, action, minutes) {
    const kick = action === 'kick';
    const verb = kick ? '踢下线' : (minutes ? '设置' : '解除') + modes[action];
    const detail = kick ? '此玩家将断开连接，之后仍可重新登录。'
      : minutes ? '从现在起持续 ' + minutes.toLocaleString() + ' 分钟。此设置会替换同类限制。'
      : '该限制将立即解除。';
    if (!await confirmAction(verb, '确认' + verb, playerCard(user), detail)) return;
    const ok = await save({ type: 'restrict', id: user.id, mode: action, minutes });
    if (ok && dialog.open) dialog.close();
  }
  function open(user) {
    form.reset();
    $('#restrict-player').replaceChildren(playerCard(user));
    const current = $('#active-restrictions');
    current.replaceChildren();
    for (const action of active(user)) {
      const row = el('div', 'bar');
      row.append(el('strong', '', modes[action]), el('small', '', '至 ' + timestamp(user.until[action])),
        button('解除', () => restrict(user, action, 0)));
      current.append(row);
    }
    if (!current.childElementCount) current.append(el('small', '', '当前无限制'));
    const minutes = () => duration.valueAsNumber * Number(unit.value);
    const preview = () => {
      duration.max = Math.floor(5256000 / Number(unit.value));
      $('#until').textContent = duration.validity.valid ? '预计于 ' + timestamp(Date.now() + minutes() * 60000) + ' 自动解除（本地时间）'
        : '请输入 1 至 ' + duration.max + ' 之间的整数';
    };
    duration.oninput = unit.onchange = preview;
    preview();
    form.onsubmit = e => { e.preventDefault(); restrict(user, mode.value, minutes()); };
    dialog.showModal();
  }
  function row(user) {
    const state = user.online ? el('span', 'badge active', '在线') : el('span', 'badge', '离线');
    const limits = el('div', 'badges');
    for (const action of active(user)) {
      const pill = el('span', 'badge restricted', modes[action]);
      pill.title = '至 ' + timestamp(user.until[action]);
      limits.append(pill);
    }
    const level = el('div', 'badges');
    const membership = el('div', 'membership');
    membership.append(el('span', user.vip ? 'badge member' : 'badge', vipStatus(user)));
    if (user.membership.trial) membership.append(el('small', '', '正式 VIP ' + user.membership.rank));
    if (user.vip || user.membership.until || user.membership.xp)
      membership.append(el('small', '', '成长值 ' + user.membership.xp));
    level.append('Lv.' + user.level, membership);
    const card = el('select');
    card.setAttribute('aria-label', '选择 VIP 体验卡等级和天数');
    options(card, data.items.filter(item => item.kind === 'vipCard').map(item => [item.key, item.name.replace('VIP 体验卡 · ', '')]), chosenCards.get(user.id));
    card.onchange = () => chosenCards.set(user.id, card.value);
    const actions = el('div','player-actions');
    const account = group(button('发邮件', () => compose(user)), button('限制管理', () => open(user)));
    if (user.online) account.append(button('踢下线', () => restrict(user, 'kick', 0), 'text danger'));
    actions.append(account, group(button('赠送 VIP', () => editVip(user, true), 'text caramel'),
      button('修改 VIP 等级', () => editVip(user, false))), group(card,button('发 VIP 体验卡', () => compose(user, card.value))));
    return [playerCard(user), level, state, limits.childElementCount ? limits : '—', actions];
  }
  function render() {
    const online = data.users.filter(u => u.online).length;
    $('#overview').textContent = '共 ' + data.users.length + ' 名玩家　·　' + online + ' 人在线';
    $('#player-sync').textContent = '更新于 ' + data.updated + '　·　每 20 秒刷新';
    segments($('#presence'), status, next => { status = next; page = 1; render(); });
    const users = data.users.filter(u => matches(search.value, u.name, u.id)
      && (!status || (status === 'restricted' ? active(u).length : u.online === (status === 'online'))))
      .sort((a, b) => Number(b.online) - Number(a.online));
    page = table($('#players'), ['玩家名称 / ID', '等级 / VIP', '状态', '生效中的限制', '操作'], users, page, n => {
      page = n;
      render();
    }, row);
  }
  search.oninput = () => { page = 1; render(); };
  return render;
}
