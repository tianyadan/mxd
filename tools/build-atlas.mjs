import { createCanvas } from '@napi-rs/canvas';
import { mkdir, rename, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { illustration } from './atlas-paint.mjs';
import { deck } from './atlas-deck.mjs';

const regions = ['coast', 'mountains', 'clockworks', 'stars'];
// Select the view and camera for the small adventure cards independently of
// the combat camera. Keep the landmark high and omit the battle interface area.
const cards = [
  [1,620], [2,720], [1,672], [1,735], [2,651],
  [1,611], [1,690], [1,661], [2,665], [1,649],
  [1,626], [2,649], [1,627], [2,660], [1,651],
  [1,643], [1,628], [2,657], [2,632], [2,648],
];

async function modified(file) {
  try { return (await stat(file)).mtimeMs; }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return 0;
  }
}

async function save(canvas, file) {
  const temp = file + '.' + process.pid + '.tmp';
  await writeFile(temp, await canvas.encode('webp', 90));
  await rename(temp, file);
}

function card(plate, x) {
  const tile = createCanvas(576, 324);
  const c = tile.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(plate, x-424, 10, 848, 477, 0, 0, 576, 324);
  c.globalCompositeOperation = 'screen';
  c.fillStyle = '#ffda9520';
  c.fillRect(0, 0, 576, 324);
  return tile;
}

function finish(p) {
  const { c, radial, rect, random } = p;
  rect(0, 0, 1280, 720, radial(640, 284, 805, '#31133500', '#31133500', '#21093450'));
  // Fine grain breaks up banding across large gradients before WebP encoding.
  const bitmap = c.getImageData(0, 0, 1280, 720);
  const pixels = bitmap.data;
  for (let i = 0; i < pixels.length; i += 4) {
    const grain = random(-5, 5);
    pixels[i] += grain;
    pixels[i+1] += grain;
    pixels[i+2] += grain;
  }
  c.putImageData(bitmap, 0, 0);
}

export async function buildAtlas(output) {
  const common = await Promise.all([
    new URL(import.meta.url),
    new URL('./atlas-paint.mjs', import.meta.url),
    new URL('./atlas-deck.mjs', import.meta.url),
  ].map(modified));
  for (const dir of ['stage', 'map']) await mkdir(join(output, dir), { recursive: true });
  for (const [index, region] of regions.entries()) {
    const url = new URL('./atlas-' + region + '.mjs', import.meta.url);
    const changed = Math.max(...common, await modified(url));
    let regionArt;
    const first = 9 + index*5;
    for (let id = first; id < first + 5; id++) {
      const name = String(id).padStart(2, '0');
      const preview = join(output, 'map', name + '.webp');
      const [view, center] = cards[id-9];
      for (const stage of [1, 2]) {
        const file = join(output, 'stage', name + '-' + stage + '.webp');
        const needsCard = stage === view && (await modified(preview)) < changed;
        const needsStage = (await modified(file)) < changed;
        if (!needsCard && !needsStage) continue;
        regionArt ??= await import(url.href);
        const canvas = createCanvas(1280, 720);
        const p = illustration(canvas, id*443 + stage*719);
        regionArt.scene(p, id, stage === 2);
        deck(p, id, stage === 2);
        finish(p);
        if (needsCard) await save(card(canvas, center), preview);
        if (needsStage) await save(canvas, file);
      }
    }
  }
}
