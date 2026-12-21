import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createArena } from '../assets/scripts/online/arena';
import { screenWidth } from '../assets/scripts/online/arena-aim';
import { duelMap } from '../assets/scripts/online/duel';
import { newProfile, fighter } from '../assets/scripts/online/progression';
import { tactics, type Room, type Snapshot } from '../assets/scripts/online/protocol';
import type { ChatMessage } from '../assets/scripts/online/social';
import { invitationCode, invitationPanel, invitationText } from '../web/duel-invite';
import { contestHall, contestRoom, contestLoading, openDuelSeats } from '../web/contest';
import { versus } from '../web/star';
import { BattleView } from '../web/battle';
import { hudMarkup } from '../web/battle-hud';

const party=['北风','松子','铃铛','红豆'].map(name=>fighter(newProfile(name),name));
function match() { return createArena(duelMap,1,party,4,'easy',true,13); }

test('竞技邀请只在收件人的对应私聊中转为一键入队，房间号保留前导零',()=>{
  const m:ChatMessage={id:1,from:'A',name:'北风',to:'B',channel:'private',created:1,text:invitationText('00432')};
  assert.equal(invitationCode(m,'B'),'00432');
  const team={...m,text:invitationText('00432',true)};
  assert.match(team.text,/4 对 4/);
  assert.equal(invitationCode(team,'B'),'00432');
  assert.equal(invitationCode({...team,channel:'world'},'B'),'');
  assert.match(invitationPanel('00432',3),/data-open-seats>3</);
  assert.equal(invitationCode(m,'A'),'');
  assert.equal(invitationCode(m,'C'),'');
  assert.equal(invitationCode({...m,channel:'world'},'B'),'');
  assert.equal(invitationCode({...m,text:m.text+'1'},'B'),'');
  assert.equal(invitationCode({...m,text:invitationText('abcde')},'B'),'');
});

