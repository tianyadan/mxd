import assert from 'node:assert/strict';
import {test} from 'node:test';
import {editProfile, fighter, newProfile, stats, upgradeProfile, weaponDamage} from '../assets/scripts/online/progression';
import {addOrnament} from '../assets/scripts/online/pack';
import {
  editSmith, salvageOptions, smithGilded, smithMark, smithPlan, smithPowers, validateSmith,
  type SmithAction, type Smith,
} from '../assets/scripts/online/smith';
import {owned, boundCount} from '../assets/scripts/online/market';
import {Store} from '../server/store';
import {tradeAction} from '../server/trade';

const ok=()=>0;
const miss=()=>99;
const equip=(id:string,slot:number|null=null)=>({type:'smith',op:'salvage',key:id,slot} as const);
function fixture(level=50) {
  const p=newProfile('小铸','female');
  p.level=level;
  p.trade.supplies=Object.fromEntries(['bird','shell','dragon','tiger','ore','spirit','soul','blessing'].map(id=>['smith:'+id,100]));
  return p;
}

test('旧档没有新增加成，四象合成失败不掉级、限次保底、两项独立，进入战斗仅加一次',()=>{
  const p=fixture(1), old=stats(p);
  assert.equal(p.smith,undefined);
  const a={type:'smith',op:'inlay',target:'bird'} as const;
  const b={...a,target:'dragon'} as const;
  assert.deepEqual(editSmith(p,a,miss),{'smith:bird':-1});
  assert.deepEqual(smithMark(p,a),{level:0,misses:1});
  assert.equal(smithPlan(p,b).rate,80);
  assert.equal(smithPlan(p,a).rate,100);
  editSmith(p,a,miss);
  editSmith(p,a,miss);
  assert.deepEqual(smithMark(p,a),{level:1,misses:1});
  editSmith(p,b,ok);
  for(let n=0;n<4;n++) editSmith(p,a,ok);
  assert.throws(()=>editSmith(p,a,ok),/满级/);
  const after=stats(upgradeProfile(p));
  assert.equal(after.attack-old.attack,15);
  assert.equal(after.agility-old.agility,30);
  assert.equal(fighter(p,'a').attack,after.attack);
});

test('镀金 30 级开放，武器要求 +12，五次内成功，换低强化装备暂停，切回恢复',()=>{
  const p=fixture(29);
  const a={type:'smith',op:'gild',target:'weapon'} as const;
  assert.throws(()=>editSmith(p,a,ok),/30/);
  p.level++;
  assert.throws(()=>editSmith(p,a,ok),/12/);
  p.weapons[p.weapon]!.level=12;
  const before=stats(p);
  for(let i=0;i<4;i++) editSmith(p,a,miss);
  assert.equal(smithPlan(p,a).remaining,1);
  assert.equal(smithPlan(p,a).rate,100);
  editSmith(p,a,miss);
  assert.throws(()=>editSmith(p,a,ok),/永久/);
  assert.equal(stats(p).damage,before.damage+Math.round(weaponDamage(p.weapon,12)/10));
  const id=p.weapon;
  p.weapons['04']={level:2,tier:0,active:false};
  p.weapon='04';
  assert.equal(smithGilded(p).weapon,false);
  p.weapon=id;
  assert.equal(smithGilded(p).weapon,true);
  p.look.top='02';
  assert.throws(()=>editSmith(p,{...a,target:'body'},ok),/12/);
  p.armorGear={body:{level:12,tier:0},hat:{level:12,tier:0}};
  editSmith(p,{...a,target:'body'},ok);
  assert.equal(stats(p).hp-before.hp,60);
  assert.throws(()=>editSmith(p,{...a,target:'hat'},ok),/穿戴/);
  const noHat=stats(p);
  p.wardrobe.push('hat:02');
  p.look.hat='02';
  const prior=stats(p);
  editSmith(p,{...a,target:'hat'},ok);
  assert.equal(stats(p).luck-prior.luck,6);
  p.look.hat='';
  assert.deepEqual(stats(p),noHat);
});

test('附魔须有饰品，40 级起按槽位扣灵魂石，卸下后暂停，重戴保留',()=>{
  const p=fixture(39);
  const a={type:'smith',op:'enchant',target:'ring1'} as const;
  assert.throws(()=>editSmith(p,a,ok),/40/);
  p.level++;
  assert.throws(()=>editSmith(p,a,ok),/穿戴/);
  const base=stats(p);
  addOrnament(p.pack,'ruby');
  editProfile(p,{type:'wear',slot:'ring1',id:'ruby'});
  const before=stats(p);
  for(let rank=1;rank<=5;rank++) {
    assert.deepEqual(editSmith(p,a,miss),{'smith:soul':-rank});
    assert.equal(stats(p).attack-before.attack,rank*2);
  }
  assert.throws(()=>editSmith(p,a,ok),/满级/);
  editProfile(p,{type:'wear',slot:'ring1',id:''});
  assert.equal(stats(p).attack,base.attack);
  editProfile(p,{type:'wear',slot:'ring2',id:'ruby'});
  assert.equal(stats(p).attack,before.attack);
  editProfile(p,{type:'wear',slot:'ring2',id:''});
  editProfile(p,{type:'wear',slot:'ring1',id:'ruby'});
  assert.equal(stats(p).attack,before.attack+10);
});

