import { $, el, button, group, matches, segments, table, options, playerCard, confirmAction } from './ui.js';

const modes = { mute: '禁言', pve: '禁止 PVE', pvp: '禁止 PVP', login: '禁止登录' };
const active = user => Object.keys(modes).filter(mode => user.until[mode] > Date.now());
const timestamp = time => new Date(time).toLocaleString('zh-CN', { hour12: false });

export function createPlayers(data, save, compose) {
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
  async function setVip(user) {
    const input=el('input');
    Object.assign(input,{type:'number',min:'0',max:'99',step:'1',required:true,value:String(user.vip)});
    input.setAttribute('aria-label','VIP 等级');
    const label=el('label','','VIP 等级（0 至 99）');
    label.append(input);
    if(await confirmAction('登记 VIP 等级','保存',playerCard(user),label,'用于名人堂排行，不开通付费特权。')) {
      await save({type:'vip',id:user.id,level:input.valueAsNumber});
    }
  }
  function row(user) {
    const state = user.online ? el('span', 'badge active', '在线') : el('span', 'badge', '离线');
    const limits = el('div', 'badges');
    for (const action of active(user)) {
      const pill = el('span', 'badge restricted', modes[action]);
      pill.title = '至 ' + timestamp(user.until[action]);
      limits.append(pill);
    }
    const actions = group(button('发邮件', () => compose(user)), button('限制管理', () => open(user)));
    if (user.online) actions.append(button('踢下线', () => restrict(user, 'kick', 0), 'text danger'));
    return [playerCard(user), group(el('span','','Lv.' + user.level),button('VIP '+user.vip,()=>setVip(user))), state, limits.childElementCount ? limits : '—', actions];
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
