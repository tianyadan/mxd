import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { act, aim, chargeStepMs, createArena, trajectory, validateShot, type ArenaAction } from '../assets/scripts/online/arena';
import { target } from '../assets/scripts/online/arena-enemies';
import { duelAim, duelImpact, duelMultiplier } from '../assets/scripts/online/duel';
import { arrivalMs } from '../assets/scripts/online/flight-clock';
import { equipPet } from '../assets/scripts/online/pets';
import { fighter, newProfile, upgradeProfile } from '../assets/scripts/online/progression';
import { CONTENT_VERSION, type Command } from '../assets/scripts/online/protocol';
import { Camp } from '../server/camp';
import { beginVolley, launchVolleyWave } from '../server/live-volley';
import { duelView } from '../server/duel';
import { Store } from '../server/store';
import { profileMarkup, profileTabs } from '../web/battle-profile';

function owner(id:string,pet='03',level=1) {
  const p=newProfile(id);
  if(pet) {
    p.pet=pet;
    p.pets[pet]={level,stars:1,active:0,xp:0};
  }
  return fighter(p,id);
}

function training(pet='03') {
  const unit={...owner('甲',pet),damage:100,weapon:'01',agility:2100,crit:0};
  const a=createArena('first-seed',2,[unit]);
  a.wind=0;
  a.critSeed=123456;
  a.targets=[{...target('dummy','木桩',610,458,'enemy',48,5000),guard:'berry'}];
  return a;
}

test('保留旧宠物等级与星级，移除专属槽位和旧的免蓄力攻击命令',()=>{
  const p=newProfile('悟空');
  p.pet='03';
  p.pets['03']=Object.assign({level:8,stars:2,active:1,xp:12},{slots:['leaf','dew']});
  const saved=upgradeProfile(p);
  assert.deepEqual(saved.pets['03'],{level:8,stars:2,active:1,xp:12});
  assert.throws(()=>equipPet(saved,{type:'petCare',op:'slots',id:'03',slots:['leaf']} as never));
  const a=createArena('first-seed',2,[fighter(saved,'甲')]);
  const old=structuredClone(a);
  assert.throws(()=>act(a,'甲',{type:'petSkill',slot:0} as unknown as ArenaAction));
  assert.deepEqual(a,old);
  const sheet=profileMarkup(a.players[0]!,profileTabs.indexOf('宠物'));
  assert.match(sheet,/齐天大圣/);
  assert.match(sheet,/冲撞追击/);
  assert.match(sheet,/宠物炮弹.*200%/);
  assert.doesNotMatch(sheet,/凝露箭|飞叶刃|繁花荆棘/);
});

test('所有伙伴 1 级可追击，末弹的命中目标只受一次额外伤害',()=>{
  for(const id of ['01','02','03','04','05','06']) {
    const a=training(id), p=a.players[0]!;
    const solution=aim(a,'dummy')!;
    assert.ok(solution);
    const victim=a.targets[0]!;
    a.targets.push({...victim,id:'nearby',x:victim.x+20});
    act(a,p.id,{type:'shoot',...solution,combo:{extra:2,fork:false,boost:0}});
    const hits=a.events.filter(e=>e.petStrike);
    assert.equal(hits.length,1);
    assert.equal(hits[0]!.target,'dummy');
    assert.equal(hits[0]!.amount,20);
    assert.equal(hits[0]!.after,victim.hp);
    assert.ok(hits[0]!.duration>0);
    assert.equal(a.lastShot!.bullets.length,3);
    assert.ok(a.events.filter(e=>e.bullet!==undefined && e.target==='dummy').every(e=>e.seq<hits[0]!.seq));
    assert.equal(p.petEnergy,40);
  }
});

test('追击按实际落地先后判断，末弹落空、击杀、没有宠物、击中机关均不触发',()=>{
  const a=training();
  const solution=aim(a,'dummy')!;
  act(a,'甲',{type:'shoot',...solution,combo:{extra:1,fork:false,boost:0}},[solution.angle,75]);
  assert.equal(a.lastShot!.bullets[0]!.hit,'dummy');
  assert.equal(a.lastShot!.bullets[1]!.damage,0);
  assert.ok(!a.events.some(e=>e.petStrike));
  for(const mode of ['dead','absent','mechanism']) {
    const b=mode==='mechanism'?createArena('first-seed',2,[owner('甲')],1,'normal'):training(mode==='absent'?'':'05');
    if(mode==='dead') b.targets[0]!.hp=1;
    act(b,'甲',{type:'shoot',...aim(b,mode==='mechanism'?'west':'dummy')!});
    assert.ok(!b.events.some(e=>e.petStrike));
  }
  const fork=training();
  act(fork,'甲',{type:'shoot',...solution,combo:{extra:0,fork:true,boost:0}});
  const bullets=fork.lastShot!.bullets;
  const last=bullets.reduce((x,y)=>arrivalMs(x)>arrivalMs(y)?x:y);
  assert.equal(fork.events.filter(e=>e.petStrike).length,Number(last.damage>0));
});

