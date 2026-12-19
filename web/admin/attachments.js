import { $, $$, art, clone, el, matches, options } from './ui.js';
import { kinds, readWeapon, weaponEditor } from './catalog.js';

// Mail also supports currencies and customized weapons. Quests use the base item only.
export function createAttachments(data, { list, counter, add, mail = false, onChange }) {
  const rows = () => $$('.attachment', list);
  const picker = row => $('.attachment-head select', row);
  const itemFor = key => data.items.find(i => i.key === key);

  function sync() {
    const entries = rows();
    const used = new Set(entries.map(row => picker(row).value));
    for (const row of entries) {
      for (const option of picker(row).options) {
        option.disabled = !!option.value && !option.selected && used.has(option.value);
      }
    }
    counter.textContent = entries.length + ' / 8';
    add.disabled = entries.length >= 8;
    onChange?.(used);
  }
  function refreshChoices(row, value = picker(row).value) {
    const select = picker(row);
    const query = $('input[type=search]', row).value;
    const prompt = new Option(value ? '重新筛选' : '请选择物品', '');
    select.replaceChildren(prompt);
    const groups = new Map();
    for (const item of data.items) {
      if (item.retired || item.key === 'outfit:01' || item.kind === 'egg' || item.kind === 'gift' || (!mail && item.kind === 'currency')) continue;
      if (!matches(query, item.name, item.key, kinds[item.kind] || item.kind)) continue;
      if (!groups.has(item.kind)) {
        const group = el('optgroup');
        group.label = kinds[item.kind] || item.kind;
        groups.set(item.kind, group);
        select.append(group);
      }
      groups.get(item.kind).append(new Option(item.name + ' · ' + item.key, item.key));
    }
    if (!groups.size) prompt.textContent = '未找到物品，请更换关键词';
    select.value = value;
    if (select.selectedIndex < 0) select.value = '';
  }

  function build(entry) {
    const row = clone('#attachment-template');
    const select = picker(row), count = $('input[type=number]', row), bound = $('.bound', row);
    const level = $('.enhance select', row), customize = $('.customize input', row);
    const query = $('input[type=search]', row), remove = $('button', row);
    if (mail) options(level, Array.from({ length: 13 }, (_, i) => [i, '+' + i]));
    else {
      query.placeholder = '按名称、编号或类型筛选奖励';
      query.setAttribute('aria-label', '筛选奖励物品');
      select.setAttribute('aria-label', '奖励物品');
      remove.setAttribute('aria-label', '移除奖励物品');
    }
    query.oninput = () => { refreshChoices(row); sync(); };
    remove.onclick = () => { row.remove(); sync(); };

    function choose(key, initial) {
      query.value = '';
      refreshChoices(row, key);
      const item = itemFor(select.value);
      query.hidden = !!item;
      $('.thumb', row).replaceChildren(...(item ? [art(item.art)] : []));
      count.disabled = !item?.stack;
      count.value = item?.stack ? initial?.count ?? 1 : 1;
      bound.disabled = !item || item.kind === 'currency';
      bound.checked = !bound.disabled && (initial?.bound ?? true);
      if (!mail) return;
      $('.enhance', row).hidden = $('.customize', row).hidden = !item?.weapon;
      level.value = 0;
      customize.checked = false;
      $('.weapon', row)?.remove();
      if (item?.weapon) {
        const editor = weaponEditor(item.weapon, data.items, level);
        customize.onchange = () => { editor.hidden = editor.disabled = !customize.checked; };
        customize.onchange();
        row.append(editor);
      }
    }
    select.onchange = () => { choose(select.value); sync(); };
    choose(entry?.key ?? '', entry);
    return row;
  }
  add.onclick = () => {
    const row = build();
    list.append(row);
    sync();
    $('input[type=search]', row).focus();
  };

  function read(row) {
    const key = picker(row).value;
    const entry = { key, count: $('input[type=number]', row).valueAsNumber, bound: $('.bound', row).checked };
    if (mail && itemFor(key)?.weapon) {
      entry.level = Number($('.enhance select', row).value);
      if ($('.customize input', row).checked) entry.custom = readWeapon($('.weapon', row));
    }
    return entry;
  }
  function refresh() {
    for (const row of rows()) refreshChoices(row);
    sync();
  }
  function set(entries = []) {
    list.replaceChildren(...entries.map(build));
    sync();
  }
  return { set, refresh, read: () => rows().map(read) };
}
