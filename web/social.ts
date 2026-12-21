import { vipInfo } from '../assets/scripts/online/vip';
import { invitationCode, invitationText } from './duel-invite';
import { giftable, type Attachment, type CatalogData, type Goods, type Letter, type StockRow } from '../assets/scripts/online/market';
import { portrait, publicAttributes, selfHero } from './portrait';
import { pets, weapons } from '../assets/scripts/online/progression';
import { qualityColors } from '../assets/scripts/online/progression-data';
import type { Snapshot } from '../assets/scripts/online/protocol';
import type { ChatChannel, ChatMessage, SocialData, SocialInput, SocialPlayer } from '../assets/scripts/online/social';
import { avatarHtml } from './avatar';
import { levelBadge, xpBar } from './level';
import { request, requestId } from './transport';
import { playerLabel, safe, pic, genderIcon } from './views';

type Page = 'friends' | 'mail' | 'chat';
type Scene = 'town' | 'room' | 'battle' | 'other';
type Roster = 'friends' | 'requests' | 'outgoing' | 'search';
type Data = SocialData & { mail: Letter[] };
type Delivery = { id: string; profileKey: string; subject: string; body: string; attachments: { key: string; count: number; slot?: number }[] };
type Action = SocialInput | { type: 'read' | 'delete' | 'claim'; id: string } | { type: 'claimAll' }
  | (Delivery & { type: 'sendMail'; nonce: string });

const titles = { friends: '好友', mail: '邮箱', chat: '聊天' };
const channels = { world: '世界', room: '房间', private: '私聊', system: '系统' };
const rosterTabs = { friends: '我的好友', requests: '好友申请', outgoing: '已发申请' };
const actionText = { request: '好友申请已发送', accept: '已成为好友', decline: '已拒绝申请', remove: '已移除好友' };
const pad = (n: number) => String(n).padStart(2, '0');
function time(ms: number, date = false) {
  const d = new Date(ms);
  return (date ? pad(d.getMonth()+1)+'/'+pad(d.getDate())+' ' : '') + pad(d.getHours())+':'+pad(d.getMinutes());
}
const short = (id: string) => safe(id.slice(0, 8));
const button = (key: string, label: string, style = '', id = '', disabled = false) =>
  `<button type="button" data-sc="${key}" data-id="${safe(id)}" class="sc-btn ${style}" ${disabled ? 'disabled' : ''}>${label}</button>`;
const closeButton = (action: string) =>
  `<button class="sc-close" aria-label="关闭" data-sc="${action}" type="button">${pic('ui/close')}</button>`;
const empty = (text: string, hint = '', icon = 'pet/01') =>
  `<div class="sc-empty">${pic(icon)}<b>${text}</b>${hint ? '<small>'+hint+'</small>' : ''}</div>`;
const badge = (n: number) => n ? `<sup class="sc-badge">${n > 99 ? '99+' : n}</sup>` : '';
const tab = (key: string, id: string, label: string, on: boolean) =>
  `<button data-sc="${key}" data-id="${id}" type="button" aria-pressed="${on}">${label}</button>`;
const status = (p: SocialPlayer) => `<span class="sc-status ${p.online ? 'is-online' : ''}">${p.online ? '在线' : '离线'}</span>`;
const pending = (m: Letter) => m.attachments.length > 0 && !m.claimed;
const rowKey = (row: StockRow) => row.key + '@' + (row.slot ?? '');
const enhancement = (a: Attachment) => (a.level ? ' +' + a.level : '') + (a.tier ? ' · ' + a.tier + '阶' : '');
const playerLink = (id: string, name: string, vipLevel?:number) =>
  `<button class="sc-player" data-sc="inspect" data-id="${safe(id)}" title="查看${safe(name)}的资料">${playerLabel(name,vipLevel)}</button>`;

const speechDuration = 5000;
// The server returns chat in ascending message order. A refresh must not replay old lines.
export function roomSpeech(messages:ChatMessage[], now:number) {
  const active = new Map<string, ChatMessage>();
  for (const m of messages) {
    if (m.channel === 'room' && m.created + speechDuration > now) active.set(m.from, m);
  }
  return active;
}

export class SocialView extends EventTarget {
  private snapshot!: Snapshot;
  private catalog!: CatalogData;
  private data?: Data;
  private scene: Scene = 'other';
  private page?: Page;
  private roster: Roster = 'friends';
  private results: SocialPlayer[] = [];
  private query = '';
  private recipient = '';
  private subject = '';
  private body = '';
  private attachments = new Map<string, number>();
  private receipt?: { content: string; nonce: string };
  private writing = false;
  private letterId = '';
  private channel: ChatChannel = 'world';
  private partner = '';
  private drafts = new Map<string, string>();
  private unreadChat = new Set<string>();
  private newest?: number;
  private inspectId = '';
  private confirm?: () => void;
  private listeners = new AbortController();
  private lastSync = 0;
  private fetching?: 'list' | 'action';
  private dirty = false;
  private sequence = 0;
  private roomCode?: string;
  private roomGeneration = 0;
  private serverOffset = 0;
  private speechTimer = 0;
  private failed = '';
  private cache = new WeakMap<HTMLElement, string>();

