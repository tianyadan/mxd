import { limits } from '../assets/scripts/online/progression-data';
import type { Fighter, Point } from '../assets/scripts/online/arena';

// The second ascension has its own animation but shares the first one's art.
const frames = ['01', '02', '03', '04', '05', '05', '06'];
export const artKey = (p: Pick<Fighter, 'weapon' | 'form'>) =>
  p.weapon + '-' + (frames[p.form] ?? '01');
export const impactMs = 700;

const colors: Record<string, [string, string, string]> = {
  // luminous edge, shaded core, secondary stream
  '01': ['#baff4a', '#096637', '#ffca28'],
  '02': ['#ffac24', '#b71712', '#ff432a'],
  '03': ['#76faff', '#2534bd', '#3887ff'],
  '04': ['#ffa4f4', '#9833ad', '#66edff'],
  '05': ['#ff5085', '#890c4b', '#ffb243'],
  '06': ['#80caff', '#3525b4', '#ffdc54'],
};
export const palette = (id: string) => colors[id] ?? colors['01']!;

// Sizes are only used by the renderer. The collision radius, flight path and
// damage come from the battle snapshot, even when a high-tier effect is large.
export function projectileStyle(p: Pick<Fighter,'weapon'|'form'|'weaponLevel'>, split: boolean) {
  const [light, shade, accent] = palette(p.weapon);
  const tier = p.form;
  const level = p.weaponLevel ?? [0, 5, 9][tier] ?? limits.enhance;
  const size = split ? .78 : 1;
  return {
    light, shade, accent, tier, image: 'vfx/' + artKey(p),
    radius: (15 + level * .38 + tier * 1.25) * size,
    length: (94 + level * 5 + tier * 15) * size,
    bloom: (67 + level * 1.35 + tier * 10) * size,
  };
}
export type ProjectileStyle = ReturnType<typeof projectileStyle>;

// Walk the actual polyline backwards from the interpolated projectile. Using
// pixels instead of a fixed number of simulation samples keeps the tail at
// the same length near the apex, on short tosses and on fast descending arcs.
export function flightRibbon(path: Point[], progress: number, length: number) {
  if (!path.length) return [];
  const cursor = Math.min(1, Math.max(0, progress)) * (path.length - 1);
  const i = Math.floor(cursor);
  const a = path[i]!, b = path[i + 1] ?? a;
  let x = a.x + (b.x - a.x) * (cursor - i);
  let y = a.y + (b.y - a.y) * (cursor - i);
  let distance = 0;
  const firstSpan = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const samples = [{x, y, nx: (a.y - b.y) / firstSpan, ny: (b.x - a.x) / firstSpan, weight: 1}];
  for (let j = i; j >= 0 && distance < length; j--) {
    const point = path[j]!;
    const dx = x - point.x, dy = y - point.y;
    const span = Math.hypot(dx, dy);
    if (span < .001) continue;
    const nx = -dy / span, ny = dx / span;
    if (samples.length === 1) Object.assign(samples[0]!, {nx, ny});
    const step = Math.min(span, length - distance);
    x -= step * ny;
    y += step * nx;
    distance += step;
    samples.push({x, y, nx, ny, weight: 1 - distance / length});
  }
  return samples;
}
