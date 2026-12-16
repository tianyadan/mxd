import { $, $$, clone, confirmAction, options } from './ui.js';

const pools = [['coins', '农场币', 'farm/token'], ['diamonds', '钻石', 'market/diamonds']];
const materials = ['material:sand', 'material:stones'];
const percent = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 3 });

function displayChance(chance) {
  if (chance < 0.00001) return '<0.001%';
  if (chance > 0.99999 && chance < 1) return '>99.999%';
  return percent.format(chance);
}

export function createGacha(data, save) {
  const root = $('#gacha'), list = $('#gacha-pools'), version = $('#gacha-version');
  let saved, draft;
  const dirty = () => JSON.stringify(draft) !== JSON.stringify(saved);
  const canDiscard = () => !dirty() || confirmAction('放弃扭蛋配置改动？', '放弃改动', '两个奖池未保存的改动都将被清空。');

  function recalc() {
    for (const [key, name] of pools) {
      const panel = $('#' + key, list), { price, rewards } = draft[key];
      const valid = !$('.gacha-weight:invalid', panel);
      const total = rewards.reduce((sum, row) => sum + Number(row.weight), 0);
      $('small', panel).textContent = rewards.length + ' / 20 项 · 总权重 ' + (valid ? total.toLocaleString() : '—');
      $('b', panel).textContent = $('.gacha-price input', panel).validity.valid ? (price * 10).toLocaleString() + ' ' + name : '—';
      $('.gacha-add', panel).disabled = rewards.length >= 20;
      $$('tbody tr', panel).forEach((tr, i) => {
        const chance = valid ? rewards[i].weight / total : 0;
        $('meter', tr).value = chance * 100;
        $('span', tr).textContent = valid ? displayChance(chance) : '—';
        $('button', tr).disabled = rewards.length === 1;
      });
    }
    const changed = dirty(), error = $('input:invalid', root);
    version.textContent = '版本 ' + saved.version + (changed ? ' · 未保存' : ' · 已生效');
    version.className = changed ? 'badge upcoming' : 'badge active';
    $('[role=alert]', root).textContent = error ? $('h2', error.closest('article')).textContent + '的' +
      error.getAttribute('aria-label') + '须为 ' + error.min + ' 至 ' + Number(error.max).toLocaleString() + ' 的整数' : '';
    $('#gacha-save').disabled = !changed || !!error;
    $('#gacha-reset').disabled = !changed;
  }

  function bindNumber(input, object, field) {
    input.value = object[field];
    input.oninput = () => {
      object[field] = input.value === '' ? '' : input.valueAsNumber;
      recalc();
    };
  }

  function render() {
    $('#overview').textContent = '普通抽取按本池权重计算。钻石池可添加宠物蛋。每累计 10 次钻石抽取，第 10 次固定获得随机四星宠物蛋 1 枚，六种等概率。修改配置不会重置进度。';
    list.replaceChildren();
    for (const [key, name, icon] of pools) {
      const panel = clone('#gacha-template'), pool = draft[key], rows = pool.rewards;
      const items = data.items.filter(item => materials.includes(item.key) || key === 'diamonds' && item.kind === 'egg');
      const choices = items.map(item => [item.key, item.name]);
      panel.id = key;
      $('img', panel).src = '/game-art/' + icon + '.webp';
      $('h2', panel).textContent = name + '奖池';
      $('table', panel).setAttribute('aria-label', name + '奖励');
      bindNumber($('.gacha-price input', panel), pool, 'price');
      $('.gacha-add', panel).onclick = () => {
        const itemKey = items.find(item => !rows.some(row => row.key === item.key))?.key || materials[0];
        let count = 1;
        while (rows.some(row => row.key === itemKey && row.count === count)) count++;
        rows.push({ key: itemKey, count, weight: 1 });
        render();
        $('#' + panel.id + ' tbody tr:last-child select', list).focus();
      };
      rows.forEach((row, index) => {
        const tr = clone('#pool-template'), pick = $('select', tr), [count, weight] = $$('input', tr);
        options(pick, choices, row.key);
        const preview = () => { $('img', tr).src = '/game-art/' + items.find(item => item.key === row.key).art + '.webp'; };
        preview();
        pick.onchange = () => { row.key = pick.value; preview(); recalc(); };
        count.closest('td').dataset.label = '每份数量';
        $('meter', tr).closest('td').dataset.label = '单抽概率';
        count.max = 999;
        weight.className = 'gacha-weight';
        bindNumber(count, row, 'count');
        bindNumber(weight, row, 'weight');
        $('button', tr).onclick = () => { rows.splice(index, 1); render(); };
        $('tbody', panel).append(tr);
      });
      list.append(panel);
    }
    recalc();
  }

  function update(snapshot) {
    saved = snapshot;
    draft = structuredClone(snapshot);
  }
  $('#gacha-reset').onclick = async () => {
    if (await canDiscard()) { update(saved); render(); }
  };
  $('#gacha-save').onclick = () => save(draft);
  return { update, render, dirty, canDiscard };
}
