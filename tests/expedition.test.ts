import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../server/store';
import { adminData, drawCard, grantCard, preview, savePool, seedPools } from '../server/loot';
import { act, aim, createArena, dungeons, type Arena } from '../assets/scripts/online/arena';
import { requiredLevel, stageOrder, type Stage } from '../assets/scripts/online/arena-data';
import { bossHealth } from '../assets/scripts/online/encounter';
import { strike } from '../assets/scripts/online/arena-enemies';
import { canEnter, editProfile, fighter, grantVictory, newProfile, stats, upgradeProfile, weaponDamage, weapons } from '../assets/scripts/online/progression';
import { qualityColors } from '../assets/scripts/online/progression-data';
import { recipes } from '../assets/scripts/online/pack';
import { xpNeeded } from '../assets/scripts/online/experience';

test('首通、再胜和不同难度只增加角色经验、金币与成绩',()=>{
  const p=newProfile('晨光');
  p.level=7;
  const goods=({xp,level,gold,cleared,records,...items}:typeof p)=>items;
  const before=structuredClone(goods(p));
  for(const difficulty of ['easy','normal','hard'] as const) for(const tag of ['首通','再胜']) {
    const {xp,gold}=p;
    const receipt=grantVictory(p,'first-seed',6,3,difficulty);
    assert(receipt.startsWith(tag));
    assert.match(receipt,/经验 \+\d+ · 金币 \+\d+/);
    assert.notEqual(p.xp,xp);
    assert(p.gold>gold);
    assert.deepEqual(goods(p),before);
  }
});

test('28 本的预览概率合计为 1，限定品只能出现在指定首领卡池',t=>{
  const store=new Store(':memory:');
  seedPools(store);
  t.after(()=>store.close());
  const expected=['07','08','09','10','10','11','12',undefined,'17'];
  assert.equal(dungeons.length,28);
  for(const [i,d] of dungeons.entries()) {
    assert.equal(d.rare,expected[i-3]);
    const groups=preview(store,d.id);
    for(const [stage,drops] of groups.entries()) {
      assert(Math.abs(drops.reduce((sum,p)=>sum+p.chance,0)-1)<1e-12);
      const rare=drops.filter(p=>p.rare);
      if(stage===0 || !d.rare) assert.equal(rare.length,0);
      else {
        assert.equal(rare.length,1);
        assert.equal(rare[0]!.chance,.00001);
        assert.equal(rare[0]!.art,'weapon/'+d.rare+'-01');
      }
    }
  }
  const dungeon='sand-workshop';
  const pool={dungeon,stage:2,revision:1,entries:[{key:'weapon/07',count:1,weight:100}]};
  assert.throws(()=>savePool(store,pool));
  savePool(store,{...pool,entries:[{key:'potion',count:2,weight:1}]});
  seedPools(store);
  const drops=preview(store,dungeon)[1]!;
  assert.deepEqual(drops.map(d=>[d.art,d.count,d.chance]),[['weapon/07-01',1,.00001],['pack/xp',2,.99999]]);
  assert(!adminData(store).items.some(t=>t.key==='weapon/07'));
  assert.deepEqual(adminData(store).maps.find(d=>d.id===dungeon)!.special,{name:'星翎回环',chance:.00001});
  assert.deepEqual(adminData(store).maps.find(d=>d.id==='snow-observatory')!.special,{name:'竹灵团团',chance:.00001});
  assert.deepEqual(adminData(store).maps.find(d=>d.id==='sky-harbor')!.special,{name:'曜晶裂月',chance:.00001});
  const admin=adminData(store);
  for(const [id,weapon,name] of [['glow-grotto','11','祥云火炬'],['coral-bay','12','虹糖泡泡'],['lantern-cliff','17','星河飞帚']]) {
    assert.deepEqual(admin.maps.find(d=>d.id===id)!.special,{name,chance:.00001});
    assert(!admin.items.some(t=>t.key==='weapon/'+weapon));
  }
  for(const id of ['dew-gallery','star-tide-court']) {
    assert.deepEqual(adminData(store).maps.find(d=>d.id===id)!.special,{name:'啾啾飞航',chance:.00001});
  }
});

test('穷举十万种随机结果，只命中一次，普通权重不影响限定概率',()=>{
  const rare={key:'weapon/09',weight:1,count:1};
  const entries=[{key:'potion',weight:7,count:1},{key:'sand',weight:1,count:2}];
  let hits=0;
  for(let n=0;n<100000;n++){
    const card=drawCard({rare,entries,total:8},max=>max===8?7:n);
    if(card.key===rare.key) hits++;
    else assert.equal(card.key,'sand');
  }
  assert.equal(hits,1);
  const p=newProfile('回音');
  grantCard(p,rare);
  p.weapons['09']!.level=9;
  const sand=p.sand;
  grantCard(p,rare);
  assert.equal(p.weapons['09']!.level,9);
  assert.equal(p.sand,sand+5);
});

