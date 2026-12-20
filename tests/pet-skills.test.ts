import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { act, createArena, type ArenaAction } from '../assets/scripts/online/arena';
import { petAttackState } from '../assets/scripts/online/pet-attack';
import { equipPet, petTurn } from '../assets/scripts/online/pets';
import { fighter, newProfile, upgradeProfile } from '../assets/scripts/online/progression';
import { CONTENT_VERSION, type Command } from '../assets/scripts/online/protocol';
import { petSlots, type SproutSkill } from '../assets/scripts/online/sprout';
import { Camp } from '../server/camp';
import { farmRequest } from '../server/farm';
import { Store } from '../server/store';
import { petArt } from '../web/pet-art';
import { profileMarkup, profileTabs } from '../web/battle-profile';

function owner(id:string,level=10,slots?:SproutSkill[]) {
  const p=newProfile(id);
  if(level) {
    p.pet='03';
    p.pets['03']={level,stars:3,active:0,xp:0,slots};
  }
  return fighter(p,id);
}

test('绿芽在 1、5、10 级进化，角色、房间、战斗和服饰共用形态',()=>{
  for(const [level,key] of [[1,'03'],[4,'03'],[5,'03-2'],[9,'03-2'],[10,'03-3']] as const) {
    const art='pet/'+key+'-bell';
    assert.equal(petArt({pet:'03',petLevel:level,petClothes:'bell'}),art);
    assert.equal(petArt({pet:'03',pets:{'03':{level,clothes:'bell'}}}),art);
    assert.equal(petArt({...owner('芽',level),petClothes:'bell'}),art);
    assert.equal(petArt({pet:'04',petLevel:level,petClothes:'bell'}),'pet/04-bell');
  }
  assert.deepEqual(petSlots(1),['leaf']);
  assert.deepEqual(petSlots(5),['leaf','dew']);
  assert.deepEqual(petSlots(10),['leaf','bloom']);
});

test('技能槽拒绝伪造、重复、超限和未解锁技能，卸下后相应被动不生效',()=>{
  const p=newProfile('春天');
  p.pet='03';
  p.pets['03']={level:5,xp:0,stars:1,active:0};
  p.pets['02']={level:10,xp:0,stars:1,active:0};
  const save=(slots:unknown,id='03')=>equipPet(p,{type:'petCare',op:'slots',id,slots:slots as SproutSkill[]});
  for(const bad of [['bloom'],['dew','dew'],['leaf','dew','bloom'],['__proto__'],[null],'leaf',null]) {
    assert.throws(()=>save(bad));
    const invalid=structuredClone(p);
    invalid.pets['03']!.slots=bad as SproutSkill[];
    assert.throws(()=>upgradeProfile(invalid));
  }
  assert.throws(()=>save(['leaf'],'02'));
  save(['dew']);
  const f=fighter(p,'春天');
  save([]);
  assert.deepEqual(f.petSlots,['dew']);
  const a=createArena('first-seed',2,[f]), hero=a.players[0]!;
  hero.hp-=20;
  hero.poison={amount:3,left:2};
  hero.weaken=10;
  assert.deepEqual(petTurn(a,hero).map(e=>e.text),['叶露']);
  assert.equal(hero.hp,hero.maxHp-20);
  assert.equal(hero.weaken,undefined);
  const sheet=profileMarkup(hero,profileTabs.indexOf('宠物'));
  assert.match(sheet,/凝露箭/);
  assert.doesNotMatch(sheet,/飞叶刃|繁花荆棘/);
  const empty=createArena('first-seed',2,[fighter(p,'春天')]);
  assert.throws(()=>act(empty,empty.active,{type:'petSkill',slot:0}));
});

test('绿芽单体、群攻、冷却按主人行动结算，不能伪造伤害或绕过机关与首领护盾',()=>{
  const a=createArena('first-seed',2,[owner('小叶')]);
  const p=a.players[0]!, before=a.targets.map(t=>t.hp);
  for(const patch of [{slot:2},{slot:'0'},{amount:100000},{target:a.targets[2]!.id}]) {
    assert.throws(()=>act(a,p.id,{type:'petSkill',slot:0,...patch} as ArenaAction));
  }
  assert.deepEqual(a.targets.map(t=>t.hp),before);
  act(a,p.id,{type:'petSkill',slot:0});
  assert.equal(a.turn,1);
  assert.ok(a.targets[0]!.hp<before[0]!);
  assert.deepEqual(a.targets.slice(1).map(t=>t.hp),before.slice(1));
  assert.equal(a.events.at(-1)?.amount,before[0]!-a.targets[0]!.hp);
  assert.throws(()=>act(a,p.id,{type:'petSkill',slot:1}),/本回合/);
  act(a,p.id,{type:'skip'});
  assert.throws(()=>act(a,p.id,{type:'petSkill',slot:0}),/冷却/);
  act(a,p.id,{type:'petSkill',slot:1});
  assert.equal(a.events.filter(e=>e.petStrike==='bloom'&&e.kind==='hit').length,4);
  assert.ok(a.targets.every((t,i)=>t.hp<before[i]!));
  act(a,p.id,{type:'skip'});
  assert.equal(petAttackState(a,p,0)?.reason,'');
  for(const stage of [1,3] as const) {
    const guarded=createArena('first-seed',stage,[owner('小叶')]);
    const untouched=structuredClone(guarded);
    assert.throws(()=>act(guarded,guarded.active,{type:'petSkill',slot:1}),/没有可攻击/);
    assert.deepEqual(guarded,untouched);
  }
});

