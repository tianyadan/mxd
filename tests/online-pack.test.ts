import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aura, recipes, studies } from '../assets/scripts/online/pack';
import {
  editProfile, fighter, grantVictory, newProfile, stats, upgradeProfile, weaponForm, type Profile, type ProfileAction,
} from '../assets/scripts/online/progression';

function reject(p: Profile, action: unknown) {
  const before = structuredClone(p);
  assert.throws(() => editProfile(p, action as ProfileAction));
  assert.deepEqual(p, before);
}

test('背包光圈单独按 +5、+8、+12 和进阶三切换，主手 +9 才换第二形态', () => {
  for (const [level, tier, expected] of [
    [0,0,''], [4,0,''], [5,0,'sun'], [7,0,'sun'], [8,0,'purple'], [11,0,'purple'],
    [12,0,'red'], [12,1,'red'], [12,2,'red'], [12,3,'gold'],
  ] as const) assert.equal(aura({level,tier}),expected);
  assert.equal(weaponForm({level:8,tier:0}),1);
  assert.equal(weaponForm({level:9,tier:0}),2);
});

test('一次性补给与双戒、双镯独立穿戴，拒绝重复、越权和错位穿戴', () => {
  const p = newProfile('青鸟');
  const base = stats(p);
  reject(p,{type:'wear',slot:'ring1',id:'ruby'});
  editProfile(p,{type:'use',id:'gift'});
  reject(p,{type:'use',id:'gift'});
  assert.deepEqual(stats(p),base);
  for (const [slot,id] of [
    ['ring1','ruby'], ['ring2','sapphire'], ['bracelet1','jade'], ['bracelet2','violet'],
  ] as const) editProfile(p,{type:'wear',slot,id});
  reject(p,{type:'wear',slot:'ring2',id:'ruby'});
  reject(p,{type:'wear',slot:'rank',id:'phoenix'});
  reject(p,{type:'wear',slot:'__proto__',id:''});
  assert.equal(stats(p).attack,base.attack+2);
  assert.equal(fighter(p,'test').defense,base.defense+2);
  editProfile(p,{type:'wear',slot:'ring1',id:''});
  assert.equal(stats(p).attack,base.attack);
  assert.equal(p.pack.worn.ring2,'sapphire');
  assert(p.pack.owned.includes('ruby'));
  editProfile(p,{type:'bubble',id:'pink'});
  reject(p,{type:'bubble',id:'other'});
  assert.deepEqual(upgradeProfile(structuredClone(p)),p);
  const bad = structuredClone(p);
  bad.pack.worn.ring1='sapphire';
  assert.throws(()=>upgradeProfile(bad));
});

test('合成根据服务器配方扣料，禁止恶意传价、超支、重复合成和重置强化', () => {
  const p = newProfile('星云');
  const craft = (id:string) => ({type:'craft',id} as const);
  reject(p,craft('weapon04'));
  editProfile(p,{type:'use',id:'gift'});
  reject(p,{...craft('weapon04'),cost:0});
  reject(p,craft('weapon05'));
  reject(p,craft('__proto__'));
  editProfile(p,craft('weapon04'));
  editProfile(p,{type:'enhance',id:'04'});
  p.pack.fragments.metal=30;
  reject(p,craft('weapon04'));
  assert.equal(p.weapons['04']!.level,1);
  editProfile(p,craft('pendant'));
  assert.equal(p.pack.fragments.gem,0);
  editProfile(p,{type:'wear',id:'pendant',slot:'necklace'});
  assert.equal(fighter(p,'id').hp,172);
  const was = p.sand;
  editProfile(p,craft('sand'));
  assert.equal(p.sand,was+3);
  assert.equal(p.pack.fragments.dust,0);
  reject(p,craft('sand'));
  assert.equal(new Set(recipes.map(r=>r.id)).size,9);
});

test('宠物蛋共用升星碎片，孵化前取得同种宠物时返还原料且不覆盖成长', () => {
  const p = newProfile('松子');
  for (const id of ['01','02']) {
    editProfile(p,{type:'craft',id:'egg'+id});
    assert.equal(p.shards[id],0);
    assert.equal(p.pack.eggs[id],1);
  }
  editProfile(p,{type:'buy',kind:'pet',id:'02'});
  p.pets['02']!.level=4;
  for (const id of ['01','02']) {
    editProfile(p,{type:'use',id:'egg'+id});
    reject(p,{type:'use',id:'egg'+id});
    reject(p,{type:'craft',id:'egg'+id});
  }
  assert.equal(p.pets['01']!.level,1);
  assert.equal(p.pets['02']!.level,4);
  assert.equal(p.shards['02'],10);
  assert.deepEqual(p.pack.eggs,{});
});

test('通关不直接送碎片，五类培养共享星辉，封顶时不扣料', () => {
  const p = newProfile('云帆');
  const fragments={...p.pack.fragments};
  grantVictory(p,'first-seed',5,2);
  assert.deepEqual(p.pack.fragments,fragments);
  grantVictory(p,'first-seed',4,3);
  assert.deepEqual(p.pack.fragments,fragments);
  const before = stats(p);
  p.pack.fragments.spirit=75;
  for (const study of studies) {
    const action = {type:'study',id:study.id} as const;
    for (let i=0;i<5;i++) editProfile(p,action);
    assert.equal(stats(p)[study.attribute],before[study.attribute]+study.value*5*(study.attribute==="agility"?150:1));
    reject(p,action);
  }
  assert.equal(p.pack.fragments.spirit,0);
  reject(p,{type:'study',id:'bad'});
  assert.deepEqual(upgradeProfile(structuredClone(p)),p);
});
