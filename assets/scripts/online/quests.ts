import type { Difficulty } from './arena';

export const questGroups = {
  main:'主线任务',side:'支线任务',daily:'日常任务',limited:'限时任务',event:'活动任务',
} as const;
export type QuestGroup = keyof typeof questGroups;
export interface Quest {
  id:string; group:QuestGroup; title:string; description:string;
  dungeon:string; difficulty:Difficulty|''; target:number; prerequisite:string;
  start:number; end:number; enabled:boolean; xp:number; gold:number;
  items:{key:string;count:number;bound:boolean}[];
}
export interface QuestViewData extends Quest {
  progress:number; status:'locked'|'active'|'done'|'upcoming'|'expired';
}
export interface QuestBoard {
  quests:QuestViewData[];
  dungeons:{id:string;name:string}[];
  now:number;
}
