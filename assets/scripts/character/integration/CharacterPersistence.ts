import { CharacterAppearance } from '../types/CharacterTypes';
import { GameContent, Loadout } from '../../types/GameTypes';
export function readCharacterAppearance(raw: unknown): CharacterAppearance | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const value = raw as Partial<CharacterAppearance>;
  if (value.version !== 1 || typeof value.bodyId !== 'string' || !Array.isArray(value.equipped))
    return undefined;
  const overrides: CharacterAppearance['overrides'] = {};
  if (value.overrides && typeof value.overrides === 'object')
    for (const [id, override] of Object.entries(value.overrides)) {
      if (!override || typeof override !== 'object') continue;
      const clean: CharacterAppearance['overrides'][string] = {};
      for (const key of ['x', 'y', 'rotation', 'scaleX', 'scaleY', 'opacity'] as const)
        if (typeof override[key] === 'number' && Number.isFinite(override[key]))
          clean[key] = override[key];
      for (const key of ['hidden', 'visible'] as const)
        if (typeof override[key] === 'boolean') clean[key] = override[key];
      overrides[id] = clean;
    }
  return {
    version: 1,
    bodyId: value.bodyId,
    equipped: [...new Set(value.equipped.filter((id): id is string => typeof id === 'string'))],
    overrides,
    activeSetId: typeof value.activeSetId === 'string' ? value.activeSetId : undefined,
    setRestore:
      value.setRestore &&
      typeof value.setRestore.setId === 'string' &&
      Array.isArray(value.setRestore.added)
        ? {
            setId: value.setRestore.setId,
            added: value.setRestore.added.filter((id): id is string => typeof id === 'string'),
          }
        : undefined,
  };
}
export function mergeLegacyProfile(
  content: GameContent,
  loadout: Loadout,
  previous?: CharacterAppearance,
): CharacterAppearance {
  const value = readCharacterAppearance(previous) ?? {
    version: 1 as const,
    bodyId: 'male_default',
    equipped: [],
    overrides: {},
  };
  const oldIds = new Set(content.outfits.map((item) => item.id));
  return {
    ...value,
    equipped: [
      ...value.equipped.filter((id) => !oldIds.has(id)),
      loadout.hair,
      loadout.hat,
      loadout.clothes,
    ],
  };
}
