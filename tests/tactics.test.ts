import { classicSeed } from './classic-seed';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { act, createArena, tactics, trajectory, type Arena, type Fighter, type Tactic } from '../assets/scripts/online/arena';
import { incoming } from '../assets/scripts/online/arena-enemies';
import { duelRecovery } from '../assets/scripts/online/combat';
import { duelAim, duelMap, duelTargets } from '../assets/scripts/online/duel';
import { soulTurn } from '../assets/scripts/online/duel-souls';
import { editProfile, fighter, newProfile, upgradeProfile, type ProfileAction } from '../assets/scripts/online/progression';
import { CONTENT_VERSION, type Command, type Input } from '../assets/scripts/online/protocol';
import { tacticInfo, tacticMaxLevel, tacticState, type TacticId } from '../assets/scripts/online/tactics';
import { Camp } from '../server/camp';
import { duelView } from '../server/duel';
import { Store } from '../server/store';

function member(id:string,skills?:Tactic[]):Fighter {
  return {id,name:id,hp:500,damage:110,weapon:'16',pet:'',form:0,outfit:'01',skills};
}
function duel(skills:Tactic[],size=2) {
  const team=[member('A',skills),member('B',skills),member('C'),member('D')];
  const a=createArena(duelMap,1,team.slice(0,size),size,'easy',true,0);
  a.wind=0;
  a.critSeed=1701;
  return a;
}
const use=(a:Arena,id:TacticId)=>act(a,a.active,{type:'tactic',id});

