import {
  CharacterAppearance,
  CharacterConfig,
  LayerDefinition,
  OutfitDefinition,
  clone,
} from '../types/CharacterTypes';
import { GameContent, Loadout } from '../../types/GameTypes';
import { Skeleton } from '../skeleton/Skeleton';

function ensure(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`人物配置错误：${message}`);
}
const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
export function validateCharacterConfig(config: CharacterConfig): void {
  ensure(config?.version === 1, '不支持的版本');
  for (const key of [
    'bodies',
    'skeletons',
    'slots',
    'assets',
    'layers',
    'outfits',
    'sets',
    'expressions',
    'animations',
    'compatibility',
  ] as const) {
    ensure(Array.isArray(config[key]), `${key} 应为数组`);
    const ids = new Set<string>();
    for (const entry of config[key]) {
      ensure(
        entry && typeof entry.id === 'string' && entry.id.length > 0 && !ids.has(entry.id),
        `${key} ID 重复或无效`,
      );
      ids.add(entry.id);
    }
  }
  const slots = new Set(config.slots.map((slot) => slot.id)),
    assets = new Map(config.assets.map((asset) => [asset.id, asset]));
  const skeletons = new Map(
    config.skeletons.map((definition) => [definition.id, new Skeleton(definition)]),
  );
  const outfits = new Map(config.outfits.map((outfit) => [outfit.id, outfit]));
  ensure(config.bodies.length > 0 && config.assets.length > 0, '缺少素体或资源');
  for (const asset of config.assets) {
    ensure(
      ['legacy', 'image', 'atlas'].includes(asset.kind) &&
        finite(asset.width) &&
        asset.width > 0 &&
        finite(asset.height) &&
        asset.height > 0,
      `资源 ${asset.id} 尺寸无效`,
    );
    if (asset.kind !== 'legacy')
      ensure(
        typeof asset.path === 'string' &&
          /^character\/[a-zA-Z0-9_./-]+$/.test(asset.path) &&
          !asset.path.includes('..'),
        `资源 ${asset.id} 路径无效`,
      );
    if (asset.kind === 'atlas')
      ensure(
        asset.frame &&
          ['x', 'y', 'width', 'height'].every((key) =>
            finite(asset.frame![key as keyof typeof asset.frame]),
          ) &&
          asset.frame.width > 0 &&
          asset.frame.height > 0,
        `图集 ${asset.id} 缺少有效帧`,
      );
    const seen = new Set<string>([asset.id]);
    let fallback = asset.fallback;
    while (fallback) {
      ensure(assets.has(fallback) && !seen.has(fallback), `资源回退循环或缺失 ${fallback}`);
      seen.add(fallback);
      fallback = assets.get(fallback)!.fallback;
    }
  }
  for (const skeleton of config.skeletons)
    for (const bone of skeleton.bones) {
      for (const property of ['x', 'y', 'rotation', 'scaleX', 'scaleY'] as const)
        ensure(
          bone[property] === undefined || finite(bone[property]),
          `骨骼 ${bone.id} ${property} 无效`,
        );
    }
  const validateLayers = (layers: LayerDefinition[], bodyIds: string[]): void => {
    ensure(Array.isArray(layers), '图层应为数组');
    const ids = new Set<string>();
    for (const layer of layers) {
      ensure(layer.id && !ids.has(layer.id), `图层重复 ${layer.id}`);
      ids.add(layer.id);
      ensure(
        slots.has(layer.slot) && assets.has(layer.resource) && finite(layer.zIndex),
        `图层 ${layer.id} 槽位、资源或顺序无效`,
      );
      for (const bodyId of bodyIds) {
        const body = config.bodies.find((body) => body.id === bodyId);
        ensure(
          body && skeletons.get(body.skeletonId)?.definitions.has(layer.bone),
          `图层 ${layer.id} 骨骼不存在`,
        );
      }
      for (const key of [
        'offsetX',
        'offsetY',
        'rotation',
        'scaleX',
        'scaleY',
        'opacity',
        'anchorX',
        'anchorY',
      ] as const)
        ensure(layer[key] === undefined || finite(layer[key]), `图层 ${layer.id} ${key} 无效`);
      for (const variant of Object.values(layer.variants ?? {})) {
        const merged = { ...layer, ...variant };
        delete merged.variants;
        validateLayers([merged], bodyIds);
      }
    }
  };
  for (const body of config.bodies) {
    ensure(
      skeletons.has(body.skeletonId) &&
        finite(body.designWidth) &&
        body.designWidth > 0 &&
        finite(body.designHeight) &&
        body.designHeight > 0 &&
        finite(body.groundX) &&
        finite(body.groundY) &&
        finite(body.headRatio) &&
        body.headRatio > 0 &&
        body.headRatio < 1 &&
        finite(body.legacyScale) &&
        body.legacyScale > 0,
      `素体 ${body.id} 无效`,
    );
    ensure(
      Array.isArray(body.defaultAppearance) &&
        body.defaultAppearance.every(
          (id) => outfits.has(id) && outfits.get(id)!.compatibleBodies.includes(body.id),
        ),
      `素体 ${body.id} 默认装扮无效`,
    );
  }
  validateLayers(
    config.layers,
    config.bodies.map((body) => body.id),
  );
  for (const item of config.outfits) {
    ensure(
      Array.isArray(item.compatibleBodies) &&
        item.compatibleBodies.length > 0 &&
        item.compatibleBodies.every((id) => config.bodies.some((body) => body.id === id)),
      `装扮 ${item.id} 素体无效`,
    );
    ensure(
      item.occupySlots.length > 0 &&
        [...item.occupySlots, ...item.hideSlots].every((slot) => slots.has(slot)),
      `装扮 ${item.id} 槽位无效`,
    );
    validateLayers(item.layers, item.compatibleBodies);
    for (const id of item.animations ?? [])
      ensure(
        config.animations.some((clip) => clip.id === id),
        `装扮 ${item.id} 局部动画缺失`,
      );
    for (const [bodyId, layers] of Object.entries(item.bodyLayers ?? {})) {
      ensure(item.compatibleBodies.includes(bodyId), `装扮 ${item.id} 变体素体无效`);
      validateLayers(layers, [bodyId]);
    }
  }
  for (const rule of config.compatibility) {
    ensure(rule.when && Array.isArray(rule.when.equippedTags), `规则 ${rule.id} 条件无效`);
    for (const action of rule.actions)
      ensure(
        slots.has(action.slot) && ['hideSlot', 'useVariant'].includes(action.type),
        `规则 ${rule.id} 槽位未注册`,
      );
  }
  ensure(
    config.expressions.some((expression) => expression.id === 'neutral'),
    '缺少默认表情',
  );
  for (const expression of config.expressions) {
    ensure(
      finite(expression.eyeOpen) &&
        expression.eyeOpen >= 0 &&
        expression.eyeOpen <= 1 &&
        finite(expression.eyebrow) &&
        finite(expression.blush) &&
        ['neutral', 'smile', 'sad', 'open'].includes(expression.mouth),
      `表情 ${expression.id} 无效`,
    );
    validateLayers(
      expression.layers ?? [],
      config.bodies.map((body) => body.id),
    );
  }
  ensure(
    config.animations.some((clip) => clip.state === 'IDLE'),
    '缺少待机动画',
  );
  for (const clip of config.animations) {
    ensure(finite(clip.duration) && clip.duration > 0, `动画 ${clip.id} 时长无效`);
    for (const track of clip.tracks) {
      ensure(
        [...skeletons.values()].every((skeleton) => skeleton.definitions.has(track.bone)) &&
          ['x', 'y', 'rotation', 'scaleX', 'scaleY'].includes(track.property) &&
          track.keys.length > 0,
        `动画 ${clip.id} 轨道无效`,
      );
      let previous = -Infinity;
      for (const key of track.keys) {
        ensure(
          finite(key.time) &&
            finite(key.value) &&
            key.time >= 0 &&
            key.time <= clip.duration &&
            key.time > previous,
          `动画 ${clip.id} 关键帧无效`,
        );
        previous = key.time;
      }
    }
  }
  for (const set of config.sets) {
    ensure(
      set.items.length > 0 && [...set.items, ...(set.effects ?? [])].every((id) => outfits.has(id)),
      `套装 ${set.id} 装扮缺失`,
    );
    for (const id of Object.values(set.animations ?? {}))
      ensure(
        config.animations.some((clip) => clip.id === id),
        `套装 ${set.id} 动画不存在`,
      );
  }
}

