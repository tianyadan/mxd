import { $, $$, confirmAction, notify } from './ui.js';
import { createCatalog } from './catalog.js';
import { createMail } from './mail.js';
import { createPlayers } from './players.js';
import { createGifts } from './gifts.js';
import { createBots } from './bots.js';
import { createPools } from './pools.js';
import { createGacha } from './gacha.js';
import { createQuests } from './quests.js';

const workspace = $('#workspace'), login = $('#login');
const data = { items: [], users: [], revision: 0 };
let key = '', page, busy = false, generation = 0;
const catalog = createCatalog(data, save);
const mail = createMail(data, save);
const players = createPlayers(data, save, async (player, itemKey) => {
  if (await mail.address(player, itemKey)) navigate('mail');
});
const pools = createPools(pool => update('pools', pool, '已保存，新牌局将使用此版本'));
const gacha = createGacha(data, payload => update('gacha', payload, '农场扭蛋配置已生效'));
const quests = createQuests(data, payload => update('quests', payload, '任务已保存'));
const gifts = createGifts(data, request);
const bots = createBots(payload => update('bots', payload, '机器人配置已保存'));
const pages = { gifts: gifts.render, bots: bots.render, shop: catalog, items: catalog, weapons: catalog, mail: mail.render, players, pools: pools.render, gacha: gacha.render, quests: quests.render };

async function request(endpoint, update) {
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 15000);
  let response, result;
  try {
    response = await fetch('/api/admin/' + endpoint, {
      method: update ? 'POST' : 'GET', signal: abort.signal,
      credentials: 'omit', cache: 'no-store', redirect: 'error',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: update ? JSON.stringify(update) : undefined,
    });
    result = await response.json();
  } catch {
    throw Error(update ? '未收到服务器确认，请核对后重试' : '无法读取数据，请检查服务器连接');
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) throw Error(result.error || result.message || '访问失败');
  return result;
}
function apply(snapshot) {
  Object.assign(data, snapshot);
  data.updated = new Date().toLocaleTimeString('zh-CN', { hour12: false });
}
function navigate(next) {
  const changed = page !== next;
  page = next;
  for (const b of $$('[data-page]')) {
    const selected = b.dataset.page === page;
    if (selected) $('#page-title').textContent = b.textContent;
    b.setAttribute('aria-current', selected ? 'page' : 'false');
  }
  $('#gifts').hidden = page !== 'gifts';
  $('#bots').hidden = page !== 'bots';
  $('#catalog').hidden = pages[page] !== catalog;
  $('#mail').hidden = page !== 'mail';
  $('#players').hidden = page !== 'players';
  $('#editor').hidden = page !== 'pools';
  $('#gacha').hidden = page !== 'gacha';
  $('#quests').hidden = page !== 'quests';
  pages[page](page);
  if (changed) {
    $('output').textContent = '';
    window.scrollTo(0, 0);
    if (page === 'players') refreshPresence();
  }
}
for (const b of $$('[data-page]')) b.onclick = () => navigate(b.dataset.page);

login.onsubmit = async event => {
  event.preventDefault();
  key = login.elements.secret.value;
  $('button', login).disabled = true;
  $('[role=alert]', login).textContent = '';
  try {
    const [snapshot, rewards, missions, rivals, draws] = await Promise.all([
      request('manage'), request('pools'), request('quests'), request('bots'), request('gacha'),
    ]);
    apply(snapshot);
    pools.update(rewards);
    quests.update(missions);
    bots.update(rivals);
    gacha.update(draws);
    navigate('shop');
    login.reset();
    $('#gate').hidden = true;
    workspace.hidden = false;
  } catch (err) {
    key = '';
    $('[role=alert]', login).textContent = err.message;
  } finally {
    $('button', login).disabled = false;
  }
};

function save(payload, success = '已保存并生效') {
  return update('manage', payload, success);
}
async function update(endpoint, payload, success) {
  if (busy) return false;
  const target = $('dialog[open]') || workspace;
  target.inert = busy = true;
  generation++;
  try {
    const snapshot = await request(endpoint, payload);
    if (endpoint === 'pools') pools.update(snapshot);
    else if (endpoint === 'gacha') gacha.update(snapshot);
    else if (endpoint === 'quests') quests.update(snapshot, payload?.quest);
    else if (endpoint === 'bots') bots.update(snapshot);
    else apply(snapshot);
    pages[page](page);
    notify(success);
    return true;
  } catch (err) {
    notify(err.message, true);
    return false;
  } finally {
    target.inert = busy = false;
  }
}
$('#refresh').onclick = async () => {
  if (page === 'gifts') return gifts.render();
  if (page === 'pools' && !await pools.canDiscard()) return;
  if (page === 'gacha' && !await gacha.canDiscard()) return;
  await update(['pools', 'quests', 'bots', 'gacha'].includes(page) ? page : 'manage', undefined, '数据已刷新');
};

// Background presence updates should neither move focus in the search field
// nor replace newer data received from a foreground mutation.
async function refreshPresence() {
  const ready = () => page === 'players' && !busy && !document.hidden && !$('dialog[open]');
  if (!ready()) return;
  const current = ++generation;
  try {
    const snapshot = await request('manage');
    if (current !== generation || !ready()) return;
    apply(snapshot);
    players();
  } catch {
    if (current === generation && ready()) $('#player-sync').textContent = '自动刷新失败，请手动刷新';
  }
}
setInterval(refreshPresence, 20000);

const dirty = () => pools.dirty() || gacha.dirty() || mail.dirty();
$('#exit').onclick = async () => {
  if (dirty() && !await confirmAction('退出管理', '确认退出', '未保存的改动和邮件草稿将被清空。')) return;
  key = '';
  window.onbeforeunload = null;
  location.reload();
};
window.onbeforeunload = event => {
  if (dirty()) { event.preventDefault(); event.returnValue = true; }
};
