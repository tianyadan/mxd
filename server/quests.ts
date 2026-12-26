import { recordEventClear } from './events';
import { randomUUID } from 'node:crypto';
import { dungeons, dungeonModes, requiredLevel } from '../assets/scripts/online/arena-data';
import type { Difficulty } from '../assets/scripts/online/arena';
import { awardXp, clearXp, totalXp } from '../assets/scripts/online/experience';
import { clearGold, walletSnapshot, type Profile } from '../assets/scripts/online/progression';
import { orbReward, orbUnlock } from '../assets/scripts/online/orbs';
import { needsMentor } from './journey';
import { firstBossQuest, firstDuelExperience, firstDuelId, questGroups, questKey, type Quest, type QuestBoard, type QuestClaim, type QuestViewData } from '../assets/scripts/online/quests';
import type { Attachment } from '../assets/scripts/online/market';
import { amount, catalogFor, check, fields } from './catalog';
import { receive } from './trade';
import { storeOverflow } from './overflow';
import { assertIdle } from './post';
import type { Store } from './store';

const maps=dungeons.map(({id,name})=>({id,name}));
const modes={easy:'简单',normal:'普通',hard:'困难'};
const dayMs=86400000;
const day=(now:number)=>Math.floor((now+8*3600000)/dayMs);
const defaultQuest:Quest={id:'',group:'main',title:'',description:'',target:1,dungeon:'',difficulty:'',
  enabled:true,prerequisite:'',start:0,end:0,xp:0,gold:0,items:[]};
const firstDuel:Quest={...defaultQuest,id:firstDuelId,group:'side',title:'初试锋芒',
  description:'在星铃教练的教学赛中至少发射一次并完成对战。胜负都算，中途退出不计。',xp:firstDuelExperience};

function campaign() {
  const list:Quest[]=[];
  for(const difficulty of Object.keys(modes) as Difficulty[]) {
    let previous=difficulty==='easy'?'':(difficulty==='normal'?'easy-':'normal-')+maps[0]!.id;
    for(const map of dungeons) {
      if(!dungeonModes(map).includes(difficulty)) continue;
      const level=requiredLevel(map,difficulty);
      const id=difficulty+'-'+map.id;
      list.push({...defaultQuest,id,dungeon:map.id,difficulty,prerequisite:previous,
        title:map.name+' · '+modes[difficulty],description:map.story,
        xp:Math.round(clearXp(level,difficulty)*3/7),gold:clearGold(level,difficulty,false)});
      previous=id;
    }
  }
  const opening=list.find(q=>q.id===firstBossQuest)!;
  opening.title='新芽启程';
  opening.gold+=1000;
  opening.items=[{key:'material:sand',count:5,bound:true}];
  return list.concat([
    {...defaultQuest,id:'side-sprout',group:'side',title:'再访芽田',description:'带新伙伴回到最初的芽田，再把这片土地照看一遍。',
      dungeon:dungeons[0]!.id,target:2,xp:60,gold:80},
    {...defaultQuest,id:'daily-trek',group:'daily',title:'营地巡游',description:'完成三次冒险，写下今天的巡游日记。',target:3,xp:100,gold:150},
    {...defaultQuest,id:'event-badge',group:'event',title:'守林人试炼',description:'在普通难度累计通关五次，接受守林人的谢礼。',
      difficulty:'normal',target:5,xp:500,gold:400},
  ]);
}
const defaults=campaign();
export function seedQuests(store:Store,now:number) {
  // Persist the opening window once so a restart never extends an event.
  const id='limited-first-week';
  if(!store.db.prepare('SELECT 1 FROM quest_edits WHERE code=?').get(id)) {
    const q:Quest={...defaultQuest,id,group:'limited',title:'启程七日',description:'启程周内累计完成七次正式远征。',
      start:now,end:now+7*dayMs,target:7,xp:300,gold:300};
    store.db.prepare('INSERT INTO quest_edits(code,body,created) VALUES(?,?,?)').run(id,JSON.stringify(q),now);
  }
}
export function questRevision(store:Store) {
  return Number(store.db.prepare('SELECT max(revision) AS n FROM quest_edits').get()!.n??0);
}
export function adminQuests(store:Store) {
  const byId=new Map(defaults.map(q=>[q.id,q]));
  for(const row of store.db.prepare('SELECT code,body FROM quest_edits ORDER BY revision').all())
    byId.set(String(row.code),JSON.parse(String(row.body)));
  return {revision:questRevision(store),quests:[...byId.values()],dungeons:maps};
}
const validText=(s:unknown,n:number)=>typeof s==='string'&&!!s.trim()&&[...s].length<=n&&!/[\p{Bidi_Control}\x00]/u.test(s);
export function saveQuest(store:Store,input:{revision:number;quest:Quest}) {
  store.transaction(()=>{
    const {revision,quests}=adminQuests(store);
    check(input?.revision===revision,'任务配置已更新，请刷新后重试');
    const q=input.quest;
    check(fields(q,Object.keys(defaultQuest)) && typeof q.id==='string' &&
      (!q.id||quests.some(t=>t.id===q.id)) && typeof q.enabled==='boolean' &&
      typeof q.group==='string' && Object.prototype.hasOwnProperty.call(questGroups,q.group),'任务编号或类型无效');
    check(validText(q.title,30)&&validText(q.description,300),'请检查任务名称和描述');
    check((q.dungeon===''||maps.some(d=>d.id===q.dungeon)) && typeof q.difficulty==='string' &&
      (!q.difficulty||Object.prototype.hasOwnProperty.call(modes,q.difficulty)) && amount(q.target),'请检查副本、难度和目标次数');
    if(q.dungeon && q.difficulty) check(dungeonModes({id:q.dungeon}).includes(q.difficulty),'该副本未开放此难度');
    check(amount(q.start,8640000000000000,0) && amount(q.end,8640000000000000,0) &&
      (!q.end||q.start<q.end) && (q.group!=='limited'||q.end),'请检查任务时间');
    const byId=new Map(quests.map(t=>[t.id,t]));
    const prev=new Set([q.id]);
    check(typeof q.prerequisite==='string','前置任务无效');
    for(let id=q.prerequisite;id;id=byId.get(id)!.prerequisite) {
      check(byId.has(id)&&!prev.has(id),'前置任务不存在或形成循环');
      prev.add(id);
    }
    check(amount(q.xp,10000000,0)&&amount(q.gold,10000000,0)&&Array.isArray(q.items)&&q.items.length<=8&&
      (q.xp||q.gold||q.items.length),'请设置有效奖励');
    const {keyed}=catalogFor(store), seen=new Set<string>();
    for(const row of q.items) {
      const item=keyed.get(row?.key);
      check(fields(row,['key','count','bound'])&&item&&!item.retired&&item.key!=='outfit:01'&&!['currency','egg','gift'].includes(item.kind)&&
        !seen.has(item.key)&&amount(row.count,item.stack?9999:1)&&typeof row.bound==='boolean','任务物品或数量无效');
      seen.add(item.key);
    }
    const updated={...q,id:q.id||randomUUID(),title:q.title.trim(),description:q.description.trim()};
    store.db.prepare('INSERT INTO quest_edits(code,body,created) VALUES(?,?,?)')
      .run(updated.id,JSON.stringify(updated),Date.now());
  });
}

