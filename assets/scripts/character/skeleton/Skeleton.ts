import { BoneDefinition, Matrix, SkeletonDefinition, Transform } from '../types/CharacterTypes';
import { IDENTITY, matrix, multiply } from './Matrix';

export class Skeleton {
  readonly ordered: BoneDefinition[] = [];
  readonly definitions = new Map<string, BoneDefinition>();
  constructor(readonly definition: SkeletonDefinition) {
    for (const bone of definition.bones) {
      if (!bone.id || this.definitions.has(bone.id)) throw new Error(`骨骼 ID 重复：${bone.id}`);
      this.definitions.set(bone.id, bone);
    }
    const visited = new Set<string>(),
      visiting = new Set<string>();
    const visit = (id: string): void => {
      if (visiting.has(id)) throw new Error(`骨骼循环引用：${id}`);
      if (visited.has(id)) return;
      const bone = this.definitions.get(id);
      if (!bone) throw new Error(`不存在的父骨骼：${id}`);
      visiting.add(id);
      if (bone.parentId) visit(bone.parentId);
      visiting.delete(id);
      visited.add(id);
      this.ordered.push(bone);
    };
    for (const bone of definition.bones) visit(bone.id);
    for (const attachment of definition.attachments)
      if (!this.definitions.has(attachment.bone))
        throw new Error(`挂点骨骼不存在：${attachment.id}`);
  }
  resolve(
    pose: Readonly<Record<string, Partial<Transform>>> = {},
  ): Map<string, { matrix: Matrix; visible: boolean }> {
    const world = new Map<string, { matrix: Matrix; visible: boolean }>();
    for (const bone of this.ordered) {
      const parent = bone.parentId
        ? world.get(bone.parentId)!
        : { matrix: IDENTITY, visible: true };
      const animated = pose[bone.id] ?? {};
      // 关键帧是相对绑定姿势的增量；缩放用倍率，其他数值使用加法。
      const local = {
        x: (bone.x ?? 0) + (animated.x ?? 0),
        y: (bone.y ?? 0) + (animated.y ?? 0),
        rotation: (bone.rotation ?? 0) + (animated.rotation ?? 0),
        scaleX: (bone.scaleX ?? 1) * (animated.scaleX ?? 1),
        scaleY: (bone.scaleY ?? 1) * (animated.scaleY ?? 1),
      };
      world.set(bone.id, {
        matrix: multiply(parent.matrix, matrix(local)),
        visible: parent.visible && bone.visible !== false && animated.visible !== false,
      });
    }
    return world;
  }
}
