import { fullMessage, storeOverflow, expireLetters } from './overflow';
import { createHash, randomUUID } from 'node:crypto';
import { dailyVouchers, validTune, type Attachment, type Letter } from '../assets/scripts/online/market';
import type { SocialInput } from '../assets/scripts/online/social';
import { walletSnapshot, type Profile } from '../assets/scripts/online/progression';
import { vipThresholds } from '../assets/scripts/online/vip';
import { adminVip, manageVip, type VipManagement } from './admin-vip';
import { amount, catalogFor, check, fields, patchItem, until, type Sanction } from './catalog';
import { isFriend, online, social, socialTargets } from './relations';
import { receive, withdraw } from './trade';
import { AuthError, recordHash, type Store } from './store';
import type { Camp } from './camp';

const supervisor='system';
function save(store:Store,id:string,p:Profile,source:string,before:ReturnType<typeof walletSnapshot>,rows:Attachment[]) {
  store.save(id,p);
  store.db.prepare('INSERT INTO ledger(user,source,item,previous,balance,created) VALUES(?,?,?,?,?,?)')
    .run(id,source,JSON.stringify(rows),JSON.stringify(before),JSON.stringify(walletSnapshot(p)),Date.now());
}
export function assertIdle(store:Store,id:string) {
  const room=store.db.prepare(`SELECT json_extract(r.body,'$.phase') AS phase
    FROM seats s JOIN rooms r ON r.code=s.room WHERE s.user=?`).get(id);
  check(!room || room.phase==='lobby','请在战斗结束后领取或收发物品');
}
function letters(store:Store,id:string):Letter[] {
  expireLetters(store);
  return store.db.prepare(`SELECT m.*,u.name,e.expires FROM letters m LEFT JOIN users u ON u.id=m.sender LEFT JOIN letter_expiry e ON e.letter=m.id
    WHERE recipient=? AND removed=0 ORDER BY created DESC,m.rowid DESC`).all(id).map(r=>({
      id:String(r.id),senderId:String(r.sender),sender:String(r.name??'营地管理处'),subject:String(r.subject),
      body:String(r.body),time:Number(r.created),expires:Number(r.expires)||undefined,read:!!r.opened,claimed:!!r.claimed,
      attachments:JSON.parse(String(r.attachments)),
    }));
}
type MailBody={id:string;nonce:string;subject:string;body:string};
type Gift=Pick<Attachment,'key'|'count'> & {slot?:number};
type Send=MailBody & {profileKey?:string;order?:string;attachments:(Gift & Partial<Attachment>)[]};
type PlayerInput=SocialInput | (MailBody & {type:'sendMail';profileKey?:string;attachments:Gift[]}) |
  {type:'read'|'delete'|'claim';id:string} | {type:'claimAll';id?:never};

