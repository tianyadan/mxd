import { readFile } from 'node:fs/promises';
import { fixture } from './helpers';
import {
  CharacterConfig,
  CharacterFactory,
  CharacterResourceManager,
  OutfitDefinition,
  ResourceLoader,
  loadCharacterConfig,
} from '../assets/scripts/character';
export async function characterFixture(): Promise<{
  config: CharacterConfig;
  factory: CharacterFactory;
  loads: string[];
  releases: string[];
}> {
  const content = fixture();
  const config = await loadCharacterConfig(
    async (path) =>
      JSON.parse(await readFile(new URL(`../assets/resources/${path}`, import.meta.url), 'utf8')),
    content,
  );
  const loads: string[] = [],
    releases: string[] = [];
  const loader: ResourceLoader = {
    async load(asset) {
      loads.push(asset.id);
      return { asset };
    },
    release(_value, asset) {
      releases.push(asset.id);
    },
  };
  const factory = new CharacterFactory(
    { config, legacyContent: content },
    new CharacterResourceManager(config.assets, loader),
  );
  return { config, factory, loads, releases };
}
/** 合成元数据只用于逻辑测试，复用已注册兼容资源，不生成不存在的运行时贴图。 */
export function part(
  id: string,
  slots: string[],
  extra: Partial<OutfitDefinition> = {},
): OutfitDefinition {
  return {
    id,
    name: id,
    category: 'test',
    compatibleBodies: ['male_default', 'female_default'],
    occupySlots: slots,
    hideSlots: [],
    tags: [],
    layers: slots.map((slot, index) => ({
      id: `layer-${index}`,
      slot,
      resource: 'legacy:composite',
      bone: 'root',
      zIndex: 100 + index,
    })),
    ...extra,
  };
}
