import assert from 'node:assert/strict';
import { test } from 'node:test';
import { presetLook, type Look, type WardrobePart } from '../assets/scripts/online/look';
import { newProfile, type ProfileAction } from '../assets/scripts/online/progression';
import { Guide, guideEntries } from '../web/guide';
import { EquipmentDialog } from '../web/inventory';

type Mirror = {
  part: WardrobePart;
  clicks: Array<() => void>;
  mirror(): string;
  selectPart(part: WardrobePart): void;
};

test('背包衣橱只播放站姿待机，保留方案，不显示表情或姿势切换按钮', () => {
  const player = newProfile('星轨', 'male');
  const dialog: Mirror = Object.assign(Object.create(EquipmentDialog.prototype), {
    player, draft: presetLook('33'), part: 'clothes', history: [], clicks: [], slot: 0, render() {},
  });
  for (const part of ['hat','hair','faceType','face','clothes','suits','back','glasses'] as const) {
    dialog.selectPart(part);
    assert.equal(dialog.part, part);
    dialog.clicks = [];
    const html = dialog.mirror();
    assert.doesNotMatch(html, /套装|suit-toggle/);
    assert.doesNotMatch(html, />(?:站姿|舞台|战斗趴姿|头像|挥手|待机|眨眼|蓄力|受击)</);
    assert.match(html, /class="inv-hero"[^>]*data-pose="stand"[^>]*data-action="idle"/);
    assert.equal((html.match(/class="inv-strip"/g) ?? []).length, 1, '只保留方案一栏');
    for (const slot of [1, 2, 3]) assert.match(html, new RegExp('>方案 ' + slot + ' · '));
  }
});

test('衣橱的保存按钮仍提交所选穿搭方案', () => {
  const player = newProfile('星轨', 'male');
  const actions: ProfileAction[] = [];
  const draft: Look = { ...player.look };
  const dialog: Mirror = Object.assign(Object.create(EquipmentDialog.prototype), {
    player, draft, part: 'clothes', history: [], clicks: [], rows: [], slot: 1,
    wear(action: ProfileAction) { actions.push(action); },
  });
  const html = dialog.mirror();
  const button = html.match(/<button[^>]*data-inv="(\d+)"[^>]*>保存<\/button>/);
  assert.ok(button, '显示保存，不显示保存并穿戴');
  assert.doesNotMatch(button[0], /\bdisabled\b/);
  dialog.clicks[Number(button[1])]!();
  assert.deepEqual(actions, [{ type: 'saveLook', slot: 1, look: draft }]);
});

test('图鉴仍支持舞台、挥手、战斗趴姿和头像', () => {
  const prince = guideEntries(newProfile('星轨', 'male'), 'outfit').find(entry => entry.id === '33')!;
  const guide = Object.create(Guide.prototype) as { preview(entry: typeof prince, step: number): string };
  for (const [step, label, pose, action] of [
    [0, '舞台', 'stand', 'idle'], [1, '挥手', 'stand', 'wave'],
    [2, '趴姿', 'prone', 'idle'], [3, '头像', 'face', 'idle'],
  ] as const) {
    const html = guide.preview(prince, step);
    assert.match(html, new RegExp('data-mode="' + step + '" aria-pressed="true">' + label + '</button>'));
    assert.match(html, new RegExp('data-pose="' + pose + '" data-action="' + action + '"'));
  }
});

test('保存使用已拥有的归档部件时仍要求绑定确认', () => {
  const player = newProfile('星轨', 'male');
  player.wardrobe.push('shoes:33');
  const calls:unknown[][]=[];
  const draft={ ...player.look, shoes:'33' };
  const dialog:Mirror=Object.assign(Object.create(EquipmentDialog.prototype),{
    player,draft,part:'clothes',history:[],clicks:[],rows:[],slot:1,
    wear(...args:unknown[]) { calls.push(args); },
  });
  const button=dialog.mirror().match(/<button[^>]*data-inv="(\d+)"[^>]*>保存<\/button>/);
  assert.ok(button);
  dialog.clicks[Number(button[1])]!();
  assert.deepEqual(calls[0]?.[0],{type:'saveLook',slot:1,look:draft});
  assert.notEqual(calls[0]?.[1],'');
  assert.equal(calls[0]?.[2],true);
});
