import { $, $$ } from './ui.js';

const steps = {
  setup: ['首次设置管理员', '创建并进入管理台', '密保答案可用于重置密码，请妥善保管。'],
  login: ['运营管理台', '进入管理台', '请使用管理员账号登录。'],
  question: ['找回密码', '查看密保问题', '请输入首次设置时使用的管理员账号。'],
  reset: ['重置密码', '确认重置密码', '设置新密码并回答密保问题。重置后需要重新登录。'],
  local: ['等待管理员设置', '重新检查', '请在开服电脑打开 http://127.0.0.1:4173/admin/ 完成首次设置。如已改端口，请使用实际端口。远程服务器可通过 SSH 本地端口转发访问。'],
  retry: ['运营管理台', '重新加载', ''],
};

export function startLogin(request, enter) {
  const form = $('#login'), fields = form.elements;
  const error = $('[role=alert]', form), submit = $('button.primary', form), change = $('#login-switch');

  function show(mode, note, question) {
    const account = fields.account.value;
    form.reset();
    form.dataset.mode = mode;
    error.textContent = '';
    const [title, action, description] = steps[mode];
    $('h1', form).textContent = title;
    $('#login-note').textContent = note || description;
    for (const label of $$('[data-modes]', form)) {
      const hide = !label.dataset.modes.split(' ').includes(mode);
      label.hidden = $('input', label).disabled = hide;
    }
    fields.account.value = account;
    fields.account.readOnly = mode === 'reset';
    fields.password.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
    fields.password.placeholder = mode === 'login' ? '请输入密码' : '8–128 个字符';
    $('#password-label').textContent = mode === 'reset' ? '新密码' : '密码';
    $('#recovery-question').textContent = question || '密保答案';
    submit.textContent = action;
    submit.hidden = false;
    change.hidden = !['login', 'question', 'reset'].includes(mode);
    change.textContent = mode === 'login' ? '忘记密码？' : '返回登录';
  }

  async function check() {
    const { initialized, authenticated, canSetup } = await request('auth/status');
    if (authenticated) await enter();
    else show(initialized ? 'login' : canSetup ? 'setup' : 'local');
  }

  change.onclick = () => show(form.dataset.mode === 'login' ? 'question' : 'login');
  form.onsubmit = async event => {
    event.preventDefault();
    if (form.inert) return;
    const mode = form.dataset.mode;
    const data = Object.fromEntries(new FormData(form));
    if (data.confirmPassword !== undefined && data.password !== data.confirmPassword) {
      error.textContent = '两次输入的密码不一致';
      fields.confirmPassword.focus();
      return;
    }
    error.textContent = '';
    form.inert = submit.disabled = true;
    submit.textContent = '正在处理…';
    try {
      if (mode === 'local' || mode === 'retry') await check();
      else {
        const result = await request('auth/' + mode, data);
        if (mode === 'question') show('reset', '', result.question);
        else if (mode === 'reset') show('login', '密码已重置，请用新密码登录。');
        else {
          form.reset();
          try { await enter(); }
          catch (err) {
            show(err.status === 401 ? 'login' : 'retry');
            throw err;
          }
        }
      }
    } catch (err) {
      if (err.status === 409) show('login');
      error.textContent = err.message;
    } finally {
      form.inert = submit.disabled = false;
      submit.textContent = steps[form.dataset.mode][1];
    }
  };
  check().catch(err => {
    show('retry');
    error.textContent = err.message;
  });
}
