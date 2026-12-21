import { randomBytes } from 'node:crypto';
import type { SQLOutputValue } from 'node:sqlite';
import { validTune, type Attachment } from '../assets/scripts/online/market';
import { walletSnapshot } from '../assets/scripts/online/progression';
import { activateVip } from '../assets/scripts/online/vip';
import { amount, catalogFor, check, fields } from './catalog';
import { storeOverflow } from './overflow';
import { assertIdle } from './post';
import { recordHash, type Store } from './store';
import { receive } from './trade';

type VipReward = {vipDays:number};
type Create = {
  type:'create'; nonce:string; name:string; quantity:number; starts?:number; expires:number;
} & ({mode:'single'|'shared';rewards:Attachment[]} | ({mode:'single'} & VipReward));
type Action = Create | {type:'detail'; id:number; page?:number} | {type:'disable'; id:number};

export function validateRewards(store:Store,rewards:Attachment[]) {
  check(Array.isArray(rewards) && amount(rewards.length,8),'请设置 1 至 8 项奖励');
  const {keyed}=catalogFor(store), seen=new Set<string>();
  for(const a of rewards) {
    const item=keyed.get(a?.key);
    check(item && !item.retired && item.kind!=='gift' && item.kind!=='egg' && item.key!=='outfit:01' &&
      amount(a.count,item.stack?9999:1),'奖励物品或数量无效');
    check(fields(a,['key','count','bound','level','custom']) && typeof a.bound==='boolean','请检查绑定状态与奖励参数');
    check(item.kind!=='currency' || !a.bound,'货币不能绑定');
    check(!seen.has(item.key),'请合并同类奖励');
    seen.add(item.key);
    if(item.kind==='piece') check(!rewards.some(r=>r?.key==='outfit:'+item.key.split(':')[2]),'整套与同套散件不能重复发放');
    if(a.level!==undefined) check(item.kind==='weapon' && amount(a.level,12,0),'强化等级须为 0 至 12');
    if(a.custom!==undefined) check(item.kind==='weapon' && validTune(a.custom) &&
      fields(a.custom,['damage','base','effect']),'定制属性无效');
  }
}

function createBatch(store:Store,input:Create) {
  const {name,mode,nonce,quantity,expires}=input;
  const now=Date.now(), starts=input.starts===undefined?now:input.starts;
  check(fields(input,['type','nonce','name','mode','quantity','starts','expires','vipDays' in input?'vipDays':'rewards']),'礼包参数无效');
  check(typeof nonce==='string' && /^[a-f0-9]{32}$/.test(nonce),'生成请求编号无效');
  const fingerprint=recordHash(input);
  const old=store.db.prepare('SELECT id,fingerprint FROM gift_batches WHERE nonce=?').get(nonce);
  if(old) {
    check(old.fingerprint===fingerprint,'请勿重复使用生成请求编号');
    return Number(old.id);
  }
  check(typeof name==='string' && name.trim() && [...name].length<=48 && !/[\p{Bidi_Control}\x00-\x1f\x7f]/u.test(name),'请填写 1 至 48 个字符的礼包名称');
  check(mode==='single' || mode==='shared','请选择兑换码类型');
  if(mode==='shared') check(amount(quantity,100000),'共用码可设置 1 至 100000 个名额');
  else check(amount(quantity,1000),'单次码每批可生成 1 至 1000 张');
  check(amount(starts,253402300799999) && amount(expires,253402300799999) && expires>starts && expires>now,'结束时间须晚于开始时间和当前时间');
  // Keep old attachment arrays intact. Only a single, server-validated VIP
  // reward can activate immediately, and it is never a mailable attachment.
  let rewards:Attachment[]|[VipReward];
  if('vipDays' in input) {
    check(mode==='single' && amount(input.vipDays,365),'VIP 激活码仅支持单次兑换，时长须为 1 至 365 天');
    rewards=[{vipDays:input.vipDays}];
  } else {
    validateRewards(store,input.rewards);
    rewards=input.rewards;
  }
  const row=store.db.prepare(`INSERT INTO gift_batches(nonce,fingerprint,name,mode,quantity,starts,expires,rewards,created)
    VALUES(?,?,?,?,?,?,?,?,?)`).run(nonce,fingerprint,name.trim(),mode,quantity,starts,expires,JSON.stringify(rewards),now);
  const id=Number(row.lastInsertRowid);
  // The alphabet has 32 characters. Each code has 80 random bits and omits 0/O and 1/I.
  const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const insert=store.db.prepare('INSERT INTO gift_codes(code,batch) VALUES(?,?) ON CONFLICT(code) DO NOTHING');
  const total=mode==='shared'?1:quantity;
  for(let n=0;n<total;) {
    const code=Array.from(randomBytes(16),b=>alphabet[b&31]).join('');
    if(insert.run(code,id).changes) n++;
  }
  return id;
}

const batches=`SELECT b.id,b.name,b.mode,b.quantity,b.starts,b.expires,b.created,b.disabled,b.rewards,
  (SELECT sum(used) FROM gift_codes c WHERE c.batch=b.id) AS used FROM gift_batches b`;
