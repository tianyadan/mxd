import { availableWalk, walkCost } from './combat';
import { abyss, duelSurface } from './duel-physics';
import type { Player } from './arena';
import { weaponTraits } from './arena-data';
import { FIXED_STEP, GRAVITY, launchVelocity, segmentCircle } from '../terrain/Trajectory';
import type { Aim, Arena, Direction, Flight, Point, Target } from './arena';

export const ground = 510;
const launchHeight = (p: Player) => (p.y ?? ground) - 42;
export function angleRange(weapon: string): [number, number] {
  return [...weaponTraits(weapon).angles];
}

export const screenWidth = 1280;
export const distanceUnit = screenWidth / 10;

export function previewWalk(a: Arena, p: Player, delta: number, reserved = 0) {
  const available = availableWalk(p, reserved);
  if (!available) throw new Error('移动体力不足');
  const direction: Direction = delta < 0 ? -1 : 1;
  const dx = direction * Math.min(Math.abs(delta), available);
  let x = Math.min(a.width - 60, Math.max(60, p.x + dx));
  for (const t of a.targets) {
    if (t.hp <= 0) continue;
    const gap = t.radius + 26;
    if (dx > 0 && t.x > p.x) x = Math.min(x, Math.max(p.x, t.x - gap));
    if (dx < 0 && t.x < p.x) x = Math.max(x, Math.min(p.x, t.x + gap));
  }
  let y=p.y ?? ground;
  if(a.terrain) {
    // Check every traversed column, not just the endpoint of a batched
    // network move. Small steps and slopes are walkable, walls and gaps
    // require another approach or a flight.
    const surface=duelSurface(a.terrain),end=x;
    x=p.x;
    while(direction*(end-x)>0) {
      const step=x+direction*Math.min(1,Math.abs(end-x));
      const next=surface.floor(step,y-72);
      if(next===undefined || next<y-5 || next>y+12 || !surface.fits(step,next)) break;
      x=step;
      y=next;
    }
  }
  const distance = Math.abs(x - p.x);
  return { x, ...(a.terrain ? {y} : {}), direction, distance, cost: walkCost(p.moved + distance) - walkCost(p.moved) };
}

// Calibrate level shots in screen tenths. Both the solver and the replay use the
// same launch parameters. Wind is signed in world space, in tenths of a unit.
// The 30° chart is measured from the player's feet to the ground marker.
// Convert each anchor to a game speed once, including the hand offset.
const powers = [0,14,20,25,29,32,36,39,42,45,48,50,53,55,58,60,63,65,67,69,71];
const speeds = powers.map((_,i) => {
  const dx = i*distanceUnit - 26;
  return i ? dx * Math.sqrt(GRAVITY/(1.5*(34+dx/Math.sqrt(3)))) : 0;
});
function chartSpeed(power:number) {
  let i = 1;
  while (i < powers.length-1 && powers[i]! < power) i++;
  const t = (power - powers[i-1]!) / (powers[i]!-powers[i-1]!);
  return speeds[i-1]! + t*(speeds[i]!-speeds[i-1]!);
}
function calibration(angle: number, wind: number, direction: Direction) {
  const rad = angle * Math.PI / 180;
  const bend = Math.min(1, Math.max(0, (angle - 50) / 20));
  const flat = 10 / (48 ** 2 * Math.sin(Math.PI / 3));
  const high = (90 - angle) / (95 ** 2 * Math.sin(2 * rad));
  const speed = Math.sqrt(GRAVITY * distanceUnit * (flat + (high - flat) * bend));
  const drift = (1 - bend) / (24 * Math.tan(Math.PI / 6)) + bend * 2 / ((90 - angle) * Math.tan(rad));
  const weight = Math.max(0, 1 - Math.abs(30-angle)/12);
  const acceleration = wind / 10 * GRAVITY * drift * (1-weight);
  const launch = (power:number) => {
    if (!weight) return power*speed;
    const adjusted = power + direction * wind / 10 * Math.min(1,power/10);
    return power*speed*(1-weight) + chartSpeed(adjusted)*weight;
  };
  const powerFor = (v:number) => {
    if (!weight) return Math.round(v/speed);
    // The chart is monotone. Choose the nearest representable integer power.
    let lo = 0, hi = 101;
    while (hi-lo > 1) {
      const mid = Math.floor((lo+hi)/2);
      if (launch(mid) < v) lo = mid; else hi = mid;
    }
    return v-launch(lo) < launch(hi)-v ? lo : hi;
  };
  return { launch, powerFor, acceleration };
}

