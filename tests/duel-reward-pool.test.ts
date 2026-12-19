import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../server/store';
import { adminData, deal, duelBaseRewards, duelRewardPool, savePool, seedPools } from '../server/loot';

test('独立竞技奖池固定九张、每人一选、五秒，编辑按版本同时生效', t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  seedPools(store);
  const initial=adminData(store).pools.find(p=>p.dungeon===duelRewardPool)!;
  assert.ok(initial);
  assert.ok(adminData(store).maps.some(m=>m.id===duelRewardPool && m.name==='竞技奖池'));
  assert.deepEqual(duelBaseRewards(store),{winXpPercent:25,lossXpPercent:15,gold:2000});
  const before=deal(store,duelRewardPool,1,123);
  assert.deepEqual([before.cards.length,before.opens,before.picks,before.seconds,before.revision],[9,123,1,5,1]);
  const pve=adminData(store).pools.find(p=>p.dungeon==='first-seed'&&p.stage===1);
  const change={dungeon:duelRewardPool,stage:1,revision:1,seconds:45,duplicate:4,
    baseRewards:{winXpPercent:30,lossXpPercent:18,gold:3200},entries:[{key:'sand',count:7,weight:13}]};
  assert.throws(()=>savePool(store,{...change,stage:2}));
  assert.throws(()=>savePool(store,{...change,baseRewards:{...change.baseRewards,winXpPercent:101}}));
  assert.throws(()=>savePool(store,{...change,entries:[{key:'gold',count:1,weight:0}]}));
  savePool(store,change);
  assert.deepEqual(duelBaseRewards(store),change.baseRewards);
  const after=deal(store,duelRewardPool,1,456);
  assert.deepEqual([after.cards.length,after.opens,after.picks,after.seconds,after.revision,after.duplicate],[9,456,1,5,2,4]);
  assert.ok(after.cards.every(c=>c.key==='sand'&&c.count===7&&c.weight===13));
  assert.notDeepEqual(before.cards,after.cards);
  assert.throws(()=>savePool(store,change),/已变更/);
  seedPools(store);
  assert.deepEqual(duelBaseRewards(store),change.baseRewards);
  assert.deepEqual(adminData(store).pools.find(p=>p.dungeon==='first-seed'&&p.stage===1),pve);
});
