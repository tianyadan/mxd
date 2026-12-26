import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { dungeons } from '../assets/scripts/online/arena-data';
import { xpNeeded } from '../assets/scripts/online/experience';
import { questGroups, type Quest } from '../assets/scripts/online/quests';
import { bagLimits, bagSize, boundCount } from '../assets/scripts/online/market';
import { Store } from '../server/store';
import { journalTasks } from '../web/quests';
import { Camp } from '../server/camp';
import { catalogFor } from '../server/catalog';
import { adminQuests, claimQuest, onFirstDuel, questBoard, onVictory, saveQuest } from '../server/quests';

const now=Date.UTC(2026,11,13,15,50);
async function fixture(t:TestContext) {
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const camp=new Camp(store,()=>now);
  const id=store.authenticate(await store.register('采星','123456','female'));
  const profile=()=>store.profile(id);
  const list=()=>adminQuests(store);
  const board=(time=now)=>questBoard(store,id,time).quests;
  const edit=(quest:Quest)=>saveQuest(store,{revision:list().revision,quest});
  const victory=(time=now,map='first-seed',difficulty:'easy'|'normal'|'hard'='easy')=>store.transaction(()=>{
    const p=profile();
    const result=onVictory(store,id,p,map,difficulty,time);
    store.save(id,p);
    return result;
  });
  const claim=(quest:string,period=0)=>claimQuest(store,id,{id:quest,period});
  return {store,camp,id,board,list,edit,profile,victory,claim};
}

test('任务日志保留进行中和跨日待领奖励，领取后隐藏已完成的任务', async t=>{
  const {board,victory,claim}=await fixture(t);
  const tomorrow=now+86400000;
  for (let i=0;i<3;i++) victory();
  const pending=journalTasks(board(tomorrow));
  assert.ok(pending.some(q=>q.status==='locked'));
  assert.ok(journalTasks(board(now-1)).some(q=>q.status==='upcoming'));
  assert.ok(!journalTasks(board(now+8*86400000)).some(q=>q.group==='limited'));
  const daily=pending.filter(q=>q.group==='daily');
  const yesterday=daily.find(q=>q.status==='claimable')!;
  const today=daily.find(q=>q.status==='active')!;
  assert.equal(yesterday.period+1,today.period);
  assert.equal(claim(yesterday.id,yesterday.period).claimed,true);
  assert.deepEqual(journalTasks(board(tomorrow)).filter(q=>q.group==='daily'),[today]);
  assert.equal(claim('easy-first-seed').claimed,true);
  assert.equal(journalTasks(board(tomorrow)).some(q=>q.id==='easy-first-seed'),false);
});