test('必杀连发的预测不会提前追击，最终波只结算一次，零能量仍可触发',()=>{
  const a=training(), p=a.players[0]!;
  p.rage=100;
  p.petEnergy=0;
  const volley=beginVolley(a,p.id,{type:'shoot',...aim(a,'dummy')!,skill:'ultimate',
    combo:{extra:1,fork:false,boost:0}},100);
  const original=structuredClone(a);
  assert.equal(launchVolleyWave(a,volley),undefined);
  assert.deepEqual(a,original);
  assert.equal(volley.shot!.damage,0);
  const result=launchVolleyWave(a,volley)!;
  assert.equal(result.events.filter(e=>e.petStrike).length,1);
  assert.equal(result.players[0]!.petEnergy,10);
  assert.deepEqual(a,original);
});

test('宠物主动与普攻共用距离与风力，全宠单发固定 200% 暴击，不触发追击或追加弹',()=>{
  for(const id of ['01','02','03','04','05','06']) {
    const a=training(id), p=a.players[0]!;
    const solution=aim(a,'dummy')!;
    const preview=trajectory(a,solution.angle,solution.power,solution.direction);
    p.orbs=[{kind:'combo',level:10}];
    p.crit=9999;
    p.surge=9999;
    act(a,'甲',{type:'shoot',...solution,skill:'pet'});
    const shot=a.lastShot!;
    assert.equal(shot.bullets.length,1);
    assert.deepEqual(shot.path,preview.path);
    assert.equal(shot.damage,200);
    assert.equal(shot.critical,true);
    assert.equal(shot.skill,'pet');
    assert.ok(a.events.some(e=>e.kind==='hit' && e.amount===200 && e.critical));
    assert.ok(!a.events.some(e=>e.petStrike));
    assert.equal(p.petEnergy,10);
    assert.equal(p.stamina,p.maxStamina);
    assert.throws(()=>validateShot(p,'pet'),/能量/);
  }
});

test('宠物主动不接受连发、三叉或增伤，失败不扣费，落空消耗当前行动及能量',()=>{
  for(const pet of ['', '04']) {
    const a=training(pet);
    const input={type:'shoot',angle:40,power:10,skill:'pet'} as const;
    const before=structuredClone(a);
    if(!pet) assert.throws(()=>act(a,'甲',input),/宠物/);
    for(const choice of [{extra:1},{fork:true},{boost:10}] as const) {
      assert.throws(()=>act(a,'甲',{...input,combo:{extra:0,fork:false,boost:0,...choice}}));
    }
    assert.throws(()=>act(a,'甲',{...input,power:101}));
    assert.deepEqual(a,before);
    if(pet) {
      act(a,'甲',input);
      assert.equal(a.lastShot!.damage,0);
      assert.equal(a.turn,2);
      assert.equal(a.players[0]!.petEnergy,10);
    }
  }
});

test('主动与追击均遵循首领锁血、无敌、死亡与通关规则',()=>{
  for(const skill of ['basic','pet'] as const) {
    const a=createArena('twilight-warden',2,[owner('甲')]);
    const boss=a.targets.find(t=>t.kind==='boss')!;
    boss.hp=boss.maxHp/2+1;
    act(a,'甲',{type:'shoot',...aim(a,'boss')!,skill});
    assert.equal(a.phase,2);
    assert.equal(boss.hp,boss.maxHp/2);
    assert.ok(!a.events.some(e=>e.petStrike));
    const b=createArena('twilight-warden',2,[owner('甲')]);
    b.phase=3;
    b.targets.find(t=>t.kind==='boss')!.hp=1;
    act(b,'甲',{type:'shoot',...aim(b,'boss')!,skill});
    assert.equal(b.status,'won');
  }
});

test('追击本身能够触发首领锁血、破防后的击杀与通关',()=>{
  const before=createArena('twilight-warden',2,[owner('甲')]);
  const shot={type:'shoot',...aim(before,'boss')!} as const;
  const preview=structuredClone(before);
  act(preview,'甲',shot);
  const amount=preview.lastShot!.damage;
  assert.ok(preview.events.some(e=>e.petStrike && e.amount));
  for(const phase of [1,3]) {
    const a=structuredClone(before);
    a.phase=phase;
    const boss=a.targets.find(t=>t.kind==='boss')!;
    const limit=phase===1?boss.maxHp/2:0;
    boss.hp=limit+amount+1;
    act(a,'甲',shot);
    assert.equal(a.events.find(e=>e.petStrike)?.amount,1);
    assert.equal(boss.hp,limit);
    if(phase===1) assert.equal(a.phase,2);
    else assert.equal(a.status,'won');
  }
});

