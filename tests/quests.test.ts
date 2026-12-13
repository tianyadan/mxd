import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { dungeons } from '../assets/scripts/online/arena-data';
import { questGroups, type Quest } from '../assets/scripts/online/quests';
import { boundCount } from '../assets/scripts/online/market';
import { Store } from '../server/store';
import { Camp } from '../server/camp';
import { adminQuests, questBoard, onVictory, saveQuest } from '../server/quests';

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
  return {store,camp,id,board,list,edit,profile,victory};
}

test('主线覆盖全部副本及三档难度，前置条件、生效窗口、完成记录和每日零点独立',async t=>{
  const {board,victory}=await fixture(t);
  const main=board().filter(q=>q.group==='main');
  assert.equal(main.length,3*dungeons.length);
  assert.deepEqual(new Set(board().map(q=>q.group)),new Set(Object.keys(questGroups)));
  for(const difficulty of ['easy','normal','hard'])
    assert.deepEqual(main.filter(q=>q.difficulty===difficulty).map(q=>q.dungeon),dungeons.map(d=>d.id));
  assert.equal(main.filter(q=>q.status==='active').length,1);
  assert.equal(board(now-1).find(q=>q.group==='limited')!.status,'upcoming');
  assert.equal(board(now+7*86400000).find(q=>q.group==='limited')!.status,'expired');
  const [first,next]=main;
  assert.deepEqual(victory(),{completed:[first!.id],xp:30,gold:60});
  assert.equal(board().find(q=>q.id===next!.id)!.status,'active');
  assert.equal(board().find(q=>q.id==='normal-first-seed')!.status,'active');
  assert.deepEqual(victory().completed,['side-sprout']);
  assert.deepEqual(victory().completed,['daily-trek']);
  assert.deepEqual(victory().completed,[]);
  const midnight=Date.UTC(2026,11,13,16);
  assert.equal(board(midnight-1).find(q=>q.group==='daily')!.status,'done');
  assert.equal(board(midnight).find(q=>q.group==='daily')!.progress,0);
  assert.equal(board(midnight).find(q=>q.id===first!.id)!.status,'done');
  assert.deepEqual(victory(midnight,next!.dungeon).completed,[next!.id]);
  assert.deepEqual(victory(midnight,'first-seed','normal').completed,['normal-first-seed']);
  assert.deepEqual(victory(midnight,'first-seed','hard').completed,['hard-first-seed','daily-trek','limited-first-week']);
});

test('后台版本冲突、前置循环、虚构物品与非法奖励均拒绝，停用后不在玩家端显示',async t=>{
  const {store,camp,id,list,edit,board}=await fixture(t);
  const {revision,quests}=list(), first=quests[0]!;
  const reward={key:'weapon:04',count:1,bound:false};
  for(const patch of [{id:'unknown'},{title:' '},{target:0},{description:'x'.repeat(301)},{group:'limited' as const},
    {xp:0,gold:0},{prerequisite:quests[1]!.id},{items:[reward,reward]},{items:[{...reward,count:2}]},
    ...['unknown','currency:gold','egg:01','gift'].map(key=>({items:[{...reward,key}]}))]) {
    assert.throws(()=>edit({...first,...patch}));
    assert.equal(list().revision,revision);
  }
  edit({...first,enabled:false});
  assert.equal(camp.state(id).questRevision,revision+1);
  assert(!board().some(q=>q.id===first.id));
  assert.throws(()=>saveQuest(store,{revision,quest:first}),/更新/);
});

test('任务附件与进度一起提交，失败回滚，单次胜利不能穿透两层前置，修改后不重领',async t=>{
  const {store,list,edit,board,victory,profile}=await fixture(t);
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
  assert.equal(profile().gold,start.gold+60+17);
  assert.equal(profile().xp,80);
  assert.equal(boundCount(profile(),'piece:hat:17'),1);
  assert.equal(profile().weapons['04']!.bound,false);
  assert.equal(profile().trade.potions[1],7);
  edit({...first,description:'更新说明',xp:1000,target:2});
  const later=victory();
  assert(!later.completed.includes(first.id)&&later.completed.includes(second.id));
  assert.equal(profile().trade.potions[1],7);
});
