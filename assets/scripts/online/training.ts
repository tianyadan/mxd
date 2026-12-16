import type { Profile } from './progression';
import { limits } from './progression-data';

export const trainingUnlock=25;
export const trainingXp=30;
export const trainingDaily=30;
export const trainingDrops={easy:3,normal:5,hard:8} as const;
export const trainingNames={attack:'攻击',hp:'生命',luck:'幸运',agility:'敏捷',defense:'防御'} as const;
export type TrainingStat=keyof typeof trainingNames;
export const trainingStats=Object.keys(trainingNames) as TrainingStat[];
export type TrainingTrack={level:number;xp:number};
export interface Training {
  tracks:Record<TrainingStat,TrainingTrack>;
  day:number;
  used:number;
  claimed:boolean;
}
export type TrainingAction={type:'training'} & (
  | {op:'daily'}
  | {op:'train';stat:TrainingStat;count:number}
);

export const trainingDay=(now:number)=>Math.floor((now+8*3600000)/86400000);
export const trainingLimit=(level:number)=>level<trainingUnlock ? 0 : level*4;
export function firstTraining():Training {
  const track=()=>({level:0,xp:0});
  return {day:0,used:0,claimed:false,
    tracks:{attack:track(),defense:track(),agility:track(),luck:track(),hp:track()}};
}

// The curve fits the reference 26, 29 and 30 thresholds. Keep early
// levels accessible, starting with one bottle for the first upgrade.
export function trainingNeed(level:number) {
  return level>=limits.level ? 0 : (level+1)*Math.max(trainingXp,18*level-114);
}

// Return the amount in final character-sheet units. In particular, agility
// already is a rating, unlike the 150-point units on legacy accessories.
export function trainingBonus(stat:TrainingStat,level:number) {
  const group=Math.floor(level/5);
  switch(stat) {
    case 'hp':return level*6;
    case 'luck':return level;
    case 'agility':return 2*(group+1)*level-5*group*group-3*group;
    case 'attack':case 'defense':return level+group;
  }
}
export function trainingLevels(p:Profile) {
  if(!p.training || p.level<trainingUnlock) return;
  const tracks=p.training.tracks;
  const levels={} as Record<TrainingStat,number>;
  for(const stat of trainingStats) levels[stat]=tracks[stat].level;
  return levels;
}
function check(ok:unknown,message='修炼存档无效'):asserts ok {
  if(!ok) throw Error(message);
}
const uint=(n:number)=>Number.isSafeInteger(n) && n>=0;
function stageCap(board:Training) {
  const min=Math.min(...trainingStats.map(k=>board.tracks[k].level));
  return Math.floor(min/10)*10+10;
}
export function validateTraining(b:Training,level:number) {
  check(b && level>=trainingUnlock && uint(b.day) && uint(b.used) && b.used<=trainingLimit(level)
    && typeof b.claimed==='boolean' && b.tracks && Object.keys(b.tracks).length===trainingStats.length);
  for(const stat of trainingStats) {
    const track=b.tracks[stat];
    check(track && uint(track.level) && track.level<=level && uint(track.xp)
      && track.xp<Math.max(1,trainingNeed(track.level)));
  }
  const cap=stageCap(b);
  check(trainingStats.every(stat=>b.tracks[stat].level<=cap));
}

export function trainingStatus(p:Profile,stat:TrainingStat,now:number) {
  const board=p.training??firstTraining(), day=trainingDay(now);
  const same=board.day>=day;
  const limit=trainingLimit(p.level), used=same ? board.used : 0;
  const available=limit-used, claimed=same && board.claimed;
  const current=board.tracks[stat], need=trainingNeed(current.level);
  const cap=Math.min(p.level,stageCap(board));
  let room=-current.xp;
  for(let lv=current.level;lv<cap;lv++) room+=trainingNeed(lv);
  const stock=p.trade.trainingPotions??0;
  const maximum=limit ? Math.min(available,stock,Math.max(0,Math.ceil(room/trainingXp))) : 0;
  const blocked=p.level<trainingUnlock ? '角色 25 级开放修炼'
    : current.level>=limits.level ? '该属性已满级'
    : current.level>=p.level ? '已达角色等级，请先提升角色等级'
    : current.level>=cap ? '五项都达到 '+cap+' 级后可继续修炼'
    : !available ? '今日次数已用完，明日零点恢复'
    : !stock ? '请先领取或购买修炼药水' : '';
  return {day,limit,used,available,claimed,stock,current,need,cap,maximum,blocked};
}

// Carry excess XP through level boundaries, including the last partial
// bottle at a temporary cap. A subsequent action at the cap is refused.
export function trainingAfter(track:TrainingTrack,count:number):TrainingTrack {
  let {level,xp}=track;
  xp+=count*trainingXp;
  while(level<limits.level && xp>=trainingNeed(level)) {
    xp-=trainingNeed(level);
    level++;
  }
  return {level,xp:level===limits.level?0:xp};
}

// Called inside the same transaction as the inventory change. A positive
// result is a bound delivery, a negative result consumes bound stock first.
export function editTraining(p:Profile,a:TrainingAction,now:number):number {
  check(p.level>=trainingUnlock,'角色 25 级开放修炼');
  check(a && a.type==='training' && !Array.isArray(a),'修炼操作无效');
  check(a.op==='daily' && Object.keys(a).length===2 ||
    a.op==='train' && Object.keys(a).length===4 && trainingStats.includes(a.stat) && uint(a.count) && a.count>0,
    '修炼属性或数量无效');
  const status=trainingStatus(p,a.op==='train'?a.stat:'attack',now);
  const b=p.training??firstTraining();
  check(status.day>=b.day,'请等待服务器时间同步');
  if(a.op==='daily') {
    check(!status.claimed,'今日修炼药水已领取');
    p.training={...b,day:status.day,used:status.used,claimed:true};
    return trainingDaily;
  }
  check(!status.blocked,status.blocked);
  check(a.count<=status.available,'超出今日修炼次数');
  check(a.count<=status.stock,'修炼药水不足');
  check(a.count<=status.maximum,'达到等级上限，无需使用这么多药水');
  const next=trainingAfter(status.current,a.count);
  check(next.level<=status.cap,'超出当前修炼上限');
  p.training={day:status.day,claimed:status.claimed,used:status.used+a.count,
    tracks:{...b.tracks,[a.stat]:next}};
  return -a.count;
}
