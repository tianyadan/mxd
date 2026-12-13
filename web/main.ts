import { isGender } from '../assets/scripts/online/look';
import QRCode from 'qrcode';
import { dungeons } from '../assets/scripts/online/arena';
import { canEnter, extensions } from '../assets/scripts/online/progression';
import {
  CONTENT_VERSION,
  difficultyNames,
  tactics,
  type Command,
  type CampTransport,
  type Snapshot,
  type Selection,
  type Tactic,
  type Room,
} from '../assets/scripts/online/protocol';
import { BrowserCamp, requestId, ServiceError } from './transport';
import { BattleView } from './battle';
import { preloadAvatar } from './avatar';
import { animateTown } from './town-life';
import { Inventory, type Tab } from './inventory';
import { entrance, town, arrival, team, result, atlas, safe, button, pic, number, art, getDungeon, stageArt } from './views';

const host = document.querySelector<HTMLElement>('#stage')!;
const view = document.querySelector<HTMLElement>('#view')!;
const panel = document.querySelector<HTMLElement>('#panel')!;
const dialog = document.querySelector<HTMLElement>('#dialog')!;
const notice = document.querySelector<HTMLElement>('#notice')!;
const loading = document.querySelector<HTMLElement>('#loading')!;
const client: CampTransport = new BrowserCamp();
const inviteCode = new URLSearchParams(location.search).get('room') ?? '';
let invitation = /^\d{5}$/.test(inviteCode) ? inviteCode : '';
let session: Snapshot | undefined, inventory: Inventory | undefined, battle: BattleView | undefined;
let stopTown: (() => void) | undefined;
let register = false,
  picking = false,
  unsubscribe: (() => void) | undefined;
let selection: Selection = { dungeon: dungeons[0]!.id, practice: false, stage: 1 };
let lastView = '',
  lastKey = '',
  noticeTimer = 0,
  phaseTimer = 0,
  loadToken = '',
  finalToken = '';
let syncPending = false,
  disconnected = false;
let chain = Promise.resolve();