  constructor(private host: HTMLElement, private toast: (message: string) => void, private refresh: () => void,
    private joinDuel:(code:string,inviter:string)=>void) {
    super();
    host.classList.add('sc-social');
    host.innerHTML = `<aside class="sc-dock"></aside>
      <div class="sc-shade sc-main" hidden><section role="dialog" aria-modal="true" aria-labelledby="sc-title" class="sc-window">
        <header class="sc-head"></header><div class="sc-body"></div>${closeButton('close')}
      </section></div>
      <div class="sc-shade sc-top" hidden><section role="dialog" aria-modal="true" aria-labelledby="sc-pop-title" class="sc-popup"></section></div>`;
    const { signal } = this.listeners;
    host.addEventListener('click', e => this.click(e), { signal });
    host.addEventListener('submit', e => {
      e.preventDefault();
      e.stopPropagation();
      if (e.target instanceof HTMLFormElement) {
        if (e.target.classList.contains('sc-search')) this.search();
        else this.sendChat();
      }
    }, { signal });
    host.addEventListener('input', e => {
      const el = e.target;
      if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
      if (el.name === 'subject') this.subject = el.value;
      if (el.name === 'body') this.body = el.value;
      if (el.name === 'message') this.drafts.set(this.thread, el.value);
    }, { signal });
    host.addEventListener('change', e => {
      const el = e.target;
      if (el instanceof HTMLInputElement && el.name === 'quantity') this.setQuantity(el.dataset.key!, el.valueAsNumber);
      if (el instanceof HTMLSelectElement) {
        if (el.name === 'recipient') this.recipient = el.value;
        if (el.name === 'partner') this.switchChannel('private', el.value);
      }
    }, { signal });
    window.addEventListener('keydown', e => this.keydown(e), { capture: true, signal });
  }

  destroy() {
    clearTimeout(this.speechTimer);
    this.listeners.abort();
    this.host.replaceChildren();
    this.host.classList.remove('sc-social');
    this.host.removeAttribute('aria-busy');
  }

  update(s: Snapshot, catalog: CatalogData, scene: Scene) {
    const roomChanged = s.room?.code !== this.roomCode;
    const transition = scene !== this.scene || roomChanged;
    const vipChanged = this.snapshot && vipInfo(s.profile,s.serverTime).level !==
      vipInfo(this.snapshot.profile,this.snapshot.serverTime).level;
    const changed = catalog.revision !== this.catalog?.revision || s.profileKey !== this.snapshot?.profileKey;
    if (roomChanged) {
      this.roomGeneration++;
      this.drafts.delete('room-'+this.roomCode);
      this.roomCode = s.room?.code;
      this.unreadChat.delete('room');
      if (this.data) this.forgetRoom(this.data);
    }
    if (s !== this.snapshot) this.serverOffset = (s.serverTime ?? Date.now()) - performance.now();
    this.snapshot = s;
    this.catalog = catalog;
    this.scene = scene;
    this.host.dataset.scene = scene;
    this.host.hidden = scene === 'other';
    if (transition) this.close();
    else {
      if (changed && this.page) this.draw();
      if ((changed || vipChanged) && this.inspectId===s.self && this.el('.sc-player-title'))
        this.fill('.sc-player-title',this.profileTitle(selfHero(s)));
    }
    this.badges();
    // The normal state heartbeat also repairs a missed live notification.
    if (scene !== 'other' && (transition || vipChanged || performance.now() - this.lastSync > 9500)) this.notify();
  }

  notify() {
    if (!this.snapshot || this.listeners.signal.aborted) return;
    if (this.fetching) { this.dirty = true; return; }
    const target=this.inspectId;
    if(target && target!==this.snapshot.self && this.el('.sc-player-title')) {
      void this.run({action:'inspect',target}, data=>{
        if(this.inspectId===target && data.inspected && this.el('.sc-player-title'))
          this.fill('.sc-player-title',this.profileTitle(data.inspected));
      }, true);
    } else void this.run({ action:'list' });
  }

  sendSignal(text?:string) {
    if (this.scene === 'room' && text) return this.run({action:'send', channel:'room', text});
  }

  private forgetRoom(data: Data) {
    data.room = '';
    data.chat = data.chat.filter(m => m.channel !== 'room');
  }

  private async run(input: Action, onDone?: (data: Data) => void,
      background = 'action' in input && input.action === 'list') {
    if (this.fetching === 'action') return this.toast('正在处理，请稍候');
    const id = ++this.sequence;
    const generation = this.roomGeneration;
    this.lastSync = performance.now();
    this.host.setAttribute('aria-busy', 'true');
    this.fetching = background ? 'list' : 'action';
    try {
      const data = await request<Data>('social', input);
      if (id !== this.sequence || this.listeners.signal.aborted) return;
      // A response in flight can refer to a room the player has already left.
      if (generation !== this.roomGeneration || data.room !== (this.roomCode ?? '')) this.forgetRoom(data);
      this.failed = '';
      const firstLoad = !this.data;
      this.data = data;
      this.dispatchEvent(new Event('contacts'));
      for (const sender of this.unreadChat) {
        if (sender !== 'room' && !data.friends.some(p => p.id === sender)) this.unreadChat.delete(sender);
      }
      for (const m of data.chat) {
        if (this.newest !== undefined && m.id > this.newest && m.from !== this.snapshot.self) {
          if (m.channel === 'private') this.unreadChat.add(m.from);
          if (m.channel === 'room') this.unreadChat.add('room');
        }
      }
      this.newest = Math.max(this.newest ?? 0, ...data.chat.map(m => m.id));
      onDone?.(data);
      this.draw();
      this.drawDock();
      this.badges();
      if (firstLoad && this.page && this.el('.sc-top').hidden) this.focusMain();
    } catch (error) {
      if (id !== this.sequence || this.listeners.signal.aborted) return;
      this.failed = error instanceof Error ? error.message : '暂时无法连接营地';
      if (!background) this.toast(this.failed);
      if (!this.data) this.draw();
    } finally {
      if (id === this.sequence && !this.listeners.signal.aborted) {
        this.host.removeAttribute('aria-busy');
        this.fetching = undefined;
        if (this.dirty) { this.dirty = false; this.notify(); }
      }
    }
  }

