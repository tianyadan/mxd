import { $, $$, clone, options, confirmAction } from './ui.js';

export function createPools(save) {
  const root = $('#editor'), map = $('#map'), tbody = $('tbody', root);
  let data, stage = 1, dungeon, pool, dirty = false;
  const isDuel = id => Boolean(data.maps.find(d => d.id === id)?.pvp);
  const item = key => data.items.find(i => i.key === key);
  const canDiscard = () => !dirty || confirmAction('放弃未保存的卡池改动？', '放弃改动', '当前卡池将恢复到上次保存的版本。');

  function recalc() {
    const entries = pool.entries;
    const rare = stage === 2 && data.maps.find(d => d.id === dungeon)?.special;
    $('#special').hidden = !rare;
    $('#special').textContent = rare ? '限定卡　' + rare.name + '　·　每张 ' + (100 * rare.chance) + '%　·　固定概率，不参与权重分配' : '';
    const weight = entries.reduce((s, e) => s + e.weight, 0);
    const valid = entries.length && !$(':invalid', root);
    $('#summary').textContent = entries.length + ' 项奖励　·　总权重 ' + weight + '　·　每人翻 ' + stage + ' 张';
    $('#save').disabled = !dirty || !valid;
    $('#add').disabled = entries.length >= 80;
    $('#version').textContent = '版本 ' + pool.revision + (dirty ? '　未保存' : '　已生效');
    $$('tr', tbody).forEach((row, i) => {
      const percent = valid ? entries[i].weight * 100 * (rare ? 1 - rare.chance : 1) / weight : 0;
      $('meter', row).value = percent;
      $('span', row).textContent = valid ? Number(percent.toPrecision(5)) + '%' : '—';
    });
  }
  function render() {
    const pvp = isDuel(dungeon);
    $('#overview').textContent = pvp ? '配置竞技基础奖励与翻牌奖池。双方各选一张，限时五秒。' : '按副本与关卡配置翻牌奖励、选牌时间和重复物品补偿。';
    for (const field of ['seconds', 'duplicate']) {
      const input = $('#' + field);
      input.disabled = pvp && field === 'seconds';
      input.value = pool[field];
      input.oninput = () => { pool[field] = +input.value; dirty = true; recalc(); };
    }
    map.value = dungeon;
    $('#tabs').hidden = pvp;
    const base = $('#duel-rewards');
    base.hidden = !pvp;
    $$('input', base).forEach(input => {
      input.disabled = !pvp;
      input.value = pvp ? pool.baseRewards[input.id] : '';
      input.oninput = pvp ? () => { pool.baseRewards[input.id] = +input.value; dirty = true; recalc(); } : null;
    });
    $('#title').textContent = pvp ? '竞技奖池 · 3 × 3' : map.selectedOptions[0].textContent + ' · ' + (stage === 1 ? '小关' : '首领') + '奖励';
    for (const b of $$('[data-stage]')) b.setAttribute('aria-pressed', String(+b.dataset.stage === stage));
    tbody.replaceChildren();
    const choices = data.items.filter(x=>!x.seedBossOnly || dungeon==='first-seed' && stage===2)
      .map(x => [x.key, x.group + ' · ' + x.name + (x.key==='outfit/38'?'／祭裙（按角色性别）':'')]);
    pool.entries.forEach((entry, i) => {
      const tr = clone('#pool-template');
      const pick = $('select', tr), [count, weight] = $$('input', tr);
      options(pick, choices, entry.key);
      $('img', tr).src = '/game-art/' + item(entry.key).art + '.webp';
      count.max = item(entry.key).stack ? 9999 : 1;
      count.value = entry.count;
      weight.value = entry.weight;
      pick.onchange = () => {
        entry.key = pick.value;
        if (!item(entry.key).stack) entry.count = 1;
        dirty = true;
        render();
      };
      count.oninput = weight.oninput = () => {
        entry.count = +count.value;
        entry.weight = +weight.value;
        dirty = true;
        recalc();
      };
      $('button', tr).onclick = () => { pool.entries.splice(i, 1); dirty = true; render(); };
      tbody.append(tr);
    });
    recalc();
  }
  function load() {
    pool = structuredClone(data.pools.find(p => p.stage === stage && p.dungeon === dungeon));
    dirty = false;
  }
  async function change(next, level) {
    if (isDuel(next)) level = 1;
    if (next === dungeon && level === stage) return;
    if (!await canDiscard()) { map.value = dungeon; return; }
    dungeon = next;
    stage = level;
    load();
    render();
  }
  map.onchange = e => change(e.target.value, stage);
  $$('[data-stage]').forEach(b => b.onclick = () => change(dungeon, +b.dataset.stage));
  $('#add').onclick = () => {
    pool.entries.push({ key: 'gold', count: 1, weight: 1 });
    dirty = true;
    render();
    $('tr:last-child select', tbody).focus();
  };
  $('#save').onclick = () => save(pool);
  function update(snapshot) {
    data = snapshot;
    dungeon ??= data.maps[0].id;
    options(map, data.maps.map(m => [m.id, m.name]), dungeon);
    load();
  }
  return { update, render, canDiscard, dirty: () => dirty };
}
