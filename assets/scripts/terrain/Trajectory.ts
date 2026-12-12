import { Actor, MapConfig, Point, Projectile, Rect } from '../types/GameTypes';
export const GRAVITY = 600;
export const FIXED_STEP = 1 / 120;

export function launchVelocity(angle: number, power: number, direction = 1): Point {
  const radians = angle * Math.PI / 180;
  return { x: Math.cos(radians) * power * direction, y: -Math.sin(radians) * power };
}
export function advance(projectile: Projectile, dt: number): Point {
  // 解析积分使不同帧率、预览轨迹和实际弹道采用同一条抛物线。
  const previous = { x: projectile.x, y: projectile.y };
  const wind = projectile.wind ?? 0;
  projectile.x += projectile.vx * dt + 0.5 * wind * dt * dt;
  projectile.vx += wind * dt;
  projectile.y += projectile.vy * dt + 0.5 * GRAVITY * dt * dt;
  projectile.vy += GRAVITY * dt;
  projectile.age += dt;
  return previous;
}
export function segmentCircle(start: Point, end: Point, center: Point, radius: number): number | null {
  const dx = end.x - start.x, dy = end.y - start.y;
  const ox = start.x - center.x, oy = start.y - center.y;
  const length = dx * dx + dy * dy;
  const c = ox * ox + oy * oy - radius * radius;
  if (c <= 0) return 0;
  if (length < 1e-10) return null;
  const linear = 2 * (ox * dx + oy * dy);
  const discriminant = linear * linear - 4 * length * c;
  if (discriminant < 0) return null;
  const fraction = (-linear - Math.sqrt(discriminant)) / (2 * length);
  return fraction >= 0 && fraction <= 1 ? fraction : null;
}
function segmentRect(start: Point, end: Point, rect: Rect, radius: number): number | null {
  let near = 0, far = 1;
  for (const axis of ['x', 'y'] as const) {
    const min = rect[axis] - radius;
    const max = rect[axis] + (axis === 'x' ? rect.width : rect.height) + radius;
    const direction = end[axis] - start[axis];
    if (Math.abs(direction) < 1e-9) {
      if (start[axis] < min || start[axis] > max) return null;
    } else {
      const first = (min - start[axis]) / direction, second = (max - start[axis]) / direction;
      near = Math.max(near, Math.min(first, second));
      far = Math.min(far, Math.max(first, second));
      if (near > far) return null;
    }
  }
  return near;
}
export interface Collision { point: Point; actor?: Actor; fraction: number }
export function actorCollisionVolumes(actor: Actor): { center: Point; radius: number }[] {
  const scale = actor.radius / 28;
  const ground = actor.y + actor.radius;
  // 头部和躯干分别做扫掠检测：Q 版大头也能命中，帽子、枪和披风不扩大受击范围。
  return [
    { center: { x: actor.x, y: ground - (actor.team === 'player' ? 88 : 65) * scale }, radius: 34 * scale },
    { center: { x: actor.x, y: ground - (actor.team === 'player' ? 32 : 27) * scale }, radius: 22 * scale }
  ];
}
export function collision(start: Point, projectile: Projectile, actors: readonly Actor[], map: MapConfig): Collision | null {
  let first: Collision | null = null;
  const consider = (fraction: number | null, actor?: Actor): void => {
    if (fraction !== null && (!first || fraction < first.fraction)) {
      first = { fraction, actor, point: { x: start.x + (projectile.x - start.x) * fraction, y: start.y + (projectile.y - start.y) * fraction } };
    }
  };
  // 扫掠检测取路径上最早的接触点，防止高速种子穿过角色或障碍。
  for (const actor of actors) {
    if (actor.hp > 0 && actor.team !== projectile.team) {
      for (const volume of actorCollisionVolumes(actor)) consider(segmentCircle(start, projectile, volume.center, volume.radius + projectile.radius), actor);
    }
  }
  for (const obstacle of map.obstacles) consider(segmentRect(start, projectile, obstacle, projectile.radius));
  if (projectile.y + projectile.radius >= map.groundY) {
    const dy = projectile.y - start.y;
    consider(dy > 0 ? Math.max(0, (map.groundY - projectile.radius - start.y) / dy) : 0);
  }
  return first;
}