function fit() {
  const scale = Math.min(document.documentElement.clientWidth / 1280, document.documentElement.clientHeight / 720);
  host.style.transform = 'translate(-50%, -50%) scale(' + scale + ')';
}
fit();
window.addEventListener('resize', fit);
document.addEventListener('contextmenu', (e) => {
  if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
});
function toast(message: string) {
  clearTimeout(noticeTimer);
  notice.hidden = false;
  notice.textContent = message;
  noticeTimer = window.setTimeout(() => (notice.hidden = true), 3100);
}
function dismiss() {
  dialog.hidden = true;
  dialog.innerHTML = '';
}
function popup(title: string, html: string, form = '') {
  dialog.innerHTML = `<form class="paper pop" id="${form}" aria-label="${title}">
    <button type="button" data-go="dismiss" class="pop-close" aria-label="关闭">${pic('ui/close')}</button>
    <h2>${title}</h2>${html}</form>`;
  dialog.hidden = false;
}
function closeBag() {
  inventory?.destroy();
  inventory = undefined;
  panel.hidden = true;
}
function reset() {
  stopTown?.();
  stopTown = undefined;
  unsubscribe?.();
  unsubscribe = undefined;
  session = undefined;
  lastKey = '';
  lastView = '';
  picking = false;
  loadToken = '';
  finalToken = '';
  battle?.destroy();
  battle = undefined;
  closeBag();
  dismiss();
  clearTimeout(phaseTimer);
  phaseTimer = 0;
  loading.hidden = true;
  view.innerHTML = entrance(register, invitation);
}
function errorText(e: unknown) {
  return e instanceof Error ? e.message : '营地响应异常';
}
function failure(e: unknown) {
  if (e instanceof ServiceError && e.status === 401) reset();
  if (e instanceof ServiceError && e.status === 0) disconnected = true;
  toast(errorText(e));
}
function show(markup: string) {
  if (markup === lastView) return;
  stopTown?.();
  stopTown = undefined;
  lastView = markup;
  view.innerHTML = markup;
  const scene = view.querySelector<HTMLCanvasElement>('.town-life');
  if (scene) stopTown = animateTown(scene);
}
function loadStage(r: Room) {
  show(arrival(r));
  if (r.token === loadToken || r.seats.find((s) => s.id === session!.self)?.loaded) return;
  loadToken = r.token;
  const key = number(getDungeon(r.dungeon));
  const assets = [
    stageArt(r, r.phase === 'transition' ? 2 : r.stage),
    'boss/' + key,
    'mob/' + key,
    ...(key === '02' ? ['boss/02-night'] : []),
    ...(r.trial ? ['relic/' + r.trial] : []),
  ];
  const preload = assets.map(
    (path) =>
      new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve();
        img.onerror = () => reject(Error('加载场景失败'));
        img.src = art(path);
      }),
  );
  Promise.all([...preload, ...r.seats.map(m => preloadAvatar(m.look)), new Promise((done) => setTimeout(done, 800))])
    .then(() => {
      if (session?.room?.token === r.token) return send({ type: 'loaded', token: r.token });
    })
    .catch((e) => {
      loadToken = '';
      toast(errorText(e));
    });
}
function render() {
  if (!session) return;
  const s = session,
    r = s.room;
  if (r && r.phase !== 'lobby') {
    picking = false;
    closeBag();
  }
  if (r?.arena && battle && r.phase !== 'battle' && finalToken !== r.token) {
    battle.update(r.arena, s.self, 0, '', r);
    finalToken = r.token;
    phaseTimer = window.setTimeout(() => {
      phaseTimer = 0;
      render();
    }, r.playbackMs + 200);
    return;
  }
  if (phaseTimer) return;
  if (r?.phase === 'battle' && r.arena) {
    if (!battle) {
      stopTown?.();
      stopTown = undefined;
      lastView = '';
      view.innerHTML = '';
      dismiss();
      battle = new BattleView(
        view,
        (input) => send({ type: 'play', token: session!.room!.token, input }),
        () => go('askleave'),
        (paused) => send({ type: 'pause', paused }),
      );
    }
    battle.update(r.arena, s.self, r.remainingMs, r.chargingId, r);
    return;
  }
  if (battle) {
    battle.destroy();
    battle = undefined;
    view.innerHTML = '';
    lastView = '';
  }
  if (r?.phase === 'loading' || r?.phase === 'transition') loadStage(r);
  else if (r?.phase === 'result') show(result(r, r.owner === s.self));
  else if (picking) show(atlas(s, selection));
  else if (r) show(team(s));
  else show(town(s));
}
function receive(next: Snapshot) {
  const before = session?.room;
  const joined = before?.code !== next.room?.code;
  if (joined || before?.phase !== next.room?.phase || session?.self !== next.self) {
    picking = false;
    dismiss();
    closeBag();
    if (phaseTimer) {
      clearTimeout(phaseTimer);
      phaseTimer = 0;
    }
  }
  if (before?.owner === session?.self && next.room && next.room.owner !== next.self) picking = false;
  if (disconnected) {
    disconnected = false;
    toast('已重新连接营地');
  }
  session = next;
  loading.hidden = true;
  if (lastKey !== next.profileKey) {
    lastKey = next.profileKey;
    inventory?.update(next.profile);
  }
  render();
  if (!unsubscribe) unsubscribe = client.subscribe(refresh);
  if (invitation) {
    const code = invitation;
    invitation = '';
    history.replaceState(null, '', location.pathname);
    if (!next.room) go('join:' + code);
  }
}
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const work = chain.then(task);
  chain = work.then(
    () => {},
    () => {},
  );
  return work;
}
function refresh() {
  if (syncPending || !session) return;
  syncPending = true;
  void enqueue(async () => {
    if (session) receive(await (disconnected ? client.resume() : client.state()));
  })
    .catch(failure)
    .finally(() => (syncPending = false));
}
function send(command: Command) {
  if (!session) return Promise.reject(Error('请先登录'));
  const envelope = {
    version: CONTENT_VERSION,
    nonce: requestId(),
    room: session.room?.code ?? '',
    revision: session.room?.revision ?? 0,
    command,
  };
  const user = session.self;
  return enqueue(async () => {
    if (session?.self !== user) throw Error('会话已经切换');
    // A blur can queue a charge cancellation immediately before visibilitychange.
    // Pause the resulting single-player state, never a room entered in the meantime.
    if (command.type === 'pause' && session.room?.code === envelope.room && session.room.phase === 'battle') {
      envelope.revision = session.room.revision;
    }
    try {
      receive(await client.command(envelope));
    } catch (error) {
      if (error instanceof ServiceError && [0, 401].includes(error.status)) failure(error);
      else refresh();
      throw error;
    }
  });
}
async function enter(form: HTMLFormElement, values: FormData) {
  const submit = form.querySelector<HTMLButtonElement>('.enter-btn')!;
  if (submit.disabled) return;
  const gender = values.get('gender');
  if (register && !isGender(gender)) return toast('请先选择角色性别');
  submit.disabled = true;
  try {
    const snapshot = await client.enter(
      register ? 'register' : 'login',
      String(values.get('name')),
      String(values.get('password')),
      isGender(gender) ? gender : undefined,
    );
    notice.hidden = true;
    receive(snapshot);
  } finally {
    submit.disabled = false;
  }
}
const passwordField =
  '<input type="password" autocomplete="off" name="pass" maxlength="32" placeholder="房间密码（可留空）">';
