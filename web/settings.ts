import { visibleLook } from '../assets/scripts/online/suits';
import { stats, xpNeeded } from '../assets/scripts/online/progression';
import type { Snapshot } from '../assets/scripts/online/protocol';
import { avatarHtml } from './avatar';
import { safe, pic } from './views';
import { prefs, changes, saveSettings, type Preferences } from './preferences';

const options = (key: keyof Preferences, label: string, choices: string[][]) =>
  `<div class="ms-row"><span>${label}</span><div class="ms-options">${choices.map(([v,name]) =>
    `<button data-setting="${key}" data-value="${v}">${name}</button>`).join('')}</div></div>`;
const check = (key: keyof Preferences, name: string) =>
  `<button class="ms-check" data-setting="${key}"><i></i>${name}</button>`;
const slider = (key: 'volume'|'alerts'|'music', name: string) =>
  `<label class="ms-row"><span>${name}</span><input aria-label="${name}" type="range" min="0" max="100" data-volume="${key}"><b></b></label>`;
const soundSettings = () => `${slider('volume','游戏音效')}${slider('music','场景音乐')}${slider('alerts','提醒音量')}`;
function preferences() {
  return `${options('quality','画面品质',[['low','流畅'],['medium','标准'],['high','高清']])}
    ${options('fps','帧率上限',[['30','低帧率 30'],['60','高帧率 60']])}
    ${soundSettings()}
    ${check('monitor','性能监控　F3')}`;
}
function profile(p: Snapshot['profile']) {
  const xp = xpNeeded(p.level);
  return `<div class="ms-profile"><div class="ms-portrait">${avatarHtml(visibleLook(p), 'face')}<b>Lv.${p.level}</b></div>
    <div><h3>${safe(p.name)}</h3><strong>战力 ${stats(p).power}</strong>
    <div class="ms-xp"><i style="width:${Math.min(100,100*p.xp/(xp || 1))}%"></i><span>${xp ? p.xp + ' / ' + xp : '已满级'}</span></div></div></div>
    <div class="ms-save"><b>冒险档案</b>　已保存在本服<br>换设备时登录同一账号即可继续。</div>
    <div class="ms-account"><button data-go="fullscreen" class="ms-action">切换全屏</button><button data-go="logout" class="ms-action amber">切换账号</button></div>`;
}
export function settingsMarkup(s?: Snapshot) {
  const tabs = s ? ['基础','战斗','提醒'] : ['战斗','画面','提醒'];
  const display = `<div class="ms-display">${preferences()}</div>`;
  const battle = `<div class="ms-grid">${check('assist', '自动预选目标')}${check('trails','投射拖尾')}
    ${check('petals','大厅飘雪特效')}${check('monitor','性能监控　F3')}</div>
    ${soundSettings()}`;
  const notices = `<div class="ms-grid">${check('turn','我的回合提示音')}${check('countdown','最后 3 秒提示音')}
    ${check('warning','敌方预警气泡')}${check('notifications','后台回合通知')}</div>
    <div class="ms-info" role="status"></div>`;
  const pages = s ? [`<div class="ms-columns"><div>${profile(s.profile)}</div>${display}</div>`,battle,notices] :
    [battle,display,notices];
  return `<div class="ms-box ${s ? 'camp' : 'fight'}" role="dialog" aria-modal="true" aria-label="${s?'系统设置':'战斗设置'}">
    <div class="ms-header">${pic('ui/settings')}${s?'系统设置':'战斗设置'}</div>
    <button class="ms-close" aria-label="关闭设置" ${s?'data-go="dismiss"':''}>×</button>
    <nav>${tabs.map((name,i) => `<button data-tab="${i}">${name}</button>`).join('')}</nav>
    <div class="ms-body">${pages.map((html,i)=>`<div data-page="${i}">${html}</div>`).join('')}</div>
    ${s ? '' : '<div class="ms-foot"><button class="mb-exit ms-action red">退出战斗</button><span>回合计时继续</span><button class="mb-return ms-action">继续战斗</button></div>'}
  </div>`;
}

export function bindSettings(root: HTMLElement, defaultAim: boolean, signal: AbortSignal) {
  let tab = 0;
  const note = root.querySelector<HTMLElement>('.ms-info')!;
  const show = () => {
    root.querySelectorAll<HTMLElement>('[data-page]').forEach(e => e.hidden = Number(e.dataset.page) !== tab);
    root.querySelectorAll<HTMLElement>('[data-tab]').forEach(e => e.setAttribute('aria-pressed', String(Number(e.dataset.tab) === tab)));
    root.querySelectorAll<HTMLButtonElement>('[data-setting]').forEach(e => {
      const value = prefs[e.dataset.setting as keyof Preferences] ?? defaultAim;
      e.setAttribute('aria-pressed', String(String(value) === (e.dataset.value ?? 'true')));
    });
    root.querySelectorAll<HTMLInputElement>('[data-volume]').forEach(el => {
      el.value = String(prefs[el.dataset.volume as 'alerts'|'volume'|'music']);
      el.style.setProperty('--fill', el.value + '%');
      el.nextElementSibling!.textContent = el.value;
    });
  };
  root.onclick = async ev => {
    const button = (ev.target as Element).closest('button');
    if (!button) return;
    if (button.dataset.tab) { tab = Number(button.dataset.tab); show(); return; }
    const k = button.dataset.setting as keyof Preferences;
    if (!k) return;
    if (k === 'notifications' && !prefs.notifications) {
      try {
        if (!window.isSecureContext || !('Notification' in window)) throw Error();
        if (await Notification.requestPermission() !== 'granted') {
          note.textContent = '浏览器未授权，请在网站权限中允许通知。'; return;
        }
        note.textContent = '';
      } catch { note.textContent = '当前浏览器或连接不支持系统通知，请使用 HTTPS 访问。'; return; }
    }
    const v = button.dataset.value;
    saveSettings({[k]: k === 'fps' ? Number(v) : v ?? !(prefs[k] ?? defaultAim)});
  };
  root.oninput = e => {
    const input = e.target as HTMLInputElement;
    if (input.dataset.volume) saveSettings({ [input.dataset.volume]: Number(input.value) });
  };
  changes.addEventListener('change', show, {signal});
  show();
}