test('竞技大厅与整备分开，四席按模式开关，加载按阵营分组',()=>{
  const profile=newProfile('北风');
  const lobby=contestHall({self:'北风',profile} as Snapshot);
  assert.match(lobby,/ct-room-list/);
  assert.match(lobby,/ct-people/);
  for(const key of ['duel-create','duel-quick','duel-join']) assert.ok(lobby.includes('data-go="'+key+'"'));
  const seats=party.map((p,i)=>({...p,team:i%2,level:20,online:true,weaponLevel:12}));
  const room={phase:'lobby',code:'12345',owner:'北风',duel:{size:2},seats:seats.slice(0,1)};
  const html=contestRoom({self:'北风',profile,room} as unknown as Snapshot);
  assert.equal(html.match(/class="ct-seat/g)?.length,4);
  assert.equal(html.match(/已关闭/g)?.length,2);
  assert.equal(html.match(/class="fk-item"/g)?.length,Object.keys(tactics).length);
  assert.match(html,/data-kit="guide"/);
  for(const key of ['duel-invite','match','duel-bot:on','duel-atlas']) assert.ok(html.includes('data-go="'+key+'"'));
  const load=contestLoading({...room,duel:{mapId:'21'},seats} as unknown as NonNullable<Snapshot['room']>,'松子');
  assert.equal(load.match(/role="progressbar"/g)?.length,4);
  assert.equal(load.match(/class="weapon-halo"/g)?.length,4);
  assert.ok(load.indexOf('松子')<load.indexOf('北风'));
});

test('4 对 4 各席独立开关，保留空位，房主能逐个添加和移出机器人',()=>{
  const profile=newProfile('北风');
  const seats:Room['seats']=party.map((p,slot)=>({...p,slot,id:slot>1?'bot:'+slot:p.id,
    look:p.look!,skills:p.skills??[],online:true,level:20,gender:null,eligible:true,loaded:false,ready:true}));
  const room={phase:'lobby',code:'00321',owner:'北风',duel:{size:4},seats:seats.slice(0,1)} as unknown as Room;
  const render=(self='北风')=>contestRoom({self,profile,room} as Snapshot);
  const empty=render();
  assert.match(empty,/data-go="duel-mode:4" aria-pressed="true"/);
  assert.equal(openDuelSeats(room),3);
  assert.equal(empty.match(/空闲席位/g)?.length,3);
  assert.match(empty,/机器人补位/);
  room.seats.push(seats[3]!);
  room.duel!.closedSlots=[1];
  const partial=render();
  assert.equal(openDuelSeats(room),1);
  assert.match(partial,/开放第2席[\s\S]*关闭第3席[\s\S]*duel-bot:bot:3/);
  assert.match(partial,/请先开放所有队友席位/);
  assert.match(partial,/data-go="match" disabled/);
  assert.match(partial,/duel-bot:on/);
  assert.doesNotMatch(partial,/data-go="duel-invite" disabled/);
  room.duel!.closedSlots=[];
  room.seats.push(seats[1]!,seats[2]!);
  const full=render();
  assert.equal(openDuelSeats(room),0);
  assert.match(full,/duel-kick:松子[\s\S]*duel-bot:bot:2[\s\S]*duel-bot:bot:3/);
  assert.doesNotMatch(full,/duel-bot:on|空闲席位/);
  assert.match(full,/data-go="duel-invite" disabled/);
  assert.doesNotMatch(render('松子'),/ct-remove|duel-bot:on/);
});

test('4 对 4 加载显示全部八人进度，结算保留离场的队员并按阵营判定胜负',()=>{
  const fighters=[...party,...['西风','橙子','晨光','细雨'].map(name=>fighter(newProfile(name),name))];
  const arena=createArena(duelMap,1,fighters,8,'easy',true);
  const seats=arena.players.map(p=>({...p,level:20,online:true}));
  const room={duel:{mapId:arena.terrain!.mapId},arena,seats} as unknown as Room;
  const html=contestLoading(room,'松子');
  assert.match(html,/4 对 4/);
  assert.equal(html.match(/role="progressbar"/g)?.length,8);
  const [allies,enemies]=html.split('ct-enemy');
  for(const p of seats) assert.ok((p.team===1?allies:enemies)!.includes('data-entrant="'+p.id+'"'));
  arena.duel!.winner='北风';
  room.seats.pop();
  for(const [i,p] of fighters.entries()) {
    const result=versus({room,profile:newProfile(p.name),self:p.id} as Snapshot);
    assert.match(result,/4 对 4/);
    assert.equal(result.match(/class="vs-seat"/g)?.length,8);
    assert.match(result,/细雨/);
    assert.ok(result.includes(i%2===0?'<h1>胜利</h1>':'<h1>惜败</h1>'));
  }
});

test('竞技结算时两名队员看到同一结果',()=>{
  const profile=newProfile('北风');
  const arena=match();
  arena.duel!.winner='北风';
  const room={phase:'result',arena,seats:[]} as const;
  for(const [i,p] of party.entries()){
    const html=versus({self:p.id,profile,room} as unknown as Snapshot);
    assert.ok(html.includes(i%2===0?'<h1>胜利</h1>':'<h1>惜败</h1>'));
    assert.doesNotMatch(html,/duel-invite|duel-bot|duel-kick/);
  }
});

test('竞技场滑动即使先偏纵向也能平移到两端，旁观回合松手不吸回，取消平移恢复跟随',()=>{
  const arena=match();
  const width=640;
  const view=Object.assign(Object.create(BattleView.prototype),{arena,self:arena.players[1],active:arena.players[0],
    board:{getBoundingClientRect:()=>({width})}});
  const edge=arena.width-screenWidth;
  assert.ok(edge>0);
  for(const pointerType of ['mouse','touch']){
    const gesture={role:'field',x:width-10,y:160,camera:0,canAim:false};
    const drag=(clientX:number,clientY:number,release=false)=>view.field(gesture,{clientX,clientY,pointerType},release);
    drag(width-11,184);
    drag(10,188);
    assert.equal(view.manual,edge);
    drag(width-10,190,true);
    assert.equal(view.manual,0);
    view.pan(null);
    assert.equal(view.manual,undefined);
    assert.equal(view.watch,view.self.id);
  }
});

test('顶部头像组在风力两侧有各自的挂载点',()=>{
  assert.match(hudMarkup,/class="mb-team"[^>]*><\/div>\s*<div class="mb-wind"/);
  assert.match(hudMarkup,/<\/div>\s*<div class="mb-team mb-opponents" aria-label="敌方队员" hidden><\/div>/);
  assert.ok(hudMarkup.indexOf('mb-wind')<hudMarkup.indexOf('mb-opponents'));
});

test('2v2 隐藏机器人资料时，两侧存活头像均不继承禁用按钮的灰度',()=>{
  const css=readFileSync(new URL('../web/battle.css',import.meta.url),'utf8');
  assert.match(css,/\.mb-team button:disabled:not\(\.dead\)\s*\{[^}]*filter:\s*none/);
  assert.match(css,/\.mb-team button\.dead\s*\{[^}]*filter:\s*grayscale\(1\)/);
});

test('2v2 回放按各自当前生命置灰，玩家倒地时隐身机器人队友仍存活',()=>{
  const players=party.map((p,i)=>i<2?p:{...p,id:'bot:'+i});
  const arena=createArena(duelMap,1,players,4,'easy',true,13);
  const [self,rival,ally,enemy]=arena.players;
  assert.ok(self && rival && ally && enemy);
  ally.hidden=enemy.hidden=true;
  ally.hp=1;
  const latest=structuredClone(arena);
  latest.players[0]!.hp=latest.players[3]!.hp=0;
  const dead=new Map<string,boolean>();
  const portraits=new Map(arena.players.map(p=>[p.id,{
    disabled:p.id.startsWith('bot:'),
    classList:{toggle(name:string,enabled:boolean){if(name==='dead') dead.set(p.id,enabled);}},
    querySelector:()=>({style:{}}),
  }]));
  const view=Object.assign(Object.create(BattleView.prototype),{
    latest,selfId:self.id,portraits,effects:new Map(),floats:[],camera:0,
  });
  view.refresh=()=>view.refreshPortraits();
  const hits=[self,enemy].map(target=>({
    kind:'hit',source:rival.id,target:target.id,turn:arena.turn,after:0,amount:target.hp,duration:100,
  }));
  const states=()=>arena.players.map(p=>dead.get(p.id));
  view.startPlayback(arena,hits,0,500);
  view.tickPlayback(99);
  assert.deepEqual(states(),[false,false,false,false]);
  view.tickPlayback(100);
  assert.deepEqual(states(),[true,false,false,false]);
  view.tickPlayback(200);
  assert.deepEqual(states(),[true,false,false,true]);
});

function mockBattleDocument(t:TestContext) {
  for(const [key,value] of Object.entries({document:{querySelector:()=>null},HTMLElement:class {}})) {
    const previous=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    t.after(()=>{if(previous) Object.defineProperty(globalThis,key,previous); else Reflect.deleteProperty(globalThis,key);});
  }
}

test('竞技道具 1234、装备 ZXCV 和必杀 B 使用互不冲突的键位', (t)=>{
  const arena=match();
  const calls:string[]=[];
  mockBattleDocument(t);
  const view=Object.assign(Object.create(BattleView.prototype),{arena,self:arena.players[0],hud:{},deadline:Infinity,
    changeCombo:(s:string)=>calls.push(s),select:(s:string)=>calls.push(s),
    el:(s:string)=>({click:()=>calls.push(s)})});
  arena.active=view.self.id;
  view.self.skills=['fly','hide','', ''];
  view.self.offhand='01';
  for(const code of ['Digit1','Digit2','Digit3','Digit4','KeyZ','KeyX','KeyC','KeyV','KeyB','KeyR','Backspace']){
    view.key({code,preventDefault(){}});
  }
  assert.deepEqual(calls,['plus1','plus2','fork','boost','.mb-fly','.mb-hide','offhand','ultimate']);
});

test('对手回合与出手回放中预调的是本机下一发角度，不改变本轮回放或发送指令', (t)=>{
  const arena=match(),self=arena.players[1]!;
  mockBattleDocument(t);
  arena.active=arena.players[0]!.id;
  const replay={shot:{angle:42,power:35,direction:1}};
  const view=Object.assign(Object.create(BattleView.prototype),{arena,self,active:arena.players[0],hud:{},deadline:Infinity,
    mode:'basic',combo:{extra:0,fork:false,boost:0},aim:{angle:42,power:35,direction:1},playback:{},replay,
    refresh(){},send(){assert.fail('预调角度不发送指令');}});
  view.key({code:'ArrowUp',preventDefault(){}});
  view.key({code:'ArrowUp',preventDefault(){}});
  assert.equal(view.dialCenter,44);
  assert.equal(view.aim.angle,42);
  assert.equal(replay.shot.angle,42);
  self.facing=1;
  self.lastAim={angle:42,power:35,direction:1};
  arena.active=self.id;
  view.active=self;
  view.playback=undefined;
  view.restoreAim();
  assert.deepEqual(view.aim,{angle:44,power:35,direction:1});
});

test('同回合连发期间方向键发送最新角度，但不修改已发波次的回放',async t=>{
  const arena=match(), self=arena.players[0]!;
  mockBattleDocument(t);
  arena.active=self.id;
  const replay={shot:{angle:50,bullets:[{angle:50,path:[{x:0,y:0},{x:25,y:19}]}]}};
  const output:unknown[]=[];
  const view=Object.assign(Object.create(BattleView.prototype),{
    arena,self,selfId:self.id,active:self,hud:{},deadline:Infinity,room:{volley:{player:self.id,turn:arena.turn,angle:50}},
    mode:'basic',combo:{extra:2,fork:false,boost:0},aim:{angle:50,power:30,direction:1},replay,
    refresh(){},async send(input:unknown){output.push(input);},
  });
  view.key({code:'ArrowUp',preventDefault(){}});
  view.key({code:'ArrowUp',preventDefault(){}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(view.dialCenter,52);
  assert.deepEqual(output,[{type:'volleyAim',angle:51},{type:'volleyAim',angle:52}]);
  assert.equal(replay.shot.bullets[0]!.angle,50);
  assert.equal(view.ready,false);
});

test('纸飞机预览不画任何落脚提示，即使开启落点辅助',()=>{
  const arena=match(), self=arena.players[0]!;
  const view=Object.assign(Object.create(BattleView.prototype),{
    arena, self, aim:{angle:45,power:30,direction:1}, mode:'basic', combo:{extra:0,fork:false,boost:0},
    flying:true, prediction:'', predicted:[],
    oval(){assert.fail('纸飞机预览不应画圆圈');},
    label(){assert.fail('纸飞机预览不应提示能否落地');},
  });
  view.previewLandings();
  assert.deepEqual(view.predicted,[]);
});

test('力度表角度就近分档，使用本游戏的无风平地参考值', async ()=>{
  const guide = await import('../web/battle-reference');
  assert.deepEqual([20,25,26,40,41,57,58,64,65,74].map(guide.referenceAngle),[20,20,30,30,50,50,65,65,65,65]);
  assert.equal(guide.powerRows(30)[14]?.power,60);
  assert.equal(guide.powerRows(30)[14]?.screens,'1.5');
  assert.equal(guide.powerRows(65).length,20);
  assert.ok(guide.powerRows(65).every(({power})=>power===null || power>=0 && power<=100));
});

test('力度表展开后即使触发器仍持有焦点，空格也优先进入蓄力', t=>{
  mockBattleDocument(t);
  const arena=match(),self=arena.players[0]!;
  arena.active=self.id;
  const calls:string[]=[];
  const view=Object.assign(Object.create(BattleView.prototype),{
    arena,self,hud:{},deadline:Infinity,mode:'basic',
    start:(source:string)=>calls.push(source),
  });
  const target=Object.assign(new HTMLElement(),{
    tagName:'SUMMARY',isContentEditable:false,closest:()=>target,
  });
  const space={code:'Space',target,preventDefault:()=>calls.push('preventDefault')};
  view.key(space);
  view.key({...space,repeat:true});
  assert.deepEqual(calls,['preventDefault','space','preventDefault']);
  view.castPet=(source:string)=>calls.push('pet:'+source);
  const button=Object.assign(new HTMLElement(),{tagName:'BUTTON',classList:{contains:(c:string)=>c==='mb-pet-shell'}});
  view.key({...space,target:button});
  assert.deepEqual(calls.slice(-2),['preventDefault','pet:space']);
});