test('绿芽攻击触发首领阶段锁血，击败结算沿用副本规则',()=>{
  const a=createArena('twilight-warden',2,[owner('小叶')]);
  const boss=a.targets.find(t=>t.kind==='boss')!;
  boss.hp=boss.maxHp/2+1;
  act(a,a.active,{type:'petSkill',slot:0});
  assert.equal(a.phase,2);
  assert.equal(boss.hp,boss.maxHp/2);
  const b=createArena('twilight-warden',2,[owner('小叶')]);
  b.phase=3;
  b.targets.find(t=>t.kind==='boss')!.hp=1;
  act(b,b.active,{type:'petSkill',slot:0});
  assert.equal(b.status,'won');
  assert.equal(b.events.find(e=>e.petStrike==='leaf'&&e.kind==='hit')?.amount,1);
});

test('竞技场不攻击同队、隐身或倒下单位，真实扣盾并可结束对战',()=>{
  const a=createArena('snow-observatory',1,[
    owner('甲'),owner('乙',0),owner('丙',0),owner('丁',0),
  ],4,'easy',true,7);
  const [self,target,ally,hidden]=a.players;
  hidden!.hidden=true;
  target!.barrier=100;
  act(a,a.active,{type:'petSkill',slot:1});
  assert.ok(target!.barrier<100);
  for(const unit of [self,target,ally,hidden]) assert.equal(unit!.hp,unit!.maxHp);
  const b=createArena('snow-observatory',1,[owner('甲',5),owner('乙',0)],2,'easy',true,7);
  const rival=b.players[1]!;
  rival.hidden=true;
  assert.throws(()=>act(b,b.active,{type:'petSkill',slot:1}),/没有可攻击/);
  rival.hidden=false;
  rival.hp=1;
  act(b,b.active,{type:'petSkill',slot:1});
  assert.equal(b.duel?.winner,'甲');
  assert.equal(rival.hp,0);
  assert.equal(b.active,'');
  assert.equal(b.status,'won');
});

test('农场进化、保存技能、竞技匹配、战斗施放和重连走同一服务器存档',async t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const users=await Promise.all(['小芽','小绿'].map(async name=>store.authenticate(await store.register(name,'123456','female'))));
  let camp=new Camp(store);
  const send=(id:string,command:Command)=>{
    const r=camp.state(id).room;
    return camp.execute(id,{command,version:CONTENT_VERSION,revision:r?.revision??0,room:r?.code??'',nonce:randomUUID()});
  };
  for(const id of users) {
    const p=store.profile(id);
    p.pets['03']={level:4,stars:2,xp:49,active:0};
    p.pet='03';
    store.save(id,p);
    store.db.prepare('UPDATE journeys SET graduated=1 WHERE user_id=?').run(id);
    const farm=farmRequest(store,id,{});
    const harvested=farmRequest(store,id,{action:{type:'harvest',plot:'all'},nonce:randomBytes(16).toString('hex'),revision:farm.revision});
    const fed=farmRequest(store,id,{action:{type:'feed',pet:'03',crop:2,count:1},nonce:randomBytes(16).toString('hex'),revision:harvested.revision});
    assert.equal(fed.buddyLevel,5);
    assert.match(fed.message!,/灵枝.*凝露箭/);
    send(id,{type:'edit',profileKey:camp.state(id).profileKey,
      action:{type:'petCare',op:'slots',id:'03',slots:['dew']}});
    assert.deepEqual(store.profile(id).pets['03']!.slots,['dew']);
    send(id,{type:'match'});
  }
  for(const id of users) send(id,{type:'loaded',token:camp.state(id).room!.token});
  const room=camp.state(users[0]!).room!;
  assert.ok(room.seats.every(s=>s.petLevel===5));
  const id=room.arena!.active;
  const cast={type:'play',token:room.token,input:{type:'petSkill',slot:0}} as const;
  const after=send(id,cast).room!.arena!;
  assert.ok(after.players.find(q=>q.id!==id)!.hp<room.arena!.players.find(q=>q.id!==id)!.hp);
  assert.equal(after.active,id);
  camp=new Camp(store);
  assert.deepEqual(camp.state(id).room!.arena!.players.find(q=>q.id===id)!.petSlots,['dew']);
  assert.throws(()=>send(id,{...cast,token:camp.state(id).room!.token}),/冷却/);
});