// The head and torso share one id. An area effect overlapping both still hits once.
export function volumes(t: Target): { id: string; x: number; y: number; radius: number }[] {
  const { id, x } = t;
  const feet=t.footY ?? ground;
  if (t.stance !== undefined) return [t];
  if (t.guarded) return [{ ...t, y: ground-88, radius:65 }];
  if (t.kind === 'boss') return [
    { id, x, y: ground - 175, radius: 86 }, { id, x, y: ground - 78, radius: 78 },
  ];
  if (t.kind === 'enemy') return [
    { id, x, y: feet - 70, radius: 36 }, { id, x, y: feet - 30, radius: 29 },
  ];
  return [t];
}

// The hand position and hit volumes are independent of the costume and VFX.
export function trajectory(a: Arena, angle: number, power: number, direction: Direction = 1): Flight {
  const player = a.players.find(p => p.id === a.active);
  if (!player) return { path: [], hit: '' };
  const { launch, acceleration } = calibration(angle, a.wind, direction);
  const velocity = launchVelocity(angle, launch(power), direction);
  const start = { x: player.x + 26 * direction, y: launchHeight(player) };
  const path: Point[] = [start];
  const radius = weaponTraits(player.weapon).radius;
  const floor = ground - radius;
  const surface=a.terrain && duelSurface(a.terrain);
  if(surface) {
    // An obstacle close enough to touch the actor can be thinner than
    // the hand offset. Do not start the projectile through that obstacle.
    const body={ x:player.x, y:start.y };
    const contact=surface.sweep(body,start,radius);
    if(contact<=1) return {path:[body,{x:body.x+26*direction*contact,y:body.y}],hit:'',terrainHit:true};
  }
  const circles = a.targets.filter(t => t.kind !== 'plate' && t.kind !== 'ground').flatMap(volumes);
  let prev = start;
  for (let i = 1; i <= 8 / FIXED_STEP; i++) {
    const t = i * FIXED_STEP;
    const next = { x: start.x + velocity.x * t + acceleration * t * t / 2, y: start.y + velocity.y * t + GRAVITY * t * t / 2 };
    let first = Infinity, hit = '';
    if (surface) first=surface.sweep(prev,next,radius);
    else if (next.y >= floor) {
      first = (floor - prev.y) / (next.y - prev.y);
      const x = prev.x + first * (next.x - prev.x);
      hit = a.targets.find(item => item.kind === 'ground' && Math.abs(item.x - x) <= item.radius)?.id || '';
    }
    for (const target of circles) {
      const fraction = segmentCircle(prev, next, target, target.radius + radius);
      if (fraction !== null && fraction < first) { first = fraction; hit = target.id; }
    }
    // Keep the first sample outside the world, unless we actually landed or
    // hit something earlier in this step. Neither the viewport nor sky is solid.
    if (next.x < 0 || next.x > a.width || (surface && next.y > abyss)) {
      const edge = Math.min(next.x<0 || next.x>a.width ?
        ((next.x < 0 ? 0 : a.width) - prev.x) / (next.x - prev.x) : Infinity,
        surface && next.y>abyss ? (abyss-prev.y)/(next.y-prev.y) : Infinity);
      if (edge < first) {
        path.push(next);
        return { path, hit: '', offMap: true };
      }
    }
    if (first <= 1) {
      path.push({ x: prev.x + (next.x - prev.x) * first, y: prev.y + (next.y - prev.y) * first });
      return surface && !hit ? { path, hit, terrainHit:true } : { path, hit };
    }
    if (i % 5 === 0) path.push(next);
    prev = next;
  }
  return surface ? {path,hit:'',offMap:true} : { path, hit: '' };
}

