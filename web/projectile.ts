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
  '12': [
    ['#7df6ff','#4662cb','#ff77c2'], ['#ff9dda','#a542bd','#6ffff5'],
    ['#aaeeff','#355fdf','#ff83ec'], ['#f39aff','#6738c3','#49edff'],
    ['#68ffda','#245ccb','#ff6699'], ['#fff3bb','#d86244','#ffbf2b'],
  ],
  '13': [
    ['#66e8ff','#124f92','#a498ff'], ['#8fc8ff','#5044a8','#64f5e5'],
    ['#67fff0','#006782','#996eff'], ['#b8afff','#3849b9','#3beaff'],
    ['#4befff','#16578f','#ffc76c'], ['#fff7b1','#196090','#ffb134'],
  ],
  '14': [
    ['#97ffed','#15617e','#8ec0ff'], ['#92dfff','#23549e','#92ffe5'],
    ['#d9fbff','#0f6d8e','#42ffc7'], ['#5cfedf','#226dba','#ff88cd'],
    ['#a1ffff','#5e52a4','#54ffde'], ['#fffad1','#258372','#ffbc43'],
  ],
  '15': [
    ['#ff9481','#b02143','#baff43'], ['#ffd46a','#d14c25','#8bff57'],
    ['#aeff70','#2e9240','#ff7663'], ['#ff7eae','#952764','#e2ff58'],
    ['#ffbe59','#ca2542','#68fbae'], ['#ffef8e','#c42719','#ffb72a'],
  ],
  '16': [
    ['#7affba','#056955','#50d4ff'], ['#56ffdf','#168081','#f9ff7c'],
    ['#b3ff79','#218e71','#5aedff'], ['#7adfff','#144eaf','#5fffbc'],
    ['#abffdf','#1763ad','#ffde60'], ['#f6ffab','#137156','#ffb529'],
  ],
  '17': [
    ['#ce99ff','#5223a9','#ffcf51'], ['#a8aaff','#3336b4','#ff98e5'],
    ['#62eaff','#523bbf','#ffe375'], ['#ff9efa','#7127b5','#93c5ff'],
    ['#bea3ff','#382998','#ff9c46'], ['#fff4a7','#722fa7','#ffb82e'],
  ],
  '19': [
    ['#97ffcc','#086751','#fff3a3'], ['#87ffbb','#007358','#fceba5'],
    ['#a5fff3','#176157','#faffda'], ['#e0ffd6','#196652','#ffca73'],
    ['#8affef','#0a9486','#ffd867'], ['#fff5ab','#007759','#ffb426'],
  ],
  '18': [
    ['#ff9746','#9e1a21','#ffe366'], ['#ffbe67','#ac261b','#ff6634'],
    ['#77ffeb','#086b85','#ffb335'], ['#ffc4f9','#772080','#ff8346'],
    ['#fff080','#c82926','#ff6725'], ['#fff7b4','#ce390e','#ffbe32'],
  ],
};
export const palette = (id: string, form = 0) =>
  formColors[id]?.[artIndex(form) - 1] ?? colors[id] ?? colors['01']!;

export const festivalMotifs = {
  '12':'bubble', '13':'porcelain', '14':'scalpel', '15':'orchard', '16':'gale', '17':'comet',
  '18':'kiln', '19':'bloom',
} as const;
export type FestivalMotif = typeof festivalMotifs[keyof typeof festivalMotifs];
export type RelicMotif = FestivalMotif | 'starplume' | 'bamboo' | 'lunacrest' | 'chick' | 'torch';
export const relicMotifs: Partial<Record<string, RelicMotif>> = {
  ...festivalMotifs,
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
