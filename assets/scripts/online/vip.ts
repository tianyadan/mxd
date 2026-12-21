import type { Profile } from './progression';

const dayMs = 86_400_000;
const dayAt = (now:number) => Math.floor((now + 8 * 3_600_000) / dayMs);
export const vipCardDays = 7;
export const vipThresholds = [0,40,110,210,360,560,830,1180,1620,2180,2880,3740,4780,6020] as const;
export const maxVipLevel = vipThresholds.length;
const cap = vipThresholds[maxVipLevel-1]!;
export interface VipState {
  until:number; xp:number; day:number; claimedDay?:number;
  pvp:number; pve:number; bossPasses:number; draws:number;
}

export function validVip(v:VipState) {
  return !!v && [v.until,v.xp,v.day,v.claimedDay??0,v.pvp,v.pve,v.bossPasses,v.draws]
    .every(n=>Number.isSafeInteger(n) && n>=0) && v.xp<=cap && v.pvp+v.pve<=5 && v.until<=8.64e15;
}

export function vipRewards(rank:number) {
  const level=Math.min(maxVipLevel,Math.max(1,rank));
  return {
    sand:2+level, stones:1+Math.floor(level/3), pollen:10+5*level,
    bossPasses:1+Math.floor(level/7), draws:1+Math.floor(level/5), diamonds:1+Math.floor(level/4),
  };
}

// Compute elapsed active midnights without writing on profile reads (profileKey must stay stable).
function current(p:Pick<Profile,'vip'>,now:number):VipState {
  const day=dayAt(now), v=p.vip;
  if(!v) return {day,until:0,xp:0,pvp:0,pve:0,bossPasses:0,draws:0};
  const days=Math.max(0,dayAt(Math.min(now,v.until-1))-v.day);
  return {...v,day,xp:Math.min(cap,v.xp+10*days),...(day!==v.day?{pvp:0,pve:0}:{})};
}

export function vipInfo(p:Pick<Profile,'vip'>,now=Date.now()) {
  const {until,xp,day,pvp,pve,claimedDay,bossPasses,draws}=current(p,now);
  const rank=vipThresholds.filter(n=>n<=xp).length, active=until>now;
  return {active,level:active?rank:0,rank,xp,until,claimed:day===claimedDay,battles:pvp+pve,pvp,pve,bossPasses,draws};
}

export function activateVip(p:Profile,days:number,now=Date.now()) {
  const v=current(p,now);
  if(!Number.isSafeInteger(days) || days<=0) throw Error('VIP 天数无效');
  v.until=Math.max(v.until,now)+days*dayMs;
  if(!validVip(v)) throw Error('VIP 有效期超出范围');
  p.vip=v;
}

export function vipBattle(p:Profile,mode:'pvp'|'pve',now=Date.now()) {
  if(!p.vip || p.vip.until<=now) return false;
  const v=current(p,now);
  if(v.pvp+v.pve>=5) return false;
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
  const v=current(p,now), rewards=vipRewards(info.rank);
  v.claimedDay=v.day;
  v.bossPasses+=rewards.bossPasses;
  v.draws+=rewards.draws;
  p.vip=v;
  return rewards;
}