// Solve for flight time at each angle, then verify the quantized shot against the
// same swept collision checks as the server. A hint cannot bypass a nearer target.
export function aim(a: Arena, targetId = a.recommended): Aim | null {
  const player = a.players.find(p => p.id === a.active);
  const target = a.targets.find(t => t.id === targetId);
  if (!target || !player || target.kind === 'plate' || a.status !== 'playing') return null;
  const direction = target.x < player.x ? -1 : 1;
  const [min, max] = angleRange(player.weapon);
  // Probe a shallow arc first when already inside the target volume.
  if (target.kind==='enemy' && Math.abs(target.x-player.x)<190 &&
      trajectory(a,min,25,direction).hit===target.id) return {angle:min,power:25,direction};
  // 邻近目标可能遮住中心点。先试中线，再尝试圆内的边缘点，所有解都要通过完整碰撞复验。
  const edge = target.radius * .86;
  const offsets = target.kind === 'ground' ? [[0, 0], [edge, 0], [-edge, 0]] as const :
    [[0, 0], [edge, 0], [-edge, 0], [0, -edge], [0, edge]] as const;
  for (const [offsetX, offsetY] of offsets) {
    const dx = Math.abs(target.x - player.x) - 26 + offsetX;
    const dy = (target.kind === 'ground' ? ground - weaponTraits(player.weapon).radius : target.y + offsetY) - launchHeight(player);
    if (dx <= 0) continue;
    // Prefer a medium arc so both the target and the apex stay in view.
    for (let offset = 0; offset <= 2 * (max - min); offset++) {
      const angle = 48 + (offset % 2 ? -1 : 1) * Math.ceil(offset / 2);
      if (angle < min || angle > max) continue;
      const radians = angle * Math.PI / 180;
      const tangent = Math.tan(radians);
      const {powerFor, acceleration} = calibration(angle, a.wind, direction);
      const time2 = 2 * (dy + dx * tangent) / (GRAVITY + direction * acceleration * tangent);
      if (time2 <= 0) continue;
      const speed = (dx - direction * acceleration * time2 / 2) / (Math.cos(radians) * Math.sqrt(time2));
      const power = powerFor(speed);
      if (power < 0 || power > 100) continue;
      if (trajectory(a, angle, power, direction).hit === target.id) return { angle, power, direction };
    }
  }
  return null;
}

// Flight uses world coordinates, independent of the phone's crop and zoom.
export const walls = (a: Arena) => [60, a.width - 60] as const;
export const wallTop = ground - 145;
export interface PlaneRoute extends Flight {
  hit: '' | 'ground' | 'wall';
  wallIndex?: number;
  reason?: string;
}

export function planeRoute(a: Arena, angle: number, power: number, direction: Direction): PlaneRoute {
  const player = a.players.find(p => p.id === a.active)!;
  const wallX = walls(a);
  const v = launchVelocity(angle, 280 + 5.6 * power, direction);
  const start = { x: player.x, y: launchHeight(player) };
  const path: Point[] = [start];
  const surface=a.terrain && duelSurface(a.terrain);
  const miss = (reason: string): PlaneRoute => ({ path, hit: '', reason });
  const land = (x: number, wallIndex?: number, y=ground): PlaneRoute => {
    const foot = Math.round(x);
    path.push({x: foot, y});
    if (x < wallX[0] || x > wallX[1]) return miss('越过挡墙');
    if (surface && !surface.fits(foot,y)) return miss('落点空间不足');
    if (surface && a.players.some(p=>p.id!==player.id && p.hp && !p.hidden &&
      Math.abs(p.x-foot)<72 && Math.abs((p.y??ground)-y)<72)) return miss('落点被占');
    if (a.targets.some(t => t.hp > 0 && Math.abs(t.x - foot) < t.radius + 26)) return miss('落点被占');
    return { path, hit: wallIndex === undefined ? 'ground' : 'wall', wallIndex };
  };
  let prev = start;
  for (let i = 1; i <= 4 / FIXED_STEP; i++) {
    const t = i * FIXED_STEP;
    const next = { x: start.x + v.x*t + a.wind*t*t/2, y: start.y + v.y*t + GRAVITY*t*t/2 };
    const dx = next.x - prev.x, dy = next.y - prev.y;
    // Compare fractions within the same step, including a ground/wall corner.
    const floor = surface ? surface.sweep(prev,next,5) : next.y >= ground ? (ground - prev.y) / dy : Infinity;
    for (const x of wallX) {
      if (!dx || (x === wallX[0] ? dx > 0 : dx < 0)) continue;
      const u = (x-prev.x)/dx, y = prev.y + dy*u;
      if (u < 0 || u > 1 || u > floor || y < wallTop) continue;
      const wallIndex = path.push({x,y}) - 1;
      const bottom=surface ? surface.floor(x,y) : ground;
      if(bottom===undefined) return miss('墙下悬空');
      for (let j = 1; j < 12; j++) path.push({ x, y: y + (bottom-y)*(j/12)**2 });
      return land(x, wallIndex, bottom);
    }
    if (floor <= 1) {
      const x=prev.x+dx*floor;
      if(!surface) return land(x);
      const y=prev.y+dy*floor;
      path.push({x,y});
      const feet=surface.floor(Math.round(x),y-6);
      if(dy<0 || feet===undefined || feet<y || feet>y+12) return miss('撞到障碍');
      return land(x,undefined,feet);
    }
    if (next.x < 0 || next.x > a.width || next.y < 0 || (surface && next.y>abyss)) {
      path.push(next);
      return miss('飞出画面');
    }
    if (i % 4 === 0) path.push(next);
    prev = next;
  }
  return miss('未落地');
}
