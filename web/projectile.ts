import { limits } from '../assets/scripts/online/progression-data';
import type { Fighter, Point } from '../assets/scripts/online/arena';
import starplume from '../art-source/weapon/starplume.json';
import bamboo from '../art-source/weapon/bamboo.json';
import lunacrest from '../art-source/weapon/lunacrest.json';
import skycheep from '../art-source/weapon/skycheep.json';
import { artIndex, weaponKey } from './weapon-forms';

export const artKey = (p: Pick<Fighter, 'weapon' | 'form'>) => weaponKey(p.weapon, p.form);
export const impactMs = 700;

type Palette = [string, string, string];
const colors: Record<string, Palette> = {
  // luminous edge, shaded core, secondary stream
  '01': ['#baff4a', '#096637', '#ffca28'],
  '02': ['#ffac24', '#b71712', '#ff432a'],
  '03': ['#76faff', '#2534bd', '#3887ff'],
  '04': ['#ffa4f4', '#9833ad', '#66edff'],
  '05': ['#ff5085', '#890c4b', '#ffb243'],
  '06': ['#80caff', '#3525b4', '#ffdc54'],
};
const formColors: Record<string, Palette[]> = {
  '07': starplume as Palette[],
  '08': bamboo as Palette[],
  '09': lunacrest as Palette[],
  '10': skycheep as Palette[],
  '11': [
    ['#80fff6','#027396','#ff8432'], ['#aefffb','#0f85bd','#ff943b'],
    ['#4af2ff','#176caf','#ffb531'], ['#9cf6ff','#175bd5','#ff834a'],
    ['#65ffcc','#037e7f','#ffcb29'], ['#fff792','#d44e0f','#ffb827'],
  ],
};
export const palette = (id: string, form = 0) =>
  formColors[id]?.[artIndex(form) - 1] ?? colors[id] ?? colors['01']!;

export type RelicMotif = 'starplume' | 'bamboo' | 'lunacrest' | 'chick' | 'torch';
export const relicMotifs: Partial<Record<string, RelicMotif>> = {
  '07': 'starplume', '08': 'bamboo', '09': 'lunacrest', '10': 'chick', '11': 'torch',
};

// Sizes are only used by the renderer. The collision radius, flight path and
// damage come from the battle snapshot, even when a high-tier effect is large.
export function projectileStyle(p: Pick<Fighter,'weapon'|'form'|'weaponLevel'|'effect'>, split: boolean) {
  const weapon = p.effect ?? p.weapon;
  const [light, shade, accent] = palette(weapon, p.form);
  const tier = p.form;
  const level = p.weaponLevel ?? [0, 5, 9][tier] ?? limits.enhance;
  const size = split ? .78 : 1;
  return {
    light, shade, accent, tier, image: 'vfx/' + artKey({weapon,form:tier}), motif: relicMotifs[weapon],
    radius: (15 + level * .38 + tier * 1.25) * size,
    length: (94 + level * 5 + tier * 15) * size,
    bloom: ((weapon==='11'?81:67) + level * 1.35 + tier * 10) * size,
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