  private badges() {
    const set = (selector: string, n: number) => document.querySelectorAll<HTMLElement>(selector).forEach(el => {
      const count = n > 99 ? '99+' : String(n);
      if (el.textContent !== count) el.textContent = count;
      el.hidden = !n;
    });
    set('[data-unread]', this.data?.mail.filter(m => !m.read || pending(m)).length ?? 0);
    set('[data-friend-requests]', this.data?.requests.length ?? 0);
    set('[data-room-unread]', this.unreadChat.size);
    this.drawSpeech();
  }

  private drawSpeech() {
    clearTimeout(this.speechTimer);
    if (this.scene !== 'room' || !this.data || this.data.room !== this.roomCode) return;
    const now = performance.now() + this.serverOffset;
    const active = roomSpeech(this.data.chat, now);
    let next = Infinity;
    document.querySelectorAll<HTMLElement>('[data-room-speaker]').forEach(node => {
      const line = active.get(node.dataset.roomSpeaker!);
      const text = line?.text ?? '';
      node.hidden = !line;
      if (node.textContent !== text) {
        node.querySelector('span')!.textContent = text;
        node.title = text;
      }
      if (line) next = Math.min(next, line.created + speechDuration);
    });
    if (next !== Infinity) this.speechTimer = window.setTimeout(() => this.drawSpeech(), Math.ceil(next - now));
  }

  private el(selector: string) { return this.host.querySelector<HTMLElement>(selector)!; }

  // Update individual lists only. A live message should never replace the input
  // node while a player is typing or composing Chinese with an IME.
  private fill(selector: string, html: string) {
    const node = this.el(selector);
    if (this.cache.get(node) !== html) {
      node.innerHTML = html;
      this.cache.set(node, html);
    }
  }

  open(page: Page, userId = '') {
    if (!this.snapshot || this.scene === 'other') return;
    this.dismiss();
    this.page = page;
    this.roster = 'friends';
    this.writing = page === 'mail' && !!userId;
    if (this.writing) this.recipient = userId;
    if (page === 'mail') this.letterId = '';
    if (page === 'chat') {
      this.channel = userId ? 'private' : this.snapshot.room ? 'room' : 'world';
      this.partner = userId;
    }
    this.draw();
    this.focusMain();
    if (userId && !this.data?.friends.some(p => p.id === userId)) this.inspect(userId);
    else this.notify();
  }

  private close() {
    this.dismiss();
    this.page = undefined;
    this.el('.sc-main').hidden = true;
    this.el('.sc-dock').inert = false;
    this.fill('.sc-body', '');
    this.drawDock();
  }

  private focusMain() {
    if (this.page === 'chat' && this.el('[name="message"]')) this.el('[name="message"]').focus({ preventScroll: true });
    else this.el('.sc-main .sc-close').focus({ preventScroll: true });
  }

  private keydown(e: KeyboardEvent) {
    if (this.scene === 'other' || document.querySelector('.photo-mode')) return;
    const pop = !this.el('.sc-top').hidden;
    if (!this.page && !pop) {
      if (e.key !== 'Enter' || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing || e.defaultPrevented) return;
      if (e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.matches('input, textarea, select'))) return;
      if (document.querySelector('#panel:not([hidden]), #dialog:not([hidden]), #loading:not([hidden]), .mb-overlay:not([hidden]), .bp-backdrop:not([hidden]), .mb-dropdown:not([hidden])')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.open('chat');
      return;
    }
    // Keep battle shortcuts (space, arrows, letters) out of all social dialogs.
    e.stopImmediatePropagation();
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (!e.repeat) pop ? this.dismiss() : this.close();
    } else if (e.key === 'Tab') {
      const scope = this.el(pop ? '.sc-top' : '.sc-main');
      const controls = Array.from(scope.querySelectorAll<HTMLElement>('button:enabled, input:enabled, textarea:enabled, select:enabled'));
      const i = controls.indexOf(document.activeElement as HTMLElement);
      if (i < 0 || (e.shiftKey ? i === 0 : i === controls.length-1)) {
        e.preventDefault();
        controls[e.shiftKey ? controls.length-1 : 0]?.focus();
      }
    } else if (e.key === 'Enter' && !pop && this.page === 'chat' && !(e.target instanceof HTMLSelectElement)) {
      if (e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return;
      e.preventDefault();
      if (!e.repeat) this.sendChat();
    }
  }

  private draw() {
    if (!this.page) return;
    const page = this.page;
    this.el('.sc-main').hidden = false;
    this.el('.sc-dock').inert = true;
    this.el('.sc-window').dataset.page = page;
    this.fill('.sc-head', `<h2 id="sc-title">${pic('market/'+page)}${titles[page]}</h2>
      ${page === 'friends' ? '<small>我的 ID　'+short(this.snapshot.self)+'</small>' : ''}`);
    if (!this.data) {
      this.fill('.sc-body', this.failed
        ? empty(safe(this.failed), button('retry','重试','gold')) : empty('正在联络营地…'));
      return;
    }
    if (page === 'friends') this.drawFriends(this.data);
    if (page === 'chat') this.drawChat(this.data);
    if (page === 'mail') this.drawMail(this.data);
  }

  private popup(title: string, content: string, confirm?: () => void) {
    this.confirm = confirm;
    this.el('.sc-main').inert = true;
    this.el('.sc-dock').inert = true;
    this.el('.sc-top').hidden = false;
    this.fill('.sc-popup', `<h2 id="sc-pop-title">${title}</h2>${content}${closeButton('dismiss')}`);
    this.el('.sc-popup .sc-close').focus({ preventScroll: true });
  }

  private ask(title: string, message: string, label: string, confirm: () => void, style = 'red') {
    this.popup(title, `<div class="sc-question">${message}</div>
      <footer>${button('dismiss', '取消')}${button('confirm', label, style)}</footer>`, confirm);
  }

