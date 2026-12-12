import { DungeonConfig, Progress } from '../types/GameTypes';
export function isUnlocked(dungeon: DungeonConfig, progress: Progress): boolean {
  return dungeon.prerequisites.every(id => progress.cleared[id] !== undefined);
}
export function nextDungeon(dungeons: DungeonConfig[], current: string, progress: Progress): DungeonConfig | undefined {
  return dungeons.find(dungeon => dungeon.id !== current && isUnlocked(dungeon, progress) && !progress.cleared[dungeon.id]);
}
