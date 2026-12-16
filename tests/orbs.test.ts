import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createArena, act, aim, triggerOrb, type Arena, type Fighter } from '../assets/scripts/online/arena';
import { enemyPhase, incoming } from '../assets/scripts/online/arena-enemies';
import { editProfile, newProfile, upgradeProfile, stats, fighter, grantVictory } from '../assets/scripts/online/progression';
import { orbKinds, orbMax, orbTypes, orbNext, editOrbs, orbTier, firstBoard, orbReward,
  drillCosts, validateOrbs, orbCapacity, type OrbAction, type OrbKind } from '../assets/scripts/online/orbs';
import { CONTENT_VERSION } from '../assets/scripts/online/protocol';
import { Store } from '../server/store';
import { Camp } from '../server/camp';
import { claimQuest, onVictory } from '../server/quests';
import { profileMarkup } from '../web/battle-profile';
import { orbIcon } from '../web/orb-art';

const now=Date.UTC(2026,11,14,15,59);
const hero=(level=20)=>upgradeProfile({...newProfile('星芽','female'),level});
const apply=(p:ReturnType<typeof hero>,a:OrbAction)=>editOrbs(p,a,now);

test('20 级开放，旧档无损加入初始盘，禁止旧培养入口和提前生效',()=>{
  const p=hero(19);
  p.pack.studies.jewel=3;
  assert.equal(p.orbs,undefined);
  assert.equal(orbReward(p,'quest'),'');
  const prior=structuredClone(p);
  for(const a of [
    {op:'daily'}, {op:'drill',count:1}, {op:'set',id:1,slot:2}, {op:'level',id:1},
    {op:'salvage',id:1}, {op:'lock',id:1}, {op:'remove',id:1},
  ] as const) assert.throws(()=>apply(p,{type:'orbs',...a}),/20 级/);
  assert.throws(()=>editProfile(p,{type:'study',id:'jewel'}),/宝珠/);
  assert.deepEqual(p,prior);
  assert.equal(stats(p).attack,stats(hero(19)).attack);
  const ready=upgradeProfile({...p,level:20});
  assert.equal(stats(ready).attack,stats(hero()).attack+3);
  assert.deepEqual(ready.orbs,firstBoard());
  assert.deepEqual(upgradeProfile(ready),ready);
  assert.equal(ready.orbs!.open,5);
  assert.equal(ready.orbs!.items.length,6);
});

test('开孔投入只可用于下一孔，进度能恢复，钻头递增且不会溢扣',()=>{
  const p=hero(), b=p.orbs!;
  const drill=(count:number)=>apply(p,{type:'orbs',op:'drill',count});
  for(const n of [0,-1,1.5,3,Infinity,NaN]) assert.throws(()=>drill(n));
  assert.deepEqual(b,firstBoard());
  drill(1);
  assert.equal(upgradeProfile(JSON.parse(JSON.stringify(p))).orbs!.progress,1);
  drill(1);
  assert.equal(b.open,6);
  assert.equal(b.progress,0);
  assert.throws(()=>drill(4));
  b.drills=drillCosts.slice(1).reduce((x,y)=>x+y,0);
  for(let i=1;i<drillCosts.length;i++) {
    assert.ok(drillCosts[i]!>drillCosts[i-1]!);
    drill(drillCosts[i]!);
  }
  assert.deepEqual([b.open,b.progress,b.drills],[12,0,0]);
  assert.throws(()=>drill(1),/全部/);
});

test('孔位严格区分 1 攻 2 防 9 属性，限制 3 颗同名属性，替换与卸下立即同步数值',()=>{
  const p=hero(), b=p.orbs!;
  const set=(id:number,slot:number)=>apply(p,{type:'orbs',op:'set',id,slot});
  const old=stats(p);
  for(const [id,slot] of [[0,0],[1,0],[4,1],[5,2],[6,5],[1,-1],[2,2.5]] as const) assert.throws(()=>set(id,slot));
  set(4,0);set(5,1);set(1,2);
  assert.throws(()=>set(1,3));
  assert.equal(stats(p).attack,old.attack+2);
  b.open=12;
  set(6,5);
  for(let n=0;n<3;n++) b.items.push({...b.items[0]!,id:b.next++});
  set(7,3);set(8,4);
  assert.throws(()=>set(9,6),/3 颗/);
  set(9,2);
  assert.equal(stats(p).attack,old.attack+6);
  assert.equal(b.items.length,9);
  apply(p,{type:'orbs',op:'remove',id:9});
  assert.equal(stats(p).attack,old.attack+4);
  assert.throws(()=>apply(p,{type:'orbs',op:'remove',id:9}));
  set(3,6);
  assert.equal(stats(p).agility,old.agility+7);
  const f=fighter(p,'u');
  assert.equal(f.orbs?.length,6);
  assert.deepEqual(Object.keys(f.orbs![0]!).sort(),['kind','level']);
  assert.equal(JSON.stringify(f).includes('essence'),false);
  assert.match(profileMarkup(createArena('first-seed',1,[f]).players[0]!,1),/连击 1级/);
  assert.deepEqual(upgradeProfile(p),p);
});

