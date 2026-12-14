import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { starterLook } from '../assets/scripts/online/look';
import { artwork, windows } from '../web/avatar-art';
import { playerLayout } from '../web/battle-player';
import { drawProneArm, drawProneBody, proneAnchor, pronePose } from '../web/prone';

test('趴姿转向时脸对准角色位置，装备留在身后，靠边时也留出显示空间', () => {
  const [w] = windows.prone;
  for (const x of [60, 640, 1220]) {
    for (const dir of [-1, 1] as const) {
      const {center, equipment} = playerLayout(x, dir);
      assert.ok(Math.abs(center + dir * (proneAnchor - w / 2) * 123.2 / w)<1e-6);
      assert.ok(equipment * dir < 0);
      assert.ok(x + equipment >= 36 && x + equipment <= 1244);
    }
  }
});

test('趴姿呼吸不抬手，匍匐时屈膝蹬腿并配合前手，步末回到原姿态', () => {
  const pose = (walk: number) => pronePose(150, walk, 0, 0, 0, .5, 0);
  const rest = pose(0);
  const inhale = pronePose(600, 0, 0, 0, 0, .5, 0);
  assert.notEqual(rest.chinY, inhale.chinY);
  assert.equal(rest.raise, inhale.raise);
  assert.ok(pose(.25).hand > 0 && pose(.25).hip < 0);
  assert.ok(pose(.75).hand < 0 && pose(.75).hip > 0);
  assert.ok(pose(.25).kneeX > rest.kneeX && pose(.75).kneeX < rest.kneeX);
  assert.ok(pose(.75).kneeY > rest.kneeY);
  assert.ok(pose(.25).heel < rest.heel && pose(.75).heel > rest.heel);
  assert.ok([.25, .5, .75].every(t => Math.abs(pose(t).chinY - rest.chinY) <= 5));
  const end = pose(1);
  for (const key of Object.keys(rest) as (keyof typeof rest)[]) {
    assert.ok(Math.abs(end[key] - rest[key]) < 1e-8, key);
  }
});

test('不同肤色和衣装的前手都能托住下巴，前后手独立，绘制不污染后续图层', t => {
  const original = globalThis.Path2D;
  Object.assign(globalThis, {Path2D});
  t.after(() => { Object.assign(globalThis, {Path2D: original}); });
  const [w, h] = windows.prone;
  const c = createCanvas(w,h).getContext('2d') as unknown as CanvasRenderingContext2D;
  const pose = pronePose(0,0,0,0,0,.5,0);
  const pixel = (x: number, y: number) => c.getImageData(x,y,1,1).data;
  const tones = new Set<string>();
  for (let i = 0; i <= 6; i++) {
    const id = '0' + i;
    const look = {...starterLook(), top:id, bottom:id, shoes:'0' + (6 - i), skin:id === '00' ? '01' : id};
    const layers = artwork(look, 'prone');
    c.clearRect(0,0,w,h);
    const parts: string[] = [];
    drawProneBody(c, look, layers, pose, (_, key) => parts.push(key));
    assert.deepEqual(parts, [layers.feet, layers.bottom, layers.top]);
    drawProneArm(c, look, pose, false);
    assert.equal(pixel(425,340)[3], 255);
    assert.equal(pixel(340,340)[3], 0);
    drawProneArm(c, look, pose, true);
    assert.equal(pixel(360,pose.chinY + 4)[3], 255);
    assert.equal(pixel(360,h-4)[3], 255);
    assert.equal(pixel(360,h-1)[3], 0);
    tones.add(pixel(360,335).join(","));
    assert.ok(c.getTransform().isIdentity);
  }
  assert.equal(tones.size, 6);
});
