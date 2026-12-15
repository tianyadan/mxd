import { createCanvas } from '@napi-rs/canvas';
import { mkdir, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const cell = 192, columns = 4, frames = 16;
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => x * x * (3 - 2 * x);
const ramp = (a, b, x) => smooth(clamp((x - a) / (b - a)));
const mix = (a, b, t) => a + (b - a) * t;

// Fixed value field shared by the whole flipbook. Move the sampling points
// with the expanding front so the flame lobes persist from frame to frame.
const field = new Float32Array(256 * 256);
let seed = 247513;
for (let i = 0; i < field.length; i++) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  field[i] = seed / 2147483648 - 1;
}
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  const x0 = i & 255, x1 = (i + 1) & 255;
  const y0 = (j & 255) << 8, y1 = ((j + 1) & 255) << 8;
  const u = smooth(x - i), v = smooth(y - j);
  return mix(mix(field[x0 + y0], field[x1 + y0], u), mix(field[x0 + y1], field[x1 + y1], u), v);
}

function turbulence(x, y) {
  let sum = 0, amplitude = .58;
  for (let k = 0; k < 5; k++) {
    sum += amplitude * noise(x, y);
    [x, y] = [1.65 * x - 1.28 * y + 61, 1.28 * x + 1.65 * y + 27];
    amplitude *= .54;
  }
  return sum;
}

function render() {
  const width = cell * columns, height = cell * frames / columns;
  const canvas = createCanvas(width, height);
  const c = canvas.getContext('2d'), pixels = c.createImageData(width, height);
  const rgba = pixels.data;
  for (let frame = 0; frame < frames; frame++) {
    const left = (frame % columns) * cell, top = Math.floor(frame / columns) * cell;
    const t = (frame + .5) / frames;
    const radius = cell * (.42 - .36 * Math.pow(1 - clamp(t / .36), 3) + .021 * t);
    const cool = ramp(.28, .82, t), dissipate = ramp(.53, 1, t);
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
      const u = (x + .5 - cell / 2) / radius, v = (y + .5 - cell / 2) / radius;
      const r = Math.hypot(u, v);
      if (r > 1.48) continue;
      const dx = turbulence(u * 3 + 10, v * 3 + t * 2);
      const dy = turbulence(u * 3 + 20 + t * 2, v * 3 + 13);
      const a = u + .14 * dx, b = v + .14 * dy;
      const billow = turbulence(a * 7 + 4, b * 7 + 11 + t * 3);
      const wisps = turbulence(a * 17 - t, b * 17 + t * 5);
      const distance = Math.hypot(a, b) - .14 * billow - .08 * wisps;
      const angle = Math.atan2(v + .05 * dy, u + .05 * dx);
      const lobes = .14 * Math.sin(17 * angle + 2 * dx + .8 * t)
        + .07 * Math.cos(11 * angle + 2 * dy - .8 * t);
      const flame = 1 - distance + .19 * billow + .11 * wisps;
      const heat = flame + .18 * ramp(.9, 0, r) + cool * .26 * r
        + lobes * ramp(.16, .37, r) * ramp(.85, .56, r) - .85 * ramp(.26, .72, t);
      // A white-gold core recedes before the outer bank of amber vapour.
      const shell = ramp(-.13, .19, distance - cool * .78 + .08 * billow);
      const density = ramp(-.14, .17, 1 - distance - .14 * dissipate);
      const body = density * mix(1, shell, cool) * clamp(.89 + .78 * flame);
      const haze = .22 * ramp(1.4, .7, r) * (1 - cool);
      const alpha = (body + (1 - body) * haze) * (1 - dissipate) * ramp(.496, .435, r * radius / cell);
      const index = ((top + y) * width + left + x) * 4;
      rgba[index] = 235 + 20 * ramp(-.54, .09, heat);
      rgba[index + 1] = 106 + 149 * ramp(.09, .74, heat) + cool * (14 + 24 * billow);
      rgba[index + 2] = 19 + 22 * cool + 30 * ramp(-.2, .66, heat) + 206 * ramp(.59, .97, heat);
      rgba[index + 3] = 255 * alpha;
    }
  }
  c.putImageData(pixels, 0, 0);
  return canvas;
}

export async function buildTorchEmbers(output) {
  const file = path.join(output, 'vfx', 'torch-embers.webp');
  const previous = await stat(file).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (previous && previous.mtimeMs >= (await stat(new URL(import.meta.url))).mtimeMs) return;
  await mkdir(path.dirname(file), { recursive: true });
  const temp = file + '.' + process.pid + '.tmp';
  await writeFile(temp, await render().encode('webp', 86));
  await rename(temp, file);
}
