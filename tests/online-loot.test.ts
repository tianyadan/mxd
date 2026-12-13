import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Store } from '../server/store';
import { adminData, deal, grantCard, savePool, seedPools } from '../server/loot';
import { newProfile, upgradeProfile } from '../assets/scripts/online/progression';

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
