import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { guardDamage } from '../assets/scripts/online/arena-enemies';
import { createArena, act, aim } from '../assets/scripts/online/arena';
import { boundCount, defaultCatalog, type Attachment } from '../assets/scripts/online/market';
import { petClothes, petSkills, petTurn } from '../assets/scripts/online/pets';
import { fighter, newProfile, stats, upgradeProfile, type ProfileAction } from '../assets/scripts/online/progression';
import { CONTENT_VERSION, type Envelope } from '../assets/scripts/online/protocol';
import { Camp } from '../server/camp';
import { Store } from '../server/store';
import { tradeAction } from '../server/trade';

test('孵化绑定蛋可重试，高星继承成长、低星转碎片、养成与装备保存后生效',async t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const camp=new Camp(store);
  const id=store.authenticate(await store.register('宠物小屋','123456','female'));
  const p=store.profile(id);
  p.pack.eggs={'03':2,'03-4':1,'05':1};
  p.trade.bound={'egg:03':1,'egg:03-4':1};
  store.save(id,p);
  const packet=(action:ProfileAction):Envelope=>({version:CONTENT_VERSION,room:'',revision:0,nonce:randomUUID(),
    command:{type:'edit',profileKey:camp.state(id).profileKey,action}});
  const run=(action:ProfileAction)=>camp.execute(id,packet(action)).profile;
  const hatch={type:'petCare',op:'hatch',id:'03',bound:true} as const;
  for (const patch of [{stars:5},{id:'03-5'},{id:'__proto__'},{bound:'false'},{op:'claim'}]) {
    assert.throws(()=>run({...hatch,...patch} as ProfileAction));
    assert.equal(store.profile(id).pack.eggs['03'],2);
  }
  const open=packet(hatch);
  camp.execute(id,open);
  camp.execute(id,open);
  const q=store.profile(id);
  assert.equal(q.pack.eggs['03'],1);
  assert.equal(boundCount(q,'egg:03'),0);
  assert.deepEqual(q.pets['03'],{stars:1,level:1,xp:0,active:0});
  assert.throws(()=>run(hatch),/数量/);
  Object.assign(q.pets['03']!,{level:8,xp:11,active:1});
  store.save(id,q);
  run({type:'equip',kind:'pet',id:'03'});
  const buy={type:'petCare',op:'buy',id:'03',clothes:'scarf'} as const;
  const hp=stats(store.profile(id)).hp;
  assert.throws(()=>run({...buy,op:'wear'}));
  const equipped=run(buy);
  assert.equal(equipped.gold,q.gold-petClothes[0]!.price);
  assert.equal(stats(equipped).hp,hp+18);
  assert.ok(!('petClothes' in fighter(equipped,id)));
  assert.throws(()=>run(buy));
  assert.throws(()=>run({...buy,clothes:'__proto__'}));
  const merged=run({...hatch,id:'03-4'});
  assert.deepEqual(merged.pets['03'],{level:8,xp:11,active:1,stars:4,gear:{necklace:'scarf'}});
  assert.equal(merged.pet,'03');
  assert.equal(boundCount(merged,'shard:03'),5);
  const again=run({...hatch,bound:false});
  assert.equal(again.pets['03']!.stars,4);
  assert.equal(boundCount(again,'shard:03'),10);
  run({...hatch,id:'05',bound:false});
  const shared=run({...buy,op:'wear',id:'05'});
  assert.equal(shared.pets['05']!.gear?.necklace,'scarf');
  assert.equal(stats(shared).hp,stats(again).hp);
  assert.deepEqual(upgradeProfile(shared),shared);
  assert.throws(()=>upgradeProfile({...shared,petClothes:[]}));
  assert.throws(()=>upgradeProfile({...shared,petClothes:['scarf','scarf']}));
  const removed=run({...buy,op:'wear',clothes:''});
  assert.equal(stats(removed).hp,stats(shared).hp-18);
  const trained=store.profile(id);
  trained.shards['03']=20;
  trained.trade.bound['shard:03']=20;
  store.save(id,trained);
  const five=run({type:'star',id:'03'});
  assert.equal(five.pets['03']!.stars,5);
  assert.equal(five.gold,trained.gold-400);
  assert.equal(boundCount(five,'shard:03'),0);
  assert.throws(()=>run({type:'star',id:'03'}),/最高星级/);
  const invalid=structuredClone(five);
  invalid.trade.bound['egg:03-4']=1;
  assert.throws(()=>upgradeProfile(invalid));
  const active=run({type:'activate',kind:'pet',id:'03'});
  assert.equal(active.pets['03']!.active,5);
  assert.equal(stats(active).hp,stats(five).hp+20);
});

test('满背包重复蛋孵化时将碎片转寄，原始十级五星保留',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const p=newProfile('波谷');
  p.pets['05']={level:10,stars:5,active:5,xp:0};
  p.pack.eggs={'05-4':2};
  p.trade.reserve=Array.from({length:74},()=>({key:'potion:1',count:1,bound:true}));
  const excess:Attachment[]=[];
  tradeAction(store,p,{type:'petCare',op:'hatch',id:'05-4',bound:false},excess);
  assert.deepEqual(excess,[{key:'shard:05',count:20,bound:true}]);
  assert.deepEqual(p.pets['05'],{level:10,stars:5,active:5,xp:0});
  assert.equal(p.pack.eggs['05-4'],1);
  assert.equal(p.shards['05'],undefined);
});

