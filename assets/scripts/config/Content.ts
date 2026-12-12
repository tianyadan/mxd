import { GameContent, MapConfig } from '../types/GameTypes';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`配置错误：${message}`);
}
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const integer = (value: unknown, minimum = 0): value is number => finite(value) && Number.isInteger(value) && value >= minimum;
const color = (value: unknown): boolean => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
function uniqueIds(items: { id: string }[], label: string): void {
  assert(Array.isArray(items), `${label}必须是数组`);
  const ids = new Set<string>();
  for (const item of items) {
    assert(item && typeof item.id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.id) && !ids.has(item.id), `${label} ID 缺失或重复`);
    ids.add(item.id);
  }
}

/** 在运行入口统一检查引用和循环依赖，配置问题不能等到战斗中才出现。 */
export function parseContent(raw: unknown, maps: Record<string, MapConfig>): GameContent {
  assert(raw && typeof raw === 'object', '根对象缺失');
  const content = { ...raw, maps } as GameContent;
  uniqueIds(content.dungeons, '副本');
  uniqueIds(content.monsters, '怪物');
  uniqueIds(content.skills, '技能');
  uniqueIds(content.outfits, '装扮');
  uniqueIds(content.weapons, '武器');
  assert(content.defaultLoadout, '缺少默认装备');
  for (const outfit of content.outfits) {
    const supported = outfit.slot === 'hair' ? ['short', 'twin', 'wave'] : outfit.slot === 'hat' ? ['none', 'beret', 'witch', 'goggles'] : outfit.slot === 'clothes' ? ['ranger', 'mage', 'captain'] : [];
    assert(supported.includes(outfit.style) && color(outfit.color) && color(outfit.light) && color(outfit.trim), `装扮 ${outfit.id} 样式或颜色无效`);
  }
  for (const slot of ['hair', 'hat', 'clothes'] as const) assert(content.outfits.some(item => item.id === content.defaultLoadout[slot] && item.slot === slot), `默认装扮 ${slot} 无效`);
  for (const weapon of content.weapons) assert(integer(weapon.damage, 1) && finite(weapon.blastBonus) && weapon.blastBonus >= 0 && finite(weapon.projectileRadius) && weapon.projectileRadius >= 4 && weapon.projectileRadius <= 16 && color(weapon.color) && ['leaf', 'fire', 'crystal'].includes(weapon.effect), `武器 ${weapon.id} 无效`);
  assert(content.weapons.some(item => item.id === content.defaultLoadout.weapon), '默认武器无效');
  assert(content.dungeons.length > 0, '至少需要一个副本');
  assert(content.player && integer(content.player.hp, 1) && integer(content.player.mana, 1) && color(content.player.color), '玩家属性无效');
  assert(Array.isArray(content.player.skills) && content.player.skills.length > 0, '玩家技能为空');
  const skillIds = new Set(content.skills.map(skill => skill.id));
  for (const id of content.player.skills) assert(skillIds.has(id), `玩家引用未知技能 ${id}`);
  for (const skill of content.skills) {
    assert(['projectile', 'heal', 'shield'].includes(skill.type), `技能 ${skill.id} 类型无效`);
    assert(integer(skill.damage) && integer(skill.cost) && integer(skill.cooldown) && finite(skill.blastRadius) && skill.blastRadius >= 0 && color(skill.color), `技能 ${skill.id} 数值无效`);
    if (skill.status) assert(['burn', 'shield'].includes(skill.status.kind) && integer(skill.status.turns, 1) && finite(skill.status.value) && skill.status.value > 0 && (skill.status.kind !== 'shield' || skill.status.value <= 1), `技能 ${skill.id} 状态无效`);
  }
  const basic = content.skills.find(skill => skill.id === content.player.skills[0]);
  assert(basic?.type === 'projectile' && basic.damage > 0 && basic.cost === 0 && basic.cooldown === 0, '首个玩家技能必须是有伤害、无消耗、无冷却的基础投射技能');
  for (const monster of content.monsters) assert(integer(monster.hp, 1) && integer(monster.damage, 1) && finite(monster.radius) && monster.radius > 0 && finite(monster.aimError) && monster.aimError >= 0 && color(monster.color), `怪物 ${monster.id} 数值无效`);
  for (const [resource, map] of Object.entries(maps)) {
    assert(map && finite(map.groundY) && map.groundY >= 400 && map.groundY <= 570 && Array.isArray(map.obstacles) && [map.sky, map.far, map.near, map.ground, map.accent].every(color), `地图 ${resource} 无效`);
    for (const rect of map.obstacles) assert(finite(rect.x) && finite(rect.y) && finite(rect.width) && finite(rect.height) && rect.width > 0 && rect.height > 0, `地图 ${resource} 障碍物无效`);
  }
  const dungeonIds = new Set(content.dungeons.map(dungeon => dungeon.id));
  for (const dungeon of content.dungeons) {
    assert(dungeon.wind === undefined || (finite(dungeon.wind) && dungeon.wind >= 0 && dungeon.wind <= 30), `副本 ${dungeon.id} 风力无效`);
    assert(/^maps\/[a-z0-9-]+$/.test(dungeon.mapResource) && maps[dungeon.mapResource], `找不到地图 ${dungeon.mapResource}`);
    assert(Array.isArray(dungeon.monsters) && dungeon.monsters.length > 0, `副本 ${dungeon.id} 怪物为空`);
    assert(dungeon.victory && ['defeatAll', 'defeatBoss'].includes(dungeon.victory.type) && integer(dungeon.victory.maxRounds, 1), `副本 ${dungeon.id} 通关条件无效`);
    assert(dungeon.reward && integer(dungeon.reward.pollen) && integer(dungeon.reward.stars, 1) && dungeon.reward.stars <= 3, `副本 ${dungeon.id} 奖励无效`);
    assert(Array.isArray(dungeon.prerequisites), `副本 ${dungeon.id} 前置条件必须是数组`);
    assert(dungeon.playerPosition && finite(dungeon.playerPosition.x) && finite(dungeon.playerPosition.y) && dungeon.playerPosition.x >= 60 && dungeon.playerPosition.x <= 420 && dungeon.playerPosition.y >= 200 && dungeon.playerPosition.y <= maps[dungeon.mapResource]!.groundY - 28, `副本 ${dungeon.id} 玩家坐标无效`);
    for (const id of dungeon.prerequisites) assert(dungeonIds.has(id), `找不到前置关卡 ${id}`);
    for (const spawn of dungeon.monsters) {
      assert(content.monsters.some(monster => monster.id === spawn.type), `找不到怪物 ${spawn.type}`);
      const monster = content.monsters.find(item => item.id === spawn.type)!;
      assert(spawn.position && finite(spawn.position.x) && finite(spawn.position.y) && spawn.position.x > dungeon.playerPosition.x + 80 && spawn.position.x <= 1180 && spawn.position.y >= 200 && spawn.position.y <= maps[dungeon.mapResource]!.groundY - monster.radius, '怪物坐标无效：怪物应位于玩家右侧且在地图内');
    }
    if (dungeon.victory.type === 'defeatBoss') {
      assert(dungeon.monsters.some(spawn => content.monsters.find(monster => monster.id === spawn.type)?.boss), `副本 ${dungeon.id} 缺少 BOSS`);
    }
  }
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (id: string): void => {
    assert(!visiting.has(id), `副本前置条件形成循环 ${id}`);
    if (visited.has(id)) return;
    visiting.add(id);
    for (const parent of content.dungeons.find(dungeon => dungeon.id === id)!.prerequisites) visit(parent);
    visiting.delete(id);
    visited.add(id);
  };
  for (const id of dungeonIds) visit(id);
  return content;
}
