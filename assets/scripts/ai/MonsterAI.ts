import { Point } from '../types/GameTypes';
import { GRAVITY } from '../terrain/Trajectory';
export interface Aim { angle: number; power: number }

/** 固定较高抛物线，避免平射；超出射程时提高力度，角度偏差由独立随机源注入。 */
export function solveAim(origin: Point, target: Point): Aim {
  const dx = Math.max(1, Math.abs(target.x - origin.x));
  const height = origin.y - target.y;
  let power = 650;
  let discriminant = power ** 4 - GRAVITY * (GRAVITY * dx * dx + 2 * height * power * power);
  if (discriminant < 0) {
    power = Math.min(840, Math.sqrt(GRAVITY * (height + Math.hypot(dx, height))) + 25);
    discriminant = Math.max(0, power ** 4 - GRAVITY * (GRAVITY * dx * dx + 2 * height * power * power));
  }
  const angle = Math.atan((power * power + Math.sqrt(discriminant)) / (GRAVITY * dx)) * 180 / Math.PI;
  return { angle: Math.max(15, Math.min(80, angle)), power };
}