function duel() {
  const a=createArena('snow-observatory',1,[owner('甲'),owner('乙',''),owner('丙',''),owner('丁','')],4,'easy',true,7);
  a.wind=0;
  a.critSeed=123456;
  return a;
}

test('竞技场宠物弹共用减伤与地形，队友不受伤，隐身不会被追击或暴露投射源',()=>{
  const a=duel(), p=a.players[0]!, ally=a.players[2]!;
  const solution=duelAim(a)!;
  const b=structuredClone(a);
  act(a,p.id,{type:'shoot',...solution,skill:'pet'});
  const shot=a.lastShot!, victim=a.players.find(q=>q.id===shot.hit)!;
  assert.ok(victim && victim.team!==p.team);
  const raw=2*p.damage*duelMultiplier(p,victim,0,false);
  assert.equal(shot.damage,Math.round(duelImpact(raw,victim.maxHp,'pet',1)));
  assert.equal(ally.hp,ally.maxHp);
  assert.ok(shot.bullets[0]!.crater);
  b.players.find(q=>q.id===victim.id)!.hidden=true;
  act(b,p.id,{type:'shoot',...solution});
  assert.ok(!b.events.some(e=>e.petStrike));
  assert.deepEqual(a.terrain,b.terrain);
  for(const skill of ['pet','basic'] as const) {
    const c=duel();
    c.players[0]!.hidden=true;
    c.players[0]!.hideUntil=4;
    act(c,p.id,{type:'shoot',...solution,skill});
    const visible=duelView(c,victim.id);
    assert.equal(visible.lastShot,null);
    assert.ok(!visible.events.some(e=>e.source===p.id && e.kind!=='fall' && (e.from||e.to)));
    if(skill==='basic') assert.ok(c.events.some(e=>e.petStrike));
  }
});

test('竞技追击可击倒最后一人，护盾完全吸收时不会补刀',()=>{
  const create=()=>createArena('snow-observatory',1,[owner('甲'),owner('乙','')],2,'easy',true,7);
  const a=create();
  a.wind=0;
  const solution=duelAim(a)!;
  const b=structuredClone(a), c=structuredClone(a);
  act(a,'甲',{type:'shoot',...solution});
  const ram=a.events.find(e=>e.petStrike)!;
  assert.ok(ram.amount);
  b.players[1]!.hp=a.lastShot!.damage+1;
  act(b,'甲',{type:'shoot',...solution});
  assert.equal(b.duel?.winner,'甲');
  assert.equal(b.events.find(e=>e.petStrike)?.amount,1);
  c.players[1]!.barrier=500;
  act(c,'甲',{type:'shoot',...solution,skill:'pet'});
  assert.equal(c.lastShot!.damage,0);
  assert.ok(c.players[1]!.barrier<500);
  assert.ok(!c.events.some(e=>e.petStrike));
});

test('联机蓄力由服务器计时，拒绝中途换技，重连保留宠物炮弹和剩余能量',async t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const users=await Promise.all(['星星','月月'].map(async name=>store.authenticate(await store.register(name,'123456','female'))));
  let now=Date.now(), camp=new Camp(store,()=>now);
  const send=(id:string,command:Command)=>{
    const r=camp.state(id).room;
    return camp.execute(id,{command,version:CONTENT_VERSION,revision:r?.revision??0,room:r?.code??'',nonce:randomUUID()});
  };
  for(const id of users) {
    const p=store.profile(id);
    p.pets['03']={level:1,stars:2,xp:0,active:0};
    p.pet='03';
    store.save(id,p);
    store.db.prepare('UPDATE journeys SET graduated=1 WHERE user_id=?').run(id);
    send(id,{type:'match'});
  }
  for(const id of users) send(id,{type:'loaded',token:camp.state(id).room!.token});
  const room=camp.state(users[0]!).room!;
  const id=room.arena!.active;
  const solution=duelAim(room.arena!)??{angle:42,power:53,direction:1};
  const shot={type:'shoot',...solution,power:99,skill:'pet',live:true} as const;
  const play=(input:Extract<Command,{type:'play'}>['input'])=>send(id,{type:'play',token:room.token,input});
  assert.throws(()=>play(shot),/蓄力/);
  play({type:'charge',skill:'pet'});
  now+=solution.power*chargeStepMs;
  assert.throws(()=>play({...shot,skill:'basic'}),/组合/);
  const after=play(shot).room!.arena!;
  assert.equal(after.lastShot!.power,solution.power);
  assert.equal(after.lastShot!.skill,'pet');
  assert.equal(after.players.find(q=>q.id===id)!.petEnergy,0);
  camp=new Camp(store,()=>now);
  assert.deepEqual(camp.state(id).room!.arena!.lastShot,after.lastShot);
});