test('不同品质的强化系数一致，限定卓越武器不走商城与合成',()=>{
  assert.deepEqual(new Set(weapons.map(w=>w.quality)),new Set(Object.keys(qualityColors)));
  const bases=weapons.map(w=>w.damage);
  assert(Math.max(...bases)-Math.min(...bases)<=150);
  assert.equal(weapons.filter(w=>w.dropOnly).length,8);
  for(const w of weapons){
    assert.equal(weaponDamage(w.id,0),w.damage);
    assert.equal(weaponDamage(w.id,12),Math.round(w.damage*3.14));
    if(!w.dropOnly) continue;
    const p=newProfile('虹光');
    assert.equal(w.quality,'卓越');
    assert(!p.weapons[w.id]);
    assert(!recipes.some(r=>r.kind==='weapon' && r.output===w.id));
    assert.throws(()=>editProfile(p,{type:'buy',kind:'weapon',id:w.id}));
    grantCard(p,{key:'weapon/'+w.id,weight:1,count:1});
    p.pack.fragments.metal=100;
    assert.throws(()=>editProfile(p,{type:'duplicate',kind:'weapon',id:w.id}));
  }
});

test('旧版经验按进度迁移一次，使用翻卡经验剂可升级，满级不消耗',()=>{
  const original=newProfile('露珠');
  const {xpPotions,...pack}=original.pack;
  const migrated=upgradeProfile({...original,level:7,xp:110,version:6,pack});
  assert.equal(migrated.xp,xpNeeded(7)/2);
  assert.deepEqual(upgradeProfile(migrated),migrated);
  assert.equal(migrated.pack.xpPotions,0);
  assert.throws(()=>editProfile(migrated,{type:'drinkXp'}));
  grantCard(migrated,{key:'potion',count:2,weight:1});
  migrated.level=69;
  migrated.xp=xpNeeded(69)-1;
  editProfile(migrated,{type:'drinkXp'});
  assert.deepEqual([migrated.level,migrated.xp,migrated.pack.xpPotions],[70,0,1]);
  assert.throws(()=>editProfile(migrated,{type:'drinkXp'}));
  assert.equal(migrated.pack.xpPotions,1);
});

function open(id:string, stage:Stage=stageOrder(dungeons.find(d=>d.id===id)!).at(-1)!) {
  const p=newProfile('巡林人'); p.level=70;
  return createArena(id,stage,[fighter(p,'p')]);
}
function shoot(a:Arena,id:string) {
  const result=aim(a,id);
  assert(result,id);
  act(a,'p',{type:'shoot',...result});
}

test('所有首领有真实血条与等级门槛，菇王可直接攻击，平衡、守船、封镜仍须先破防',()=>{
  const p=newProfile('纸鸢');
  let hp=0;
  for(const d of dungeons) {
    p.level=requiredLevel(d)-1;
    assert.equal(canEnter(p,d.id),false);
    const a=open(d.id);
    const boss=a.targets.find(t=>t.kind==='boss')!;
    assert(boss.hp>hp && boss.hp===boss.maxHp);
    assert.equal(boss.hp,bossHealth(d,'easy'));
    assert(bossHealth(d,'hard')>bossHealth(d,'normal') && bossHealth(d,'normal')>boss.hp);
    hp=boss.hp;
    if(d.id==='mushroom-crossing') {
      assert.equal(boss.guarded,false);
      assert.equal(strike(a,boss,hp),hp);
      assert.equal(a.status,'won');
      continue;
    }
    if(!['sand-workshop','sky-harbor','dew-gallery'].includes(d.id)) continue;
    assert.equal(strike(a,boss,hp*2),0);
    for(let n=0; n<12 && boss.guarded && a.status==='playing'; n++){
      if(a.recommended) shoot(a,a.recommended);
      else act(a,'p',{type:'skip'});
    }
    assert.equal(a.status,'playing',d.id);
    assert.equal(boss.guarded,false,d.id);
    assert.equal(boss.hp,hp);
    assert.equal(strike(a,boss,hp),hp);
    assert.equal(a.status,'won');
  }
});

test('晶岩有碰撞且破坏后不复生，客串首领给出实际护盾',()=>{
  const a=open('glow-grotto');
  assert(a.players[0]!.barrier>0);
  assert(a.events.some(e=>e.source==='guest' && e.kind==='shield'));
  shoot(a,'ridge');
  assert(a.broken);
  act(a,a.active,{type:'skip'});
  assert(!a.targets.some(t=>t.id==='ridge'));
});

test('祥云火炬为限定卓越装备，激活图鉴与穿戴分开计入，重复卡不覆盖进度',()=>{
  const p=newProfile('萤火');
  const item=weapons.find(w=>w.id==='11')!;
  assert.deepEqual([item.name,item.quality,item.damage,item.base,item.fork,item.ultimate],
    ['祥云火炬','卓越',140,[6,4,2,5],true,'虹焰流云']);
  const drop={key:'weapon/11',count:1,weight:1};
  const before=fighter(p,'a'),gold=p.gold;
  grantCard(p,drop);
  assert.equal(p.weapon,before.weapon);
  editProfile(p,{type:'activate',kind:'weapon',id:'11'});
  assert.equal(p.gold,gold-100);
  assert.equal(fighter(p,'a').hp,before.hp+5);
  editProfile(p,{type:'equip',kind:'weapon',id:'11'});
  assert.equal(stats(p).damage,140);
  assert.equal(fighter(p,'a').damage,Math.round(140*1.06));
  const gear=structuredClone(p.weapons['11']);
  assert.equal(grantCard(p,drop,7),7);
  assert.deepEqual(p.weapons['11'],gear);
});