test('20 种基础宝珠七档图标各自独立，升级保留余量，禁止分解已锁定或已镶嵌宝珠',()=>{
  assert.equal(orbKinds.length,20);
  assert.equal(new Set(orbKinds.flatMap(k=>[1,3,6,9,13,17,21].map(l=>orbIcon(k,l)))).size,140);
  assert.deepEqual([1,2,3,5,6,8,9,12,13,16,17,20,21].map(orbTier),[0,0,1,1,2,2,3,3,4,4,5,5,6]);
  for(const kind of orbKinds) {
    const def=orbTypes[kind];
    for(let l=1;l<orbMax;l++) assert.ok(def.value(l+1)>def.value(l)||def.chance(l+1)>def.chance(l));
  }
  const p=hero(), b=p.orbs!, o=b.items[0]!;
  const op=(op:'level'|'lock'|'salvage'|'remove')=>apply(p,{type:'orbs',op,id:1});
  b.essence=7;
  op('level');
  assert.equal(o.xp,7);
  assert.equal(b.essence,0);
  assert.throws(()=>op('level'));
  apply(p,{type:'orbs',op:'set',id:1,slot:2});
  assert.throws(()=>op('salvage'));
  b.essence=100000;
  for(let l=1;l<orbMax;l++) {
    const n:number=b.essence-(orbNext(o)-o.xp), before=stats(p).attack;
    op('level');
    assert.deepEqual([b.essence,o.level,o.xp],[n,l+1,0]);
    assert.ok(stats(p).attack>before);
  }
  assert.throws(()=>op('level'));
  op('remove');op('lock');
  assert.throws(()=>op('salvage'));
  op('lock');op('salvage');
  assert.equal(b.items.length,5);
  assert.ok(b.essence<100000);
});

test('每轮奖励覆盖全部种类，满仓自动转珠尘，非法宝珠快照拒绝加载',()=>{
  const p=hero(), b=p.orbs!;
  for(let i=0;i<20;i++) orbReward(p,'easy');
  assert.equal(new Set(b.items.slice(6).map(o=>o.kind)).size,20);
  while(b.items.length<orbCapacity) orbReward(p,'hard');
  const before=b.essence;
  orbReward(p,'normal');
  assert.equal(b.items.length,orbCapacity);
  assert.ok(b.essence>before+200);
  validateOrbs(b);
  for(const patch of [{progress:2},{open:13},{items:[b.items[0],b.items[0]]},
    {slots:[1,...b.slots.slice(1)]},{items:[{...b.items[0],kind:'invalid'}]},{items:[{...b.items[0],xp:30}]}])
    assert.throws(()=>upgradeProfile({...p,orbs:{...b,...patch}}),/宝珠/);
});

test('正式通关及任务分别结算，星辉礼按北京时间重置，重复请求只发一次',async t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  let time=now;
  const camp=new Camp(store,()=>time);
  const id=store.authenticate(await store.register('星芽','123456','female'));
  const p=hero();
  assert.match(grantVictory(p,'first-seed',8,3),/宝珠/);
  assert.equal(p.orbs!.drops,1);
  const tasks=onVictory(store,id,p,'first-seed','easy',now);
  assert.deepEqual(tasks.completed,['easy-first-seed']);
  assert.equal(p.orbs!.drops,1);
  store.save(id,p);
  const claim=()=>claimQuest(store,id,{id:'easy-first-seed',period:0});
  assert.equal(claim().claimed,true);
  assert.equal(claim().claimed,false);
  assert.equal(camp.state(id).profile.orbs!.drops,2);
  const daily=()=>({version:CONTENT_VERSION,nonce:randomUUID(),room:'',revision:0,
    command:{type:'edit',profileKey:camp.state(id).profileKey,action:{type:'orbs',op:'daily'}}} as const);
  const request=daily();
  const result=camp.execute(id,request);
  assert.equal(result.profile.orbs!.drops,5);
  assert.deepEqual(camp.execute(id,request).profile,result.profile);
  assert.throws(()=>camp.execute(id,daily()),/已经领取/);
  time+=60000;
  assert.equal(camp.execute(id,daily()).profile.orbs!.drops,8);
});


