import { $, art, button, confirmAction, el, group, matches, options, table } from './ui.js';

const genderNames = { male: '男', female: '女' };

export function createBots(submit) {
  const root = $('#bots');
  root.classList.add('stack');
  root.innerHTML = `
    <div class="sheet bot-controls">
      <form id="bot-limit">
        <div class="bar">
          <label for="bot-count">启用数量</label>
          <input id="bot-count" type="number" min="0" required>
          <button>应用数量</button>
        </div>
        <small>设为 0 可暂停补位。调低时保留配置，调高时先恢复停用的机器人。</small>
      </form>
      <form id="bot-generate">
        <div class="bar">
          <label for="bot-random">新增数量</label>
          <input id="bot-random" type="number" min="1" value="1" required>
          <button class="primary">随机生成</button>
        </div>
        <small id="bot-capacity"></small>
      </form>
    </div>
    <div class="sheet">
      <div class="filters">
        <input id="bot-query" type="search" aria-label="搜索机器人" placeholder="搜索昵称、装扮或武器">
        <select id="bot-status" aria-label="启用状态">
          <option value="">全部状态</option><option value="on">已启用</option><option value="off">已停用</option>
        </select>
        <select id="bot-gender" aria-label="筛选性别"></select>
        <button class="primary" id="bot-new">＋ 添加机器人</button>
      </div>
      <div class="scroll"><table><thead></thead><tbody></tbody></table></div>
      <div class="pager"></div>
    </div>
    <dialog id="bot-dialog" aria-labelledby="bot-title">
      <form autocomplete="off">
        <header class="bar">
          <h2 id="bot-title"></h2><button type="button" aria-label="关闭">×</button>
        </header>
        <div class="stack padded">
          <div class="fields">
            <label>昵称<input name="name" required maxlength="12" placeholder="最多 12 个字符"></label>
            <label>等级<input name="level" type="number" required min="1"></label>
            <label>性别<select name="gender"></select></label>
            <label class="bot-enable"><input type="checkbox" name="enabled">启用匹配</label>
            <label>装扮<span id="bot-style"></span><select name="outfit" required></select></label>
            <label>武器<span id="bot-weapon"></span><select name="weapon" required></select></label>
          </div>
          <small>每场对战按真人对手的属性随机提高或降低 4%–12%。玩家无法查看机器人资料或添加其为好友。</small>
        </div>
        <footer class="actions"><button type="button">取消</button><button class="primary">保存</button></footer>
      </form>
    </dialog>`;
  const query = $('#bot-query'), gender = $('#bot-gender'), status = $('#bot-status');
  const count = $('#bot-count'), random = $('#bot-random'), add = $('#bot-new');
  const dialog = $('#bot-dialog'), form = $('form', dialog), fields = form.elements;
  options(gender, [['', '全部性别'], ...Object.entries(genderNames)]);
  options(fields.gender, Object.entries(genderNames));
  $('header button', form).onclick = $('footer button', form).onclick = () => dialog.close();

  let data, page = 1;
  const save = payload => submit({ ...payload, revision: data.revision });
  const outfit = id => data.outfits.find(item => item.id === id);
  const weapon = id => data.weapons.find(item => item.id === id);
  const pair = item => [item.id, item.name];

  function preview() {
    $('#bot-style').replaceChildren(art(outfit(fields.outfit.value).art));
    $('#bot-weapon').replaceChildren(art(weapon(fields.weapon.value).art));
  }
  function styles(selected) {
    options(fields.outfit, data.outfits.filter(o => o.gender === fields.gender.value).map(pair), selected);
    preview();
  }
  fields.gender.onchange = () => styles();
  fields.weapon.onchange = fields.outfit.onchange = preview;
  function edit(bot) {
    $('#bot-title').textContent = bot.id ? '编辑机器人' : '添加机器人';
    fields.name.value = bot.name;
    fields.level.max = data.maxLevel;
    fields.level.value = bot.level;
    fields.gender.value = bot.gender;
    fields.enabled.checked = bot.enabled;
    options(fields.weapon, data.weapons.map(pair), bot.weapon);
    styles(bot.outfit);
    form.onsubmit = async event => {
      event.preventDefault();
      const next = {
        id: bot.id, name: fields.name.value.trim(), level: fields.level.valueAsNumber,
        gender: fields.gender.value, outfit: fields.outfit.value, weapon: fields.weapon.value,
        enabled: fields.enabled.checked,
      };
      if (await save({ type: 'save', bot: next })) {
        dialog.close();
        if (!bot.id) showNewest();
      }
    };
    dialog.showModal();
    fields.name.focus();
  }

  async function remove(bot) {
    if (await confirmAction('移除机器人', '确认移除', '将永久移除「' + bot.name + '」的配置。只想暂停匹配时，可改用停用。')) {
      await save({ type: 'remove', id: bot.id });
    }
  }
  function row(bot) {
    const style = outfit(bot.outfit), item = weapon(bot.weapon);
    const info = el('div'), identity = el('div', 'identity'), equipped = el('div', 'identity');
    info.append(el('strong', '', bot.name), el('small', '', genderNames[bot.gender] + ' · Lv.' + bot.level));
    identity.append(art(style.art, 'thumb'), info);
    const gear = el('div');
    gear.append(el('strong', '', item.name), el('small', '', data.equipment[bot.id].join(' · ')));
    equipped.append(art(item.art, 'thumb'), gear);
    const state = bot.enabled ? el('span', 'badge active', '已启用') : el('span', 'badge', '已停用');
    const actions = group(
      button('编辑', () => edit(bot)),
      button(bot.enabled ? '停用' : '启用', () => save({ type: 'toggle', id: bot.id, enabled: !bot.enabled })),
      button('移除', () => remove(bot), 'text danger'),
    );
    return [identity, style.name, equipped, state, actions];
  }
  function render() {
    $('#overview').textContent = '共 ' + data.bots.length + ' 名机器人　·　已启用 ' + data.count + ' 名　·　仅用于 PVP 匹配';
    const bots = data.bots.filter(b => (!gender.value || b.gender === gender.value)
      && (!status.value || (status.value === 'on') === b.enabled)
      && matches(query.value, b.name, outfit(b.outfit).name, weapon(b.weapon).name));
    page = table(root, ['机器人', '装扮', '武器与装备', '状态', '操作'], bots, page, n => { page = n; render(); }, row);
  }
  function update(snapshot) {
    data = snapshot;
    count.value = data.count;
    count.max = data.max;
    const remaining = data.max - data.bots.length;
    random.max = remaining;
    random.disabled = $('#bot-generate button').disabled = add.disabled = !remaining;
    if (random.valueAsNumber > remaining) random.value = 1;
    $('#bot-capacity').textContent = remaining
      ? '随机生成性别、装扮、武器、饰品和等级，立即启用。还可添加 ' + remaining + ' 名。'
      : '已达 ' + data.max + ' 名上限，移除机器人后可继续添加。';
  }
  function showNewest() {
    query.value = gender.value = status.value = '';
    page = 1;
    render();
  }
  query.oninput = gender.onchange = status.onchange = () => { page = 1; render(); };
  add.onclick = () => edit({ name: '', level: 1, gender: gender.value || 'male', enabled: true });
  $('#bot-limit').onsubmit = event => {
    event.preventDefault();
    save({ type: 'count', count: count.valueAsNumber });
  };
  $('#bot-generate').onsubmit = async event => {
    event.preventDefault();
    if (await save({ type: 'random', count: random.valueAsNumber })) showNewest();
  };
  return { render, update };
}