function hero(id:string,pet:string,level=40) {
  const p=newProfile(id);
  if(pet) {
    p.pet=pet;
    p.pets[pet]={level,stars:4,xp:0,active:0};
  }
  return fighter(p,id);
}

test('六宠都有独立蛋和通用技能，20、40 级解锁特色被动且不消耗主动能量',()=>{
  const eggs=defaultCatalog().items.filter(it=>it.kind==='egg');
  assert.equal(eggs.length,12);
  assert.equal(new Set(eggs.map(it=>it.art)).size,12);
  assert.ok(eggs.every(it=>!it.shop&&!it.listed&&it.stack));
  const skills=new Set<string>();
  for(const id of ['01','02','03','04','05','06']) {
    const rows=petSkills(id,40,4);
    assert.deepEqual(rows.map(s=>s.level),[1,1,20,40]);
    assert.deepEqual(rows.slice(0,2).map(s=>s.effect),['ram','shell']);
    assert.equal(rows[0]!.amount,31);
    assert.equal(rows[1]!.amount,200);
    rows.forEach(s=>skills.add(s.name));
    const young=createArena('first-seed',1,[hero('春田',id,19)]);
    assert.ok(!young.events.some(e=>e.petSkill));
    const a=createArena('first-seed',1,[hero('春田',id),hero('阿禾','')]);
    const [self,ally]=a.players as [typeof a.players[number],typeof a.players[number]];
    assert.equal(self.petEnergy,30);
    assert.equal(ally.petEnergy,0);
    assert.ok(a.events.some(e=>e.source===self.id && e.petSkill===id && e.text===rows[id==='03'?3:2]!.name));
    if(id==='01'||id==='04') assert.ok(self.barrier>0);
    if(id==='02'||id==='05') assert.ok(ally.rage>0);
    if(id==='03'||id==='04') assert.ok(ally.barrier>0);
    if(id==='06') assert.ok(self.petBoost);
  }
  assert.equal(skills.size,14);
  const arena=createArena('first-seed',1,[hero('春田','03',20)]);
  const p=arena.players[0]!;
  p.poison={amount:1,left:2};
  p.rooted=2;
  p.weaken=10;
  p.frost=6;
  p.petEnergy=0;
  const events=petTurn(arena,p);
  assert.deepEqual(events.map(e=>e.text),['火眼金睛']);
  assert.equal(p.poison,undefined);
  assert.equal(p.rooted,0);
  assert.equal(p.weaken,undefined);
  assert.equal(p.frost,undefined);
  assert.equal(p.petEnergy,0);
  assert.equal(p.barrier,0);
  assert.equal(petTurn(arena,p).length,0);
});

test('二对二大圣仅保护存活队友，波谷仅为同阵营加怒气',()=>{
  const a=createArena('snow-observatory',1,[
    hero('一','05'),hero('二',''),hero('三','03'),hero('四',''),
  ],4,'easy',true,7);
  const [self,rival,ally,other]=a.players as [typeof a.players[number],typeof a.players[number],typeof a.players[number],typeof a.players[number]];
  assert.ok(self.rage>0 && ally.rage>0);
  assert.equal(rival.rage+other.rage,0);
  assert.deepEqual(petTurn(a,ally).map(e=>e.target.id),[self.id,ally.id]);
  assert.equal(rival.barrier+other.barrier,0);
  self.hp=0;
  assert.deepEqual(petTurn(a,ally).map(e=>e.target.id),[ally.id]);
  assert.equal(ally.petEnergy,30);
});

test('小鸡烈羽提高当回合伤害，同一回合多次结算不叠加',()=>{
  const a=createArena('twilight-warden',2,[hero('小夏','06')]);
  const base=structuredClone(a);
  delete base.players[0]!.petBoost;
  const shot=aim(a,'boss')!;
  assert.ok(shot);
  for(const state of [a,base]) act(state,state.active,{type:'shoot',...shot});
  assert.ok(a.lastShot!.damage>base.lastShot!.damage);
  assert.equal(a.players[0]!.petBoost,8);
  assert.equal(a.players[0]!.petEnergy,40);
  petTurn(a,a.players[0]!);
  assert.equal(a.players[0]!.petBoost,8);
});

test('蚂蚁护盾真实抵伤，叠加有上限，竞技场后期同步受衰减影响',()=>{
  const a=createArena('snow-observatory',1,[hero('千夏','04',20),hero('小雨','')],2,'easy',true,3);
  const p=a.players[0]!;
  const initial=p.barrier;
  assert.ok(initial>0);
  assert.equal(guardDamage(a,p,'rival',initial+3).damage,3);
  assert.equal(p.barrier,0);
  p.petEnergy=60;
  p.barrier=Math.ceil(p.maxHp/4)-1;
  petTurn(a,p);
  assert.equal(p.barrier,Math.ceil(p.maxHp/4));
  assert.equal(p.petEnergy,60);
  p.barrier+=10;
  const prior=p.barrier;
  assert.deepEqual(petTurn(a,p),[]);
  assert.equal(p.barrier,prior);
  assert.equal(p.petEnergy,60);
  a.turn=29;
  p.barrier=0;
  petTurn(a,p);
  assert.ok(p.barrier>0 && p.barrier<initial);
});