function currentQuests(store:Store,id:string,now:number):QuestViewData[] {
  const {quests}=adminQuests(store);
  const today=day(now);
  const progress=new Map(store.db.prepare('SELECT * FROM quest_progress WHERE user_id=? AND period IN (0,?)')
    .all(id,today).map(row=>[row.quest+'@'+row.period,row]));
  // Show the side quest on registration. Only onFirstDuel may advance it.
  if(progress.get(firstDuelId+'@0')?.completed || needsMentor(store,id)) quests.unshift(firstDuel);
  const period=(q:Quest)=>q.group==='daily'?today:0;
  const state=new Map(quests.map(q=>[q.id,progress.get(q.id+'@'+period(q))]));
  // Old editor overrides remain available to administrators. Pending awards
  // are restored separately, even for a route retired after completion.
  return quests.filter(q=>q.enabled && (!q.dungeon || !q.difficulty ||
    dungeonModes({id:q.dungeon}).includes(q.difficulty))).map(q=>{
    const row=state.get(q.id);
    const status=row?.completed?'done':q.end && now>=q.end?'expired':now<q.start?'upcoming':
      q.prerequisite && !state.get(q.prerequisite)?.completed &&
      !(q.prerequisite==='hard-first-seed' && state.get('normal-first-seed')?.completed)?'locked':'active';
    return {...q,period:period(q),status,progress:status==='done'?q.target:Math.min(q.target,Number(row?.progress??0))};
  });
}

export function questClaimable(store:Store,id:string) {
  return Number(store.db.prepare('SELECT count(*) n FROM quest_pending WHERE user_id=?').get(id)!.n);
}

export function questBoard(store:Store,id:string,now=Date.now()):QuestBoard {
  const pending=new Map<string,QuestViewData>();
  for(const row of store.db.prepare('SELECT body FROM quest_pending WHERE user_id=? ORDER BY period').all(id)) {
    const q=JSON.parse(String(row.body)) as QuestViewData;
    pending.set(questKey(q),q);
  }
  const quests=currentQuests(store,id,now).map(q=>{
    const key=questKey(q), saved=pending.get(key);
    pending.delete(key);
    return saved??q;
  });
  // Keep yesterday's awards and those from quests retired by an administrator.
  return {now,dungeons:maps,quests:quests.concat([...pending.values()])};
}

