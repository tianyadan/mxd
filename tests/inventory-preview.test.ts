import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Look, type WardrobePart } from '../assets/scripts/online/look';
import { newProfile, type ProfileAction } from '../assets/scripts/online/progression';
import { Guide, guideEntries } from '../web/guide';
import { EquipmentDialog } from '../web/inventory';

type Mirror = {
  filter: WardrobePart;
  clicks: Array<() => void>;
  hero(): string;
  plans(): string;
  applyLook(look:Look):void;
};

test('背包时装页用站姿和八个槽位，等级位保存方案，四个显隐选项初始关闭', () => {
  const player = newProfile('星轨', 'male');
  const actions: ProfileAction[] = [];
  const dialog: Mirror = Object.assign(Object.create(EquipmentDialog.prototype), {
    player, bag:'style', clicks:[], rows:[],render() {},
    perform(action: ProfileAction) { actions.push(action); },
  });
  const html=dialog.hero();
  assert.match(html, /class="inv-hero"[^>]*data-pose="stand"[^>]*data-action="idle"/);
  assert.equal((html.match(/class="pack-slot"/g)??[]).length,8);
  assert.doesNotMatch(html,/衣橱|试穿|卸下|购买/);
  for(const name of ['帽子','眼镜','套装','背饰']) assert.match(html,new RegExp('aria-label="隐藏'+name+'"[^>]+disabled'));
  const save=html.match(/data-inv="(\d+)"[^>]*aria-label="保存方案"/);
  assert.ok(save);
  dialog.clicks[Number(save[1])]!();
  assert.deepEqual(actions,[{type:'saveLook',slot:0,look:player.look}]);
  const menu=dialog.plans();
  assert.equal(menu.match(/class="inv-plan"/g)?.length,3);
  assert.equal(menu.match(/>默认装扮</g)?.length,2);
  const second=menu.match(/data-inv="(\d+)"[^>]*aria-label="方案 2"/);
  assert.ok(second);
  dialog.clicks[Number(second[1])]!();
  assert.deepEqual(actions[1],{type:'switchLook',slot:1});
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

test('直接穿戴已拥有的归档部件时仍要求绑定确认', () => {
  const player = newProfile('星轨', 'male');
  player.wardrobe.push('shoes:33');
  const calls:unknown[][]=[];
  const draft={ ...player.look, shoes:'33' };
  const dialog:Mirror=Object.assign(Object.create(EquipmentDialog.prototype),{
    player,clicks:[],rows:[],
    wear(...args:unknown[]) { calls.push(args); },
  });
  dialog.applyLook(draft);
  assert.deepEqual(calls[0]?.[0],{type:'wearLook',look:draft});
  assert.notEqual(calls[0]?.[1],'');
  assert.equal(calls[0]?.[2],true);
});
