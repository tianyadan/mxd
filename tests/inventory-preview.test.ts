import assert from 'node:assert/strict';
import { test } from 'node:test';
import { presetLook, type LookPart } from '../assets/scripts/online/look';
import { newProfile } from '../assets/scripts/online/progression';
import { Guide, guideEntries } from '../web/guide';
import { EquipmentDialog } from '../web/inventory';

type Mirror = {
  part: LookPart | 'set';
  clicks: Array<() => void>;
  mirror(): string;
  selectPart(part: LookPart | 'set'): void;
};

test('背包衣橱只显示站姿，切换部位也不改为头像或趴姿', () => {
  const player = newProfile('星轨', 'male');
  const dialog: Mirror = Object.assign(Object.create(EquipmentDialog.prototype), {
    player, draft: presetLook('33'), pose: 'stand', expression: 'idle',
    part: 'set', history: [], clicks: [], slot: 0, render() {},
  });
  for (const part of ['set', 'faceType', 'skin', 'face', 'glasses', 'top'] as const) {
    dialog.selectPart(part);
    assert.equal(dialog.part, part);
    dialog.clicks = [];
    const html = dialog.mirror();
    assert.doesNotMatch(html, />(?:站姿|舞台|战斗趴姿|头像|挥手)<|data-action="wave"/);
    assert.match(html, /class="inv-hero"[^>]*data-pose="stand"/);
    assert.equal((html.match(/class="inv-strip"/g) ?? []).length, 2, '只保留表情和方案两栏');
    for (const [action, label] of [['idle','待机'],['blink','眨眼'],['charge','蓄力'],['hurt','受击']]) {
      const button = html.match(new RegExp('<button[^>]*data-inv="(\\d+)"[^>]*>' + label + '</button>'));
      assert.ok(button, label);
      dialog.clicks[Number(button[1])]!();
      assert.match(dialog.mirror(), new RegExp('data-pose="stand" data-action="' + action + '"'));
    }
  }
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
