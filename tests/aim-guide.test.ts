import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { centerAngleRange, comboAngles, type Combo } from '../assets/scripts/online/arena';
import { dialAngle, drawAimFan, drawDial } from '../web/aim-guide';

test('角度盘指针和拖动共用右上象限，三叉显示实际可用中心角', () => {
  const c = createCanvas(190, 145).getContext('2d') as unknown as CanvasRenderingContext2D;
  const fork: Combo = { fork: true, extra: 0, boost: 0 };
  assert.deepEqual(centerAngleRange('04', fork), [31, 64]);
  assert.deepEqual(centerAngleRange('01'), [15, 80]);
  for (const requested of [15, 32, 45, 60, 80]) {
    const angle = comboAngles('01', requested, fork)[0]!;
    const t = angle * Math.PI / 180;
    const point = { x: 40 + Math.cos(t) * 94, y: 125 - Math.sin(t) * 94 };
    assert.equal(dialAngle(point), angle);
    drawDial(c, centerAngleRange('01', fork), angle, 48);
    const [r, g, b, a] = c.getImageData(Math.round(point.x), Math.round(point.y), 1, 1).data;
    assert.ok(r! > 150 && g! > 225 && b! < 60 && a === 255);
    assert.equal(c.getImageData(20, 80, 1, 1).data[3], 0);
  }
});

test('角色身边的黄色虚线与角度一致，方向镜像且不超出指示范围', () => {
  const c = createCanvas(400, 300).getContext('2d') as unknown as CanvasRenderingContext2D;
  const origin = { x: 200, y: 190 };
  for (const dir of [1, -1] as const) {
    for (const angle of [15, 45, 80]) {
      c.clearRect(0, 0, 400, 300);
      drawAimFan(c, origin, dir, [15, 80], angle);
      const t = angle * Math.PI / 180;
      const at = (distance: number) => c.getImageData(
        Math.floor(origin.x + dir * Math.cos(t) * distance), Math.floor(origin.y - Math.sin(t) * distance), 1, 1,
      ).data;
      for (const d of [39, 72, 116, 133]) {
        const [r, g, b, a] = at(d);
        assert.ok(r! > 220 && g! > 210 && b! < 140 && a! > 240, String([dir, angle, d]));
      }
      const gap = at(45);
      assert.ok(gap[3]! < 160 || gap[1]! < 190);
      assert.equal(at(150)[3], 0);
      assert.equal(at(-72)[3], 0);
    }
  }
});

test('贴墙向外瞄准时，虚线端点仍在画面内', () => {
  const c = createCanvas(1280, 200).getContext('2d') as unknown as CanvasRenderingContext2D;
  for (const dir of [-1, 1] as const) {
    const x = dir === 1 ? 1220 : 60;
    drawAimFan(c, { x, y: 170 }, dir, [15, 80], 45);
    const [r, g, b] = c.getImageData(x + dir * 52, 118, 1, 1).data;
    assert.ok(r! > 220 && g! > 210 && b! < 140);
  }
});
