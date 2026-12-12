import {
  CharacterAppearance,
  CharacterContext,
  CharacterRenderData,
  ExpressionDefinition,
  RenderLayer,
  Transform,
} from '../types/CharacterTypes';
import { Skeleton } from '../skeleton/Skeleton';
import { matrix, multiply } from '../skeleton/Matrix';
import { OutfitResolution } from '../wardrobe/OutfitResolver';
import { appearanceFor } from '../../player/Equipment';

export function buildRenderData(
  context: CharacterContext,
  appearance: CharacterAppearance,
  skeleton: Skeleton,
  resolved: OutfitResolution,
  pose: Record<string, Partial<Transform>>,
  expression: ExpressionDefinition,
  animation: CharacterRenderData['animation'],
  facing: CharacterRenderData['facing'],
): CharacterRenderData {
  const body = context.config.bodies.find((body) => body.id === appearance.bodyId)!;
  const world = skeleton.resolve(pose);
  const origin = multiply(
    matrix({ scaleX: facing === 'left' ? -1 : 1 }),
    matrix({ x: -body.groundX, y: -body.groundY }),
  );
  const source = [
    ...resolved.layers,
    ...(expression.layers ?? []).map((layer) => ({
      ...layer,
      itemId: '$expression',
      visible: true,
      reason: undefined,
    })),
  ];
  const layers: RenderLayer[] = source
    .map((layer) => {
      const custom = appearance.overrides[layer.id] ?? {};
      const bone = world.get(layer.bone)!;
      return {
        id: layer.id,
        itemId: layer.itemId,
        slot: layer.slot,
        bone: layer.bone,
        resource: layer.resource,
        matrix: multiply(
          multiply(origin, bone.matrix),
          matrix({
            x: (layer.offsetX ?? 0) + (custom.x ?? 0),
            y: (layer.offsetY ?? 0) + (custom.y ?? 0),
            rotation: (layer.rotation ?? 0) + (custom.rotation ?? 0),
            scaleX: (layer.scaleX ?? 1) * (custom.scaleX ?? 1),
            scaleY: (layer.scaleY ?? 1) * (custom.scaleY ?? 1),
          }),
        ),
        opacity: Math.max(0, Math.min(1, (layer.opacity ?? 1) * (custom.opacity ?? 1))),
        zIndex: layer.zIndex,
        visible: layer.visible && bone.visible && !custom.hidden && custom.visible !== false,
        reason: layer.reason,
        anchorX: layer.anchorX ?? 0.5,
        anchorY: layer.anchorY ?? 0.5,
      };
    })
    .sort((left, right) => left.zIndex - right.zIndex || left.id.localeCompare(right.id));
  let legacyAppearance: CharacterRenderData['legacyAppearance'];
  if (context.legacyContent) {
    const loadout = {
      ...context.legacyContent.defaultLoadout,
      hat:
        context.legacyContent.outfits.find((item) => item.slot === 'hat' && item.style === 'none')
          ?.id ?? context.legacyContent.defaultLoadout.hat,
    };
    for (const id of resolved.visibleItems) {
      const item = context.config.outfits.find((item) => item.id === id)!;
      if (item.legacy) loadout[item.legacy.slot] = item.legacy.id;
    }
    legacyAppearance = appearanceFor(context.legacyContent, loadout);
  }
  return {
    body,
    layers,
    bones: skeleton.ordered.map((bone) => ({
      id: bone.id,
      parentId: bone.parentId,
      matrix: multiply(origin, world.get(bone.id)!.matrix),
      visible: world.get(bone.id)!.visible,
    })),
    attachments: skeleton.definition.attachments.map((attachment) => ({
      id: attachment.id,
      bone: attachment.bone,
      matrix: multiply(
        multiply(origin, world.get(attachment.bone)!.matrix),
        matrix({ x: attachment.x, y: attachment.y }),
      ),
    })),
    expression,
    animation,
    facing,
    legacyAppearance,
  };
}