const submit = (label: string) => `<button class="wood">${label}</button>`;
function pick(id?: string) {
  const s = session!,
    r = s.room;
  const next =
    id ??
    r?.dungeon ??
    dungeons.find((d) => !s.profile.cleared[d.id] && canEnter(s.profile, d.id))?.id ??
    selection.dungeon;
  selection = {
    dungeon: next, practice: r?.practice ?? false, stage: r?.stage ?? 1,
    difficulty: r?.difficulty ?? 'easy', trial: r?.trial ?? '',
  };
  picking = true;
  render();
}
function openInventory(tab: Tab) {
  closeBag();
  panel.hidden = false;
  inventory = new Inventory(
    panel,
    tab,
    (action) => send({ type: 'edit', profileKey: session!.profileKey, action }),
    closeBag,
  );
  inventory.update(session!.profile);
}
async function invite(code: string) {
  const { urls } = await client.status();
  const bases = [...new Set([...urls, location.origin])];
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) bases.unshift(location.origin);
  popup(
    '邀请队友 · ' + code,
    `<p>队友连入同一局域网后，扫码或输入房间号。</p>
    <div class="invite-code"><canvas width="180" height="180"></canvas></div>
    <select aria-label="选择营地地址">${[...new Set(bases)].map((url) => `<option>${safe(url)}/?room=${code}</option>`).join('')}</select>
    ${button('copy', '复制邀请链接')}`,
  );
  const select = dialog.querySelector('select')!,
    canvas = dialog.querySelector('canvas')!;
  const update = () => void QRCode.toCanvas(canvas, select.value, { width: 178, margin: 1 });
  select.onchange = update;
  update();
}
function controls() {
  const list = Object.keys(tactics) as Tactic[];
  const me = session!.room!.seats.find((s) => s.id === session!.self)!;
  popup(
    '选择三个战术技能',
    `<div class="options">${list
      .map(
        (k, i) => `<label>${pic('skill/0' + (i + 2))}${tactics[k]}
    <input type="checkbox" name="skills" value="${k}" ${me.skills.includes(k) ? 'checked' : ''}></label>`,
      )
      .join('')}</div>
    <p>种子弹为固定技能，换技后需要重新准备。</p>${submit('保存配置')}`,
    'skills',
  );
}
async function choose(key: string) {
  const [cmd, arg = ''] = key.split(':');
  if (cmd === 'fullscreen') {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      if (!document.documentElement.requestFullscreen) return toast('此浏览器不支持全屏，请横过手机操作');
      await document.documentElement.requestFullscreen();
      const orientation = screen.orientation as ScreenOrientation & { lock?: (s: string) => Promise<void> };
      await orientation?.lock?.('landscape').catch(() => {});
    }
    return;
  }
  if (cmd === 'login' || cmd === 'register') {
    const old = view.querySelector<HTMLInputElement>('input[name="name"]')?.value;
    register = cmd === 'register';
    reset();
    if (old) view.querySelector<HTMLInputElement>('input[name="name"]')!.value = old;
    return;
  }
  if (cmd === 'dismiss') return dismiss();
  const s = session;
  if (!s) return;
  const r = s.room;
  switch (cmd) {
    case 'bag':
    case 'pet':
    case 'forge':
    case 'outfit':
    case 'vip':
    case 'shop':
      return openInventory(cmd);
    case 'settings':
      return popup(
        '营地设置',
        `<p>${safe(s.profile.name)}　Lv.${s.profile.level}</p><p>角色进度已保存在本服。换设备时登录同一账号即可继续。</p>${button('fullscreen', '切换全屏', 'teal')}${button('logout', '切换账号')}`,
      );
    case 'logout':
      await enqueue(() => client.logout());
      register = false;
      return reset();
    case 'pvp':
      return popup(
        '竞技场',
        `<p>${extensions.pvp.description}。现在可以邀请朋友一起挑战副本。</p>${button('dismiss', '知道了')}`,
      );
    case 'team':
      return pick(s.rooms.find((x) => x.count < 4)?.dungeon);
    case 'adventure':
      return pick();
    case 'back':
      picking = false;
      break;
    case 'select':
      selection.dungeon = arg;
      selection.stage = 1;
      break;
    case 'stage':
      selection.stage = arg === '2' ? 2 : 1;
      if (selection.stage === 2) selection.practice = true;
      break;
    case 'formal':
      selection.practice = false;
      selection.trial = '';
      selection.stage = 1;
      break;
    case 'difficulty':
      if (arg === 'easy' || arg === 'normal' || arg === 'hard') selection.difficulty = arg;
      break;
    case 'trial':
      if (selection.practice) selection.trial = arg;
      break;
    case 'practice':
      selection.practice = true;
      break;
    case 'create':
    case 'solo': {
      const open = canEnter(s.profile, selection.dungeon, selection.difficulty);
      if (!open && !selection.practice) {
        selection.practice = true;
        render();
        toast('已切到自由练习，不消耗资源、不发奖励');
        return;
      }
      if (cmd === 'solo') return send({ type: 'create', ...selection, solo: true, password: '' });
      return popup(
        '创建组队房间',
        `<p>${getDungeon(selection.dungeon).name} · ${difficultyNames[selection.difficulty ?? 'easy']} · ${selection.practice ? '练习' : '正式'} · 最多四人</p>${passwordField}${submit('创建房间')}`,
        'create',
      );
    }
    case 'quick': {
      const room = s.rooms.find(
        (x) =>
          x.dungeon === selection.dungeon &&
          x.difficulty === selection.difficulty &&
          x.practice === selection.practice &&
          x.stage === selection.stage &&
          !x.locked &&
          x.count < 4 &&
          (x.practice || canEnter(s.profile, x.dungeon, x.difficulty)),
      );
      if (!room) return toast('暂无可加入的公开队伍');
      return send({ type: 'join', code: room.code, password: '' });
    }
    case 'join':
      return popup(
        '加入房间',
        `<input name="code" inputmode="numeric" autocomplete="off" required maxlength="5" placeholder="五位房间号" value="${safe(arg)}">${passwordField}${submit('加入队伍')}`,
        'join',
      );
    case 'password':
      return popup('房间密码', `<p>留空保存可解除密码</p>${passwordField}${submit('保存')}`, 'password');
    case 'map':
      await send({ type: 'map', ...selection });
      picking = false;
      break;
    case 'ready':
      return send({ type: 'ready', ready: !r!.seats.find((m) => m.id === s.self)!.ready });
    case 'start':
    case 'return':
    case 'leave':
      return send({ type: cmd });
    case 'skills':
      return controls();
    case 'manage':
      return popup(
        '队员管理',
        `<p>${safe(r!.seats.find((m) => m.id === arg)!.name)}</p>${button('transfer:' + arg, '移交房主', 'teal')}${button('kick:' + arg, '移出房间', 'red')}`,
      );
    case 'kick':
    case 'transfer':
      await send({ type: cmd, id: arg });
      return dismiss();
    case 'askleave':
      return popup(
        '离开房间',
        `<p>${r!.phase === 'lobby' ? '确认离开当前队伍？' : '中途退出将放弃本局奖励。'}</p>${button('dismiss', '继续游戏', 'teal')}${button('leave', '确认离开', 'red')}`,
      );
    case 'invite':
      return invite(r!.code);
    case 'copy': {
      const url = dialog.querySelector('select')!.value;
      try {
        await navigator.clipboard.writeText(url);
        toast('邀请链接已复制');
      } catch {
        const field = document.createElement('input');
        field.value = url;
        field.readOnly = true;
        dialog.querySelector('select')!.after(field);
        field.select();
        if (document.execCommand('copy')) {
          field.remove();
          toast('已复制邀请链接');
        } else toast('请长按选中的邀请链接复制');
      }
      return;
    }
  }
  render();
}
const go = (key: string) => {
  void choose(key).catch(failure);
};
host.addEventListener('click', (e) => {
  if (e.target === dialog) dismiss();
  const key = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-go]')?.dataset.go : undefined;
  if (key) go(key);
});
host.addEventListener('submit', (e) => {
  if (!(e.target instanceof HTMLFormElement)) return;
  e.preventDefault();
  const target = e.target,
    values = new FormData(target);
  if (target.id === 'account') {
    void enter(target, values).catch((e) => toast(errorText(e)));
    return;
  }
  const password = String(values.get('pass') ?? '');
  let command: Command;
  switch (target.id) {
    case 'join':
      command = { type: 'join', code: String(values.get('code')), password };
      break;
    case 'skills':
      command = { type: 'skills', skills: values.getAll('skills') as Tactic[] };
      break;
    case 'create':
      command = { type: 'create', solo: false, ...selection, password };
      break;
    case 'password':
      command = { type: 'password', password };
      break;
    default:
      return;
  }
  void send(command).then(dismiss).catch(failure);
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || inventory || battle) return;
  if (!dialog.hidden) dismiss();
  else if (picking) go('back');
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refresh();
  const room = session?.room;
  if (document.hidden && room?.phase === 'battle' && room.partySize === 1 && !room.paused) {
    void send({ type: 'pause', paused: true }).catch(failure);
  }
});
client
  .status()
  .then(async (status) => {
    if (status.authenticated) receive(await client.resume());
    else reset();
  })
  .catch((e) => {
    reset();
    if (e.status !== 401) failure(e);
  });