/** 复用原项目现有素材与颜色配置；仅映射 ID 和槽位，不复制第二份装扮业务或伪造贴图路径。 */
export function mergeLegacyCatalogue(
  config: CharacterConfig,
  content: GameContent,
): CharacterConfig {
  const result = clone(config);
  const slots = {
    hair: ['HAIR_FRONT', 'HAIR_BACK', 'HAIR_SIDE', 'HAIR_TOP'],
    hat: ['HAT'],
    clothes: ['TOP', 'BOTTOM', 'SLEEVE_LEFT', 'SLEEVE_RIGHT', 'SHOE_LEFT', 'SHOE_RIGHT'],
  };
  for (const original of content.outfits) {
    if (result.outfits.some((item) => item.id === original.id)) continue;
    result.outfits.push({
      id: original.id,
      name: original.name,
      category: original.slot,
      compatibleBodies: result.bodies.map((body) => body.id),
      occupySlots: slots[original.slot],
      hideSlots: [],
      tags: original.slot === 'hat' && original.style !== 'none' ? ['full_hat'] : [],
      layers: [],
      legacy: { slot: original.slot, id: original.id },
    });
  }
  return result;
}
export function normalizeAppearance(
  config: CharacterConfig,
  raw?: Partial<CharacterAppearance>,
): CharacterAppearance {
  const body = config.bodies.find((body) => body.id === raw?.bodyId) ?? config.bodies[0]!;
  const equipped = Array.isArray(raw?.equipped)
    ? raw!.equipped.filter(
        (id): id is string =>
          typeof id === 'string' && config.outfits.some((item) => item.id === id),
      )
    : [...body.defaultAppearance];
  const overrides: CharacterAppearance['overrides'] = {};
  for (const [id, value] of Object.entries(raw?.overrides ?? {})) {
    if (!value || typeof value !== 'object') continue;
    const clean: typeof value = {};
    for (const key of ['x', 'y', 'rotation', 'scaleX', 'scaleY', 'opacity'] as const)
      if (finite(value[key])) clean[key] = value[key];
    if (typeof value.hidden === 'boolean') clean.hidden = value.hidden;
    if (typeof value.visible === 'boolean') clean.visible = value.visible;
    overrides[id] = clean;
  }
  return {
    version: 1,
    bodyId: body.id,
    equipped: [...new Set(equipped)],
    overrides,
    activeSetId: config.sets.some((set) => set.id === raw?.activeSetId)
      ? raw!.activeSetId
      : undefined,
    setRestore:
      raw?.setRestore && config.sets.some((set) => set.id === raw.setRestore?.setId)
        ? {
            setId: raw.setRestore.setId,
            added: raw.setRestore.added.filter(
              (id) => typeof id === 'string' && equipped.includes(id),
            ),
          }
        : undefined,
  };
}
export function fromLegacyLoadout(
  config: CharacterConfig,
  loadout: Loadout,
  previous?: CharacterAppearance,
): CharacterAppearance {
  const appearance = normalizeAppearance(config, previous);
  appearance.equipped = appearance.equipped.filter(
    (id) => !config.outfits.find((item) => item.id === id)?.legacy,
  );
  appearance.equipped.push(loadout.hair, loadout.hat, loadout.clothes);
  return normalizeAppearance(config, appearance);
}
export type JsonReader = (path: string) => Promise<unknown>;
export async function loadCharacterConfig(
  read: JsonReader,
  content: GameContent,
): Promise<CharacterConfig> {
  const manifest = (await read('character/config/manifest.json')) as {
    version: number;
    files: Record<string, string>;
    assets: CharacterConfig['assets'];
  };
  ensure(manifest.version === 1 && manifest.files, '资源清单无效');
  const loaded = await Promise.all(
    Object.entries(manifest.files).map(async ([key, path]) => {
      ensure(/^character\/config\/[a-z-]+\.json$/.test(path), '配置路径无效');
      return [key, await read(path)] as const;
    }),
  );
  const groups = Object.fromEntries(loaded);
  const config = {
    version: 1,
    assets: manifest.assets,
    ...groups,
    outfits: [
      ...(groups.outfits as OutfitDefinition[]),
      ...(groups.hairstyles as OutfitDefinition[]),
      ...(groups.eyes as OutfitDefinition[]),
      ...(groups.accessories as OutfitDefinition[]),
    ],
  } as CharacterConfig;
  const merged = mergeLegacyCatalogue(config, content);
  validateCharacterConfig(merged);
  return merged;
}
