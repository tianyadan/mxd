import { $, art, button, el, matches, notify, options, table } from './ui.js';
import { createAttachments } from './attachments.js';

const groups = { main: '主线任务', side: '支线任务', daily: '日常任务', limited: '限时任务', event: '活动任务' };
const difficulty = { '': '任意难度', easy: '简单', normal: '普通', hard: '困难' };
const states = { active: '进行中', upcoming: '未开始', ended: '已结束', disabled: '已停用' };

function state(quest, now) {
  if (!quest.enabled) return 'disabled';
  if (quest.start > now) return 'upcoming';
  if (quest.end && quest.end <= now) return 'ended';
  return 'active';
}
function localTime(time) {
  if (!time) return '';
  const offset = new Date(time).getTimezoneOffset() * 60000;
  return new Date(time - offset).toISOString().slice(0, 16);
}
function timestamp(value, original) {
  // Preserve seconds and milliseconds when only the other fields change.
  if (value === localTime(original)) return original;
  return value ? new Date(value).getTime() : 0;
}

export function createQuests(data, save) {
  const root = $('#quests'), query = $('#quest-query'), group = $('#quest-group'), status = $('#quest-status');
  const dialog = $('#quest-dialog'), form = $('#quest-form'), fields = form.elements;
  const items = createAttachments(data, { list: $('#quest-items'), counter: $('#quest-count'), add: $('#add-quest-item') });
  const created = new Map();
  let snapshot, page = 1;
  const dungeon = quest => snapshot.dungeons.find(d => d.id === quest.dungeon)?.name || '任意副本';
  options(group, [['', '全部类型'], ...Object.entries(groups)]);
  options(status, [['', '全部状态'], ...Object.entries(states)]);
  options(fields.group, Object.entries(groups));
  options(fields.difficulty, Object.entries(difficulty));

  function timing() {
    fields.end.required = fields.group.value === 'limited';
    $('#quest-end-label').textContent = fields.end.required ? '结束时间（必填）' : '结束时间';
    $('#quest-schedule').textContent = fields.end.required ? '本地时间，开始时间可留空' : '本地时间，留空不限';
    $('#quest-daily').hidden = fields.group.value !== 'daily';
  }
  fields.group.onchange = timing;

  function edit(quest) {
    const { revision, quests, dungeons } = snapshot;
    $('#quest-title').textContent = quest.id ? '编辑任务' : '新建任务';
    if (quest.id) $('#quest-title').append(el('code', '', quest.id));
    for (const name of ['title', 'description', 'group', 'difficulty', 'target', 'xp', 'gold']) fields[name].value = quest[name];
    fields.enabled.checked = quest.enabled;
    fields.start.value = localTime(quest.start);
    fields.end.value = localTime(quest.end);
    options(fields.dungeon, [['', '任意副本'], ...dungeons.map(d => [d.id, d.name])], quest.dungeon);
    // The Set iterator also visits newly added descendants, regardless of row order.
    const blocked = new Set(quest.id ? [quest.id] : []);
    for (const id of blocked) {
      for (const child of quests) if (child.prerequisite === id) blocked.add(child.id);
    }
    const available = quests.filter(q => !blocked.has(q.id));
    options(fields.prerequisite, [['', '无前置任务'], ...available.map(q => [q.id, q.title + ' · ' + q.id])], quest.prerequisite);
    items.set(quest.items);
    timing();
    form.onsubmit = async event => {
      event.preventDefault();
      const next = {
        id: quest.id, group: fields.group.value, enabled: fields.enabled.checked,
        title: fields.title.value.trim(), description: fields.description.value.trim(),
        dungeon: fields.dungeon.value, difficulty: fields.difficulty.value,
        target: fields.target.valueAsNumber, prerequisite: fields.prerequisite.value,
        start: timestamp(fields.start.value, quest.start), end: timestamp(fields.end.value, quest.end),
        xp: fields.xp.valueAsNumber, gold: fields.gold.valueAsNumber, items: items.read(),
      };
      if (!next.title || !next.description) return notify('请填写任务名称和描述', true);
      if (next.end && next.end <= next.start) return notify('结束时间须晚于开始时间', true);
      if (!next.xp && !next.gold && !next.items.length) return notify('请至少设置一项经验、金币或物品奖励', true);
      if (await save({ revision, quest: next })) dialog.close();
    };
    dialog.showModal();
    $('.quest-layout', form).scrollTop = $('.quest-layout section:last-child', form).scrollTop = 0;
    fields.title.focus();
  }
  $('#new-quest').onclick = () => edit({
    id: '', title: '', description: '', group: group.value || 'main', enabled: true,
    dungeon: '', difficulty: '', target: 1, prerequisite: '', start: 0, end: 0, xp: 0, gold: 0, items: [],
  });

  function rewards(quest) {
    const result = el('div', 'quest-rewards');
    const add = (icon, text, detail) => {
      const entry = el('span');
      if (icon) entry.append(art(icon));
      entry.append(text);
      if (detail) entry.title = detail;
      result.append(entry);
    };
    if (quest.xp) add('pack/xp', '经验 ' + quest.xp.toLocaleString());
    if (quest.gold) add('market/gold', '金币 ' + quest.gold.toLocaleString());
    for (const prize of quest.items) {
      const item = data.items.find(i => i.key === prize.key);
      add(item?.art, (item?.name || prize.key) + ' × ' + prize.count, prize.bound ? '绑定' : '未绑定');
    }
    return result;
  }
  function row(quest, now) {
    const info = el('div', 'quest-info'), tag = el('span', 'badge', groups[quest.group]);
    const heading = el('div', 'badges');
    tag.dataset.group = quest.group;
    heading.append(tag, el('strong', '', quest.title));
    info.append(heading, el('small', '', quest.description));
    info.title = quest.id + '\n' + quest.description;

    const goal = el('div');
    goal.append(dungeon(quest), el('small', '', difficulty[quest.difficulty] + ' · 通关 ' + quest.target + ' 次'));
    const prior = snapshot.quests.find(q => q.id === quest.prerequisite);
    if (prior) goal.append(el('small', '', '前置 · ' + prior.title));

    const current = state(quest, now), availability = el('div');
    availability.append(el('span', 'badge ' + current, states[current]));
    if (quest.start) availability.append(el('small', '', localTime(quest.start).replace('T', ' ') + ' 起'));
    if (quest.end) availability.append(el('small', '', localTime(quest.end).replace('T', ' ') + ' 止'));
    return [info, goal, rewards(quest), availability, button('编辑', () => edit(quest))];
  }
  function render() {
    const now = Date.now(), { quests } = snapshot;
    const active = quests.filter(q => state(q, now) === 'active').length;
    $('#overview').textContent = '共 ' + quests.length + ' 项任务　·　进行中 ' + active + ' 项　·　版本 ' + snapshot.revision;
    const filtered = quests.filter(q => matches(query.value, q.title, q.id, q.description, dungeon(q))
      && (!group.value || q.group === group.value) && (!status.value || status.value === state(q, now)));
    if (created.size) filtered.sort((a, b) => (created.get(b.id) || 0) - (created.get(a.id) || 0));
    page = table(root, ['任务', '通关条件', '任务奖励', '状态', '操作'], filtered, page, n => {
      page = n;
      render();
    }, q => row(q, now));
  }
  query.oninput = group.onchange = status.onchange = () => { page = 1; render(); };
  function update(value, saved) {
    if (saved && !saved.id) {
      const previous = new Set(snapshot.quests.map(q => q.id));
      for (const q of value.quests) if (!previous.has(q.id)) created.set(q.id, created.size + 1);
      query.value = '';
      if (group.value !== saved.group) group.value = '';
      if (status.value !== state(saved, Date.now())) status.value = '';
      page = 1;
    }
    snapshot = value;
  }
  return { render, update };
}