function saveAward(store:Store,id:string,q:Quest,period:number,now:number,orbBonus:boolean) {
  const award:QuestViewData={...q,period,progress:q.target,status:'claimable',completedAt:now,orbBonus};
  store.db.prepare('INSERT INTO quest_pending(user_id,quest,period,body) VALUES(?,?,?,?)')
    .run(id,q.id,period,JSON.stringify(award));
}

// Called only from the server's tutorial completion transaction.
export function onFirstDuel(store:Store,id:string,now:number) {
  const result=store.db.prepare(`INSERT INTO quest_progress(user_id,quest,period,progress,completed)
    VALUES(?,?,0,1,1) ON CONFLICT(user_id,quest,period) DO NOTHING`).run(id,firstDuelId);
  if(result.changes) saveAward(store,id,firstDuel,0,now,false);
}

// Called inside the same room transaction as the final boss receipt. Freeze
// prerequisites before applying the event so one win cannot clear a chain.
export function onVictory(store:Store,id:string,p:Readonly<Profile>,dungeon:string,difficulty:Difficulty,now:number) {
  recordEventClear(store,id,dungeon,now);
  const quests=currentQuests(store,id,now);
  const record=store.db.prepare(`INSERT INTO quest_progress(user_id,quest,period,progress,completed) VALUES(?,?,?,?,?)
    ON CONFLICT(user_id,quest,period) DO UPDATE SET progress=excluded.progress,completed=excluded.completed
    WHERE quest_progress.completed=0`);
  const completed:string[]=[];
  for(const q of quests) {
    if(q.id===firstDuelId||q.status!=='active'||(q.dungeon && q.dungeon!==dungeon)||(q.difficulty && q.difficulty!==difficulty)) continue;
    const count=Math.min(q.target,q.progress+1), done=count===q.target;
    const result=record.run(id,q.id,q.period,count,Number(done));
    if(!done||!result.changes) continue;
    completed.push(q.id);
    // Include a level-up from this quest, but don't turn low-level awards into orbs by waiting.
    const orbBonus=totalXp(p.level)+p.xp+q.xp>=totalXp(orbUnlock);
    saveAward(store,id,q,q.period,now,orbBonus);
  }
  return {completed};
}

export function claimQuest(store:Store,user:string,input:QuestClaim) {
  check(fields(input,['id','period']) && typeof input.id==='string' && /^[a-z0-9-]{1,128}$/.test(input.id) &&
    amount(input.period,Number.MAX_SAFE_INTEGER,0),'任务领取参数无效');
  const {id,period}=input;
  return store.transaction(()=>{
    // The exact account, quest and day are the idempotency key. A failed write also rolls back the delete.
    const row=store.db.prepare('DELETE FROM quest_pending WHERE user_id=? AND quest=? AND period=? RETURNING body')
      .get(user,id,period);
    if(!row) {
      const progress=store.db.prepare('SELECT completed FROM quest_progress WHERE user_id=? AND quest=? AND period=?')
        .get(user,id,period);
      check(progress?.completed,'该任务尚未完成');
      return {claimed:false,overflow:false,message:'该任务奖励已领取'};
    }
    assertIdle(store,user);
    const q=JSON.parse(String(row.body)) as QuestViewData;
    const p=store.profile(user),before=walletSnapshot(p);
    const xp=awardXp(p,q.xp);
    p.gold+=q.gold;
    const orb=q.orbBonus?orbReward(p,'quest'):'';
    const excess:Attachment[]=[],{data,keyed}=catalogFor(store);
    for(const a of q.items) receive(p,data.items,a,excess);
    storeOverflow(store,user,excess);
    store.save(user,p);
    const receipt={id,period,xp,gold:q.gold,orb,items:q.items};
    store.db.prepare('INSERT INTO ledger(user,source,item,previous,balance,created) VALUES(?,?,?,?,?,?)')
      .run(user,'quest:'+questKey(input),JSON.stringify(receipt),JSON.stringify(before),JSON.stringify(walletSnapshot(p)),Date.now());
    const rewards=[xp?'经验 +'+xp:'',q.gold?'金币 +'+q.gold:'',...q.items.map(a=>keyed.get(a.key)!.name+' ×'+a.count),orb];
    const overflow=excess.length>0;
    const message=overflow?'奖励已领取，背包放不下的物品已寄到邮箱，请在 7 天内领取。':
      '已领取「'+q.title+'」　'+rewards.filter(Boolean).join(' · ');
    return {claimed:true,overflow,message};
  });
}
