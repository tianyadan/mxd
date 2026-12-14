import { randomUUID } from 'node:crypto';
import { dungeons, requiredLevel } from '../assets/scripts/online/arena-data';
import type { Difficulty } from '../assets/scripts/online/arena';
import { awardXp, clearXp } from '../assets/scripts/online/experience';
import { clearGold, type Profile } from '../assets/scripts/online/progression';
import { orbReward } from '../assets/scripts/online/orbs';
import { questGroups, type Quest, type QuestBoard, type QuestViewData } from '../assets/scripts/online/quests';
import type { Attachment } from '../assets/scripts/online/market';
import { amount, catalogFor, check, fields } from './catalog';
import { receive } from './trade';
import { storeOverflow } from './overflow';
import type { Store } from './store';

const maps=dungeons.map(({id,name})=>({id,name}));
const modes={easy:'简单',normal:'普通',hard:'困难'};
const dayMs=86400000;
const day=(now:number)=>Math.floor((now+8*3600000)/dayMs);
const defaultQuest:Quest={id:'',group:'main',title:'',description:'',target:1,dungeon:'',difficulty:'',
  enabled:true,prerequisite:'',start:0,end:0,xp:0,gold:0,items:[]};

function campaign() {
  const list:Quest[]=[];
  for(const difficulty of Object.keys(modes) as Difficulty[]) {
    let previous=difficulty==='easy'?'':(difficulty==='normal'?'easy-':'normal-')+maps[0]!.id;
    for(const map of dungeons) {
      const level=requiredLevel(map,difficulty);
      const id=difficulty+'-'+map.id;
      list.push({...defaultQuest,id,dungeon:map.id,difficulty,prerequisite:previous,
        title:map.name+' · '+modes[difficulty],description:map.story,
        xp:Math.round(clearXp(level,difficulty)*3/7),gold:clearGold(level,difficulty,false)});
      previous=id;
    }
  }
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
      check(fields(row,['key','count','bound'])&&item&&item.key!=='outfit:01'&&!['currency','egg','gift'].includes(item.kind)&&
        !seen.has(item.key)&&amount(row.count,item.stack?9999:1)&&typeof row.bound==='boolean','任务物品或数量无效');
      seen.add(item.key);
    }
    const updated={...q,id:q.id||randomUUID(),title:q.title.trim(),description:q.description.trim()};
    store.db.prepare('INSERT INTO quest_edits(code,body,created) VALUES(?,?,?)')
      .run(updated.id,JSON.stringify(updated),Date.now());
  });
}

export function questBoard(store:Store,id:string,now=Date.now()):QuestBoard {
  const {quests,dungeons}=adminQuests(store);
  const today=day(now);
  const progress=new Map(store.db.prepare('SELECT * FROM quest_progress WHERE user_id=? AND period IN (0,?)')
    .all(id,today).map(row=>[row.quest+'@'+row.period,row]));
  const state=new Map(quests.map(q=>[q.id,progress.get(q.id+'@'+(q.group==='daily'?today:0))]));
  return {now,dungeons,quests:quests.filter(q=>q.enabled).map((q):QuestViewData=>{
    const row=state.get(q.id);
    const status=row?.completed?'done':q.end && now>=q.end?'expired':now<q.start?'upcoming':
      q.prerequisite && !state.get(q.prerequisite)?.completed?'locked':'active';
    return {...q,status,progress:status==='done'?q.target:Math.min(q.target,Number(row?.progress??0))};
  })};
}

// Called inside the same room transaction as the final boss receipt. Freeze
// prerequisites before applying the event so one win cannot clear a chain.
export function onVictory(store:Store,id:string,p:Profile,dungeon:string,difficulty:Difficulty,now:number) {
  const {quests}=questBoard(store,id,now);
  const record=store.db.prepare('INSERT OR REPLACE INTO quest_progress(user_id,quest,period,progress,completed) VALUES(?,?,?,?,?)');
  const excess:Attachment[]=[], completed:string[]=[];
  let xp=0, gold=0, orbCount=0;
  for(const q of quests) {
    if(q.status!=='active'||(q.dungeon && q.dungeon!==dungeon)||(q.difficulty && q.difficulty!==difficulty)) continue;
    const count=Math.min(q.target,q.progress+1), done=count===q.target;
    record.run(id,q.id,q.group==='daily'?day(now):0,count,Number(done));
    if(!done) continue;
    completed.push(q.id);
    xp+=awardXp(p,q.xp);
    p.gold+=q.gold;
    gold+=q.gold;
    if(orbReward(p,'quest')) orbCount++;
    for(const a of q.items) receive(p,catalogFor(store).data.items,a,excess);
  }
  storeOverflow(store,id,excess);
  return {completed,xp,gold,...(orbCount?{orbCount}:{})};
}
