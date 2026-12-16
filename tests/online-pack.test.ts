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

test('背包光圈单独按 +5、+8、+12 和进阶三切换，武器 +9 才换第二形态', () => {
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
  p.pack.gift=1; p.sand=10;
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
  p.pack.gift=1; p.sand=10;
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
  assert.equal(new Set(recipes.map(r=>r.id)).size,14);
  reject(p,craft('weapon18'));
  p.pack.fragments.metal++;
  editProfile(p,craft('weapon18'));
  assert.equal(p.pack.fragments.metal,0);
  assert.equal(p.weapons['18']!.level,0);
  reject(p,craft('weapon18'));
});

test('宠物不能直接购买，旧碎片和蛋不能合成或孵化，也不会扣除',()=>{
  const p=newProfile('松子');
  for(const id of ['01','02']) {
    p.shards[id]=20;
    p.pack.eggs[id]=1;
    reject(p,{type:'craft',id:'egg'+id});
    reject(p,{type:'use',id:'egg'+id});
    reject(p,{type:'buy',kind:'pet',id});
    assert.equal(p.shards[id],20);
    assert.equal(p.pack.eggs[id],1);
  }
  assert.deepEqual(p.pets,{});
});

test('通关不直接送碎片，宝珠、修炼、卡牌独立于两类星辉培养，封顶时不扣料', () => {
  const p = newProfile('云帆');
  const fragments={...p.pack.fragments};
  grantVictory(p,'first-seed',5,2);
  assert.deepEqual(p.pack.fragments,fragments);
  grantVictory(p,'first-seed',4,3);
  assert.deepEqual(p.pack.fragments,fragments);
  const before = stats(p);
  p.pack.fragments.spirit=30;
  for (const study of studies) {
    const action = {type:'study',id:study.id} as const;
    if (study.id==='jewel'||study.id==='train'||study.id==='card') {reject(p,action);continue;}
    for (let i=0;i<5;i++) editProfile(p,action);
    assert.equal(stats(p)[study.attribute],before[study.attribute]+study.value*5);
    reject(p,action);
  }
  assert.equal(p.pack.fragments.spirit,0);
  reject(p,{type:'study',id:'bad'});
  assert.deepEqual(upgradeProfile(structuredClone(p)),p);
});
