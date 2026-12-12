import { createCanvas, loadImage } from '@napi-rs/canvas';
import { mkdir, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(import.meta.url);
const source = fileURLToPath(new URL('../art-source/ui-review/', import.meta.url));
const output = fileURLToPath(new URL('../dist/game-art/', import.meta.url));
const id = (index) => String(index + 1).padStart(2, '0');

// The concept sheets are individually painted. Coordinates use the original PNGs,
// including the slightly uneven gutters between adjacent controls and illustrations.
function rows(names, xCuts, top, bottom) {
  return names.map((name, i) => ({
    name, box: [xCuts[i], top, xCuts[i + 1] - xCuts[i], bottom - top],
  }));
}

const menu = [
  ...rows(['orange', 'teal', 'red', 'cream'], [0, 450, 889, 1325, 1774], 0, 200),
  ...rows(['close', 'back', 'tab-active', 'tab', 'counter'], [0, 286, 517, 902, 1296, 1774], 200, 407),
  ...rows(['slot', 'slot-active', 'slot-purple', 'slot-teal', 'slot-empty'], [0, 388, 722, 1054, 1380, 1774], 407, 688),
  ...rows(['energy', 'coin', 'pollen', 'crystal', 'check', 'dot', 'lock', 'star'], [0, 210, 432, 696, 901, 1102, 1264, 1506, 1774], 688, 887),
];

const battle = [
  ...rows(['fire', 'fire-down', 'ultimate', 'dial'], [0, 467, 905, 1280, 1774], 0, 400),
  ...rows(['ruler'], [0, 1774], 400, 566),
  ...rows(['hp', 'move', 'mana'], [0, 595, 1179, 1774], 566, 687),
  ...rows(['wind', 'skill-01', 'skill-02', 'skill-03', 'skill-04', 'pointer', 'settings'], [0, 392, 637, 868, 1101, 1348, 1513, 1774], 687, 887),
];

const costumes = [];
const prone = [];
const wardrobe = [];
const proneCuts = [0, 541, 1077, 1672];
// The equipped fourth set has baked-in badges in the grid. Use the clean slots at left.
const equipped = [[91, 254, 128, 122], [91, 526, 126, 118], [91, 654, 126, 116], [622, 526, 125, 117]];
const slots = [[188, 123], [322, 132], [467, 134], [613, 138]];
for (let i = 0; i < 6; i++) {
  const row = Math.floor(i / 3);
  const col = i % 3;
  costumes.push({ name: id(i), box: [col * 512, row * 512, 512, 512] });
  prone.push({
    name: id(i),
    box: [proneCuts[col], row * 470, proneCuts[col + 1] - proneCuts[col], 470],
    // The pale gloves have similar tones to the ground shadow. Mask below the wrists.
    shadowTop: row === 0 ? 400 : 348,
  });
  slots.forEach(([y, height], part) => {
    const box = i === 3 ? equipped[part] : [783 + i * 115.4, y, 112, height];
    wardrobe.push({ name: id(i) + '-' + id(part), box });
  });
}

// Mask the outside paper by connectivity. Interior white fur, eyes, and specular
// highlights stay intact. Each sprite gets its own flood, bounded by its crop.
function removePaper(pixels, width, height, ornament, shadowTop = Math.round(height * 0.67)) {
  const total = width * height;
  const queue = new Uint32Array(total);
  let end = 0;
  function visit(index) {
    const p = index * 4;
    if (!pixels[p + 3]) return;
    const r = pixels[p], g = pixels[p + 1], b = pixels[p + 2];
    const paper = r >= 217 && g >= 202 && b >= 180 && r - g < 37;
    // Painted shadows are muted pink or tan and start in the lower third of each cell.
    const shadow = index >= shadowTop * width && r > 120 && b > 90 && r - g < 66 && r >= g && Math.abs(g - b) < 34;
    if (!paper && !shadow) return;
    pixels[p + 3] = 0;
    queue[end++] = index;
  }
  // The outer corners of the weapon sheets carry a small decorative border.
  if (ornament) {
    for (let dy = 0; dy < 100; dy++) {
      for (let dx = 0; dx < 100 - dy; dx++) {
        const x = ornament.right ? width - 1 - dx : dx;
        const y = ornament.bottom ? height - 1 - dy : dy;
        pixels[(y * width + x) * 4 + 3] = 0;
      }
    }
  }
  for (let x = 0; x < width; x++) {
    visit(x);
    visit(total - 1 - x);
  }
  for (let y = 0; y < height; y++) {
    visit(y * width);
    visit((y + 1) * width - 1);
  }
  for (let i = 0; i < end; i++) {
    const index = queue[i];
    if (index >= width) visit(index - width);
    if (index < total - width) visit(index + width);
    if (index % width) visit(index - 1);
    if ((index + 1) % width) visit(index + 1);
  }
}

function sprite(image, { box, ornament, shadowTop }, matte) {
  const [x, y, w, h] = box.map(Math.round);
  const crop = createCanvas(w, h);
  const ctx = crop.getContext('2d');
  ctx.drawImage(image, x, y, w, h, 0, 0, w, h);
  const bitmap = ctx.getImageData(0, 0, w, h);
  if (matte) {
    removePaper(bitmap.data, w, h, ornament, shadowTop);
    ctx.putImageData(bitmap, 0, 0);
  }
  let left = w, top = h, right = -1, bottom = -1;
  for (let p = 3; p < bitmap.data.length; p += 4) {
    if (bitmap.data[p] < 24) continue;
    const column = (p >> 2) % w, row = Math.floor((p >> 2) / w);
    left = Math.min(left, column);
    right = Math.max(right, column);
    top = Math.min(top, row);
    bottom = Math.max(bottom, row);
  }
  if (right < left) throw new Error('Empty art crop at ' + box.join(','));
  const result = createCanvas(right - left + 1, bottom - top + 1);
  result.getContext('2d').drawImage(crop, -left, -top);
  return result;
}

async function modified(filename) {
  try {
    return (await stat(filename)).mtimeMs;
  } catch (error) {
    if (error.code === 'ENOENT') return 0;
    throw error;
  }
}

export async function buildArt() {
  const scriptTime = await modified(script);
  // Decode at most one large board at a time and skip unchanged outputs on dev restarts.
  async function exportSheet(sourceName, folder, slices, matte = false) {
    const input = path.join(source, sourceName + '.png');
    const target = path.join(output, folder);
    const changed = Math.max(scriptTime, (await stat(input)).mtimeMs);
    await mkdir(target, { recursive: true });
    let image;
    for (const slice of slices) {
      const destination = path.join(target, slice.name + '.webp');
      if ((await modified(destination)) >= changed) continue;
      image ??= await loadImage(input);
      const canvas = slice.box ? sprite(image, slice, matte) : createCanvas(image.width, image.height);
      if (!slice.box) canvas.getContext('2d').drawImage(image, 0, 0);
      const temp = destination + '.' + process.pid + '.tmp';
      await writeFile(temp, await canvas.encode('webp', slice.box ? 94 : 90));
      await rename(temp, destination);
    }
  }

  await exportSheet('v15/bellbridge-night', 'stage', [{ name: '02-night' }]);
  await exportSheet('v15/gatekeeper', 'boss', [{ name: '02-night', box: [0, 0, 1254, 1254] }]);
  await exportSheet('v15/relics', 'relic', [
    ...rows(['01', '02', '03'], [0, 512, 1024, 1536], 0, 488),
    ...rows(['04', '05', '06'], [0, 512, 1024, 1536], 488, 1024),
  ]);
  await exportSheet('screens/01-town-clean', '', [{ name: 'town' }]);
  await exportSheet('screens/00-entrance', '', [{ name: 'entrance' }]);
  await exportSheet('components/05-logo', '', [{ name: 'logo' }]);
  await exportSheet('components/06-dock', 'dock', [
    ...rows(['shop', 'bag', 'outfit'], [0, 512, 1024, 1536], 0, 512),
    ...rows(['pet', 'forge', 'team'], [0, 512, 995, 1536], 512, 1024)
  ]);
  await exportSheet('components/01-menu', 'ui', menu);
  await exportSheet('components/02-battle', 'ui', battle);
  await exportSheet('components/03-costumes', 'hero', costumes);
  await exportSheet('components/04-gear', 'offhand', rows(['01', '02'], [0, 384, 768], 512, 1024));
  await exportSheet('components/04-gear', 'pet', rows(['01', '02'], [768, 1152, 1536], 512, 1024));
  await exportSheet('growth/pose/01', 'prone', prone, true);
  await exportSheet('screens/04-wardrobe', 'costume', wardrobe);
  await exportSheet('screens/10b-skills', 'skill', [
    { name: '01', box: [1179, 426, 112, 111] },
    { name: '02', box: [1175, 244, 115, 113] },
    { name: '03', box: [1303, 244, 113, 113] },
    { name: '04', box: [1430, 244, 113, 113] },
    { name: '05', box: [981, 414, 114, 110] },
  ]);
  await exportSheet('screens/02-bag', 'ui', [
    { name: 'bell', box: [618, 254, 128, 122] },
    { name: 'hourglass', box: [1199, 547, 127, 108] },
    { name: 'lantern', box: [1199, 311, 127, 111] },
  ]);

  // Front views only. The heights of the bosses vary considerably between boards.
  const modelCuts = [[568, 602], [526, 597], [581, 540], [540, 570], [560, 610], [546, 590], [545, 586], [608, 625]];
  for (const [i, [width, split]] of modelCuts.entries()) {
    const name = id(i);
    await exportSheet('models/' + name, 'boss', [{ name, box: [0, 0, width, split] }], true);
    await exportSheet('models/' + name, 'mob', [{ name, box: [0, split, width, 1024 - split] }], true);
    for (const stage of [1, 2]) {
      const level = name + '-' + stage;
      await exportSheet('stages/' + level, 'stage', [{ name: level }]);
    }
  }

  const dividers = [492, 489, 478, 478, 474, 468];
  for (const [i, split] of dividers.entries()) {
    const forms = [], effects = [];
    for (let j = 0; j < 6; j++) {
      const name = id(i) + '-' + id(j);
      const col = j % 3;
      const x = [19, 523, 1031][col];
      const right = [503, 1011, 1517][col];
      const top = j < 3 ? 19 : split + 6;
      const bottom = j < 3 ? split - 6 : 1005;
      const ornament = col === 1 ? null : { right: col === 2, bottom: j >= 3 };
      forms.push({ name, box: [x, top, right - x, bottom - top], ornament });
      const boundaries = [0, 502, 992, 1536];
      effects.push({ name, box: [boundaries[col], j < 3 ? 0 : 440, boundaries[col + 1] - boundaries[col], j < 3 ? 440 : 584] });
    }
    await exportSheet('growth/forms/' + id(i), 'weapon', forms, true);
    await exportSheet('growth/vfx/' + id(i), 'vfx', effects);
  }
}

if (process.argv[1] === script) await buildArt();