  private dismiss() {
    this.confirm = undefined;
    this.inspectId = '';
    this.el('.sc-top').hidden = true;
    this.el('.sc-main').inert = false;
    this.el('.sc-dock').inert = !!this.page;
    this.fill('.sc-popup', '');
  }

  private drawFriends(d: Data) {
    this.fill('.sc-body', `<div class="sc-bar"><nav class="sc-tabs"></nav>
      <form class="sc-search"><input name="query" type="search" maxlength="36" aria-label="搜索用户名或角色 ID"
        autocomplete="off" placeholder="输入用户名或角色 ID" enterkeyhint="search">
        <button class="sc-btn gold">查找好友</button></form></div>
      <div class="sc-summary"></div><div class="sc-roster sc-surface"></div>`);
    this.fill('.sc-tabs', (Object.keys(rosterTabs) as (keyof typeof rosterTabs)[]).map(k =>
      tab('roster', k, rosterTabs[k]+(k === 'requests' ? badge(d.requests.length) : ''), this.roster === k)).join(''));
    const list = this.roster === 'search' ? this.results : d[this.roster];
    const summary = this.roster === 'search' ? `“${safe(this.query)}” 的搜索结果` : rosterTabs[this.roster];
    this.fill('.sc-summary', `<b>${summary}　${list.length} 人</b>` + (this.roster === 'search' ?
      '<button data-sc="roster" data-id="friends">返回好友列表 ›</button>' :
      this.roster === 'friends' ? `<span>在线 ${list.filter(p => p.online).length} 人</span>` : ''));
    const none = { friends: '还没有好友', requests: '暂无好友申请', outgoing: '还没有发出的申请', search: '没有找到这位冒险家' };
    this.fill('.sc-roster', list.map(p => `<div class="sc-person">
      <button class="sc-identity" data-sc="inspect" data-id="${safe(p.id)}" title="查看资料">
        <span class="sc-face inv-square">${avatarHtml(p.look,'face')}${levelBadge(p.level)}</span>
        <span><b>${playerLabel(p.name,p.vipLevel)} ${p.gender?genderIcon(p.gender):''}</b><small>战力　<strong>${p.power.toLocaleString('en-US')}</strong></small></span>
      </button>${status(p)}
      <div class="sc-options">${this.actions(p.id)}</div></div>`).join('') ||
      empty(none[this.roster], this.roster === 'friends' ? '搜索用户名或角色 ID，结识营地里的伙伴吧' :
        this.roster === 'search' ? '请核对用户名或角色 ID' : ''));
  }

  friendship(id:string) {
    if(id===this.snapshot.self) return 'self';
    if(this.data?.friends.some(p=>p.id===id)) return 'friend';
    if(this.data?.requests.some(p=>p.id===id)) return 'incoming';
    if(this.data?.outgoing.some(p=>p.id===id)) return 'pending';
    return 'new';
  }

  befriend(id:string) {
    const relation=this.friendship(id);
    if(relation==='new'||relation==='incoming') this.relation(relation==='new'?'request':'accept',id);
  }

  private actions(id: string) {
    const state=this.friendship(id);
    if (state==='self') return '这是你自己';
    if (state==='friend') {
      return button('private', pic('market/chat')+'私聊', 'teal', id) +
        button('gift', pic('market/gift')+'赠送', 'gold', id) + button('remove','移除','minor',id);
    }
    if (state==='incoming') return button('decline','拒绝','',id) + button('accept','同意','teal',id);
    if (state==='pending') return '<span class="sc-muted">已申请 · 等待同意</span>';
    return button('request','＋ 添加好友','gold',id);
  }

  private search() {
    const input = this.host.querySelector<HTMLInputElement>('[name="query"]')!;
    const query = input.value.trim();
    if (!query) return this.toast('请输入用户名或角色 ID');
    void this.run({ action: 'search', query }, d => {
      if (!input.isConnected || input.value.trim() !== query) return;
      this.results = d.search ?? [];
      this.query = query;
      this.roster = 'search';
    });
  }

  private relation(action: keyof typeof actionText, target: string) {
    void this.run({ action, target }, () => {
      if (this.inspectId === target) this.dismiss();
      this.toast(actionText[action]);
    });
  }

  inspect(target: string) {
    this.inspectId = target;
    void this.run({ action: 'inspect', target }, d => {
      const p = d.inspected;
      if (!p || this.inspectId !== target) return;
      this.profileCard(p);
    });
  }

  openProfile() {
    this.inspectId=this.snapshot.self;
    this.profileCard(selfHero(this.snapshot));
  }

  private profileTitle(p:SocialPlayer) {
    return `${levelBadge(p.level)}${playerLabel(p.name,p.vipLevel)} ${p.gender?genderIcon(p.gender):''}`;
  }

  private profileCard(p:NonNullable<SocialData['inspected']>) {
    const self=p.id===this.snapshot.self;
    const f = p.fighter;
    const weapon = weapons.find(w => w.id === f.weapon)?.name ?? '未装备';
    const pet = pets.find(w => w.id === f.pet)?.name ?? '未出战';
    const attrs=publicAttributes(f);
    this.popup(self?'个人资料':'冒险家资料', `<div class="sc-profile">
      <div class="sc-portrait">${portrait(p.look,f,f.display?.worn.flight)}<b>战力　${p.power.toLocaleString('en-US')}</b></div>
      <div><div class="sc-player-title">${this.profileTitle(p)}</div>
        <div class="sc-profile-id">ID　${short(p.id)}　${status(p)}</div>
        <p>武器　${safe(weapon)} +${f.weaponLevel ?? 0}</p><p>宠物　${safe(pet)}</p>
        <div class="sc-attrs">${Object.entries(attrs).map(([k,v])=>`<span>${k}<b>${v}</b></span>`).join('')}</div>
      </div></div><footer>${self?xpBar(p.level,f.display?.xp??0):this.actions(p.id)}</footer>`);
  }

