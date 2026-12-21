import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { once } from 'node:events';
import { createCanvas } from '@napi-rs/canvas';
import type { Activity, EventBoard } from '../assets/scripts/online/events';
import { boundCount } from '../assets/scripts/online/market';
import { eventMarkup } from '../web/events';
import { Store } from '../server/store';
import { adminEvents, eventBoard, saveEventProgram, claimEvent, uploadPoster, getPoster, setEventPreference } from '../server/events';
import { gameServer } from '../server/http';
import { onVictory } from '../server/quests';
import { adminCall, setupAdmin } from './admin-client';

const now=Date.UTC(2026,11,21,12);
const template:Activity={
  id:'',title:'雪夜远征',rules:'挑战副本，用强化石兑换钻石。',poster:'',link:'adventure',
  enabled:true,start:now-100,end:now+100,minLevel:2,wins:2,dungeon:'first-seed',
  cost:{key:'material:sand',count:5},rewards:[{key:'currency:diamonds',count:12,bound:false}],
};
async function setup(t:TestContext) {
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const user=store.authenticate(await store.register('蓝月星光','forest-2026','female'));
  const edit=(event:Activity)=>saveEventProgram(store,{event,revision:adminEvents(store).revision});
  const saved=()=>adminEvents(store).events[0]!;
  const board=(time=now)=>eventBoard(store,user,time);
  const victory=(map='first-seed',time=now)=>store.transaction(()=>onVictory(store,user,store.profile(user),map,'easy',time));
  const claim=(time=now)=>claimEvent(store,user,{id:saved().id,revision:board().revision},time);
  return {store,user,edit,saved,board,victory,claim};
}

test('四个海报位跟随折扣及活动时间，个人提醒独立保存，脏版本与外链不可写入',async t=>{
  const {store,user,edit,saved,board}=await setup(t);
  assert.deepEqual(board().slots,['sale',null,null,null]);
  assert.equal(board().sale?.active,true);
  assert.equal(board().sale?.percent,80);
  assert.equal(board(Date.UTC(2027,1,1)).sale?.active,false);
  setEventPreference(store,user,{muted:true});
  assert.equal(board().muted,true);
  assert.equal(eventBoard(store,'other').muted,false);
  assert.throws(()=>edit({...template,poster:'https://invalid.example/image.jpg'}));
  assert.throws(()=>edit({...template,link:'foreign' as 'shop'}));
  assert.throws(()=>edit({...template,rewards:[]}));
  assert.throws(()=>edit({...template,cost:{key:'weapon:01',count:1}}));
  assert.throws(()=>edit({...template,end:now-100}));
  edit(template);
  const id=saved().id;
  const layout={slots:['sale',id,null,null],salePoster:'',revision:1};
  assert.throws(()=>saveEventProgram(store,{...layout,slots:[null]}));
  saveEventProgram(store,layout);
  assert.throws(()=>saveEventProgram(store,layout),/更新/);
  assert.equal(board(now-100).slots[1],id);
  assert.equal(board(now-101).slots[1],null);
  assert.equal(board(now+100).events.length,0);
  edit({...saved(),enabled:false});
  assert.equal(board().slots[1],null);
});

test('仅活动期内的指定副本结算计入进度，等级与物品同时达标才能兑换，绑定优先且限领一次',async t=>{
  const {store,user,edit,board,victory,claim,saved}=await setup(t);
  edit(template);
  victory('first-seed',now-101);
  victory('first-seed',now+100);
  victory('wrong-map');
  assert.equal(board().events[0]!.progress,0);
  victory();
  assert.equal(board().events[0]!.progress,1);
  edit({...saved(),start:now-50});
  assert.equal(board().events[0]!.progress,0);
  victory(); victory(); victory();
  assert.equal(board().events[0]!.progress,2);
  assert.throws(()=>claim(),/尚未/);
  const p=store.profile(user);
  p.level=2; p.sand=4; p.trade.bound['material:sand']=3;
  store.save(user,p);
  assert.throws(()=>claim(),/不足/);
  p.sand=6; store.save(user,p);
  assert.throws(()=>claim(now+100),/已结束/);
  assert.throws(()=>claimEvent(store,user,{id:saved().id,revision:1},now),/已更新/);
  assert.equal(claim().claimed,true);
  assert.equal(claim().claimed,false);
  assert.equal(board().events[0]!.claimed,true);
  const after=store.profile(user);
  assert.equal(after.sand,1);
  assert.equal(boundCount(after,'material:sand'),0);
  assert.equal(after.diamonds,p.diamonds+12);
});

