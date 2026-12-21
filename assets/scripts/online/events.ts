import type { LineItem } from './market';

export const eventLinks = {
  detail:'活动详情',shop:'前往商城',pvp:'前往竞技场',adventure:'前往冒险大厅',
  farm:'前往宠物农场',vip:'查看 VIP',quests:'查看任务',redeem:'兑换礼包',
} as const;
export interface Activity {
  id:string;
  title:string;
  rules:string;
  poster:string;
  enabled:boolean;
  start:number;
  end:number;
  link:keyof typeof eventLinks;
  minLevel:number;
  wins:number;
  dungeon:string;
  cost:LineItem|null;
  rewards:(LineItem & {bound:boolean})[];
}
export interface EventBoard {
  revision:number;
  muted:boolean;
  slots:(string|null)[];
  sale:{name:string;poster:string;percent:number;startsAt:number;endsAt:number;active:boolean}|null;
  events:(Activity & {progress:number;claimed:boolean;dungeonName:string})[];
}