  private message(m: ChatMessage, brief = false) {
    const speaker = m.from ? playerLink(m.from, m.name, m.vipLevel) : '';
    const code = !this.snapshot.room && invitationCode(m,this.snapshot.self);
    if(code) {
      const label=m.text===invitationText(code,true)?'邀你 4 对 4':'邀你组队';
      return `<span class="sc-message sc-duel">${speaker} ${label} ${button('duel-accept','加入 '+code,'gold',String(m.id))}</span>`;
    }
    const item = m.item;
    if (item) {
      const link = `<button class="sc-prize" data-sc="loot" data-id="${m.id}">【${safe(item.name)}】×${item.count}</button>`;
      return `<span class="sc-message sc-news">${speaker}${brief || !m.dungeon ? '' : ' 在「'+safe(m.dungeon)+'」'} 获得 ${link}</span>`;
    }
    return `<span class="sc-message">${speaker}${speaker ? '　' : ''}${safe(m.text)}</span>`;
  }

  private drawDock() {
    const d = this.data;
    const icon = `<button class="sc-talk" data-sc="chat" aria-label="打开聊天" aria-keyshortcuts="Enter" title="聊天 (Enter)">
      ${pic('market/chat')}${badge(this.unreadChat.size)}</button>`;
    if (this.scene !== 'town') return this.fill('.sc-dock', this.scene === 'battle' ? icon : '');
    const latest = d?.chat.filter(m => m.channel === 'system' || m.channel === 'world').slice(-2) ?? [];
    const invite = d?.chat.slice().reverse().find(m=>this.unreadChat.has(m.from) && invitationCode(m,this.snapshot.self));
    if (invite) {
      if(latest.length===2) latest.shift();
      latest.push(invite);
    }
    this.fill('.sc-dock', `<div class="sc-brief" data-sc="chat">${latest.map(m =>
      `<div class="sc-line ${m.channel}"><span>${m.item ? '播报' : channels[m.channel]}</span>${this.message(m, true)}</div>`).join('') ||
      '<div class="sc-line"><span>世界</span>来和营地里的伙伴打个招呼吧</div>'}</div>
      <div class="sc-dock-key">${icon}<kbd>Enter</kbd></div>`);
  }

  private get thread() {
    return this.channel === 'private' ? this.partner : this.channel === 'room' ? 'room-'+this.roomCode : this.channel;
  }

  private switchChannel(channel: ChatChannel, partner = '') {
    this.channel = channel;
    if (channel === 'private') this.partner = partner;
    this.draw();
    this.drawDock();
    this.el('[name="message"]')?.focus({ preventScroll:true });
  }

  private drawChat(d: Data) {
    const c = this.channel;
    const room = this.roomCode;
    const isPrivate = c === 'private';
    const friend = d.friends.find(p => p.id === this.partner);
    if (c === 'room') this.unreadChat.delete('room');
    if (isPrivate && friend) this.unreadChat.delete(friend.id);
    this.fill('.sc-body', `<div class="sc-bar"><nav class="sc-tabs"></nav><div class="sc-channel"></div></div>
      <div class="sc-log sc-surface" role="log" aria-label="聊天记录"></div><div class="sc-type"></div>`);
    this.fill('.sc-tabs', (Object.keys(channels) as ChatChannel[]).map(k => {
      const roomUnread = Number(this.unreadChat.has('room'));
      const unread = k === 'room' ? roomUnread : k === 'private' ? this.unreadChat.size - roomUnread : 0;
      return tab('channel',k,channels[k]+badge(unread),k === c);
    }).join(''));
    let context = this.scene === 'battle' ? '战斗仍在进行中' : '';
    if (c === 'room' && room) context = '房间号　'+safe(room)+(this.scene === 'battle' ? ' · 战斗中' : '');
    if (isPrivate) context = d.friends.length ?
      `<label>发给　<select name="partner">${this.choices(d, this.partner, true)}</select></label>` : button('friends','添加好友','teal');
    this.fill('.sc-channel', context);
    const list = d.chat.filter(m => m.channel === c && (!isPrivate || (m.from === this.partner || m.to === this.partner)));
    const hint = c === 'room' && !room ? '加入房间后即可与队友聊天' :
      isPrivate && !friend ? d.friends.length ? '请选择一位好友开始私聊' : '添加好友后即可私聊' : '';
    const log = this.el('.sc-log');
    const bottom = log.dataset.thread !== this.thread || log.scrollHeight - log.clientHeight - log.scrollTop < 50;
    log.dataset.thread = this.thread;
    this.fill('.sc-log', list.map(m => `<div class="sc-line ${m.channel} ${m.from === this.snapshot.self ? 'sc-mine' : ''}">
        <time>${time(m.created)}</time><span>${m.item ? '播报' : channels[c]}</span>${this.message(m)}</div>`).join('') ||
      empty(hint || (c === 'system' ? '暂无系统消息' : '还没有消息，打个招呼吧'), '', 'pet/02'));
    if (bottom) log.scrollTop = log.scrollHeight;
    const disabled = c === 'system' ? '系统频道仅展示通知' : d.muted ? '当前处于禁言状态，暂时无法发言' : hint;
    this.fill('.sc-type', disabled ? `<p>${disabled}</p>` :
      `<form><input name="message" maxlength="120" aria-label="聊天内容" autocomplete="off" enterkeyhint="send"
        placeholder="在${channels[c]}频道说点什么…"><button class="sc-btn gold">发送</button></form>`);
    const input = this.host.querySelector<HTMLInputElement>('[name="message"]');
    if (input && input.dataset.thread !== this.thread) {
      input.dataset.thread = this.thread;
      input.value = this.drafts.get(this.thread) ?? '';
    }
  }

