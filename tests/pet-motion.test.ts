import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { PetPainter, petMotion, petPose } from '../web/pet-motion';

const cycle = ['待机', '奔跑', '撒娇', '睡觉', '进食'];
const duration = 3600;
const species = [['01', '苔团'], ['02', '星萤'], ['03', '绿芽'], ['04', '蚂蚁'], ['05', '波谷'], ['06', '小鸡']] as const;

test('未获得宠物也能预览，动作依次轮播并回到起始姿势', () => {
  for (const [id, name] of species) {
    const markup = petMotion(id);
    assert.ok(markup.includes(`data-id="${id}"`));
    assert.ok(markup.includes(`aria-label="${name}"`));
  }
  assert.deepEqual(cycle.map((_, i) => petPose(i * duration).action), cycle);
  assert.deepEqual(petPose(duration * cycle.length), petPose(0));
  assert.equal(petPose(duration * .43).blink, 1);
  assert.equal(petPose(duration * 3.5).sleep, 1);
  assert.ok(petPose(duration * 4.375).bite > petPose(duration * 4.5).bite);
});

test('六只伙伴的五组动画逐帧变化，切换动作不残留前帧或越出展示台', t => {
  const original = globalThis.Path2D;
  Object.assign(globalThis, { Path2D });
  t.after(() => { Object.assign(globalThis, { Path2D: original }); });
  const canvas = createCanvas(320, 320);
  const c = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  const seen = new Set<string>();
  for (const [id] of species) {
    const painter = new PetPainter(c, id);
    const frame = (ms: number) => {
      const action = painter.draw(ms);
      assert.equal(action, cycle[Math.floor(ms / duration) % cycle.length]);
      assert.ok(c.getTransform().isIdentity);
      assert.equal(c.globalAlpha, 1);
      const pixels = c.getImageData(0, 0, 320, 320).data;
      assert.equal(pixels[(160 * 320 + 160) * 4 + 3], 255);
      for (let i = 0; i < 320; i++) {
        for (const edge of [i, 319 * 320 + i, 320 * i, 320 * i + 319]) {
          // A soft glow can extend beyond the outline.
          assert.ok(pixels[edge * 4 + 3]! < 100, `${id} · ${action} · ${ms} ms`);
        }
      }
      return createHash('sha256').update(pixels).digest('hex');
    };
    const first = frame(0);
    cycle.forEach((_, i) => {
      for (const time of [240, 850, 1070, 1540, 3120]) {
        const picture = frame(i * duration + time);
        assert.ok(!seen.has(picture));
        seen.add(picture);
      }
    });
    assert.equal(frame(duration * cycle.length), first);
    const styles = new Set([first]);
    for (const outfit of ['scarf', 'cape', 'bell']) {
      assert.ok(petMotion(id, false, outfit).includes(`data-clothes="${outfit}"`));
      new PetPainter(c, id, outfit).draw(0);
      styles.add(createHash('sha256').update(c.getImageData(0, 0, 320, 320).data).digest('hex'));
    }
    assert.equal(styles.size, 4, id + ' 的三套服饰应与原样和彼此有区别');
  }
});
