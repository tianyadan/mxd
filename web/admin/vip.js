import { $, el, options, playerCard, confirmAction } from './ui.js';

const time = value => new Date(value).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false });
const nonce = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');

export function vipStatus({ vip, membership: { trial, until, rank, xp } }) {
  if (vip) return 'VIP ' + vip + (trial ? ' 体验' : '');
  if (until) return '已到期 · VIP ' + rank;
  return xp ? '未激活 · VIP ' + rank : '未开通';
}

export function createVipEditor(data, save) {
  const dialog = $('#vip-dialog'), form = $('#vip-form');
  const { level, days } = form.elements;
  const preview = $('#vip-preview');
  let pending;
  return (user, grant) => {
    const { trial, rank, until, xp, nextDecayAt } = user.membership;
    form.reset();
    $('#vip-title').textContent = grant ? '赠送 VIP' : '修改 VIP 等级';
    $('#vip-player').replaceChildren(playerCard(user));
    const current = $('#vip-current');
    current.replaceChildren(el('strong', '', vipStatus(user) + '　·　正式成长值 ' + xp));
    if (trial) current.append(el('small', '', '正式 VIP ' + rank + '，体验至 ' + time(trial.until) + '（北京时间）'));
    if (until && until !== trial?.until) current.append(el('small', '', '到期时间 ' + time(until) + '（北京时间）'));
    if (nextDecayAt) current.append(el('small', '', '下次扣减 ' + time(nextDecayAt) + '（北京时间）'));
    const minimum = grant ? Math.max(user.vip, rank) : 1;
    options(level, data.vipThresholds.map((_, i) => [i + 1, 'VIP ' + (i + 1)]), String(grant ? minimum : rank));
    for (const option of level.options) option.disabled = Number(option.value) < minimum;
    days.disabled = days.parentElement.hidden = !grant;
    level.parentElement.classList.toggle('wide', !grant);
    const submit = $('button.primary', form);
    submit.textContent = grant ? '核对赠送' : '核对修改';

    function review() {
      const target = Number(level.value);
      const value = target === rank ? xp : data.vipThresholds[target - 1];
      const lower = target < rank;
      preview.classList.toggle('downgrade', lower);
      submit.disabled = !grant && target === rank;
      const result = (lower ? '降级至 ' : '正式 ') + 'VIP ' + target + '　·　成长值 ' + xp + ' → ' + value;
      let terms;
      if (grant) {
        const duration = days.valueAsNumber;
        const expiry = user.vip ? '从原到期时间顺延，至 ' + time(until + duration * 86400000) + '（北京时间）。' : '确认后立即生效。';
        terms = days.validity.valid ? '赠送 ' + duration + ' 天，' + expiry : '请输入 1 至 365 之间的整数天数。';
        if (trial) terms += '剩余体验时间立即转为正式会员时间。';
        if (minimum > 1) terms += '赠送不能降低当前正式或体验等级。';
      } else {
        terms = trial ? '只调整正式等级，体验等级和期限保持不变。' : user.vip
          ? '新等级立即生效，原到期时间保持不变。' : '仅调整保留等级，特权仍未激活。';
      }
      preview.replaceChildren(el('strong', '', result), el('p', '', terms));
      return { result, terms };
    }
    form.oninput = review;
    review();
    form.onsubmit = async event => {
      event.preventDefault();
      const { result, terms } = review();
      const input = { type: grant ? 'vipGrant' : 'vipLevel', id: user.id, vipKey: user.vipKey, level: Number(level.value) };
      if (grant) input.days = days.valueAsNumber;
      const action = grant ? '赠送' : '修改';
      if (!await confirmAction('核对 VIP ' + action, '确认' + action, playerCard(user), el('strong', '', result), terms)) return;
      const content = JSON.stringify(input);
      if (pending?.content !== content) pending = { content, nonce: nonce() };
      if (await save({ ...input, nonce: pending.nonce }, user.name + ' 的 VIP 已' + action)) {
        pending = undefined;
        dialog.close();
      }
    };
    dialog.showModal();
  };
}