  private sendChat() {
    const field = this.host.querySelector<HTMLInputElement>('[name="message"]');
    if (!field) return;
    const text = field.value.trim();
    if (!text) return this.toast('请输入聊天内容');
    const thread = this.thread;
    const input: SocialInput = { action:'send', channel:this.channel, text };
    if (this.channel === 'private') input.target = this.partner;
    void this.run(input, () => {
      if (this.drafts.get(thread)?.trim() === text) {
        this.drafts.delete(thread);
        if (field.dataset.thread === thread) field.value = '';
      }
      if (this.page === 'chat' && this.thread === thread && field.isConnected) {
        if (this.scene === 'room' && this.channel === 'room' && !field.value) return this.close();
        this.el('.sc-log').scrollTop = this.el('.sc-log').scrollHeight;
        field.focus({ preventScroll:true });
      }
    });
  }

  private choices(d: Data, id: string, chat = false) {
    const selected = d.friends.some(p => p.id === id);
    return `<option value="" ${selected ? '' : 'selected'}>请选择好友</option>` +
      d.friends.map(p => `<option value="${safe(p.id)}" ${p.id === id ? 'selected' : ''}>
        ${chat && this.unreadChat.has(p.id) ? '● ' : ''}${p.vipLevel?'VIP '+p.vipLevel+' ':''}${safe(p.name)}（${p.online ? '在线' : '离线'}）</option>`).join('');
  }

  private drawMail(d: Data) {
    const n = d.mail.filter(m => !m.read).length;
    this.fill('.sc-body', `<div class="sc-bar"><nav class="sc-tabs"></nav><div class="sc-caption"></div></div>
      <div class="sc-mailbox"></div>`);
    this.fill('.sc-tabs', tab('inbox','','收件箱'+badge(n),!this.writing)+tab('compose','','写邮件',this.writing));
    this.fill('.sc-caption', this.writing ? '每封信最多添加 8 份附件' : `共 ${d.mail.length} 封　·　未读 ${n} 封`);
    if (this.writing) return this.drawCompose(d);
    this.fill('.sc-mailbox', `<div class="sc-inbox"><div class="sc-letters sc-surface"></div><div class="sc-collect"></div></div>
      <article class="sc-letter sc-surface"></article>`);
    this.fill('.sc-letters', d.mail.map(m =>
      `<button class="sc-envelope ${!m.read ? 'unread' : ''}" data-sc="letter" data-id="${safe(m.id)}" aria-pressed="${m.id === this.letterId}">
        ${pic(pending(m) ? 'market/gift' : 'market/mail')}
        <span><b>${safe(m.subject)}</b><small>${safe(m.sender)}</small></span>
        <span><small>${time(m.time,true).slice(0,5)}</small>
          <strong>${!m.read ? '未读' : pending(m) ? '待领' : m.attachments.length ? '已领' : '已读'}</strong></span>
      </button>`).join('') || empty('信箱空空的', '', 'market/mail'));
    const count = d.mail.filter(pending).length;
    this.fill('.sc-collect', button('claimAll','一键领取'+(count ? '（'+count+'）' : ''),'gold','',!count));
    const m = d.mail.find(v => v.id === this.letterId);
    if (!m) return this.fill('.sc-letter', empty(d.mail.length ? '选择一封邮件查看' : '暂无邮件',
      count ? '有 '+count+' 封邮件的附件待领取' : '可以给好友写信，随信赠送未绑定物品', 'pet/02'));
    const reply = d.friends.some(p => p.id === m.senderId);
    const meta = m.senderId && m.senderId !== 'system' ? playerLink(m.senderId,m.sender) : safe(m.sender);
    const attachments = m.attachments.map((a, i) => {
      const g = this.goods(a.key);
      const currency=g?.kind==='currency';
      const label = safe(g?.name ?? a.key)+enhancement(a)+' ×'+a.count+(currency?'':a.bound ? ' · 已绑定' : ' · 未绑定');
      return `<button data-sc="attachment" data-id="${i}" ${currency?'':'data-bound="'+a.bound+'"'} title="${label}" aria-label="${label}">${this.icon(g,a.count)}</button>`;
    }).join('');
    this.fill('.sc-letter', `<h3>${safe(m.subject)}</h3><div class="sc-byline"><span>来自　${meta}</span><time>${time(m.time,true)}</time></div>
      <p>${safe(m.body)}${m.expires ? '<br><strong>寄存 7 天，'+time(m.expires,true)+' 自动删除邮件和附件</strong>':''}</p>${attachments ? `<div class="sc-enclosed"><strong>附件 · ${m.claimed ? '已领取' : '待领取'}</strong>
        <div class="sc-icons">${attachments}</div></div>` : ''}
      <footer>${button('delete','删除','minor',m.id,!m.read || pending(m))}
      ${reply ? button('gift','回信','',m.senderId) : ''}
      ${attachments ? button('claim',m.claimed ? '已领取' : '领取附件','gold',m.id,m.claimed) : ''}</footer>`);
  }

  private read(id: string) {
    const m = this.data?.mail.find(letter => letter.id === id);
    if (!m) return;
    if (!m.read && this.fetching === 'action') return this.toast('正在处理，请稍候');
    this.letterId = id;
    this.draw();
    if (!m.read) void this.run({ type:'read', id });
  }

  private claim(id?: string) {
    void this.run(id ? { type:'claim', id } : { type:'claimAll' }, data => {
      this.toast(data.mail.some(m=>m.expires&&pending(m))?'背包内容不足，请及时清理，物品放到附件中。':'附件已领取，请到背包查看');
      this.refresh();
    });
  }

