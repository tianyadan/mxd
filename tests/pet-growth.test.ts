import { regularPrices } from './market-fixture';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { boundCount, owned } from '../assets/scripts/online/market';
import {
  awardPetXp, petBase, petGear, petQuality, petRanges, petStage, petXpNeeded, petXpRoom,
  rollPetBase, validPetBase,
} from '../assets/scripts/online/pet-growth';
import { limits, pets } from '../assets/scripts/online/progression-data';
import { newProfile, petStats, stats, upgradeProfile, type ProfileAction } from '../assets/scripts/online/progression';
import { CONTENT_VERSION, type Envelope } from '../assets/scripts/online/protocol';
import { Camp } from '../server/camp';
import { catalogFor, patchItem } from '../server/catalog';
import { Store } from '../server/store';
import { tradeAction } from '../server/trade';

test('宠物经验递增，20 / 40 进化，跨级奖励结转至 60 级',()=>{
  assert.equal(limits.petLevel,60);
  assert.deepEqual([1,19,20,39,40,60].map(petStage),[1,1,2,2,3,3]);
  assert.deepEqual([1,2,19,20,39,40,59,60].map(petXpNeeded),[50,60,230,250,630,670,1430,0]);
  let total=0;
  for(let i=1;i<60;i++) {
    if(i>1) assert.ok(petXpNeeded(i)>petXpNeeded(i-1));
    total+=petXpNeeded(i);
  }
  const pet={level:1,xp:12};
  assert.equal(petXpRoom(pet),total-12);
  assert.equal(awardPetXp(pet,100),100);
  assert.deepEqual(pet,{level:3,xp:2});
  assert.equal(awardPetXp(pet,Number.MAX_SAFE_INTEGER),total-112);
  assert.deepEqual(pet,{level:60,xp:0});
  assert.equal(awardPetXp(pet,50),0);
  for(const n of [-1,0.5,NaN,Infinity]) assert.throws(()=>awardPetXp(pet,n));
  const p=newProfile('驯养师');
  for(const [level,xp] of [[0,0],[61,0],[59,1430],[60,1]] as const) {
    p.pets['01']={level,xp,stars:1,active:0};
    assert.throws(()=>upgradeProfile(p));
  }
});

test('所有物种的五项洗髓属性分别取值，按区间占比得到五种品质',()=>{
  for(const {id,base} of pets) {
    const ranges=petRanges(id);
    assert.ok(validPetBase(id,base));
    assert.deepEqual(petBase(id),base);
    const min=rollPetBase(id,()=>0), max=rollPetBase(id,size=>size-1);
    assert.equal(petQuality(id,min),'普通');
    assert.equal(petQuality(id,max),'传说');
    for(const key of Object.keys(base) as (keyof typeof base)[]) {
      assert.deepEqual(ranges[key],[min[key],max[key]]);
      assert.ok(min[key]<=base[key] && base[key]<max[key]);
      assert.ok(!validPetBase(id,{...base,[key]:max[key]+1}));
      assert.ok(!validPetBase(id,{...base,[key]:min[key]-1}));
      assert.ok(!validPetBase(id,{...base,[key]:base[key]+.5}));
    }
  }
  // Exact boundary: (0% + 50% + 20% + 60% + 20%) / 5 = 30%.
  assert.equal(petQuality('01',{attack:3,defense:8,agility:2,luck:4,hp:20}),'优秀');
  const grades=new Set<string>();
  for(let step=0;step<=100;step++) grades.add(petQuality('03',rollPetBase('03',n=>Math.round((n-1)*step/100))));
  assert.deepEqual([...grades],['普通','优秀','精良','史诗','传说']);
});