function send(store:Store,sender:string,input:Send) {
  const admin=sender===supervisor;
  const {id,subject,body,nonce,attachments}=input;
  check(typeof id==='string'&&store.db.prepare('SELECT 1 FROM users WHERE id=?').get(id),'收件人不存在');
  check(typeof nonce==='string' && /^[a-f0-9]{32}$/.test(nonce),'邮件编号无效');
  const fingerprint=recordHash(input);
  const old=store.db.prepare('SELECT fingerprint FROM letters WHERE sender=? AND nonce=?').get(sender,nonce);
  if(old) {
    check(old.fingerprint===fingerprint,admin&&'order' in input?'该充值订单已发放，请核对记录':'请勿重复使用邮件编号');
    return;
  }
  check(typeof subject==='string'&&subject.trim()&&[...subject].length<=48&&typeof body==='string'&&
    [...body].length<=500 && !/[\p{Bidi_Control}\x00]/u.test(subject+body),'邮件标题或正文无效');
  check(Array.isArray(attachments)&&attachments.length<=8&&(attachments.length||body.trim()),'请填写正文或添加 1 至 8 件附件');
  const {data,keyed}=catalogFor(store);
  const receipt=randomUUID();
  const contents:Attachment[]=[];
  const seen=new Set<string>();
  if(!admin) {
    check(isFriend(store,sender,id)&&sender!==id,'只能给好友寄信');
    check(!until(store,sender,'mute'),'禁言期间无法发送邮件');
    check(!store.db.prepare('SELECT 1 FROM letters WHERE sender=? AND created>? LIMIT 1 OFFSET 9')
      .get(sender,Date.now()-60_000),'寄信过于频繁，请稍后重试');
  }
  for(const a of attachments) {
    const item=keyed.get(a?.key);
    check(item && !item.retired && item.kind!=='gift' && item.key!=='outfit:01' && !(admin && item.kind==='egg') && amount(a.count,item.stack?9999:1),'物品或数量无效');
    const identity=a.key+'@'+(admin?'':a.slot??'');
    check(!seen.has(identity),'请合并同类物品');
    if(a.slot===undefined && item.kind==='piece')
      check(!attachments.some(x=>x?.slot===undefined&&x?.key==='outfit:'+a.key.split(':')[2]),'请勿同时发送整套和其中的部件');
    seen.add(identity);
    if(!admin) {
      check(fields(a,['key','count','slot'])&&(a.slot===undefined||amount(a.slot,Number.MAX_SAFE_INTEGER,0)),'请从背包选择附件');
      continue;
    }
    check(fields(a,['key','count','bound','level','custom']) && typeof a.bound==='boolean','请选择绑定状态');
    if(a.level!==undefined) check(item.kind==='weapon'&&amount(a.level,12,0),'强化等级须为 0 至 12');
    if(a.custom!==undefined) check(item.kind==='weapon'&&validTune(a.custom)&&fields(a.custom,['damage','base','effect']),'定制属性无效');
    contents.push({...a,bound:item.kind==='currency'?false:a.bound});
  }
  if(!admin && attachments.length) {
    assertIdle(store,sender);
    const p=store.profile(sender), before=walletSnapshot(p);
    if(input.profileKey!==undefined) check(recordHash(p)===input.profileKey,'背包已变化，请重新选择附件');
    // Take the highest reserve indexes first. No splice can shift a later selection.
    for(const a of [...attachments].sort((a,b)=>(b.slot??-1)-(a.slot??-1)))
      contents.push(withdraw(p,data.items,a,false));
    save(store,sender,p,'sent:'+receipt,before,contents);
  }
  store.db.prepare(`INSERT INTO letters(id,recipient,sender,nonce,fingerprint,subject,body,attachments,created)
    VALUES(?,?,?,?,?,?,?,?,?)`).run(receipt,id,sender,nonce,fingerprint,subject.trim(),body.trim(),JSON.stringify(contents),Date.now());
}

const settlementKey=(source:string)=>createHash('sha256').update(source).digest('hex').slice(0,32);

/** A separate, claimable event. The mission is fulfilled in the victory transaction. */
export function deliverDaily(store:Store,id:string,now:number) {
  const day=new Date(now+8*3600000).toISOString().slice(0,10);
  const nonce=settlementKey('daily/'+id+'/'+day);
  if(store.db.prepare('SELECT 1 FROM letters WHERE sender=? AND nonce=?').get(supervisor,nonce)) return;
  send(store,supervisor,{id,nonce,subject:'每日冒险 · 首胜奖励',
    body:day+' 的首次正式副本通关已达成。送你 '+dailyVouchers+' 点券，去商城看看新衣吧！',
    attachments:[{key:'currency:pollen',count:dailyVouchers,bound:false}]});
}

function manageMail(store:Store,id:string,input:{type:string;id?:string}) {
  const all=letters(store,id);
  const letter=all.find(l=>l.id===input.id);
  if(input.type==='claim'||input.type==='claimAll') {
    const pending=all.filter(l=>!l.claimed && l.attachments.length && (input.type==='claimAll'||l===letter));
    check(pending.length,'没有可领取的附件');
    assertIdle(store,id);
    const p=store.profile(id);
    const {data}=catalogFor(store);
    let changed=false;
    for(const m of pending) {
      const before=walletSnapshot(p);
      const excess:Attachment[]=[];
      for(const a of m.attachments) receive(p,data.items,a,excess);
      // Never reset the seven-day clock by reclaiming a full overflow letter.
      const keep=m.expires && excess.length;
      if(keep && JSON.stringify(excess)===JSON.stringify(m.attachments)) continue;
      const result=store.db.prepare('UPDATE letters SET claimed=?,opened=1,attachments=? WHERE recipient=? AND id=? AND claimed=0')
        .run(keep?0:1,JSON.stringify(keep?excess:m.attachments),id,m.id);
      check(result.changes,'附件已领取');
      if(!m.expires) storeOverflow(store,id,excess);
      save(store,id,p,'inbox:'+m.id,before,m.attachments);
      changed=true;
    }
    check(changed,fullMessage);
    return;
  }
  check(letter,'邮件不存在');
  if(input.type==='read') store.db.prepare('UPDATE letters SET opened=1 WHERE recipient=? AND id=?').run(id,letter.id);
  else if(input.type==='delete') {
    check(letter.read,'请先阅读邮件');
    check(!letter.attachments.length||letter.claimed,'请先领取附件');
    // Preserve delivery idempotency after a player deletes their copy.
    store.db.prepare("UPDATE letters SET removed=1,body='',subject='',attachments='[]' WHERE recipient=? AND id=?").run(id,letter.id);
  } else throw Error('邮件操作无效');
}

