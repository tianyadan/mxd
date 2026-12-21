import { createHash, randomUUID } from 'node:crypto';
import { dungeons } from '../assets/scripts/online/arena-data';
import { eventLinks, type Activity, type EventBoard } from '../assets/scripts/online/events';
import { boundCount, owned, type Attachment, type Money } from '../assets/scripts/online/market';
import { limits } from '../assets/scripts/online/progression-data';
import { walletSnapshot } from '../assets/scripts/online/progression';
import { amount, catalogFor, check, fields } from './catalog';
import { discountConfig } from './discounts';
import { validateRewards } from './gifts';
import { storeOverflow } from './overflow';
import { assertIdle } from './post';
import type { Store } from './store';
import { receive, withdraw } from './trade';

interface Program {
  revision:number;
  slots:(string|null)[];
  salePoster:string;
  events:Activity[];
}
type Edit = Pick<Program,'revision'> & (Pick<Program,'slots'|'salePoster'> | {event:Activity});
const maps=dungeons.map(({id,name})=>({id,name}));
const open=(e:Activity,now:number)=>e.enabled && e.start<=now && (!e.end || now<e.end);
const posterPath=/^\/api\/posters\/([a-f0-9]{64})\.jpg$/;

function program(store:Store):Program {
  const row=store.db.prepare('SELECT revision,body FROM event_program WHERE id=1').get();
  return row ? {...JSON.parse(String(row.body)),revision:Number(row.revision)} :
    {revision:0,slots:['sale',null,null,null],salePoster:'',events:[]};
}

function saleInfo(store:Store,p:Program,now:number) {
  const {name,percent,active,enabled,startsAt,endsAt}=discountConfig(store,now);
  return {name,percent,active,enabled,startsAt,endsAt,poster:p.salePoster};
}

export function adminEvents(store:Store,now=Date.now()) {
  const p=program(store);
  return {revision:p.revision,slots:p.slots,events:p.events,dungeons:maps,sale:saleInfo(store,p,now)};
}

function validatePoster(store:Store,url:string) {
  if(url==='') return;
  const id=typeof url==='string' && posterPath.exec(url)?.[1];
  check(id && store.db.prepare('SELECT 1 FROM event_posters WHERE id=?').get(id),'请先上传活动海报');
}

function validateEvent(store:Store,e:Activity) {
  check(fields(e,['id','title','rules','poster','enabled','start','end','link','minLevel','wins','dungeon','cost','rewards'])
    && typeof e.id==='string' && typeof e.enabled==='boolean','活动信息无效');
  for(const [text,n] of [[e.title,32],[e.rules,1000]] as const) {
    check(typeof text==='string' && text.trim() && [...text].length<=n && !/[\p{Bidi_Control}\x00]/u.test(text),'请检查活动名称与规则');
  }
  validatePoster(store,e.poster);
  check(typeof e.link==='string' && Object.prototype.hasOwnProperty.call(eventLinks,e.link),'活动入口无效');
  check([e.start,e.end].every(n=>amount(n,Date.parse('9999-12-31T23:59:59.999+08:00'),0)) && (!e.end || e.start<e.end),'请检查活动时间');
  check(amount(e.minLevel,limits.level,0) && amount(e.wins,9999,0) &&
    (e.dungeon==='' || (e.wins>0 && maps.some(d=>d.id===e.dungeon))),'等级或通关条件无效');
  check(Array.isArray(e.rewards),'奖励格式无效');
  if(e.rewards.length) {
    check(e.rewards.every(row=>fields(row,['key','count','bound'])),'请使用基础奖励物品');
    validateRewards(store,e.rewards);
  } else check(!e.wins && !e.minLevel && e.cost===null,'未设奖励的活动不能扣费或设置领奖门槛');
  if(e.cost!==null) {
    const item=catalogFor(store).keyed.get(e.cost?.key);
    check(fields(e.cost,['key','count']) && amount(e.cost.count) && item?.stack &&
      !item.retired && item.kind!=='egg','消耗物品或数量无效');
  }
}

