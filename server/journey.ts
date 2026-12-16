import { firstBossQuest, firstDuelId } from '../assets/scripts/online/quests';
import type { Arena } from '../assets/scripts/online/arena';
import type { ProfileAction } from '../assets/scripts/online/progression';
import type { Journey, Lesson } from '../assets/scripts/online/protocol';
import type { Store } from './store';
import type { Bot } from './bots';

// Missing rows are pre-tutorial accounts. Never infer eligibility from level,
// the number of victories, browser storage, or a client's choice of room type.
export function needsMentor(store:Store,id:string) {
  return !!store.db.prepare('SELECT 1 FROM journeys WHERE user_id=? AND graduated=0').get(id);
}

export function journey(store:Store,id:string):Journey|undefined {
  const row=store.db.prepare(`SELECT j.*,
      EXISTS(SELECT 1 FROM quest_pending WHERE user_id=j.user_id AND quest=? AND period=0) AS duelPrize,
      EXISTS(SELECT 1 FROM quest_pending WHERE user_id=j.user_id AND quest=? AND period=0) AS bossPrize
    FROM journeys j WHERE user_id=?`).get(firstDuelId,firstBossQuest,id);
  if(!row) return;
  return {gear:!!row.gear,weapon:!!row.weapon,outfit:!!row.outfit,graduated:!!row.graduated,
    duelPrize:!!row.duelPrize,bossPrize:!!row.bossPrize};
}

export function dressed(store:Store,id:string,a:ProfileAction) {
  const step=a.type==='wear' && a.id ? 'gear'
    : a.type==='equip' && a.kind==='weapon' ? 'weapon'
    : a.type==='saveLook' || (a.type==='equip' && a.kind==='outfit') ? 'outfit' : '';
  if(step) store.db.prepare('UPDATE journeys SET '+step+'=1 WHERE user_id=? AND graduated=0').run(id);
}

// A dedicated instructor has no account, rewards, or reservation in the
// public matching pool. First lessons still work when its capacity is zero.
export function mentor(code:string):Bot & {team:1} {
  return {id:'bot:mentor:'+code,name:'星铃教练',gender:'female',outfit:'02',weapon:'01',enabled:true,level:2,team:1};
}

// Apply only on creation. The first turn can be resumed after a server restart.
export function prepareMentor(a:Arena) {
  const trainer=a.players[1]!;
  trainer.damage=Math.round(trainer.damage*.4);
  trainer.duelTempo=1850;
  trainer.maxHp=trainer.hp=720;
}

export function coachTurn(a:Arena,lesson:Lesson) {
  a.wind=0;
  a.objective='教学赛 · 击败星铃教练';
  a.hint=!lesson.shots?'调整角度，按住蓄力，松开发射':!lesson.flew?'纸飞机可以转移阵地':
    !lesson.ultimate?'怒气满时点击必杀':'组合道具，击败教练';
}
