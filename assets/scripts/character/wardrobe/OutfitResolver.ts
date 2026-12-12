import {
  CharacterAppearance,
  CharacterConfig,
  ResolvedLayer,
  clone,
} from '../types/CharacterTypes';

export interface OutfitResolution {
  layers: ResolvedLayer[];
  visibleItems: string[];
  hiddenItems: Record<string, string>;
  completeSets: string[];
}
export function resolveOutfit(
  config: CharacterConfig,
  appearance: CharacterAppearance,
): OutfitResolution {
  const body = config.bodies.find((body) => body.id === appearance.bodyId)!;
  const definitions = new Map(config.outfits.map((item) => [item.id, item]));
  const compatible = appearance.equipped
    .map((id) => definitions.get(id)!)
    .filter((item) => item && item.compatibleBodies.includes(body.id));
  const ordered = compatible
    .map((item, order) => ({ item, order }))
    .sort(
      (left, right) =>
        (left.item.priority ?? 0) - (right.item.priority ?? 0) || left.order - right.order,
    );
  const winners = new Map<string, string>();
  for (const { item } of ordered) for (const slot of item.occupySlots) winners.set(slot, item.id);
  const effective = ordered.filter(({ item }) =>
    item.occupySlots.some((slot) => winners.get(slot) === item.id),
  );
  const tags = new Set(effective.flatMap(({ item }) => item.tags));
  const hiddenSlots = new Map<string, string>();
  const variants = new Map<string, string>();
  for (const { item } of effective)
    for (const slot of item.hideSlots) hiddenSlots.set(slot, item.id);
  for (const rule of config.compatibility) {
    if (!rule.when.equippedTags.every((tag) => tags.has(tag))) continue;
    for (const action of rule.actions) {
      if (action.type === 'hideSlot') hiddenSlots.set(action.slot, rule.id);
      else variants.set(action.slot, action.variant);
    }
  }
  const layers: ResolvedLayer[] = config.layers.map((layer) => ({
    ...clone(layer),
    itemId: '$body',
    visible: !hiddenSlots.has(layer.slot) && !winners.has(layer.slot),
    reason: hiddenSlots.get(layer.slot) ?? winners.get(layer.slot),
  }));
  const hiddenItems: Record<string, string> = {};
  const visibleItems: string[] = [];
  for (const id of appearance.equipped) {
    const item = definitions.get(id);
    if (!item) {
      hiddenItems[id] = '未注册';
      continue;
    }
    const validBody = item.compatibleBodies.includes(body.id);
    const ownsSlot = item.occupySlots.some(
      (slot) =>
        winners.get(slot) === id && (!hiddenSlots.has(slot) || hiddenSlots.get(slot) === id),
    );
    if (!validBody || !ownsSlot) hiddenItems[id] = validBody ? '槽位被覆盖或遮挡' : '素体不兼容';
    else visibleItems.push(id);
    for (const original of item.bodyLayers?.[body.id] ?? item.layers) {
      const variant = variants.get(original.slot);
      const layer = { ...clone(original), ...(variant ? original.variants?.[variant] : {}) };
      const hidden = hiddenSlots.get(layer.slot);
      const own = winners.get(layer.slot);
      const visible = validBody && (!own || own === id) && (!hidden || hidden === id);
      layers.push({
        ...layer,
        id: `${id}/${original.id}`,
        itemId: id,
        visible,
        reason: !visible
          ? (hiddenItems[id] ?? `被 ${hidden ?? own} 遮挡`)
          : variant && !original.variants?.[variant]
            ? `缺少 ${variant}，使用基础变体`
            : undefined,
      });
    }
  }
  const completeSets = config.sets
    .filter((set) => set.items.every((id) => visibleItems.includes(id)))
    .map((set) => set.id);
  for (const set of config.sets.filter((set) => completeSets.includes(set.id))) {
    for (const id of set.effects ?? []) {
      const effect = definitions.get(id)!;
      for (const layer of effect.bodyLayers?.[body.id] ?? effect.layers)
        layers.push({
          ...clone(layer),
          id: `${set.id}/${layer.id}`,
          itemId: effect.id,
          visible: !hiddenSlots.has(layer.slot),
        });
    }
  }
  return { layers, visibleItems, hiddenItems, completeSets };
}

export class WardrobeManager {
  constructor(private readonly config: CharacterConfig) {}
  equip(appearance: CharacterAppearance, id: string): CharacterAppearance {
    const item = this.config.outfits.find((item) => item.id === id);
    if (!item) throw new Error(`装扮未注册：${id}`);
    if (!item.compatibleBodies.includes(appearance.bodyId))
      throw new Error(`装扮不兼容素体：${id}`);
    const next = clone(appearance);
    // 遮挡不删存档；重新穿戴提升顺序，脱掉覆盖件后底层自然恢复。
    next.equipped = [...next.equipped.filter((item) => item !== id), id];
    return next;
  }
  unequip(appearance: CharacterAppearance, slotOrItem: string): CharacterAppearance {
    const next = clone(appearance),
      slot = this.config.slots.some((slot) => slot.id === slotOrItem);
    next.equipped = next.equipped.filter((id) =>
      slot
        ? !this.config.outfits.find((item) => item.id === id)?.occupySlots.includes(slotOrItem)
        : id !== slotOrItem,
    );
    return next;
  }
  equipSet(appearance: CharacterAppearance, id: string): CharacterAppearance {
    const set = this.config.sets.find((set) => set.id === id);
    if (!set) throw new Error(`套装未注册：${id}`);
    let next = appearance.activeSetId ? this.unequipSet(appearance) : clone(appearance);
    const previous = [...next.equipped];
    for (const item of set.items) next = this.equip(next, item);
    next.activeSetId = id;
    next.setRestore = { setId: id, added: set.items.filter((item) => !previous.includes(item)) };
    return next;
  }
  unequipSet(appearance: CharacterAppearance): CharacterAppearance {
    const next = clone(appearance);
    const added = new Set(next.setRestore?.added ?? []);
    next.equipped = next.equipped.filter((id) => !added.has(id));
    delete next.activeSetId;
    delete next.setRestore;
    return next;
  }
  setStatus(
    appearance: CharacterAppearance,
    id: string,
  ): { equipped: string[]; missing: string[]; complete: boolean } {
    const set = this.config.sets.find((set) => set.id === id);
    if (!set) throw new Error(`套装未注册：${id}`);
    const visible = new Set(resolveOutfit(this.config, appearance).visibleItems);
    return {
      equipped: set.items.filter((id) => visible.has(id)),
      missing: set.items.filter((id) => !visible.has(id)),
      complete: set.items.every((id) => visible.has(id)),
    };
  }
}
