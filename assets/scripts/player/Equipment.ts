import { Appearance, GameContent, Loadout, OutfitSlot } from '../types/GameTypes';

/** 存档只保存配置 ID；配置下架或旧存档缺少字段时逐槽回退，不丢失通关记录。 */
export function resolveLoadout(content: GameContent, saved?: Partial<Loadout>): Loadout {
  const result = { ...content.defaultLoadout };
  for (const slot of ['hair', 'hat', 'clothes'] as const) {
    if (content.outfits.some(item => item.id === saved?.[slot] && item.slot === slot)) result[slot] = saved![slot]!;
  }
  if (content.weapons.some(item => item.id === saved?.weapon)) result.weapon = saved!.weapon!;
  return result;
}
export function appearanceFor(content: GameContent, saved?: Partial<Loadout>): Appearance {
  const loadout = resolveLoadout(content, saved);
  const outfit = (slot: OutfitSlot) => content.outfits.find(item => item.id === loadout[slot] && item.slot === slot)!;
  // 配置已经通过 parseContent 校验。创建快照，战斗中不会被衣橱预览污染。
  return { hair: { ...outfit('hair') }, hat: { ...outfit('hat') }, clothes: { ...outfit('clothes') },
    weapon: { ...content.weapons.find(item => item.id === loadout.weapon)! } };
}
