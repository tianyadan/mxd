import { walletSnapshot } from '../assets/scripts/online/progression';
import { activateVip, maxVipLevel, setVipRank, vipInfo, type VipState } from '../assets/scripts/online/vip';
import { amount, check, fields } from './catalog';
import { recordHash, type Store } from './store';

export type VipManagement = {id:string;level:number;nonce:string;vipKey:string} &
  ({type:'vipGrant';days:number} | {type:'vipLevel'});

export function adminVip(id:string,name:string,vip:VipState|undefined,now:number) {
  const {level,rank,xp,until,trial,nextDecayAt}=vipInfo({vip},now);
  const membership={rank,xp,until,trial,nextDecayAt};
  // A concurrent renewal, level change, or expiry invalidates the operator's preview.
  return {vip:level,membership,vipKey:recordHash([id,name,level,membership])};
}

// Runs under manage()'s write lock. The ledger doubles as a durable idempotency receipt.
export function manageVip(store:Store,input:VipManagement) {
  const {id,level,type,nonce,vipKey}=input;
  const grant=type==='vipGrant';
  check(fields(input,['type','id','nonce','level','vipKey',...(grant?['days']:[])]),'VIP 参数无效');
  check(typeof id==='string' && id.length>0,'账号不存在');
  check(typeof nonce==='string' && /^[a-f0-9]{32}$/.test(nonce),'VIP 操作编号无效');
  check(typeof vipKey==='string' && /^[a-f0-9]{64}$/.test(vipKey),'请刷新玩家资料');
  check(amount(level,maxVipLevel),'VIP 等级须为 1 至 '+maxVipLevel);
  if(grant) check(amount(input.days,365),'赠送天数须为 1 至 365 天');
  const days=grant?input.days:undefined;
  const source='vip-admin:'+nonce;
  const fingerprint=recordHash([type,id,level,days,vipKey]);
  const old=store.db.prepare("SELECT item FROM ledger WHERE source GLOB 'vip-admin:*' AND source=?").get(source);
  if(old) {
    check(JSON.parse(String(old.item)).fingerprint===fingerprint,'请勿重复使用 VIP 操作编号');
    return;
  }
  const p=store.profile(id), now=Date.now();
  const before=adminVip(id,p.name,p.vip,now);
  check(before.vipKey===vipKey,'玩家 VIP 资料已变化，请刷新后重新确认');
  if(grant) {
    check(level>=Math.max(before.membership.rank,before.vip),'赠送等级不能低于当前正式或体验等级');
    activateVip(p,input.days,now);
    // A direct grant converts remaining trial time to formal time, including stacked renewals.
    delete p.vip!.trial;
  }
  setVipRank(p,level,now);
  const after=adminVip(id,p.name,p.vip,now);
  const receipt={type,level,days,fingerprint,before:before.membership,after:after.membership};
  const wallet=JSON.stringify(walletSnapshot(p));
  store.save(id,p);
  store.db.prepare('INSERT INTO ledger(user,source,item,previous,balance,created) VALUES(?,?,?,?,?,?)')
    .run(id,source,JSON.stringify(receipt),wallet,wallet,now);
}