export function saveEventProgram(store:Store,input:Edit) {
  store.transaction(()=>{
    const p=program(store);
    check(input?.revision===p.revision,'活动已更新，请刷新后重试');
    if('event' in input) {
      check(fields(input,['revision','event']),'活动参数无效');
      const e=input.event;
      validateEvent(store,e);
      const next={...e,id:e.id||randomUUID(),title:e.title.trim(),rules:e.rules.trim()};
      if(!e.id) p.events.push(next);
      else {
        const i=p.events.findIndex(item=>item.id===e.id);
        const old=p.events[i];
        check(old,'找不到活动');
        if(e.dungeon!==old.dungeon || e.start!==old.start) {
          store.db.prepare('UPDATE event_progress SET wins=0 WHERE event_id=? AND claimed_at IS NULL').run(e.id);
        }
        p.events[i]=next;
      }
    } else {
      check(fields(input,['revision','slots','salePoster']) && Array.isArray(input.slots) && input.slots.length===4 &&
        input.slots.every(slot=>slot===null || slot==='sale' || p.events.some(e=>e.id===slot)),'请为四个海报位选择有效活动');
      validatePoster(store,input.salePoster);
      p.slots=input.slots;
      p.salePoster=input.salePoster;
    }
    const {revision,...body}=p;
    store.db.prepare(`INSERT INTO event_program(id,revision,body) VALUES(1,?,?)
      ON CONFLICT(id) DO UPDATE SET revision=excluded.revision, body=excluded.body`).run(revision+1,JSON.stringify(body));
  });
}

// Runs inside the final boss transaction, once per eligible player and completed expedition.
export function recordEventClear(store:Store,user:string,dungeon:string,now:number) {
  for(const e of program(store).events) {
    if(!open(e,now) || !e.wins || (e.dungeon && e.dungeon!==dungeon)) continue;
    store.db.prepare(`INSERT INTO event_progress(user_id,event_id,wins) VALUES(?,?,1)
      ON CONFLICT(user_id,event_id) DO UPDATE SET wins=wins+1 WHERE claimed_at IS NULL AND wins<?`).run(user,e.id,e.wins);
  }
}

export function eventBoard(store:Store,user:string,now=Date.now()):EventBoard {
  const p=program(store), sale=saleInfo(store,p,now);
  const progress=new Map(store.db.prepare('SELECT event_id,wins,claimed_at FROM event_progress WHERE user_id=?')
    .all(user).map(r=>[String(r.event_id),r]));
  const muted=!!store.db.prepare('SELECT muted FROM event_preferences WHERE user_id=?').get(user)?.muted;
  const events=p.events.filter(e=>open(e,now)).map(e=>{
    const row=progress.get(e.id);
    return {...e,progress:Number(row?.wins??0),claimed:row?.claimed_at!=null,
      dungeonName:maps.find(d=>d.id===e.dungeon)?.name??'任意副本'};
  });
  const visibleSale=sale.enabled && (sale.active || now<sale.startsAt) ? sale : null;
  const slots=p.slots.map(slot=>(slot==='sale'?visibleSale:events.some(e=>e.id===slot))?slot:null);
  return {revision:p.revision,muted,events,slots,sale:visibleSale};
}

export function setEventPreference(store:Store,user:string,input:{muted:boolean}) {
  check(fields(input,['muted']) && typeof input.muted==='boolean','活动提醒设置无效');
  store.db.prepare(`INSERT INTO event_preferences(user_id,muted) VALUES(?,?)
    ON CONFLICT(user_id) DO UPDATE SET muted=excluded.muted`).run(user,Number(input.muted));
}