test('齐天大圣沿用旧编号、存档与蛋，装备只给出战角色提供加成，替换和卸下互相独立',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const p=newProfile('行者');
  p.pet='03';
  const original={level:10,xp:0,stars:3,active:2};
  p.pets['03']={...original,clothes:'scarf'};
  p.petClothes=['scarf'];
  p.pack.eggs['03-4']=1;
  p.shards['03']=12;
  assert.equal(pets.find(p=>p.id==='03')!.name,'齐天大圣');
  patchItem(store,'egg:03',0,{name:'绿芽一星宠物蛋'});
  const {keyed}=catalogFor(store);
  for(const key of ['egg:03','egg:03-4','shard:03']) assert.match(keyed.get(key)!.name,/齐天大圣/);
  const q=upgradeProfile(p);
  assert.deepEqual(petGear(q.pets['03']),{necklace:'scarf'});
  tradeAction(store,q,{type:'petCare',op:'hatch',id:'03-4',bound:false});
  const pet=q.pets['03']!;
  assert.equal(pet.level,10);
  assert.equal(pet.stars,4);
  assert.equal(pet.active,2);
  assert.equal(q.shards['03'],27);
  const base=petStats('03',pet), before=stats(q);
  const buy=(clothes:string)=>tradeAction(store,q,{type:'petCare',op:'buy',id:'03',clothes});
  buy('crown'); buy('staff'); buy('cape');
  assert.deepEqual(petGear(pet),{necklace:'scarf',hat:'crown',weapon:'staff',clothes:'cape'});
  assert.equal(stats(q).attack,before.attack+7);
  assert.equal(stats(q).luck,before.luck+3);
  assert.deepEqual(petStats('03',pet),base);
  buy('bell');
  assert.equal(stats(q).attack,before.attack+4);
  assert.equal(stats(q).defense,before.defense+3);
  tradeAction(store,q,{type:'petCare',op:'remove',id:'03',slot:'necklace'});
  assert.equal(stats(q).hp,before.hp-18);
  assert.equal(stats(q).attack,before.attack+4);
  assert.throws(()=>tradeAction(store,q,{type:'petCare',op:'remove',id:'03',slot:'necklace'}));
  assert.throws(()=>tradeAction(store,q,{type:'petCare',op:'remove',id:'03',slot:'__proto__'} as never));
  assert.deepEqual(upgradeProfile(q),q);
  q.pet='';
  const rested=stats(q);
  pet.gear={hat:'bell'};
  assert.throws(()=>upgradeProfile(q));
  delete pet.gear;
  assert.deepEqual(stats(q),rested);
});

test('洗髓丹商城购买、绑定优先、请求重放、结果暂存与保留替换均由服务端结算',async t=>{
  const store=new Store(':memory:');
  regularPrices(store);
  t.after(()=>store.close());
  const camp=new Camp(store);
  const id=store.authenticate(await store.register('洗髓试炼','123456','female'));
  const packet=(action:ProfileAction):Envelope=>({version:CONTENT_VERSION,room:'',revision:0,nonce:randomUUID(),
    command:{type:'edit',profileKey:camp.state(id).profileKey,action}});
  const run=(action:ProfileAction)=>camp.execute(id,packet(action)).profile;
  const p=store.profile(id);
  p.pet='03';
  p.pets['03']={level:40,xp:51,stars:4,active:3,base:rollPetBase('03',n=>n-1)};
  store.save(id,p);
  const wash={type:'petCare',op:'wash',id:'03'} as const;
  assert.throws(()=>run(wash),/洗髓丹不足/);
  const key='petPill';
  const bought=run({type:'checkout',revision:0,lines:[{key,count:2}]});
  assert.equal(bought.gold,p.gold-500);
  assert.equal(owned(bought,key),2);
  bought.trade.bound[key]=1;
  store.save(id,bought);
  for(const patch of [{id:'04'},{id:'__proto__'},{base:p.pets['03'].base},{op:'accept'},{op:'keep'}]) {
    assert.throws(()=>run({...wash,...patch} as ProfileAction));
    assert.equal(owned(store.profile(id),key),2);
  }
  const first=packet(wash);
  const preview=camp.execute(id,first).profile;
  const pending=preview.pets['03']!.pendingBase!;
  assert.ok(validPetBase('03',pending));
  assert.deepEqual(stats(preview),stats(p));
  assert.equal(owned(preview,key),1);
  assert.equal(boundCount(preview,key),0);
  assert.deepEqual(camp.execute(id,first).profile,preview);
  assert.throws(()=>run(wash),/上次/);
  assert.deepEqual(store.profile(id).pets['03']!.pendingBase,pending);
  const kept=run({...wash,op:'keep'});
  assert.deepEqual(kept.pets,p.pets);
  assert.equal(owned(kept,key),1);
  const next=run(wash).pets['03']!.pendingBase!;
  const accepted=run({...wash,op:'accept'});
  assert.deepEqual(accepted.pets['03'],{...p.pets['03'],base:next});
  assert.equal(owned(accepted,key),0);
  assert.throws(()=>run({...wash,op:'accept'}));
  for(const field of ['base','pendingBase']) {
    const bad=structuredClone(accepted);
    Object.assign(bad.pets['03']!,{[field]:{...next,hp:9999}});
    assert.throws(()=>upgradeProfile(bad));
  }
  accepted.trade.bound[key]=1;
  assert.throws(()=>upgradeProfile(accepted));
});