test('奇灵 50 级开放，部位幸运值独立，受击技能进入出战快照，不携带材料与失败次数',()=>{
  const p=fixture(49);
  const a={type:'smith',op:'awaken',target:'weapon'} as const;
  assert.throws(()=>editSmith(p,a,ok),/50/);
  p.level++;
  editSmith(p,a,miss);
  editSmith(p,a,miss);
  assert.equal(smithPlan(p,a).remaining,1);
  editSmith(p,{...a,target:'body'},ok);
  assert.equal(smithPlan(p,a).remaining,1);
  for(let i=0;i<9;i++) editSmith(p,a,ok);
  assert.throws(()=>editSmith(p,a,ok),/满级/);
  p.look.hat='02';
  editSmith(p,{...a,target:'hat'},ok);
  assert.deepEqual(fighter(p,'a').awakened,{weapon:10,body:1,hat:1});
  p.look.hat='';
  assert.deepEqual(smithPowers(p),{weapon:10,body:1,hat:0});
});

test('分解保护已穿戴、强化、限定、初始、特殊、图鉴与异纹，须先处理独立备用物件',()=>{
  const p=fixture();
  p.weapons['04']={level:1,tier:0,active:false};
  p.weapons['05']={level:0,tier:0,active:true};
  p.weapons['06']={level:0,tier:0,active:false,spare:{level:0,tier:0},alternate:false};
  p.weapons['07']={level:0,tier:0,active:false};
  p.weapons['13']={level:0,tier:0,active:false,custom:{damage:118,base:[1,2,3,4],effect:'01'}};
  p.weapons['14']={level:0,tier:0,active:false};
  p.trade.reserve.push({key:'weapon:14',count:1,bound:false});
  addOrnament(p.pack,'ruby');
  editProfile(p,{type:'wear',slot:'ring1',id:'ruby'});
  addOrnament(p.pack,'wedding');
  const initial=structuredClone(p);
  for(const id of Object.keys(p.weapons)) assert.throws(()=>editSmith(p,equip('weapon:'+id),ok));
  assert.throws(()=>editSmith(p,equip('weapon:06',-1),ok));
  assert.throws(()=>editSmith(p,equip('weapon:05',0),ok));
  assert.throws(()=>editSmith(p,equip('accessory:ruby'),ok));
  assert.throws(()=>editSmith(p,equip('accessory:wedding'),ok));
  assert.deepEqual(p,initial);
  assert.deepEqual(salvageOptions(p).map(s=>s.key).filter(k=>!k.startsWith('smith:')),['weapon:14']);
  assert.deepEqual(editSmith(p,equip('weapon:14',0),ok),{'smith:ore':4});
  assert.equal(p.trade.reserve.length,0);
  assert.ok(p.weapons['14']);
  assert.deepEqual(editSmith(p,equip('weapon:14'),ok),{'smith:ore':4});
  assert.equal(p.weapons['14'],undefined);
  editProfile(p,{type:'wear',slot:'ring1',id:''});
  assert.deepEqual(editSmith(p,equip('accessory:ruby'),ok),{'smith:ore':2});
  assert.equal(p.pack.instances.ruby,undefined);
  assert.doesNotThrow(()=>upgradeProfile(p));
});

test('道具分解和熔炼在统一交易层扣款，绑定优先，产出绑定且不可无限循环',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const p=fixture(),ore='smith:ore',bird='smith:bird';
  p.trade.supplies={[ore]:3,[bird]:1};
  p.trade.bound[bird]=1;
  tradeAction(store,p,equip(bird));
  assert.equal(owned(p,bird),0);
  assert.equal(boundCount(p,bird),0);
  assert.equal(boundCount(p,ore),2);
  assert.equal(owned(p,ore),5);
  tradeAction(store,p,{type:'smith',op:'smelt',target:'bird'});
  assert.equal(boundCount(p,bird),1);
  assert.equal(owned(p,ore),0);
  assert.throws(()=>tradeAction(store,p,{type:'smith',op:'smelt',target:'bird'}),/不足/);
  tradeAction(store,p,equip(bird));
  assert.equal(owned(p,ore),2);
  assert.equal(owned(p,bird),0);
  assert.throws(()=>tradeAction(store,p,equip(bird)));
  assert.doesNotThrow(()=>upgradeProfile(p));
});

test('铁匠铺拒绝伪造成功率、非法部位、库存不足、坏随机源和越界进度',()=>{
  const p=fixture(),a={type:'smith',op:'inlay',target:'bird'} as const;
  const saved=structuredClone(p);
  for(const bad of [{...a,rate:100},{...a,target:'constructor'},{...a,op:'__proto__'},{...a,op:'enchant'},
    {...a,op:'smelt',target:'__proto__'},{type:'smith',op:'salvage',key:'weapon:04',slot:-1}]) {
    assert.throws(()=>editSmith(p,bad as SmithAction,ok));
  }
  assert.throws(()=>editProfile(p,a));
  assert.throws(()=>editSmith(p,a,()=>100));
  assert.deepEqual(p,saved);
  p.trade.supplies={};
  assert.throws(()=>editSmith(p,a,ok),/不足/);
  assert.equal(p.smith,undefined);
  for(const data of [{'inlay.bird':{level:5,misses:1}},{'inlay.fake':{level:3,misses:0}},
    {'awaken.body':{level:11,misses:0}},{'gild.body':{level:0,misses:5}},{'enchant.wedding':{level:1.5,misses:0}}]) {
    assert.throws(()=>validateSmith(data as Smith));
  }
});