export function socialRequest(store:Store,id:string,input:PlayerInput) {
  return store.transaction(()=>{
    const room=String(store.db.prepare('SELECT room FROM seats WHERE user=?').get(id)?.room??'');
    let targets:string[]|'all'=[];
    if('type' in input) {
      if(input.type==='sendMail') {
        send(store,id,input);
        targets=[input.id];
      } else manageMail(store,id,input);
    }
    const data=social(store,id,'type' in input?{}:input,room,!!until(store,id,'mute'));
    if(!('type' in input)) targets=socialTargets(store,id,input,room);
    return {response:{...data,mail:letters(store,id)},targets};
  });
}

export function dashboard(store:Store) {
  const now=Date.now();
  const users=store.db.prepare(`SELECT id,name,json_extract(profile,'$.level') AS level,
    json_extract(profile,'$.vip') AS vip,json_extract(profile,'$.vipLevel') AS legacy FROM users ORDER BY name`).all();
  const sanctions=store.db.prepare('SELECT mode,expires FROM sanctions WHERE user_id=? AND expires>?');
  return {...catalogFor(store).data,vipThresholds,users:users.map(u=>{
    const id=String(u.id), name=String(u.name);
    const vip=u.legacy!=null?store.profile(id).vip:u.vip?JSON.parse(String(u.vip)):undefined;
    return {id,name,level:Number(u.level),online:online(store,id),...adminVip(id,name,vip,now),
      until:Object.fromEntries(sanctions.all(id,now).map(r=>[r.mode,r.expires])),
    };
  })};
}

type Management = VipManagement | (MailBody & {type:'mail';attachments:Attachment[];order?:string}) |
  {type:'item';revision:number;key:string;patch:Parameters<typeof patchItem>[3]} |
  {type:'restrict';id:string;mode:Sanction|'kick';minutes:number};
export function manage(store:Store,camp:Camp,input:Management) {
  store.transaction(()=>{
    if(input.type==='vipGrant' || input.type==='vipLevel') return manageVip(store,input);
    if(input.type==='item') return patchItem(store,input.key,input.revision,input.patch);
    if(input.type==='mail') {
      if(input.order===undefined) return send(store,supervisor,input);
      // Only an authenticated operator can settle a manually verified external payment.
      // The same external order can never pay a second recipient, even after mail deletion.
      const {order,attachments}=input;
      check(typeof order==='string' && /^[A-Za-z0-9_-]{6,64}$/.test(order),'充值订单号应为 6 至 64 位字母、数字、下划线或短横线');
      check(Array.isArray(attachments)&&attachments.length===1&&attachments[0]?.key==='currency:diamonds','充值订单只能发放钻石');
      const nonce=settlementKey('recharge/'+order);
      return send(store,supervisor,{id:input.id,nonce,subject:input.subject,body:input.body,attachments,order});
    }
    check(input.type==='restrict','管理操作无效');
    const {id,mode,minutes}=input;
    check(typeof id==='string' && store.db.prepare('SELECT 1 FROM users WHERE id=?').get(id),'账号不存在');
    check(['login','mute','pvp','pve','kick'].includes(mode) && amount(minutes,5256000,0),'操作或时长无效');
    if(mode!=='kick') {
      if(minutes) store.db.prepare('INSERT OR REPLACE INTO sanctions(user_id,mode,expires) VALUES(?,?,?)')
        .run(id,mode,Date.now()+minutes*60000);
      else store.db.prepare('DELETE FROM sanctions WHERE user_id=? AND mode=?').run(id,mode);
    }
    if(mode==='kick'||(mode==='login'&&minutes)) {
      store.revokeLogins(id);
      camp.evict(id);
    } else if((mode==='pve'||mode==='pvp') && minutes) camp.evict(id,mode);
  });
}

// Turn domain validation failures into client errors. Keep SQLite internals private.
export function validate<T>(fn:()=>T) {
  try {return fn();}
  catch(e) {
    if(e instanceof Error && e.constructor===Error && !('code' in e)) throw new AuthError(e.message);
    throw e;
  }
}
