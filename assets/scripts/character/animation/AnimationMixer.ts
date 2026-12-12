import { Transform } from '../types/CharacterTypes';
/** 局部服装运动叠加在主动作之上，平移/旋转累加，缩放相乘。所有轨道仍由角色同一个 update 驱动。 */
export function mixPoses(
  poses: Record<string, Partial<Transform>>[],
): Record<string, Partial<Transform>> {
  const result: Record<string, Partial<Transform>> = {};
  for (const pose of poses)
    for (const [bone, value] of Object.entries(pose)) {
      const output = (result[bone] ??= {});
      for (const key of ['x', 'y', 'rotation'] as const)
        if (value[key] !== undefined) output[key] = (output[key] ?? 0) + value[key]!;
      for (const key of ['scaleX', 'scaleY'] as const)
        if (value[key] !== undefined) output[key] = (output[key] ?? 1) * value[key]!;
      if (value.visible === false) output.visible = false;
    }
  return result;
}