function arena(kind?:OrbKind) {
  const lead:Fighter={id:'a',name:'叶',weapon:'01',pet:'',outfit:'01',form:0,hp:500,damage:120};
  const a=createArena('twilight-warden',2,[{...lead,orbs:kind?[{kind,level:12}]:[]},{...lead,id:'b'}]);
  a.players[0]!.hp=300;
  return a;
}
function roll(kind:OrbKind,run:(a:Arena)=>void) {
  const initial=arena(kind);
  for(let seed=0;seed<500;seed++) {
    initial.critSeed=seed;
    const a=structuredClone(initial);
    run(a);
    if(!a.players[0]!.orbReady?.[kind]) continue;
    const replay=structuredClone(initial);
    run(replay);
    assert.deepEqual(replay,a,'同一快照重放的触发结果应一致');
    assert.equal(a.events.filter(e=>e.kind==='skill'&&e.text===orbTypes[kind].name+'宝珠').length,1);
    const p=a.players[0]!;
    assert.equal(p.orbReady?.[kind],1+orbTypes[kind].cooldown);
    assert.equal(triggerOrb(a,p,p.orbs![0]!,'boss'),false);
    return a;
  }
  throw Error(kind+'未触发');
}

test('六种攻击宝珠分别触发，连击只追一次主弹，汲取按实扣恢复，寒霜降低下次来袭伤害',()=>{
  const plain=arena(), command={type:'shoot',...aim(plain,'boss')!} as const;
  const shoot=(a:Arena)=>act(a,'a',command);
  shoot(plain);
  const base=plain.lastShot!.damage;
  assert.ok(base>0);
  for(const kind of ['combo','burst','wound','breach'] as const) {
    const result=roll(kind,shoot);
    assert.ok(result.lastShot!.damage>base,kind);
    assert.equal(result.lastShot!.bullets.length,kind==='combo'?2:1);
    assert.equal(result.lastShot!.bullets.reduce((n,b)=>n+b.damage,0),result.lastShot!.damage);
  }
  const forked=roll('combo',a=>act(a,'a',{...command,combo:{fork:true,extra:0,boost:0}}));
  assert.equal(forked.lastShot!.bullets.length,4);
  const drain=roll('siphon',shoot);
  assert.equal(drain.players[0]!.hp,300+Math.round(drain.lastShot!.damage*.17));
  const cold=roll('frost',shoot);
  assert.ok(incoming(cold,cold.players[0]!,cold.intents[0]!)<incoming(plain,plain.players[0]!,plain.intents[0]!));
  enemyPhase(cold);
  assert.equal(cold.targets[0]!.chill,undefined);
});

test('六种防御宝珠处理减伤、满怒、免伤、护盾、回血和净化，效果遵守冷却',()=>{
  const guard=(a:Arena)=>{
    a.players[0]!.poison={amount:4,left:2};
    a.players[0]!.rooted=2;
    a.intents[0]!.amount=60;
    enemyPhase(a);
  };
  const plain=arena();guard(plain);
  const after=plain.players[0]!.hp;
  assert.ok(after<260);
  for(const kind of ['sturdy','shell','renewal','evade','fury','cleanse'] as const) {
    const a=roll(kind,guard);
    const p=a.players[0]!;
    if(kind==='fury') assert.equal(p.rage,100);
    else assert.ok(p.hp>after,kind);
    if(kind==='evade') assert.equal(p.hp,300);
    if(kind==='shell') assert.equal(p.hp,after+orbTypes.shell.value(12));
    if(kind==='cleanse') {
      assert.equal(p.rooted,0);
      assert.equal(p.poison,undefined);
    }
    a.intents=[{source:'boss',target:p.id,x:p.x,radius:0,amount:60,text:'挥枝'}];
    enemyPhase(a);
    assert.equal(a.events.filter(e=>e.kind==='skill'&&e.text===orbTypes[kind].name+'宝珠').length,1);
  }
});
