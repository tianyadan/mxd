import type { SocialData } from './social';

export const hallRanks = {
  power:'战斗力',level:'等级',win:'竞技胜率',vip:'VIP 等级',farm:'农场等级',
} as const;
export type HallMetric = keyof typeof hallRanks;
export const hallLimit=100, hallSize=10;
export type HallHero=NonNullable<SocialData['inspected']>;
export interface HallRow extends HallHero {
  rank:number;
  value:number;
  games:number;
  wins:number;
}
export interface HallPage {
  metric:HallMetric;
  page:number;
  total:number;
  mine:number|null;
  rows:HallRow[];
}