test('主线覆盖全部副本开放难度，前置条件、生效窗口、完成记录和每日零点独立',async t=>{
  const {board,victory,claim,profile,camp,id}=await fixture(t);
  const main=board().filter(q=>q.group==='main');
  assert.equal(main.length,3*dungeons.length-1);
  assert.deepEqual(new Set(board().map(q=>q.group)),new Set(Object.keys(questGroups)));
  for(const difficulty of ['easy','normal','hard'])
    assert.deepEqual(main.filter(q=>q.difficulty===difficulty).map(q=>q.dungeon),dungeons.filter(d=>difficulty!=='hard'||d.id!=='first-seed').map(d=>d.id));
  assert.equal(main.filter(q=>q.status==='active').length,1);
  assert.equal(board(now-1).find(q=>q.group==='limited')!.status,'upcoming');
  assert.equal(board(now+7*86400000).find(q=>q.group==='limited')!.status,'expired');
  const [first,next]=main;
  const start=profile();
  assert.deepEqual(victory(),{completed:[first!.id]});
  assert.deepEqual(profile(),start);
  assert.equal(camp.state(id).questClaimable,1);
  assert.equal(board().find(q=>q.id===first!.id)!.status,'claimable');
  assert.equal(board().find(q=>q.id===next!.id)!.status,'active');
  assert.equal(board().find(q=>q.id==='normal-first-seed')!.status,'active');
  assert.deepEqual(victory().completed,['side-sprout']);
  assert.deepEqual(victory().completed,['daily-trek']);
  assert.deepEqual(victory().completed,[]);
  const midnight=Date.UTC(2026,11,13,16);
  const yesterday=board(midnight-1).find(q=>q.group==='daily')!;
  assert.equal(yesterday.status,'claimable');
  const today=board(midnight).find(q=>q.group==='daily'&&q.status==='active')!;
  assert.equal(today.progress,0);
  assert.equal(today.period,yesterday.period+1);
  assert.equal(board(midnight).find(q=>q.id===first!.id)!.status,'claimable');
  assert.deepEqual(victory(midnight,next!.dungeon).completed,[next!.id]);
  assert.deepEqual(victory(midnight,'first-seed','normal').completed,['normal-first-seed']);
  assert.deepEqual(victory(midnight,'mushroom-crossing','hard').completed,['hard-mushroom-crossing','daily-trek','limited-first-week']);
  assert.deepEqual(profile(),start);
  assert.equal(camp.state(id).questClaimable,8);
  assert.equal(board(midnight).filter(q=>q.group==='daily'&&q.status==='claimable').length,2);
  assert.equal(board(now+7*86400000).find(q=>q.group==='limited')!.status,'claimable');
  assert.throws(()=>claim('daily-trek',yesterday.period-1),/未完成/);
  assert.equal(claim('daily-trek',yesterday.period).claimed,true);
  assert.equal(claim('daily-trek',yesterday.period).claimed,false);
  assert.deepEqual(board(midnight).filter(q=>q.group==='daily').map(q=>q.period),[today.period]);
  assert.equal(claim('daily-trek',today.period).claimed,true);
  assert.equal(profile().gold,start.gold+300);
  assert.equal(board(midnight).find(q=>q.group==='daily')!.status,'done');
  assert.equal(claim(first!.id).claimed,true);
  assert.equal(profile().gold,start.gold+300+1060);
  assert.equal(profile().sand,start.sand+5);
  assert.equal(boundCount(profile(),'material:sand'),boundCount(start,'material:sand')+5);
  assert.equal(camp.state(id).questClaimable,5);
});

test('后台版本冲突、前置循环、虚构物品与非法奖励均拒绝，停用后不在玩家端显示',async t=>{
  const {store,camp,id,list,edit,board}=await fixture(t);
  const {revision,quests}=list(), first=quests[0]!;
  const reward={key:'weapon:04',count:1,bound:false};
  for(const patch of [{id:'unknown'},{title:' '},{target:0},{description:'x'.repeat(301)},{group:'limited' as const},
    {xp:0,gold:0,items:[]},{prerequisite:quests[1]!.id},{items:[reward,reward]},{items:[{...reward,count:2}]},
    ...['unknown','currency:gold','egg:01','gift'].map(key=>({items:[{...reward,key}]}))]) {
    assert.throws(()=>edit({...first,...patch}));
    assert.equal(list().revision,revision);
  }
  edit({...first,enabled:false});
  assert.equal(camp.state(id).questRevision,revision+1);
  assert(!board().some(q=>q.id===first.id));
  assert.throws(()=>saveQuest(store,{revision,quest:first}),/更新/);
});

