import { createCanvas } from '@napi-rs/canvas';
import { mkdir, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { brush } from './beasts-brush.mjs';
import { coast } from './beasts-coast.mjs';
import { grove } from './beasts-grove.mjs';
import { forge } from './beasts-forge.mjs';
import { cosmos } from './beasts-cosmos.mjs';

// Each painter takes a brush and a flag selecting the smaller creature.
// Keep the starting IDs in sync with the routes in expedition.ts.
const sets = [
  [9, 'coast', coast],
  [14, 'grove', grove],
  [19, 'forge', forge],
  [24, 'cosmos', cosmos],
];

async function modified(file) {
  try {
    return (await stat(file)).mtimeMs;
  } catch (error) {
    if (error.code === 'ENOENT') return 0;
    throw error;
  }
}

function render(paint, small) {
  // Leave room beyond the 540-unit drawing board for plumes and wing tips.
  const side = 800;
  const board = createCanvas(side, side);
  const ctx = board.getContext('2d');
  ctx.translate((side - 540) / 2, (side - 540) / 2);
  paint(brush(ctx), small);

  // A tight alpha crop aligns the feet with the battle renderer's shadow.
  const { data } = ctx.getImageData(0, 0, side, side);
  let x0 = side, y0 = side, x1 = -1, y1 = -1;
  for (let i = 0; i < side * side; i++) {
    if (data[4 * i + 3] < 16) continue;
    const x = i % side, y = Math.floor(i / side);
    x0 = Math.min(x, x0);
    y0 = Math.min(y, y0);
    x1 = Math.max(x, x1);
    y1 = Math.max(y, y1);
  }
  if (x0 <= 0 || x1 >= side - 1 || y0 <= 0 || y1 >= side - 1 || x0 > x1) {
    throw new Error('Check sprite bounds for ' + paint.name);
  }
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const k = (small ? 304 : 544) / Math.max(w, h);
  const canvas = createCanvas(Math.round(k * w), Math.round(k * h));
  const out = canvas.getContext('2d');
  out.imageSmoothingQuality = 'high';
  out.drawImage(board, x0, y0, w, h, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function buildBeasts(output) {
  const shared = Math.max(await modified(new URL(import.meta.url)),
    await modified(new URL('./beasts-brush.mjs', import.meta.url)));
  for (const folder of ['boss', 'mob']) await mkdir(path.join(output, folder), { recursive: true });
  for (const [first, name, painters] of sets) {
    const source = new URL('./beasts-' + name + '.mjs', import.meta.url);
    const changed = Math.max(shared, await modified(source));
    for (const [i, paint] of painters.entries()) {
      for (const folder of ['boss', 'mob']) {
        const file = path.join(output, folder, String(first + i).padStart(2, '0') + '.webp');
        if (await modified(file) >= changed) continue;
        const temp = file + '.' + process.pid + '.tmp';
        const canvas = render(paint, folder === 'mob');
        await writeFile(temp, await canvas.encode('webp', 94));
        await rename(temp, file);
      }
    }
  }
}
