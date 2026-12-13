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
  '07': ['#ffabe9', '#aa1554', '#ff427d'],
  '08': ['#70ffd0', '#076254', '#b2eb29'],
  '09': ['#ffa345', '#76211c', '#26e5e9'],
  '10': ['#fff66b', '#ea6316', '#ff577a'],
};
export const palette = (id: string) => colors[id] ?? colors['01']!;

export type RelicMotif = 'heart' | 'bamboo' | 'bull' | 'chick';
export const relicMotifs: Partial<Record<string, RelicMotif>> = {
  '07': 'heart', '08': 'bamboo', '09': 'bull', '10': 'chick',
};

// Sizes are only used by the renderer. The collision radius, flight path and
// damage come from the battle snapshot, even when a high-tier effect is large.
export function projectileStyle(p: Pick<Fighter,'weapon'|'form'|'weaponLevel'|'effect'>, split: boolean) {
  const weapon = p.effect ?? p.weapon;
  const [light, shade, accent] = palette(weapon);
  const tier = p.form;
  const level = p.weaponLevel ?? [0, 5, 9][tier] ?? limits.enhance;
  const size = split ? .78 : 1;
  return {
    light, shade, accent, tier, image: 'vfx/' + artKey({weapon,form:tier}), motif: relicMotifs[weapon],
    radius: (15 + level * .38 + tier * 1.25) * size,
    length: (94 + level * 5 + tier * 15) * size,
    bloom: (67 + level * 1.35 + tier * 10) * size,
  };
}
export type ProjectileStyle = ReturnType<typeof projectileStyle>;

interface RibbonPoint extends Point { nx:number; ny:number; weight:number }

// Each ribbon is drawn synchronously. A full volley can share one point pool.
export class RibbonPool {
  private storage: RibbonPoint[] = [];
  readonly points: RibbonPoint[] = [];
  push(x:number,y:number,nx:number,ny:number,weight:number) {
    const i = this.points.length;
    const q = this.storage[i] ??= { x,y,nx,ny,weight };
    q.x=x; q.y=y; q.nx=nx; q.ny=ny; q.weight=weight;
    this.points.push(q);
  }
}

// Walk the actual polyline backwards from the interpolated projectile. Using
// pixels instead of a fixed number of simulation samples keeps the tail at
// the same length near the apex, on short tosses and on fast descending arcs.
export function flightRibbon(path: Point[], progress: number, length: number, pool = new RibbonPool()) {
  const samples = pool.points;
  samples.length = 0;
  if (!path.length) return samples;
  const cursor = Math.min(1, Math.max(0, progress)) * (path.length - 1);
  const i = Math.floor(cursor);
  const a = path[i]!, b = path[i + 1] ?? a;
  let x = a.x + (b.x - a.x) * (cursor - i);
  let y = a.y + (b.y - a.y) * (cursor - i);
  let distance = 0;
  const firstSpan = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  pool.push(x, y, (a.y - b.y) / firstSpan, (b.x - a.x) / firstSpan, 1);
  for (let j = i; j >= 0 && distance < length; j--) {
    const point = path[j]!;
    const dx = x - point.x, dy = y - point.y;
    const span = Math.hypot(dx, dy);
    if (span < .001) continue;
    const nx = -dy / span, ny = dx / span;
    if (samples.length === 1) { samples[0]!.nx = nx; samples[0]!.ny = ny; }
    const step = Math.min(span, length - distance);
    x -= step * ny;
    y += step * nx;
    distance += step;
    pool.push(x, y, nx, ny, 1 - distance / length);
  }
  return samples;
}