test('达成时冻结奖励，手动领取才发放，修改或停用不吞奖，单场胜利不能穿透两层前置',async t=>{
  const {store,list,edit,board,victory,profile,claim}=await fixture(t);
  const q:Quest={...list().quests[0]!,id:'',group:'event',title:'夏日心愿',xp:50,gold:17,items:[
    {key:'piece:hat:17',count:1,bound:true},{key:'weapon:04',count:1,bound:false},
    {key:'potion:2',count:7,bound:false}]};
  edit(q);
  const first=list().quests.slice(-1)[0]!;
  edit({...q,title:'第二步',prerequisite:first.id,items:[]});
  const second=list().quests.slice(-1)[0]!;
  const start=profile();
  assert.throws(()=>store.transaction(()=>{victory();throw Error('rollback');}),/rollback/);
  assert.deepEqual(profile(),start);
  assert.equal(board().find(x=>x.id===first.id)!.progress,0);
  const won=victory();
  assert(won.completed.includes(first.id)&&!won.completed.includes(second.id));
  assert.deepEqual(profile(),start);
  edit({...first,description:'更新说明',xp:1000,target:2,items:[],enabled:false});
  const waiting=board().find(x=>x.id===first.id)!;
  assert.equal(waiting.status,'claimable');
  assert.equal(waiting.xp,50);
  assert.equal(waiting.target,1);
  assert.deepEqual(waiting.items,q.items);
  assert.equal(claim(first.id).claimed,true);
  assert.equal(profile().gold,start.gold+17);
  assert.equal(profile().xp,50);
  assert.equal(boundCount(profile(),'piece:hat:17'),1);
  assert.equal(profile().weapons['04']!.bound,false);
  assert.equal(profile().trade.potions[1],7);
  assert(!board().some(x=>x.id===first.id));
  edit({...first,description:'更新说明',xp:1000,target:2});
  assert.equal(claim(first.id).claimed,false);
  const later=victory();
  assert(!later.completed.includes(first.id)&&later.completed.includes(second.id));
  assert.equal(profile().trade.potions[1],7);
});

test('注册自动接取教学赛任务，重复达成和切换账号不会重复发奖',async t=>{
  const {store,id,camp,board,profile,claim}=await fixture(t);
  const duel=()=>board().find(q=>q.id==='first-duel');
  assert.equal(duel()?.status,'active');
  assert.equal(duel()?.progress,0);
  assert.throws(()=>claim('first-duel'),/未完成/);
  const before=profile();
  store.transaction(()=>{onFirstDuel(store,id,now);onFirstDuel(store,id,now);});
  assert.equal(duel()?.status,'claimable');
  assert.equal(camp.state(id).questClaimable,1);
  assert.deepEqual(profile(),before);
  const forged={id:'first-duel',period:0,xp:10};
  assert.throws(()=>claimQuest(store,id,forged),/参数/);
  assert.throws(()=>claimQuest(store,id,{id:'first-duel',period:-1}),/参数/);
  assert.throws(()=>claimQuest(store,'other',{id:'first-duel',period:0}),/未完成/);
  assert.equal(claim('first-duel').claimed,true);
  assert.equal(duel()?.status,'done');
  assert.deepEqual([profile().level,profile().xp],[2,0]);
  const after=profile();
  store.transaction(()=>onFirstDuel(store,id,now));
  assert.equal(claim('first-duel').claimed,false);
  assert.equal(camp.state(id).questClaimable,0);
  assert.deepEqual(profile(),after);
});

test('升级 v17 旧服保留已发奖励和未完成进度，重启后仍能领取新达成任务一次',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'quest-v17-')), path=join(dir,'test.sqlite');
  let store=new Store(path);
  t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
  const id=store.authenticate(await store.register('旧服任务','123456','male'));
  const before=store.profile(id);
  store.db.prepare("INSERT INTO quest_progress VALUES(?,'easy-first-seed',0,1,1),(?,'side-sprout',0,1,0)").run(id,id);
  store.db.exec('DROP TABLE quest_pending; PRAGMA user_version=17;');
  store.close();
  store=new Store(path);
  const camp=new Camp(store,()=>now);
  assert.equal(camp.state(id).questClaimable,0);
  const first=()=>claimQuest(store,id,{id:'easy-first-seed',period:0});
  assert.equal(first().claimed,false);
  assert.equal(questBoard(store,id,now).quests.find(q=>q.id==='easy-first-seed')!.status,'done');
  const result=store.transaction(()=>onVictory(store,id,before,'first-seed','easy',now));
  assert.deepEqual(result.completed,['side-sprout']);
  assert.equal(camp.state(id).questClaimable,1);
  store.close();
  store=new Store(path);
  assert.deepEqual(store.profile(id),before);
  const side=()=>claimQuest(store,id,{id:'side-sprout',period:0});
  assert.equal(side().claimed,true);
  store.close();
  store=new Store(path);
  assert.equal(side().claimed,false);
  assert.equal(first().claimed,false);
  assert.equal(store.profile(id).gold,before.gold+80);
});

