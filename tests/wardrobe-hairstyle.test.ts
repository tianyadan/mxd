import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newProfile, type Profile, type ProfileAction } from '../assets/scripts/online/progression';
import { type Look, presetLook } from '../assets/scripts/online/look';
import { goods, listings } from '../web/catalog';
import { EquipmentDialog } from '../web/inventory';
import { pieceIcon, pieceTexture } from '../web/avatar-art';

const front='frontHair:33', rear='backHair:33';
function harness(player = newProfile('试穿', 'male')) {
  const orders: {action: ProfileAction; charges: [string,number,number][]}[] = [];
  const dialog: {
    part: string; draft: Look; clicks: (()=>void)[];
    wardrobe(): string; selectPart(part: string): void;
  } = Object.assign(Object.create(EquipmentDialog.prototype), {
    player, draft: { ...player.look }, part: 'frontHair', expression: 'idle', clicks: [],
    locks: new Set(), history: [], slot: 0, selected: {}, pending: false,
    render() {},
    order(_title: string, _description: string, action: ProfileAction, charges: [string,number,number][]) {
      orders.push({ action, charges });
    },
  });
  const click = (html: string, body: RegExp) => {
    const buttons = [...html.matchAll(/<button\b[^>]*data-inv="(\d+)"[^>]*>[\s\S]*?<\/button>/g)];
    const found = buttons.find(match => body.test(match[0]));
    assert.ok(found, String(body));
    dialog.clicks[Number(found[1])]!();
  };
  return { dialog, player, orders, click };
}

test('星轨王子在衣橱发型是一个入口，试穿同时换两层还原原色，不改脸型或衣服', () => {
  const { dialog, player, click } = harness();
  const saved = structuredClone(player);
  const browser = dialog.wardrobe();
  assert.doesNotMatch(browser, /浅金斜刘海/);
  click(browser, />发型<\/button>/);
  const page = dialog.wardrobe();
  assert.match(page, /data-part="hair"/);
  assert.equal((page.match(/aria-label="试穿星轨王子发型"/g)??[]).length, 1);
  assert.doesNotMatch(page, /浅金斜刘海|星芒短碎发/);
  const original=presetLook('33');
  const card = page.match(/<button\b[^>]*aria-label="试穿星轨王子发型"[^>]*>([\s\S]*?)<\/button>/)?.[1];
  assert.ok(card);
  assert.match(card, /rear-33-03\.webp[\s\S]*data-hair-mannequin[\s\S]*bangs-33-03\.webp/);
  assert.doesNotMatch(card, /moss-avatar|portraits-|hats-/);
  click(page, /aria-label="试穿星轨王子发型"/);
  assert.deepEqual(dialog.draft, { ...saved.look, frontHair:'33', backHair:'33', hairColor:original.hairColor });
  for (const slot of ['frontHair','backHair'] as const) {
    assert.equal(pieceTexture(slot,dialog.draft),pieceTexture(slot,original));
  }
  assert.deepEqual(player, saved);
  dialog.selectPart('backHair');
  assert.doesNotMatch(dialog.wardrobe(), /星芒短碎发/);
});

test('发型用一笔结算，只补买缺失的发片；已拥有的旧物品不动', () => {
  for (const owned of [[], [front], [rear], [front, rear]]) {
    const p = newProfile('试穿', 'male');
    p.wardrobe.push(...owned);
    const { dialog, orders, click } = harness(p);
    dialog.selectPart('hair');
    const html = dialog.wardrobe();
    const missing = [front, rear].filter(key => !owned.includes(key));
    if (!missing.length) {
      assert.doesNotMatch(html, /购买发型|补齐发型/);
      continue;
    }
    click(html, /(?:购买|补齐)发型/);
    assert.equal(orders.length, 1);
    assert.deepEqual(orders[0]!.action, {
      type:'checkout', revision:listings.revision, lines:missing.map(key => ({key:'piece:'+key,count:1})),
    });
    assert.equal(orders[0]!.charges[0]![2], missing.reduce((sum,key)=>sum+goods('piece:'+key)!.price,0));
    assert.ok(owned.every(key => p.wardrobe.includes(key)));
  }
});

test('旧混搭进衣橱不自动改发型，女角色不显示王子试穿卡', () => {
  const p: Profile = newProfile('旧搭配', 'male');
  p.look = { ...p.look, frontHair:presetLook('33').frontHair };
  const {dialog} = harness(p);
  dialog.selectPart('hair');
  dialog.wardrobe();
  assert.deepEqual(dialog.draft, p.look);
  const other = harness(newProfile('试穿', 'female')).dialog;
  other.selectPart('hair');
  assert.doesNotMatch(other.wardrobe(), /试穿星轨王子发型/);
});

