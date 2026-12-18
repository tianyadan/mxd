import assert from 'node:assert/strict';
import { test } from 'node:test';
import { presetLook } from '../assets/scripts/online/look';
import { newProfile } from '../assets/scripts/online/progression';
import { Guide, guideEntries } from '../web/guide';
import { EquipmentDialog } from '../web/inventory';

type Mirror = {
  pose: 'stand' | 'prone' | 'face';
  clicks: Array<() => void>;
  mirror(): string;
};

test('背包衣橱三种姿势保留四个表情，移除挥手入口', () => {
  const player = newProfile('星轨', 'male');
  const dialog: Mirror = Object.assign(Object.create(EquipmentDialog.prototype), {
    player, draft: presetLook('33'), pose: 'stand', expression: 'idle',
    history: [], clicks: [], slot: 0, render() {},
  });
  for (const pose of ['stand', 'prone', 'face'] as const) {
    dialog.pose = pose;
    dialog.clicks = [];
    const html = dialog.mirror();
    assert.doesNotMatch(html, />挥手<|data-action="wave"/);
    for (const [action, label] of [['idle','待机'],['blink','眨眼'],['charge','蓄力'],['hurt','受击']]) {
      const button = html.match(new RegExp('<button[^>]*data-inv="(\\d+)"[^>]*>' + label + '</button>'));
      assert.ok(button, label);
      dialog.clicks[Number(button[1])]!();
      assert.match(dialog.mirror(), new RegExp('data-pose="' + pose + '" data-action="' + action + '"'));
    }
  }
});

test('图鉴仍能切换至星轨王子挥手预览', () => {
  const prince = guideEntries(newProfile('星轨', 'male'), 'outfit').find(entry => entry.id === '33')!;
  const guide = Object.create(Guide.prototype) as { preview(entry: typeof prince, step: number): string };
  const html = guide.preview(prince, 1);
  assert.match(html, /data-mode="1" aria-pressed="true">挥手<\/button>/);
  assert.match(html, /data-pose="stand" data-action="wave"/);
});
