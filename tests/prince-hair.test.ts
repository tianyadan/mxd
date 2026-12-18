import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

test('星轨王子鬓发延伸到耳侧，其余轮廓仍与原发片对齐', async t => {
  const module = '../tools/starter-2d/star-salon.mjs';
  const { buildDuet } = await import(module);
  const dir = await mkdtemp(path.join(tmpdir(), 'prince-fringe-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const heads = await buildDuet((key: string) => path.join(dir, key + '.webp'));
  const fringe = heads['33'].getContext('2d');
  // The new lower lock reaches this point below the old side silhouette.
  assert.ok(fringe.getImageData(292, 244, 1, 1).data[3] > 220);
  // The opening around the eyes stays transparent.
  assert.equal(fringe.getImageData(224, 234, 1, 1).data[3], 0);
});