  private goods(key: string) { return this.catalog.items.find(g => g.key === key); }

  private icon(g?: Goods, count?: number) {
    return `<span class="sc-item" style="--quality:${qualityColors[g?.quality ?? '普通']}">
      ${pic(safe(g?.art ?? 'market/gift'))}${count ? '<b>×'+count+'</b>' : ''}</span>`;
  }

  private detail(item: NonNullable<ChatMessage['item']> | Attachment) {
    const g = this.goods(item.key);
    const name = g?.name ?? ('name' in item ? item.name : item.key);
    const art = g?.art ?? ('art' in item ? item.art : 'market/gift');
    const tune = 'custom' in item && item.custom || g?.weapon;
    const binding = 'bound' in item && g?.kind!=='currency'
      ? ' <em class="ex-bind'+(item.bound?' bound':'')+'">'+(item.bound?'已绑定':'未绑定')+'</em>' : '';
    const quality = g ? g.quality+' · '+safe(g.category) : '';
    const attrs = tune ? ['攻击','防御','敏捷','幸运'].map((k,i) => `<span>${k}<b>${tune.base[i]}</b></span>`).join('') : '';
    this.popup('物品详情', `<div class="sc-detail">
      <div class="sc-icon-art" style="--quality:${qualityColors[g?.quality ?? '普通']}">${pic(safe(art))}</div>
      <div><h3>${safe(name)}${'level' in item ? enhancement(item) : ''} ×${item.count}</h3>
        <small>${quality}${g?.gender?' · 性别：'+(g.gender==='male'?'男':'女')+genderIcon(g.gender):''}${binding}</small>
        <p>${safe(g?.description ?? '副本奖励')}</p>
        ${tune ? `<b>基础伤害　${tune.damage}</b><div class="sc-attrs">${attrs}</div>` : ''}</div></div>`);
  }

  private stock() {
    return giftable(this.snapshot.profile, this.catalog.items).map(row => ({ ...row, count:Math.min(row.count,9999) }));
  }

  private drawCompose(d: Data) {
    if (!d.friends.length) return this.fill('.sc-mailbox', empty('先添加一位好友，再来寄信吧', button('friends','查找好友','gold')));
    const fresh = !this.el('.sc-compose');
    this.fill('.sc-mailbox', `<div class="sc-compose">
        <label>收件人<select name="recipient"></select></label>
        <label>主题<input name="subject" maxlength="48" placeholder="邮件主题" autocomplete="off"></label>
        <textarea name="body" maxlength="500" aria-label="邮件正文" placeholder="给好友留句话吧…"></textarea>
        <div class="sc-enclosed"><strong class="sc-chosen"></strong><div class="sc-icons"></div></div>
        ${button('sendMail','发送邮件','gold')}
      </div><section class="sc-gifts sc-surface">
        <h3>${pic('market/gift')}添加附件<small>仅显示可赠送的未绑定物品</small></h3>
        <div class="sc-stock"></div>
      </section>`);
    if (fresh) {
      this.host.querySelector<HTMLInputElement>('[name="subject"]')!.value = this.subject;
      this.host.querySelector<HTMLTextAreaElement>('[name="body"]')!.value = this.body;
    }
    this.fill('[name="recipient"]', this.choices(d, this.recipient));
    const rows = this.stock();
    for (const [key,n] of this.attachments) if (!rows.some(r => key === rowKey(r) && n <= r.count)) this.attachments.delete(key);
    this.fill('.sc-stock', rows.map(r => {
      const g = this.goods(r.key);
      const key = safe(rowKey(r));
      const label = safe(g?.name ?? r.key)+enhancement(r);
      return `<div class="sc-stock-row">
        <button data-sc="stock" data-id="${key}" title="查看物品详情">${this.icon(g)}
          <span><b>${label}</b><small>可赠 ${r.count}${r.slot === undefined ? '' : '　备用 '+(r.slot+1)}</small></span></button>
        <div class="sc-stepper">
          <button data-sc="minus" data-id="${key}" aria-label="减少${label}">−</button>
          <input name="quantity" aria-label="${label}数量" data-key="${key}" type="number" inputmode="numeric" min="0" max="${r.count}" value="0">
          <button data-sc="plus" data-id="${key}" aria-label="添加${label}">＋</button>
        </div></div>`;
    }).join('') || empty('没有可赠送的物品','绑定、装备中或已锁定的物品无法邮寄','market/gift'));
    this.updateQuantities(rows, true);
  }

  private updateQuantities(rows: StockRow[], preserveInput = false) {
    this.host.querySelectorAll<HTMLInputElement>('[name="quantity"]').forEach((field,i) => {
      const row = rows[i]!;
      const n = this.attachments.get(rowKey(row)) ?? 0;
      if (!preserveInput || field !== document.activeElement) field.value = String(n);
      field.closest('.sc-stock-row')!.classList.toggle('sc-added', n > 0);
      (field.previousElementSibling as HTMLButtonElement).disabled = !n;
      (field.nextElementSibling as HTMLButtonElement).disabled = n === row.count;
    });
    this.fill('.sc-chosen', `附件　${this.attachments.size} / 8${this.attachments.size ? '<small>点击图标移除</small>' : ''}`);
    this.fill('.sc-icons', Array.from(this.attachments, ([key,count]) => {
      const g = this.goods(rows.find(r => rowKey(r) === key)!.key);
      return `<button data-sc="discard" data-id="${safe(key)}" title="移除${safe(g?.name ?? '')}">${this.icon(g,count)}</button>`;
    }).join('') || '<small>在右侧选择物品与数量</small>');
  }

