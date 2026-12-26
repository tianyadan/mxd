import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Store } from '../server/store';
import { adminData, deal, grantCard, preview, savePool, seedPools } from '../server/loot';
import { newProfile, editProfile, upgradeProfile } from '../assets/scripts/online/progression';

test('卡池热更新只影响新牌局，版本保留且不覆盖其他副本和关卡',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  seedPools(store);
  const pool={dungeon:'first-seed',stage:2,revision:1,duplicate:7,seconds:25,entries:[{key:'outfit/02',weight:9,count:1}]};
  savePool(store,pool);
  const old=deal(store,pool.dungeon,2,0);
  savePool(store,{...pool,revision:2,entries:[{key:'gold',weight:1,count:66}]});
  seedPools(store);
  assert.ok(old.cards.every(c=>c.key==='outfit/02'));
  const current=deal(store,pool.dungeon,2,0);
  assert.ok(current.cards.every(c=>c.key==='gold' && c.count===66));
  assert.equal(current.revision,3);
  assert.equal(deal(store,pool.dungeon,1,0).revision,1);
  assert.equal(deal(store,'sky-harbor',2,0).revision,1);
  const p=newProfile('闪光','male');
  assert.equal(old.seconds,25);
  assert.equal(grantCard(p,old.cards[0]!),0);
  assert.ok(p.outfits.includes('02'));
  const sand=p.sand;
  assert.equal(grantCard(p,old.cards[1]!,old.duplicate),7);
  assert.equal(p.sand,sand+7);
});

test('全部后台可选物品及重复掉落可重新读档，未使用的宝珠与装备状态保留',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const p=newProfile('薄荷','female');
  p.weapons['01']!.level=7;
  for(const {key} of adminData(store).items) {
    for(let i=0;i<6;i++) {
      grantCard(p,{key,count:1,weight:1});
      assert.doesNotThrow(()=>upgradeProfile(JSON.parse(JSON.stringify(p))),key);
    }
  }
  assert.equal(p.weapons['01']!.level,7);
  assert.equal(p.pack.studies.jewel,0);
  assert.equal(p.trade.jewels,6);
  assert.ok(p.pack.owned.includes('ruby-2'));
});

test('鹿王礼装按玩家性别预览并入包，两种限定卡只在首领奖池投放，重复不覆盖强化',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  seedPools(store);
  const dungeon='first-seed';
  const pool=adminData(store).pools.find(p=>p.dungeon===dungeon && p.stage===2)!;
  const relics=pool.entries.slice(0,2);
  assert.deepEqual(relics.map(e=>e.key),['weapon/19','outfit/38']);
  for(const item of relics) {
    for(const [map,stage] of [[dungeon,1],['mushroom-crossing',2],['pvp-arena',1]] as const)
      assert.throws(()=>savePool(store,{...pool,dungeon:map,stage,entries:[item],baseRewards:{winXpPercent:25,lossXpPercent:15,gold:2000}}),/鹿王限定/);
  }
  for(const gender of ['male','female'] as const) {
    const p=newProfile('花鹿',gender);
    const id=gender==='female'?'39':'38';
    const [small,boss]=preview(store,dungeon,p);
    assert.equal(boss![1]!.art,'doll/clothing-'+id);
    assert.deepEqual(boss!.slice(0,2).map(card=>card.key),['weapon:19','outfit:'+id]);
    assert.ok(!small!.some(card=>card.key==='weapon:19'||card.key==='outfit:'+id));
    assert.ok(boss!.slice(0,2).every(card=>card.chance>0));
    for(const item of relics) assert.equal(grantCard(p,item),0);
    assert.ok(p.wardrobe.includes('hat:'+id) && p.wardrobe.includes('top:'+id));
    editProfile(p,{type:'equip',kind:'outfit',id});
    editProfile(p,{type:'equip',kind:'weapon',id:'19'});
    assert.equal(p.look.top,id);
    assert.equal(p.weapon,'19');
    p.weapons['19']!.level=6;
    for(const item of relics) assert.equal(grantCard(p,item,9),9);
    assert.equal(upgradeProfile(structuredClone(p)).weapons['19']!.level,6);
  }
});

test('原始鹿王默认奖池只升级一次，管理员修改后的奖池保留',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  seedPools(store);
  const dungeon='first-seed';
  const current=()=>adminData(store).pools.find(p=>p.dungeon===dungeon&&p.stage===2)!;
  const original=current().entries;
  store.db.prepare('UPDATE loot_pools SET entries=? WHERE dungeon=? AND stage=2').run(JSON.stringify(original.slice(2)),dungeon);
  seedPools(store); seedPools(store);
  assert.equal(current().revision,2);
  assert.deepEqual(current().entries,original);
  store.db.prepare('UPDATE loot_pools SET entries=?,seconds=24,duplicate=8 WHERE dungeon=? AND stage=2 AND revision=2')
    .run(JSON.stringify(original.slice(2)),dungeon);
  seedPools(store); seedPools(store);
  assert.deepEqual([current().revision,current().seconds,current().duplicate],[3,24,8]);
  assert.deepEqual(current().entries,original);
  savePool(store,{...current(),entries:[original[0]!]});
  seedPools(store);
  assert.ok(deal(store,dungeon,2,0).cards.every(c=>c.key==='weapon/19'));
});