test('分件发型使用同一片浅肤色无五官底模，保留原发色和图层', () => {
  const lightBase = /<image data-hair-mannequin=""[^>]*href="data:image\/svg\+xml,[^"]+"[^>]*\/>/;
  const prince = presetLook('33');
  const starter = newProfile('试穿', 'male').look;
  const match = pieceIcon('frontHair', prince).match(lightBase)?.[0];
  assert.ok(match);
  for (const style of ['00','01','02','03','04','05','06','27','28','29','30','31','32','33','34']) {
    const look = { ...starter, frontHair:style, backHair:style, hairColor:'03' };
    const frontOnly = pieceIcon('frontHair', look);
    const rearOnly = pieceIcon('backHair', look);
    assert.equal(frontOnly.match(lightBase)?.[0], match);
    assert.equal(rearOnly.match(lightBase)?.[0], match);
    assert.ok(frontOnly.indexOf(match) < frontOnly.indexOf(pieceTexture('frontHair', look) + '.webp'));
    assert.ok(rearOnly.indexOf(pieceTexture('backHair', look) + '.webp') < rearOnly.indexOf(match));
    assert.doesNotMatch(frontOnly + rearOnly, /portraits-|hats-|moss-avatar/);
  }
  assert.doesNotMatch(pieceIcon('faceType', prince), lightBase);
});

test('发型展示底模使用轻柔肤色渐变，无描边或五官', () => {
  const icon = pieceIcon('frontHair', presetLook('33'));
  const encoded = icon.match(/data:image\/svg\+xml,([^"]+)/)?.[1];
  assert.ok(encoded);
  const svg = decodeURIComponent(encoded);
  assert.match(svg, /<linearGradient[\s\S]*#e8bdab[\s\S]*#fff0df/);
  assert.equal((svg.match(/<path /g) ?? []).length, 1);
  assert.doesNotMatch(svg, /stroke=|<(?:ellipse|circle|image)\b/);
});

test('虹音公主只有一个发型入口，保留原色和其他装扮', () => {
  const { dialog, player, click } = harness(newProfile('试穿', 'female'));
  const original = presetLook('34');
  const saved = structuredClone(player);
  click(dialog.wardrobe(), />发型<\/button>/);
  const html = dialog.wardrobe();
  assert.equal((html.match(/aria-label="试穿虹音公主发型"/g) ?? []).length, 1);
  const card = html.match(/<button\b[^>]*aria-label="试穿虹音公主发型"[^>]*>([\s\S]*?)<\/button>/)?.[1];
  assert.ok(card);
  const rear = pieceTexture('backHair', original);
  const front = pieceTexture('frontHair', original);
  assert.ok(card.indexOf(rear) >= 0 && card.indexOf(rear) < card.indexOf('data-hair-mannequin'));
  assert.ok(card.indexOf(front) > card.indexOf('data-hair-mannequin'));
  assert.doesNotMatch(card, /moss-avatar|portraits-|hats-/);
  click(html, /aria-label="试穿虹音公主发型"/);
  assert.deepEqual(dialog.draft, { ...saved.look, frontHair:original.frontHair, backHair:original.backHair, hairColor:original.hairColor });
  assert.deepEqual(player,saved);
  for (const part of ['frontHair','backHair']) {
    dialog.selectPart(part);
    assert.doesNotMatch(dialog.wardrobe(), /(?:rear|bangs)-34-/);
  }
  const prince = harness().dialog;
  prince.selectPart('hair');
  assert.doesNotMatch(prince.wardrobe(), /试穿虹音公主发型/);
});

test('虹音公主发型结算只补齐未购发片，不动原持有记录', () => {
  const keys = ['frontHair:34','backHair:34'];
  for (const owned of [[], [keys[0]!], [keys[1]!], keys]) {
    const p = newProfile('试穿', 'female');
    p.wardrobe.push(...owned);
    const {dialog, click, orders} = harness(p);
    dialog.selectPart('hair');
    const html = dialog.wardrobe(), missing = keys.filter(key => !owned.includes(key));
    if (!missing.length) {
      assert.doesNotMatch(html,/购买发型|补齐发型/);
      continue;
    }
    click(html,/(?:购买|补齐)发型/);
    assert.equal(orders.length,1);
    assert.deepEqual(orders[0]!.action,{
      type:'checkout',revision:listings.revision,
      lines:missing.map(key=>({key:'piece:'+key,count:1})),
    });
    assert.equal(orders[0]!.charges[0]![2],missing.reduce((sum,key)=>sum+goods('piece:'+key)!.price,0));
    assert.ok(owned.every(key=>p.wardrobe.includes(key)));
  }
});