test('活动兑换发生错误时，扣款、奖励与领奖记录共同回滚',async t=>{
  const {store,user,edit,board,claim}=await setup(t);
  edit({...template,minLevel:0,wins:0,dungeon:'',cost:{key:'currency:gold',count:20}});
  const p=store.profile(user);
  store.db.exec("CREATE TRIGGER reject_event BEFORE INSERT ON ledger BEGIN SELECT RAISE(ABORT,'test failure'); END");
  assert.throws(()=>claim(),/test failure/);
  assert.deepEqual(store.profile(user),p);
  assert.equal(board().events[0]!.claimed,false);
  store.db.exec('DROP TRIGGER reject_event');
  assert.equal(claim().claimed,true);
  assert.equal(store.profile(user).gold,p.gold-20);
});

const jpeg=(w=800)=>'data:image/jpeg;base64,'+createCanvas(w,400).toBuffer('image/jpeg').toString('base64');
test('海报限制大小、格式与尺寸，相同内容只存一份',async t=>{
  const {store}=await setup(t);
  for(const image of [jpeg(2401),'data:image/jpeg;base64,MTIzNA==','data:image/svg+xml;base64,PHN2Zz4='])
    assert.throws(()=>uploadPoster(store,{image}));
  const image=jpeg(), {url}=uploadPoster(store,{image});
  assert.equal(uploadPoster(store,{image}).url,url);
  assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM event_posters').get()?.n,1);
  assert.equal(Buffer.from(getPoster(store,url)!).toString('base64'),image.split(',')[1]);
});

test('后台发布海报，玩家可读不可改，并发兑换仅一次入账',async t=>{
  const {server,stop}=gameServer(':memory:','web');
  t.after(async()=>{const closed=once(server,'close');stop();await closed;});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const address=server.address();
  assert(address && typeof address!=='string');
  const origin='http://127.0.0.1:'+address.port;
  const cookie=await setupAdmin(origin);
  const admin=(path:string,data?:object)=>adminCall(origin,path,data,{cookie});
  const post=(path:string,body:object,session='')=>fetch(origin+'/api/'+path,{
    method:'POST',body:JSON.stringify(body),headers:{origin,cookie:session,'Content-Type':'application/json'},
  });
  assert.equal((await fetch(origin+'/api/events')).status,401);
  const {url}=await (await admin('posters',{image:jpeg()})).json();
  const image=await fetch(origin+url);
  assert.equal(image.headers.get('content-type'),'image/jpeg');
  assert.equal(Buffer.from(await image.arrayBuffer()).toString('base64'),jpeg().split(',')[1]);
  const event={...template,start:0,end:0,dungeon:'',minLevel:0,wins:0,cost:null,poster:url};
  const result=await (await admin('events',{event,revision:0})).json();
  const id=result.events[0].id;
  assert.ok((await admin('events',{slots:[id,null,null,null],revision:1,salePoster:''})).ok);
  const login=await post('register',{name:'新月领航',password:'forest-2026',gender:'male'});
  const user=login.headers.get('set-cookie')!.split(';')[0]!;
  assert.equal((await post('admin/events',{event,revision:2},user)).status,401);
  assert.ok((await post('events/reminder',{muted:true},user)).ok);
  const board:EventBoard=await (await fetch(origin+'/api/events',{headers:{cookie:user}})).json();
  assert.equal(board.muted,true);
  assert.equal(board.slots[0],id);
  assert.equal(board.events[0]!.poster,url);
  const input={id,revision:board.revision};
  assert.equal((await post('events',{...input,rewards:[]},user)).status,400);
  const claims=await Promise.all([1,2].map(async()=> (await post('events',input,user)).json()));
  assert.deepEqual(claims.map(r=>r.claimed).sort(),[false,true]);
  assert.ok(claims.every(r=>r.state.profile.diamonds===12));
});

test('登录海报保留四格与兑换入口，规则按文本展示，扣款需单独确认',async t=>{
  const {store,user,edit,board,saved}=await setup(t);
  edit({...template,title:'<新品>',rules:'<img src=x>兑换规则',wins:0,dungeon:'',minLevel:0,
    cost:{key:'currency:gold',count:10}});
  const id=saved().id;
  saveEventProgram(store,{revision:1,salePoster:'',slots:['sale',null,null,id]});
  setEventPreference(store,user,{muted:true});
  const render=(page='',confirm=false)=>eventMarkup(board(),store.profile(user),page,confirm);
  const html=render();
  assert.equal(html.match(/ev-tile/g)?.length,4);
  assert.equal(html.match(/暂无活动/g)?.length,2);
  assert.match(html,/12.21 — 01.31/);
  assert.match(html,/aria-checked="true"/);
  assert.match(html,/events:0/);
  assert.match(render('list'),/events:1/);
  assert.match(render('sale'),/data-destination="shop"/);
  assert.match(render(id),/&lt;新品&gt;/);
  assert.doesNotMatch(render(id),/<img src=x>|data-claim/);
  assert.match(render(id),/data-confirm/);
  assert.match(render(id,true),/确认兑换/);
});
