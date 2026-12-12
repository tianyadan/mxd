import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SaveRepository } from '../assets/scripts/save/SaveRepository';
import { grantReward } from '../assets/scripts/reward/RewardSystem';
import { isUnlocked } from '../assets/scripts/dungeon/DungeonSystem';
import { parseContent } from '../assets/scripts/config/Content';
import { fixture, MemoryStorage } from './helpers';

test('首通奖励幂等，重启后保留解锁、评分与最佳回合', () => {
  const content = fixture(), storage = new MemoryStorage();
  const save = new SaveRepository(storage), dungeon = content.dungeons[0]!;
  assert(!isUnlocked(content.dungeons[1]!, save.progress));
  const first = grantReward(save, dungeon, 4, 0.4);
  assert.equal(first.received.pollen, 60);
  const reloaded = new SaveRepository(storage);
  assert(isUnlocked(content.dungeons[1]!, reloaded.progress));
  const repeat = grantReward(reloaded, dungeon, 3, 0.9);
  assert.equal(repeat.received.pollen, 0); assert.equal(reloaded.progress.pollen, 60);
  assert.deepEqual(reloaded.progress.cleared[dungeon.id], { stars: 3, bestRounds: 3 });
});
test('损坏存档、未知版本、存储权限失败均有明确降级提示', () => {
  const storage = new MemoryStorage();
  storage.data.set('mosslight.progress.v1', '{bad json');
  const corrupted = new SaveRepository(storage);
  assert(corrupted.warning); assert.equal(corrupted.progress.pollen, 0);
  assert.equal(storage.data.get('mosslight.progress.v1'), '{bad json');
  const blocked = new SaveRepository({ getItem() { throw new Error('blocked'); }, setItem() { throw new Error('quota'); } });
  assert(blocked.warning);
  grantReward(blocked, fixture().dungeons[0]!, 3, 1);
  assert.equal(blocked.progress.pollen, 60); assert(blocked.warning.includes('当前会话'));
  storage.data.set('mosslight.progress.v1', JSON.stringify({ version: 9, pollen: 100, cleared: {} }));
  assert(new SaveRepository(storage).warning);
});
test('配置错误在启动前暴露：循环前置、未知怪物、未知地图及重复 ID', () => {
  const original = fixture();
  const circular = structuredClone(original);
  circular.dungeons[0]!.prerequisites = [circular.dungeons[2]!.id];
  assert.throws(() => parseContent(circular, circular.maps), /循环/);
  const missing = structuredClone(original); missing.dungeons[0]!.monsters[0]!.type = 'missing';
  assert.throws(() => parseContent(missing, missing.maps), /怪物/);
  const badMap = structuredClone(original); badMap.dungeons[0]!.mapResource = 'missing';
  assert.throws(() => parseContent(badMap, badMap.maps), /地图/);
  const duplicate = structuredClone(original); duplicate.skills.push(duplicate.skills[0]!);
  assert.throws(() => parseContent(duplicate, duplicate.maps), /重复/);
});