  private setQuantity(key: string, count: number) {
    const rows = this.stock();
    const r = rows.find(row => rowKey(row) === key);
    if (!r) return;
    if (!Number.isSafeInteger(count) || count < 0 || count > r.count) {
      this.toast('请输入 0 到 '+r.count+' 之间的整数');
    } else if (!count) this.attachments.delete(key);
    else if (!this.attachments.has(key) && this.attachments.size >= 8) this.toast('每封邮件最多添加 8 份附件');
    else this.attachments.set(key,count);
    this.updateQuantities(rows);
  }

  private sendMail() {
    if (this.data?.muted) return this.toast('禁言期间无法发送邮件');
    if (this.scene === 'battle' && this.attachments.size) return this.toast('请在战斗结束后寄送附件');
    const recipient = this.data?.friends.find(p => p.id === this.recipient);
    if (!recipient) return this.toast('请选择收件好友');
    const subject = this.subject.trim();
    if (!subject) return this.toast('请填写邮件主题');
    if (!this.body.trim() && !this.attachments.size) return this.toast('请填写正文或添加附件');
    const rows = this.stock();
    const delivery: Delivery = { id:recipient.id, profileKey:this.snapshot.profileKey, subject, body:this.body.trim(), attachments:[] };
    const labels: string[] = [];
    for (const [k,count] of this.attachments) {
      const row = rows.find(r => rowKey(r) === k);
      if(row?.slot===undefined && row?.key.startsWith('piece:') && this.attachments.has('outfit:'+row.key.split(':')[2]+'@'))
        return this.toast('请勿同时发送整套和其中的部件');
      if (!row || count > row.count) return this.toast('可赠送物品已变化，请重新选择');
      delivery.attachments.push({ key:row.key, count, slot:row.slot });
      const copy = row.slot === undefined ? '' : '（备用 '+(row.slot+1)+'）';
      labels.push(safe(this.goods(row.key)?.name ?? row.key)+enhancement(row)+copy+' ×'+count);
    }
    const gifts = labels.length ? '<p>'+labels.join('、')+'</p>邮件发出后，附件将从背包中扣除。' : '';
    this.ask('确认寄出', `将「${safe(subject)}」寄给 <b>${playerLabel(recipient.name,recipient.vipLevel)}</b>？${gifts}`, '确认发送', () => {
      // If a response was lost, retry the unchanged delivery with its original receipt.
      const content = JSON.stringify(delivery);
      if (this.receipt?.content !== content) this.receipt = { content, nonce:requestId() };
      void this.run({ ...delivery, type:'sendMail', nonce:this.receipt.nonce }, () => {
        this.receipt = undefined;
        this.attachments.clear();
        this.body = this.subject = this.recipient = '';
        this.writing = false;
        this.letterId = '';
        this.toast('邮件已寄给 '+recipient.name);
        this.refresh();
      });
    }, 'gold');
  }

  private click(e: MouseEvent) {
    if (!(e.target instanceof Element)) return;
    if (e.target === this.el('.sc-main')) return this.close();
    if (e.target === this.el('.sc-top')) return this.dismiss();
    const el = e.target.closest<HTMLElement>('[data-sc]');
    if (!el) return;
    const { sc, id = '' } = el.dataset;
    const d = this.data;
    switch (sc) {
      case 'duel-accept': {
        const message=d?.chat.find(m=>String(m.id)===id);
        const code=message && invitationCode(message,this.snapshot.self);
        if(!message || !code || this.snapshot.room) return;
        this.unreadChat.delete(message.from);
        this.close();
        return this.joinDuel(code,message.from);
      }
      case 'close': return this.close();
      case 'dismiss': return this.dismiss();
      case 'confirm': {
        const action = this.confirm;
        this.dismiss();
        return action?.();
      }
      case 'retry': return this.notify();
      case 'friends': return this.open('friends');
      case 'chat': return this.open('chat');
      case 'private': return this.open('chat',id);
      case 'gift': return this.open('mail',id);
      case 'inspect': return this.inspect(id);
      case 'request': case 'accept': case 'decline': return this.relation(sc,id);
      case 'remove': {
        const p = d?.friends.find(p => p.id === id);
        if (p) this.ask('移除好友','确认从好友列表中移除 <b>'+playerLabel(p.name,p.vipLevel)+'</b>？','确认移除',() => this.relation('remove',id));
        return;
      }
      case 'roster':
        this.roster = id as Roster;
        this.draw();
        this.el('.sc-roster').scrollTop = 0;
        return;
      case 'channel': return this.switchChannel(id as ChatChannel);
      case 'loot': {
        const item = d?.chat.find(m => m.id === Number(id))?.item;
        if (item) this.detail(item);
        return;
      }
      case 'inbox': case 'compose':
        this.writing = sc === 'compose';
        this.draw();
        return;
      case 'letter': return this.read(id);
      case 'claim': return this.claim(id);
      case 'claimAll': return this.claim();
      case 'delete': {
        const m = d?.mail.find(m => m.id === id);
        if (m?.read && !pending(m)) this.ask('删除邮件', '确认删除「'+safe(m.subject)+'」？','确认删除', () => {
          void this.run({ type:'delete', id }, () => { this.letterId = ''; this.toast('邮件已删除'); });
        });
        return;
      }
      case 'attachment': {
        const a = d?.mail.find(m => m.id === this.letterId)?.attachments[Number(id)];
        if (a) this.detail(a);
        return;
      }
      case 'stock': {
        const a = this.stock().find(r => rowKey(r) === id);
        if (a) this.detail(a);
        return;
      }
      case 'plus': case 'minus': return this.setQuantity(id,(this.attachments.get(id) ?? 0)+(sc === 'plus' ? 1 : -1));
      case 'discard': return this.setQuantity(id,0);
      case 'sendMail': return this.sendMail();
    }
  }
}