function batchRewards(row:Record<string,SQLOutputValue>):{rewards:Attachment[];vipDays?:number} {
  const rewards:(Attachment|VipReward)[]=JSON.parse(String(row.rewards));
  const first=rewards[0];
  if(first && 'vipDays' in first) {
    check(row.mode==='single' && rewards.length===1 && fields(first,['vipDays']) && amount(first.vipDays,365),'VIP 激活码配置无效');
    return {rewards:[],vipDays:first.vipDays};
  }
  return {rewards:rewards as Attachment[]};
}
function unpack(row:Record<string,SQLOutputValue>) {
  return {id:Number(row.id),name:String(row.name),mode:String(row.mode),quantity:Number(row.quantity),
    starts:Number(row.starts),expires:Number(row.expires),created:Number(row.created),disabled:Number(row.disabled),
    used:Number(row.used),...batchRewards(row)};
}

function detail(store:Store,id:number,page=1) {
  const row=store.db.prepare(batches+' WHERE b.id=?').get(id);
  check(row,'礼包批次不存在');
  const pageSize=20;
  check(amount(page,Math.max(1,Math.ceil(Number(row.used)/pageSize))),'兑换记录页码无效');
  const codes=store.db.prepare('SELECT code,used FROM gift_codes WHERE batch=? ORDER BY rowid').all(id);
  const claims=store.db.prepare(`SELECT g.code,g.created,u.name,u.id FROM gift_claims g JOIN users u ON u.id=g.user_id
    WHERE g.batch=? ORDER BY g.created DESC,g.rowid DESC LIMIT ? OFFSET ?`).all(id,pageSize,(page-1)*pageSize);
  return {batch:unpack(row),codes,claims,page,pageSize,now:Date.now()};
}

export function adminGifts(store:Store,input?:Action) {
  if(input===undefined) return {batches:store.db.prepare(batches+' ORDER BY b.id DESC').all().map(unpack),now:Date.now()};
  return store.transaction(()=>{
    if(input.type==='create') return detail(store,createBatch(store,input));
    check(amount(input.id,Number.MAX_SAFE_INTEGER),'礼包批次无效');
    if(input.type==='detail' && fields(input,['type','id','page'])) return detail(store,input.id,input.page);
    check(input.type==='disable' && fields(input,['type','id']),'礼包操作无效');
    store.db.prepare('UPDATE gift_batches SET disabled=? WHERE id=? AND disabled=0').run(Date.now(),input.id);
    return detail(store,input.id);
  });
}

export function redeemGift(store:Store,user:string,input:{code:string;vipOnly?:true}) {
  check(fields(input,['code','vipOnly']) && (input.vipOnly===undefined || input.vipOnly===true) &&
    typeof input.code==='string' && input.code.length<=64,'请输入官方兑换码');
  const code=input.code.normalize('NFKC').toUpperCase().replace(/[\s-]/g,'');
  check(/^[A-Z0-9]{16}$/.test(code),'请输入 16 位字母或数字组成的兑换码');
  return store.transaction(()=>{
    const now=Date.now();
    const row=store.db.prepare(`SELECT b.* FROM gift_codes c JOIN gift_batches b ON b.id=c.batch WHERE c.code=?`).get(code);
    check(row,'兑换码无效，请核对后重试');
    const id=Number(row.id);
    const {rewards:attachments,vipDays}=batchRewards(row);
    check(!input.vipOnly || vipDays,'此处仅支持 VIP 激活码，请到礼包兑换页领取普通礼包');
    check(!row.disabled,'该兑换码已停用');
    check(now>=Number(row.starts),'该批次尚未开始兑换');
    check(now<Number(row.expires),'该兑换码已过期');
    check(!store.db.prepare('SELECT 1 FROM gift_claims WHERE batch=? AND user_id=?').get(id,user),'你已领取过本批次奖励');
    assertIdle(store,user);
    const shared=row.mode==='shared', max=shared?Number(row.quantity):1;
    const claim=store.db.prepare('UPDATE gift_codes SET used=used+1 WHERE code=? AND used<?').run(code,max);
    check(claim.changes,shared?'该礼包的兑换名额已用完':'该兑换码已被兑换');
    store.db.prepare('INSERT INTO gift_claims(batch,user_id,code,created) VALUES(?,?,?,?)').run(id,user,code,now);
    const profile=store.profile(user), before=walletSnapshot(profile);
    const {data,keyed}=catalogFor(store);
    const excess:Attachment[]=[];
    if(vipDays) activateVip(profile,vipDays,now);
    for(const reward of attachments) receive(profile,data.items,reward,excess);
    storeOverflow(store,user,excess);
    store.save(user,profile);
    store.db.prepare('INSERT INTO ledger(user,source,item,previous,balance,created) VALUES(?,?,?,?,?,?)')
      .run(user,'gift:'+id,row.rewards!,JSON.stringify(before),JSON.stringify(walletSnapshot(profile)),now);
    if(vipDays) return {name:String(row.name),vipDays,rewards:['VIP '+vipDays+' 天'],overflow:false,
      message:profile.vip?.trial ? `正式 VIP 续期 ${vipDays} 天，体验结束后生效。` : `激活成功，VIP 时长增加 ${vipDays} 天。`};
    const rewards=attachments.map(a=>keyed.get(a.key)!.name+(a.level?' +'+a.level:'')+' × '+a.count);
    const overflow=excess.length>0;
    return {name:String(row.name),rewards,overflow,
      message:overflow?'兑换成功，背包放不下的物品已寄到邮箱，请在 7 天内领取。':'兑换成功，奖励已到账。'};
  });
}