export function claimEvent(store:Store,user:string,input:{id:string;revision:number},now=Date.now()) {
  check(fields(input,['id','revision']) && typeof input.id==='string','活动领取参数无效');
  return store.transaction(()=>{
    const plan=program(store);
    check(input.revision===plan.revision,'活动已更新，请重新查看条件');
    const e=plan.events.find(row=>row.id===input.id);
    check(e && open(e,now) && e.rewards.length,'活动未开始、已结束或未设置奖励');
    const row=store.db.prepare('SELECT wins,claimed_at FROM event_progress WHERE user_id=? AND event_id=?').get(user,e.id);
    if(row?.claimed_at!=null) return {claimed:false,overflow:false,message:'已领取过本期奖励'};
    assertIdle(store,user);
    validateEvent(store,e);
    const p=store.profile(user), before=walletSnapshot(p);
    check(p.level>=e.minLevel && Number(row?.wins??0)>=e.wins,'尚未达到活动条件');
    const {data,keyed}=catalogFor(store);
    if(e.cost) {
      const {key,count}=e.cost;
      check(owned(p,key)>=count,'兑换物品或余额不足');
      if(keyed.get(key)!.kind==='currency') p[key.split(':')[1] as Money]-=count;
      else {
        const bound=Math.min(boundCount(p,key),count);
        if(bound) withdraw(p,data.items,{key,count:bound},true);
        if(count>bound) withdraw(p,data.items,{key,count:count-bound},false);
      }
    }
    const excess:Attachment[]=[];
    for(const reward of e.rewards) receive(p,data.items,reward,excess);
    storeOverflow(store,user,excess);
    store.save(user,p);
    store.db.prepare(`INSERT INTO event_progress(user_id,event_id,claimed_at) VALUES(?,?,?)
      ON CONFLICT(user_id,event_id) DO UPDATE SET claimed_at=excluded.claimed_at`).run(user,e.id,now);
    store.db.prepare('INSERT INTO ledger(user,source,item,previous,balance,created) VALUES(?,?,?,?,?,?)')
      .run(user,'event:'+e.id,JSON.stringify({title:e.title,rewards:e.rewards,cost:e.cost}),JSON.stringify(before),JSON.stringify(walletSnapshot(p)),now);
    return {claimed:true,overflow:!!excess.length,message:excess.length?'领取成功，超出的物品已寄至邮箱':'活动奖励已领取'};
  });
}

// Accept only bounded, browser-encoded JPEGs. Never serve a caller-provided filename or MIME type.
function validJpeg(bytes:Buffer) {
  if(bytes.length<32 || bytes.readUInt16BE(0)!==0xffd8 || bytes.readUInt16BE(bytes.length-2)!==0xffd9) return false;
  let framed=false;
  for(let i=2;i+4<bytes.length;) {
    if(bytes[i]!==0xff) return false;
    const marker=bytes[i+1], length=bytes.readUInt16BE(i+2);
    if(length<2 || i+2+length>=bytes.length) return false;
    if(marker===0xc0 || marker===0xc2) {
      if(framed || length<11) return false;
      const height=bytes.readUInt16BE(i+5),width=bytes.readUInt16BE(i+7);
      if(!width || !height || width>2400 || height>1600) return false;
      framed=true;
    }
    if(marker===0xda) return framed && length>=8;
    i+=2+length;
  }
  return false;
}

export function uploadPoster(store:Store,input:{image:string}) {
  const prefix='data:image/jpeg;base64,';
  check(fields(input,['image']) && typeof input.image==='string' && input.image.startsWith(prefix),'请上传 JPG 海报');
  const text=input.image.slice(prefix.length), bytes=Buffer.from(text,'base64');
  check(bytes.length<=1048576 && bytes.toString('base64')===text && validJpeg(bytes),'海报应为 1 MB 以内的有效 JPG 图片');
  const id=createHash('sha256').update(bytes).digest('hex');
  store.db.prepare('INSERT OR IGNORE INTO event_posters(id,jpeg,created) VALUES(?,?,?)').run(id,bytes,Date.now());
  return {url:'/api/posters/'+id+'.jpg'};
}

export function getPoster(store:Store,url:string) {
  const match=posterPath.exec(url);
  if(!match) return;
  return store.db.prepare('SELECT jpeg FROM event_posters WHERE id=?').get(match[1]!)?.jpeg as Uint8Array|undefined;
}
