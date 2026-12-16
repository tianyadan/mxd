import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newProfile } from '../assets/scripts/online/progression';
import { SmithView } from '../web/smith-view';

function workshop() {
  const view = new SmithView(), profile = newProfile('小铸', 'female');
  const buttons = new Map<string, () => void>();
  let html = '';
  const ui: Parameters<SmithView['window']>[1] = {
    wallet: '钱包', close: '关闭', inert: false, kind: 'weapon',
    order: () => assert.fail('切换工位不能下单'), shop: () => {}, bag: () => {},
    select: kind => { ui.kind = kind; }, legacy: kind => `<preview>${kind}</preview>`,
    button(content, click, cls, label, disabled, selected) {
      if (label && !disabled) buttons.set(label, click);
      return `<button class="${cls}" aria-pressed="${!!selected}" title="${label}">${content}</button>`;
    },
    refresh() {
      buttons.clear();
      html = view.window(profile, ui);
    },
  };
  ui.refresh();
  return {
    get html() { return html; },
    click(label: string) {
      const action = buttons.get(label);
      assert.ok(action, label);
      action();
      return html;
    },
    material(id: string) { view.material(id); ui.refresh(); return html; },
  };
}

test('独立铁匠铺只有七个工位，点击后切换操作区并保持唯一选中项', () => {
  const shop = workshop();
  assert.match(shop.html, /sm-shell[\s\S]*铁匠铺[\s\S]*钱包[\s\S]*关闭/);
  for (const label of ['强化', '进阶', '合成', '分解', '镀金', '附魔', '奇灵']) {
    const html = shop.click(label);
    assert.doesNotMatch(html, /inv-nav|pack-nav|inv-shell/);
    assert.equal(html.match(/class="sm-tab"/g)?.length, 7);
    assert.deepEqual([...html.matchAll(/class="sm-tab" aria-pressed="true" title="([^"]+)"/g)].map(m => m[1]), [label]);
    assert.ok(html.includes(`aria-label="${label}"`), label);
  }
});

test('强化区切换武器与副手，碎片合成退出后恢复武器预览', () => {
  const shop = workshop();
  assert.match(shop.click('副手强化'), /<preview>offhand/);
  assert.match(shop.click('武器强化'), /<preview>weapon/);
  assert.match(shop.click('合成'), /data-page="inlay"/);
  assert.match(shop.click('矿砂熔炼'), /data-page="smelt"/);
  assert.match(shop.click('碎片合成'), /<preview>craft/);
  assert.match(shop.click('四象合成'), /data-page="inlay"/);
  assert.match(shop.click('强化'), /<preview>weapon/);
});

test('材料入口直达对应工位，四象石定位到指定属性', () => {
  const shop = workshop();
  for (const [id, page] of Object.entries({ore:'smelt', soul:'enchant', blessing:'gild', spirit:'awaken'})) {
    assert.ok(shop.material(id).includes(`data-page="${page}"`), id);
  }
  assert.match(shop.material('dragon'), /class="sm-heading">青龙 · 敏捷/);
});
