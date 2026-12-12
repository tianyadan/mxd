import { Matrix, Transform } from '../types/CharacterTypes';
export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
export function multiply(left: Matrix, right: Matrix): Matrix {
  const [a, b, c, d, x, y] = left,
    [e, f, g, h, u, v] = right;
  return [
    a * e + c * f,
    b * e + d * f,
    a * g + c * h,
    b * g + d * h,
    a * u + c * v + x,
    b * u + d * v + y,
  ];
}
export function matrix(transform: Partial<Transform> = {}): Matrix {
  const angle = ((transform.rotation ?? 0) * Math.PI) / 180,
    cosine = Math.cos(angle),
    sine = Math.sin(angle);
  return [
    cosine * (transform.scaleX ?? 1),
    sine * (transform.scaleX ?? 1),
    -sine * (transform.scaleY ?? 1),
    cosine * (transform.scaleY ?? 1),
    transform.x ?? 0,
    transform.y ?? 0,
  ];
}
export function transformPoint(value: Matrix, x = 0, y = 0): { x: number; y: number } {
  return { x: value[0] * x + value[2] * y + value[4], y: value[1] * x + value[3] * y + value[5] };
}
/** 两个旋转节点夹缩放节点可精确表示仿射剪切，供没有直接矩阵接口的 Cocos Node 使用。 */
export function decomposeAffine(value: Matrix): {
  outerRotation: number;
  innerRotation: number;
  scaleX: number;
  scaleY: number;
} {
  const [a, b, c, d] = value;
  const angle = Math.atan2(2 * (a * c + b * d), a * a + b * b - c * c - d * d) / 2;
  const cosine = Math.cos(angle),
    sine = Math.sin(angle);
  const ux = a * cosine + c * sine,
    uy = b * cosine + d * sine;
  const scaleX = Math.hypot(ux, uy);
  const rotation = scaleX > 1e-10 ? Math.atan2(uy, ux) : 0;
  return {
    outerRotation: (rotation * 180) / Math.PI,
    innerRotation: (-angle * 180) / Math.PI,
    scaleX,
    scaleY: scaleX > 1e-10 ? (a * d - b * c) / scaleX : Math.hypot(c, d),
  };
}
