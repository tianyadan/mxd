import { weaponTraits } from './arena-data';
import { FIXED_STEP, GRAVITY, launchVelocity, segmentCircle } from '../terrain/Trajectory';
import type { Aim, Arena, Direction, Flight, Point, Target } from './arena';

export const ground = 510;
const launchHeight = ground - 42;
export function angleRange(weapon: string): [number, number] {
  return [...weaponTraits(weapon).angles];
}

// The head and torso share one id. An area effect overlapping both still hits once.
export function volumes(t: Target): { id: string; x: number; y: number; radius: number }[] {
  const { id, x } = t;
  if (t.stance !== undefined) return [t];
  if (t.kind === 'boss') return [
    { id, x, y: ground - 175, radius: 86 }, { id, x, y: ground - 78, radius: 78 },
  ];
  if (t.kind === 'enemy') return [
    { id, x, y: ground - 70, radius: 36 }, { id, x, y: ground - 30, radius: 29 },
  ];
  return [t];
}

// The hand position and hit volumes are independent of the costume and VFX.
export function trajectory(a: Arena, angle: number, power: number, direction: Direction = 1): Flight {
  const player = a.players.find(p => p.id === a.active);
  if (!player) return { path: [], hit: '' };
  const velocity = launchVelocity(angle, 280 + 5.6 * power, direction);
  const start = { x: player.x + 26 * direction, y: launchHeight };
  const path: Point[] = [start];
  const radius = weaponTraits(player.weapon).radius;
  const floor = ground - radius;
  const circles = a.targets.filter(t => t.kind !== 'plate' && t.kind !== 'ground').flatMap(volumes);
  let prev = start;
  for (let i = 1; i <= 4 / FIXED_STEP; i++) {
    const t = i * FIXED_STEP;
    const next = { x: start.x + velocity.x * t + a.wind * t * t / 2, y: start.y + velocity.y * t + GRAVITY * t * t / 2 };
    let first = Infinity, hit = '';
    if (next.y >= floor) {
      first = (floor - prev.y) / (next.y - prev.y);
      const x = prev.x + first * (next.x - prev.x);
      hit = a.targets.find(item => item.kind === 'ground' && Math.abs(item.x - x) <= item.radius)?.id || '';
    }
    if (next.x < 0 || next.x > 1280) {
      const edge = ((next.x < 0 ? 0 : 1280) - prev.x) / (next.x - prev.x);
      if (edge < first) { first = edge; hit = ''; }
    }
    for (const target of circles) {
      const fraction = segmentCircle(prev, next, target, target.radius + radius);
      if (fraction !== null && fraction < first) { first = fraction; hit = target.id; }
    }
    if (first <= 1) {
      path.push({ x: prev.x + (next.x - prev.x) * first, y: prev.y + (next.y - prev.y) * first });
      return { path, hit };
    }
    if (i % 5 === 0) path.push(next);
    prev = next;
  }
  return { path, hit: '' };
}

// Solve for flight time at each angle, then verify the quantized shot against the
// same swept collision checks as the server. A hint cannot bypass a nearer target.
export function aim(a: Arena, targetId = a.recommended): Aim | null {
  const player = a.players.find(p => p.id === a.active);
  const target = a.targets.find(t => t.id === targetId);
  if (!target || !player || target.kind === 'plate' || a.status !== 'playing') return null;
  const direction = target.x < player.x ? -1 : 1;
  const [min, max] = angleRange(player.weapon);
  // At melee range the minimum launch speed can overshoot a centre-point solve.
  if (target.kind==='enemy' && Math.abs(target.x-player.x)<190 &&
      trajectory(a,min,25,direction).hit===target.id) return {angle:min,power:25,direction};
  // 邻近目标可能遮住中心点。先试中线，再尝试圆内的边缘点，所有解都要通过完整碰撞复验。
  const edge = target.radius * .86;
  const offsets = target.kind === 'ground' ? [[0, 0], [edge, 0], [-edge, 0]] as const :
    [[0, 0], [edge, 0], [-edge, 0], [0, -edge], [0, edge]] as const;
  for (const [offsetX, offsetY] of offsets) {
    const dx = Math.abs(target.x - player.x) - 26 + offsetX;
    const dy = (target.kind === 'ground' ? ground - weaponTraits(player.weapon).radius : target.y + offsetY) - launchHeight;
    if (dx <= 0) continue;
    // Prefer a medium arc so both the target and the apex stay in view.
    for (let offset = 0; offset <= 2 * (max - min); offset++) {
      const angle = 48 + (offset % 2 ? -1 : 1) * Math.ceil(offset / 2);
      if (angle < min || angle > max) continue;
      const radians = angle * Math.PI / 180;
      const tangent = Math.tan(radians);
      const time2 = 2 * (dy + dx * tangent) / (GRAVITY + direction * a.wind * tangent);
      if (time2 <= 0) continue;
      const speed = (dx - direction * a.wind * time2 / 2) / (Math.cos(radians) * Math.sqrt(time2));
      const power = Math.round((speed - 280) / 5.6);
      if (power < 0 || power > 100) continue;
      if (trajectory(a, angle, power, direction).hit === target.id) return { angle, power, direction };
    }
  }
  return null;
}

// Flight uses world coordinates, independent of the phone's crop and zoom.
export const wallX = [60, 1220] as const;
export const wallTop = ground - 145;
export interface PlaneRoute extends Flight {
  hit: '' | 'ground' | 'wall';
  wallIndex?: number;
  reason?: string;
}

export function planeRoute(a: Arena, angle: number, power: number, direction: Direction): PlaneRoute {
  const player = a.players.find(p => p.id === a.active)!;
  const v = launchVelocity(angle, 280 + 5.6 * power, direction);
  const start = { x: player.x, y: launchHeight };
  const path: Point[] = [start];
  const miss = (reason: string): PlaneRoute => ({ path, hit: '', reason });
  const land = (x: number, wallIndex?: number): PlaneRoute => {
    const foot = Math.round(x);
    path.push({x: foot, y: ground});
    if (x < wallX[0] || x > wallX[1]) return miss('越过挡墙');
    if (a.targets.some(t => t.hp > 0 && Math.abs(t.x - foot) < t.radius + 26)) return miss('落点被占');
    return { path, hit: wallIndex === undefined ? 'ground' : 'wall', wallIndex };
  };
  let prev = start;
  for (let i = 1; i <= 4 / FIXED_STEP; i++) {
    const t = i * FIXED_STEP;
    const next = { x: start.x + v.x*t + a.wind*t*t/2, y: start.y + v.y*t + GRAVITY*t*t/2 };
    const dx = next.x - prev.x, dy = next.y - prev.y;
    // Compare fractions within the same step, including a ground/wall corner.
    const floor = next.y >= ground ? (ground - prev.y) / dy : Infinity;
    for (const x of wallX) {
      if (!dx || (x === wallX[0] ? dx > 0 : dx < 0)) continue;
      const u = (x-prev.x)/dx, y = prev.y + dy*u;
      if (u < 0 || u > 1 || u > floor || y < wallTop) continue;
      const wallIndex = path.push({x,y}) - 1;
      for (let j = 1; j < 12; j++) path.push({ x, y: y + (ground-y)*(j/12)**2 });
      return land(x, wallIndex);
    }
    if (floor <= 1) return land(prev.x + dx*floor);
    if (next.x < 0 || next.x > 1280 || next.y < 0) {
      path.push(next);
      return miss('飞出画面');
    }
    if (i % 4 === 0) path.push(next);
    prev = next;
  }
  return miss('未落地');
}
