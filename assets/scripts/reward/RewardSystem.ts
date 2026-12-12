import { DungeonConfig, Reward } from '../types/GameTypes';
import { SaveRepository } from '../save/SaveRepository';

export interface BattleReward { firstClear: boolean; stars: number; received: Reward }
export function grantReward(save: SaveRepository, dungeon: DungeonConfig, rounds: number, healthRatio: number): BattleReward {
  const previous = save.progress.cleared[dungeon.id];
  const stars = Math.min(dungeon.reward.stars, healthRatio >= 0.65 ? 3 : healthRatio >= 0.3 ? 2 : 1);
  // 首通奖励由存档中的通关记录保证幂等；重玩可刷新评分，但不能反复刷首次奖励。
  const received = { pollen: previous ? 0 : dungeon.reward.pollen, stars };
  save.persist({ ...save.progress, pollen: save.progress.pollen + received.pollen,
    cleared: { ...save.progress.cleared, [dungeon.id]: {
      stars: Math.max(previous?.stars ?? 0, stars), bestRounds: Math.min(previous?.bestRounds ?? Infinity, rounds)
    } } });
  return { firstClear: !previous, stars, received };
}