test('旧档一级可用，升级提升效果和场次上限，拒绝伪造等级、价格或重复槽位',()=>{
  const p=newProfile('花糖');
  assert.equal(p.tacticLevels,undefined);
  const gold=p.gold;
  editProfile(p,{type:'equipTactics',skills:['heal','fly']});
  for(const id of Object.keys(tactics) as TacticId[]) {
    const start=tacticInfo(id), end=tacticInfo(id,tacticMaxLevel);
    assert.ok(end.value>start.value || end.cost<start.cost);
    if(Number.isFinite(start.limit)) assert.ok(end.limit>start.limit);
  }
  let spent=0;
  for(let level=1;level<tacticMaxLevel;level++) {
    spent+=tacticInfo('heal',level).upgradeCost;
    editProfile(p,{type:'upgradeTactic',id:'heal'});
  }
  assert.equal(p.gold,gold-spent);
  const q=upgradeProfile(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(fighter(q,'A').skills,['heal','fly','']);
  assert.equal(fighter(q,'A').tacticLevels!.heal,tacticMaxLevel);
  for(const action of [{type:'upgradeTactic',id:'heal'},{type:'upgradeTactic',id:'toString'},
    {type:'upgradeTactic',id:'hide',price:1},{type:'equipTactics',skills:['heal','heal']}]) {
    assert.throws(()=>editProfile(q,action as ProfileAction));
    assert.deepEqual(q,p);
  }
  for(const tacticLevels of [{heal:0},{heal:2.5},{heal:6},{toString:2},null])
    assert.throws(()=>upgradeProfile({...p,tacticLevels}));
  q.gold=0;
  assert.throws(()=>editProfile(q,{type:'upgradeTactic',id:'hide'}),/金币/);
  assert.deepEqual(q.tacticLevels,{heal:tacticMaxLevel});
});

test('引导可主动携带和升级，只为下一次射击追踪可见对手',()=>{
  const profile=newProfile('春星');
  assert.throws(()=>editProfile(profile,{type:'equipTactics',skills:['guide','guide']}),/重复/);
  editProfile(profile,{type:'equipTactics',skills:['guide','heal']});
  editProfile(profile,{type:'upgradeTactic',id:'guide'});
  const saved=upgradeProfile(JSON.parse(JSON.stringify(profile)));
  const a=createArena(duelMap,1,[{...fighter(saved,'A'),weapon:'16'},member('B')],2,'easy',true,0);
  a.wind=0;
  const me=a.players[0]!,rival=a.players[1]!;
  const info=tacticInfo('guide',2);
  rival.hidden=true;
  assert.throws(()=>use(a,'guide'),/可见/);
  assert.equal(me.stamina,me.maxStamina);
  rival.hidden=false;
  const fire={type:'shoot',angle:48,power:46} as const;
  const route=()=>trajectory({...a,targets:duelTargets(a)},fire.angle,fire.power);
  const miss=route();
  assert.equal(miss.hit,'');
  use(a,'guide');
  assert.equal(a.active,me.id);
  assert.equal(me.stamina,me.maxStamina-info.cost);
  assert.equal(tacticState(me,'guide').remaining,info.limit-1);
  assert.throws(()=>use(a,'heal'),/本回合/);
  rival.hidden=true;
  assert.deepEqual(route(),miss);
  rival.hidden=false;
  const hit=route();
  assert.equal(hit.hit,rival.id);
  act(a,me.id,fire);
  assert.equal(a.lastShot!.hit,rival.id);
  assert.deepEqual(a.lastShot!.path,hit.path);
  assert.ok(a.lastShot!.soul?.guide);
  assert.equal(me.guided,undefined);
});

test('道具引导与灵魂引导不可叠加，重复使用不消耗体力、次数或灵力',()=>{
  for(const soulFirst of [false,true]) {
    const a=duel(['guide'],4);
    const me=a.players[0]!,ghost=a.players[2]!;
    ghost.hp=0;
    soulTurn(a);
    ghost.spirit=3;
    const gift=()=>act(a,ghost.id,{type:'soulGift',gift:'guide'});
    const own=()=>use(a,'guide');
    (soulFirst?gift:own)();
    const before=structuredClone(a);
    assert.throws(soulFirst?own:gift,/引导|尚未使用/);
    assert.deepEqual(a,before);
  }
});

test('副本引导只锁定敌人，机关和落点提示不受影响',()=>{
  const a=createArena('first-seed',2,[member('A',['guide'])]);
  a.wind=0;
  assert.equal(trajectory(a,48,41).hit,'');
  use(a,'guide');
  assert.equal(a.players[0]!.guide,false);
  act(a,'A',{type:'shoot',angle:48,power:41});
  assert.equal(a.lastShot!.hit,'mob3');
  assert.equal(a.players[0]!.guided,undefined);
  const b=classicSeed([member('A',['guide'])]);
  b.targets.find(t=>t.stance)!.stance=0;
  assert.equal(b.players[0]!.guide,true);
  assert.throws(()=>use(b,'guide'),/可见/);
  assert.equal(b.players[0]!.tacticUses,undefined);
});

test('个人加血不能溢出，组队加血只治疗存活队友，行动结束且竞技压力抑疗',()=>{
  const a=createArena('first-seed',1,[member('A',['heal']),member('B')]);
  const p=a.players[0]!, ally=a.players[1]!;
  ally.hp=100;
  assert.throws(()=>use(a,'heal'),/已满/);
  assert.equal(p.stamina,p.maxStamina);
  p.hp-=7;
  use(a,'heal');
  assert.deepEqual([p.hp,ally.hp,a.active],[500,100,'B']);
  assert.equal(a.events.find(e=>e.kind==='heal')?.amount,7);
  const b=duel(['teamHeal'],4);
  b.turn=15;
  for(const q of b.players) q.hp=100;
  use(b,'teamHeal');
  assert.equal(b.turn,16);
  assert.equal(b.events.filter(e=>e.kind==='heal').reduce((total,e)=>total+e.duration,0),480);
  for(const q of b.players) {
    assert.equal(q.hp,100+(q.team===0?duelRecovery(Math.ceil(q.maxHp/10),15):0));
  }
  const c=createArena('first-seed',1,[member('A',['teamHeal']),member('B'),member('C')]);
  c.players[1]!.hp=0;
  c.players[2]!.hp=10;
  use(c,'teamHeal');
  assert.deepEqual(c.players.map(q=>q.hp),[500,0,60]);
});

test('全队隐身只遮蔽敌方视野，按本人行动到期，升级后的飞行和隐身按新体力结算',()=>{
  const a=duel(['teamHide'],4);
  use(a,'teamHide');
  assert.deepEqual(a.players.map(q=>q.hidden),[true,false,true,false]);
  assert.deepEqual(duelView(a,'B').players.map(q=>q.y===undefined),[true,false,true,false]);
  assert.deepEqual(duelView(a,'C').players,a.players);
  for(let n=0;n<12 && a.players[0]!.turns<3;n++) act(a,a.active,{type:'skip'});
  assert.equal(a.players[0]!.hidden,false);
  const b=createArena('first-seed',1,[{...member('A'),tacticLevels:{fly:5,hide:5}},member('B')]);
  const me=b.players[0]!;
  const cost=tacticInfo('fly',5).cost+tacticInfo('hide',5).cost;
  me.stamina=cost;
  act(b,'A',{type:'hide'});
  assert.throws(()=>use(b,'fly'),/蓄力/);
  act(b,'A',{type:'fly',power:25,angle:40,direction:1});
  assert.equal(me.stamina,0);
  assert.equal(tacticState(me,'hide').remaining,tacticInfo('hide',5).limit-1);
});

test('免坑挡住脚下圆坑和方坑，仍结算伤害，下次行动恢复正常挖坑',()=>{
  for(const weapon of ['16','18']) {
    const a=duel(['noPit']);
    const me=a.players[0]!;
    a.players[1]!.weapon=weapon;
    use(a,'noPit');
    act(a,'A',{type:'skip'});
    a.wind=0;
    const baseline=structuredClone(a);
    delete baseline.players[0]!.noPit;
    const shot={type:'shoot',...duelAim(a)!} as const;
    assert.ok(shot.angle);
    act(baseline,'B',shot);
    act(a,'B',shot);
    assert.ok(baseline.terrain!.holes.length);
    assert.deepEqual(a.terrain!.holes,[]);
    assert.equal(me.hp,baseline.players[0]!.hp);
    assert.ok(me.hp<me.maxHp);
    if(a.active==='B') act(a,'B',{type:'skip'});
    assert.equal(a.active,'A');
    assert.equal(me.noPit,undefined);
  }
  const b=createArena('first-seed',1,[member('A',['noPit'])]);
  use(b,'noPit');
  assert.equal(b.players[0]!.barrier,20);
});

test('弱化降低下一次攻击，跳过隐藏目标，净化同时解除友方负面效果',()=>{
  const a=duel(['weaken','cleanse'],4);
  a.players[3]!.hidden=true;
  use(a,'weaken');
  assert.deepEqual(a.players.map(q=>q.weaken),[undefined,12,undefined,undefined]);
  assert.throws(()=>use(a,'cleanse'),/本回合/);
  act(a,'A',{type:'skip'});
  const actor=a.players.find(q=>q.id===a.active)!;
  assert.equal(actor.team,1);
  for(const q of a.players) Object.assign(q,{rooted:1,poison:{amount:3,left:2},frost:9});
  actor.skills=['cleanse'];
  use(a,'cleanse');
  for(const q of a.players) {
    assert.equal(!!q.poison,q.team===0);
    assert.equal(!!q.frost,q.team===0);
    assert.equal(!!q.rooted,q.team===0);
    assert.equal(q.weaken,undefined);
  }
  const b=classicSeed([member('A',['weaken'])]);
  const me=b.players[0]!, intent=b.intents[0]!;
  const before=incoming(b,me,intent);
  use(b,'weaken');
  const weak=incoming(b,me,intent);
  assert.ok(weak<before);
  act(b,'A',{type:'skip'});
  assert.equal(me.hp,me.maxHp-weak);
  assert.equal(b.targets.find(q=>q.id===intent.source)?.weaken,undefined);
  const c=duel(['weaken']);
  use(c,'weaken');
  act(c,'A',{type:'skip'});
  c.wind=0;
  const baseline=structuredClone(c);
  delete baseline.players[1]!.weaken;
  const shot={type:'shoot',...duelAim(c)!,combo:{extra:2,boost:0,fork:false}} as const;
  act(c,'B',shot);
  act(baseline,'B',shot);
  assert.ok(c.lastShot!.damage<baseline.lastShot!.damage);
  assert.equal(c.players[1]!.weaken,undefined);
});

test('激怒不自动发射必杀，冷却和次数随关卡结转，失败不消耗体力',()=>{
  const a=createArena('first-seed',1,[member('A',['enrage'])]);
  const p=a.players[0]!;
  p.stamina=1;
  assert.throws(()=>use(a,'enrage'),/体力/);
  p.stamina=p.maxStamina;
  p.rage=80;
  use(a,'enrage');
  assert.equal(p.rage,100);
  assert.equal(a.lastShot,null);
  assert.equal(a.turn,1);
  assert.throws(()=>use(a,'enrage'),/冷却/);
  assert.equal(p.stamina,p.maxStamina-20);
  const b=createArena('first-seed',2,a.players);
  const q=b.players[0]!;
  assert.equal(tacticState(q,'enrage').remaining,1);
  assert.equal(tacticState(q,'enrage').cd,2);
  act(b,'A',{type:'skip'});
  act(b,'A',{type:'skip'});
  // Incoming damage builds rage independently of the item.
  q.rage=0;
  use(b,'enrage');
  assert.equal(q.rage,45);
  assert.throws(()=>use(b,'enrage'),/次数/);
  assert.equal(tacticState(p,'enrage').remaining,1);
});

test('服务器校验配置、升级和使用，跨房间保存，匹配及战斗中锁定，重连保留次数',async t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const id=store.authenticate(await store.register('绒雪','123456','female'));
  let camp=new Camp(store,()=>10000);
  const state=()=>camp.state(id);
  function send(command:Command) {
    const r=state().room;
    return camp.execute(id,{version:CONTENT_VERSION,nonce:randomUUID(),revision:r?.revision??0,room:r?.code??'',command});
  }
  const edit=(action:ProfileAction)=>send({type:'edit',action,profileKey:state().profileKey});
  const play=(input:Input)=>send({type:'play',token:state().room!.token,input});
  edit({type:'equipTactics',skills:['enrage']});
  send({type:'duelCreate'});
  edit({type:'upgradeTactic',id:'enrage'});
  const lobby=edit({type:'equipTactics',skills:['enrage','fly']});
  assert.deepEqual(lobby.room!.seats[0]!.skills,['enrage','fly','']);
  send({type:'match'});
  assert.throws(()=>edit({type:'upgradeTactic',id:'enrage'}));
  send({type:'loaded',token:state().room!.token});
  assert.throws(()=>play({type:'tactic',id:'enrage',value:100} as Input),/参数/);
  assert.throws(()=>play({type:'tactic',id:'hide'}),/未携带/);
  play({type:'charge'});
  assert.throws(()=>play({type:'tactic',id:'enrage'}),/蓄力/);
  play({type:'cancel'});
  const player=play({type:'tactic',id:'enrage'}).room!.arena!.players[0]!;
  assert.equal(player.rage,50);
  camp=new Camp(store,()=>10000);
  camp.reconnect(id);
  assert.equal(tacticState(state().room!.arena!.players[0]!,'enrage').remaining,1);
  send({type:'leave'});
  const pve=send({type:'create',dungeon:'first-seed',stage:1,practice:false,solo:true,password:''});
  assert.deepEqual(pve.room!.seats[0]!.skills,['enrage','fly','']);
  send({type:'skills',skills:['heal','enrage']});
  assert.deepEqual(state().profile.skills,['heal','enrage','']);
  send({type:'start'});
  send({type:'loaded',token:state().room!.token});
  assert.throws(()=>edit({type:'equipTactics',skills:['hide']}));
  assert.equal(play({type:'tactic',id:'enrage'}).room!.arena!.players[0]!.rage,50);
  send({type:'leave'});
  store.db.prepare('UPDATE journeys SET graduated=1 WHERE user_id=?').run(id);
  assert.ok(send({type:'match'}).room!.duel!.searching);
  assert.throws(()=>send({type:'skills',skills:['fly']}),/取消匹配/);
  assert.throws(()=>edit({type:'upgradeTactic',id:'enrage'}),/取消匹配/);
});
