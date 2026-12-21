import type { Profile } from './progression';

const dayMs = 86_400_000;
const dayAt = (now:number) => Math.floor((now + 8 * 3_600_000) / dayMs);
// Keep the old item key and inventory stack for existing cards.
export const vipTrialCards = [1,2,3,4,5,6].flatMap(level=>[1,3,7].map(days=>({
  key:level===1 && days===7 ? 'vipCard' : `vipCard:${level}-${days}`,
  level,days,art:`market/vip-card-${level}-${days}`,
})));
export const vipCardFor = (key:string) => vipTrialCards.find(card=>card.key===key);
export const vipThresholds = [0,40,110,210,360,560,830,1180,1620,2180,2880,3740,4780,6020] as const;
export const maxVipLevel = vipThresholds.length;
export const vipDailyGrowth = 10;
export const vipDailyDecay = 10;
const cap = vipThresholds[maxVipLevel-1]!;
export interface VipState {
  // until includes any normal membership purchased after the fixed trial window.
  trial?:{level:number;until:number};
  // Last settled 24h interval. Missing starts at formal expiry, 0 means trial only.
  decayFrom?:number;
  until:number; xp:number; day:number; claimedDay?:number;
  pvp:number; pve:number; bossPasses:number; draws:number;
}

export function validVip(v:VipState) {
  return !!v && [v.until,v.xp,v.day,v.claimedDay??0,v.pvp,v.pve,v.bossPasses,v.draws]
    .every(n=>Number.isSafeInteger(n) && n>=0) && v.xp<=cap && v.pvp+v.pve<=5 && v.until<=8.64e15 &&
    (v.decayFrom===undefined || (Number.isSafeInteger(v.decayFrom) && v.decayFrom>=0 && v.decayFrom<=8.64e15
      && (!v.decayFrom || (v.until>0 && v.decayFrom>v.until-dayMs)))) &&
    (v.trial===undefined || (!!v.trial && vipTrialCards.some(card=>card.level===v.trial!.level)
      && Number.isSafeInteger(v.trial.until) && v.trial.until>0 && v.trial.until<=v.until));
}

export function vipRewards(rank:number) {
  const level=Math.min(maxVipLevel,Math.max(1,rank));
  return {
    sand:2+level, stones:1+Math.floor(level/3), pollen:10+5*level,
    bossPasses:1+Math.floor(level/7), draws:1+Math.floor(level/5), diamonds:1+Math.floor(level/4),
  };
}

// Project both growth and decay without writing on reads (profileKey must stay stable).
function current(p:Pick<Profile,'vip'>,now:number):VipState {
  const day=dayAt(now), v=p.vip;
  if(!v) return {day,until:0,xp:0,pvp:0,pve:0,bossPasses:0,draws:0};
  // Trial days never count towards real growth, even on the first read after a long absence.
  const from=v.trial ? Math.max(v.day,dayAt(v.trial.until)) : v.day;
  const days=Math.max(0,dayAt(Math.min(now,v.until-1))-from);
  const result={...v,day,xp:Math.min(cap,v.xp+vipDailyGrowth*days),...(day!==v.day?{pvp:0,pve:0}:{})};
  if(now>=v.until && v.until) {
    // Older trial-only saves have no decay clock. A code after a trial sets a later formal expiry.
    const anchor=v.decayFrom ?? (v.trial?.until===v.until ? 0 : v.until);
    const elapsed=anchor ? Math.max(0,Math.floor((now-anchor)/dayMs)) : 0;
    // Stop on the first day in VIP 1, including when several months are settled at once.
    const toFirst=Math.max(0,Math.ceil((result.xp-vipThresholds[1]+1)/vipDailyDecay));
    result.xp-=Math.min(elapsed,toFirst)*vipDailyDecay;
    result.decayFrom=anchor+elapsed*dayMs;
  }
  if(result.trial && result.trial.until<=now) delete result.trial;
  return result;
}

export function vipInfo(p:Pick<Profile,'vip'>,now=Date.now()) {
  const {trial,until,xp,day,pvp,pve,claimedDay,bossPasses,draws,decayFrom}=current(p,now);
  const rank=vipThresholds.filter(n=>n<=xp).length, active=until>now;
  const nextDecayAt=!active && rank>1 && decayFrom ? decayFrom+dayMs : undefined;
  return {active,trial,level:trial?.level??(active?rank:0),rank,xp,until,nextDecayAt,claimed:day===claimedDay,battles:pvp+pve,pvp,pve,bossPasses,draws};
}

export function activateTrial(p:Profile,key:string,now=Date.now()) {
  const card=vipCardFor(key);
  if(!card) throw Error('VIP 体验卡无效');
  const v=current(p,now);
  if(v.until>now) throw Error('VIP 生效期间不可使用体验卡，请用激活码续期');
  // Pause an existing clock for exactly the trial duration, preserving partial days.
  if(v.decayFrom) v.decayFrom+=card.days*dayMs;
  v.until=now+card.days*dayMs;
  v.trial={level:card.level,until:v.until};
  if(!validVip(v)) throw Error('VIP 有效期超出范围');
  p.vip=v;
}

export function activateVip(p:Profile,days:number,now=Date.now()) {
  const v=current(p,now);
  if(!Number.isSafeInteger(days) || days<=0) throw Error('VIP 天数无效');
  v.until=Math.max(v.until,now)+days*dayMs;
  delete v.decayFrom;
  if(!validVip(v)) throw Error('VIP 有效期超出范围');
  p.vip=v;
}

// A level change alone never grants time, changes a trial, or resets daily counters.
export function setVipRank(p:Profile,rank:number,now=Date.now()) {
  const threshold=vipThresholds[rank-1];
  if(!Number.isInteger(rank) || threshold===undefined) throw Error('VIP 等级无效');
  const v=current(p,now);
  if(v.xp<threshold || v.xp>=(vipThresholds[rank]??Infinity)) v.xp=threshold;
  p.vip=v;
}

export function vipBattle(p:Profile,mode:'pvp'|'pve',now=Date.now()) {
  if(!p.vip || p.vip.until<=now) return false;
  const v=current(p,now);
  if(v.trial || v.pvp+v.pve>=5) return false;
  v[mode]++;
  const battles=v.pvp+v.pve;
  v.xp=Math.min(cap,v.xp+(battles===5 ? 4 : battles%2 ? 3 : 0));
  p.vip=v;
  return true;
}

export function claimVip(p:Profile,now=Date.now()) {
  const info=vipInfo(p,now);
  if(!info.active) throw Error('请先激活 VIP');
  if(info.claimed) throw Error('今日 VIP 奖励已领取');
  const v=current(p,now), rewards=vipRewards(info.level);
  v.claimedDay=v.day;
  v.bossPasses+=rewards.bossPasses;
  v.draws+=rewards.draws;
  p.vip=v;
  return rewards;
}