test('宝珠资格按达成时等级和本项经验计算，领取时升至 20 级可获得，囤积的低级任务不会补发',async t=>{
  const {store,id,profile,victory,claim,board}=await fixture(t);
  victory();
  const p=profile();
  p.level=19;
  p.xp=xpNeeded(19)-60;
  store.save(id,p);
  victory();
  assert.equal(board().find(q=>q.id==='easy-first-seed')!.orbBonus,false);
  assert.equal(board().find(q=>q.id==='side-sprout')!.orbBonus,true);
  assert.equal(profile().orbs,undefined);
  claim('side-sprout');
  assert.equal(profile().level,20);
  assert.equal(profile().orbs!.drops,1);
  claim('easy-first-seed');
  assert.equal(profile().orbs!.drops,1);
});

test('满包手动领奖和寄存邮件、资产流水原子提交，失败后可安全重试',async t=>{
  const {store,id,profile,list,edit,victory,camp,claim}=await fixture(t);
  const p=profile(),items=catalogFor(store).data.items;
  p.trade.reserve=Array.from({length:bagLimits.items-bagSize(p,items).items},()=>({key:'potion:1',count:1,bound:true}));
  store.save(id,p);
  const first=list().quests[0]!;
  edit({...first,items:[{key:'trainingPotion',count:2,bound:true}]});
  victory();
  const countMail=()=>store.db.prepare('SELECT count(*) n FROM letter_expiry').get()!.n;
  assert.equal(countMail(),0);
  store.db.exec("CREATE TEMP TRIGGER stop BEFORE INSERT ON ledger BEGIN SELECT RAISE(ABORT,'中断'); END");
  assert.throws(()=>claim(first.id),/中断/);
  assert.deepEqual(profile(),p);
  assert.equal(countMail(),0);
  assert.equal(camp.state(id).questClaimable,1);
  store.db.exec('DROP TRIGGER stop');
  assert.equal(claim(first.id).overflow,true);
  assert.equal(claim(first.id).claimed,false);
  assert.equal(countMail(),1);
  assert.equal(camp.state(id).questClaimable,0);
  assert.equal(store.db.prepare('SELECT count(*) n FROM ledger').get()!.n,1);
});

test('旧版首本困难编辑记录不会再分配，后继任务沿用普通首通，待领快照保留', async t=>{
  const {store,id,board,list,victory}=await fixture(t);
  const prev=list().quests.find(q=>q.id==='normal-first-seed')!;
  const next=list().quests.find(q=>q.id==='hard-mushroom-crossing')!;
  const old={...prev,id:'hard-first-seed',difficulty:'hard',prerequisite:prev.id};
  for(const q of [old,{...next,prerequisite:old.id}])
    store.db.prepare('INSERT INTO quest_edits(code,body,created) VALUES(?,?,?)').run(q.id,JSON.stringify(q),now);
  assert.ok(!board().some(q=>q.id===old.id));
  victory();victory(now,'first-seed','normal');
  assert.equal(board().find(q=>q.id===next.id)!.status,'active');
  const pending={...board().find(q=>q.id===prev.id)!,...old};
  store.db.prepare('INSERT INTO quest_progress(user_id,quest,period,progress,completed) VALUES(?,?,0,1,?)')
    .run(id,old.id,now);
  store.db.prepare('INSERT INTO quest_pending(user_id,quest,period,body) VALUES(?,?,0,?)')
    .run(id,old.id,JSON.stringify(pending));
  assert.equal(board().find(q=>q.id===old.id)?.status,'claimable');
  assert.equal(claimQuest(store,id,{id:old.id,period:0}).claimed,true);
  assert.ok(!board().some(q=>q.id===old.id));
});
