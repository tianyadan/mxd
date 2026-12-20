import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newProfile } from '../assets/scripts/online/progression';
import { growthNotice, SmithView } from '../web/smith-view';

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
    profile, view, ui,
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

test('强化按可负担数量报价，经验和进阶幸运值独立显示，确认连续进阶前注明最多消耗', () => {
  const shop=workshop(),{profile:p,view,ui}=shop,id=p.weapon;
  const w=p.weapons[id]!;
  w.level=1;
  w.invested=1;
  p.gold=80;
  p.sand=100;
  const partial=view.enhancement(p,id,ui);
  assert.deepEqual([partial.plan.sand,partial.plan.gold],[2,80]);
  assert.match(partial.controls,/强化经验 <b>10 \/ 50/);
  assert.match(partial.confirm,/还需 2 颗升级/);
  assert.match(shop.click('进阶'),/需强化至 \+12/);
  w.level=12;
  w.tier=2;
  p.stones=400;
  let orders=0;
  ui.order=(title,description,action,charges)=>{
    assert.equal(title,'确认进阶');
    assert.match(description,/最多用 10 颗，逐颗判定，成功即停/);
    assert.deepEqual(action,{type:'advance',id,count:10});
    assert.deepEqual(charges,[['进阶石',400,10]]);
    orders++;
  };
  ui.refresh();
  assert.match(shop.html,/下次成功率 0\.663% · 999 颗内必成/);
  assert.match(shop.html,/幸运值 <b>50 \/ 50000/);
  assert.match(shop.click('10 颗'),/连续进阶/);
  shop.click('确认进阶');
  assert.equal(orders,1);
  w.invested=989;
  const before=structuredClone(p);
  w.invested=999;
  p.stones-=10;
  ui.refresh();
  assert.match(shop.html,/本次必成 · 100%/);
  assert.doesNotMatch(shop.html,/连续进阶/);
  assert.match(growthNotice(before,p,{type:'advance',id}),/未进阶.*10 颗.*下次必成/);
  const prior=structuredClone(p);
  delete w.invested;
  w.tier=3;
  p.stones--;
  assert.match(growthNotice(prior,p,{type:'advance',id}),/进阶成功.*进阶三.*1 颗/);
});

test('衣帽强化、进阶、镀金工位互通，衣帽报价与武器选择独立',()=>{
  const shop=workshop(),{profile:p,ui}=shop;
  assert.match(shop.click('衣帽强化'),/请先穿戴/);
  p.look.top='02';
  p.sand=12;
  p.level=30;
  const orders:unknown[]=[];
  ui.order=(_title,_detail,action,charges)=>orders.push([action,charges]);
  assert.match(shop.click('衣服'),/护甲 50.*护甲 55/s);
  shop.click('确认强化');
  assert.deepEqual(orders[0],[{type:'enhance',kind:'body',id:'02',count:1},[['强化石',12,1],['金币',10000,100]]]);
  p.armorGear={body:{level:12,tier:0}};
  p.stones=11;
  ui.refresh();
  assert.match(shop.click('去进阶'),/护甲 157.*护甲 173/s);
  assert.match(shop.click('10 颗'),/连续进阶/);
  shop.click('确认进阶');
  assert.deepEqual(orders[1],[{type:'advance',kind:'body',id:'02',count:10},[['进阶石',11,10]]]);
  assert.match(shop.click('去镀金'),/衣服.*护甲 157.*护甲 173/s);
  assert.match(shop.click('进阶'),/需强化至 \+12/);
  assert.match(shop.click('衣帽进阶'),/幸运值/);
  assert.match(shop.click('武器进阶'),/需强化至 \+12/);
});
