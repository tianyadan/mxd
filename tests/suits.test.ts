import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canWearLook, ownedPieces, presetLook, starterLook } from '../assets/scripts/online/look';
import { editProfile, fighter, newProfile, stats, updateCharacterGender, upgradeProfile } from '../assets/scripts/online/progression';
import { suits, suitLook, visibleLook } from '../assets/scripts/online/suits';
import { stageCostume, originalHead } from '../web/star-stage';

test('旧衣橱保留七个部位的所有权，坐姿与舞台只取决于衣服，头部独立',()=>{
  for(const [gender,id] of [['male','33'],['female','34']] as const) {
    const before=newProfile('星辰',gender);
    before.outfits.push(id);
    before.wardrobe=ownedPieces(before.outfits);
    editProfile(before,{type:'saveLook',slot:1,look:presetLook(id)});
    const p=upgradeProfile(JSON.parse(JSON.stringify(before)));
    assert.equal(p.suit,undefined);
    assert.deepEqual(p.wardrobe,before.wardrobe);
    assert.equal(stageCostume(visibleLook(p)),'duet-'+id);
    assert.equal(originalHead(fighter(p,'public').look!),'duet-'+id);
    const starter=starterLook(gender);
    editProfile(p,{type:'saveLook',slot:2,look:{...starter,top:id}});
    assert.equal(stageCostume(visibleLook(p)),'duet-'+id);
    assert.equal(originalHead(visibleLook(p)),undefined);
    const mixed={...presetLook(id),top:starter.top};
    assert.equal(stageCostume(mixed),undefined);
    assert.equal(originalHead(mixed),'duet-'+id);
  }
});

test('独立套装覆盖装扮并同步到战斗和公开资料，允许在覆盖时修改基础方案，只计一个部位且无额外散件',()=>{
  for(const gender of ['male','female'] as const) for(const {id} of suits) {
    const p=newProfile('花火',gender);
    const base=structuredClone(p);
    const expected=suitLook(id,gender);
    assert.ok(canWearLook(expected,gender));
    assert.ok(expected.glasses && expected.hat && expected.faceType);
    editProfile(p,{type:'suit',id,hidden:false});
    assert.deepEqual(visibleLook(p),expected);
    assert.deepEqual(fighter(p,'viewer').look,expected);
    const before=stats(base), worn=stats(p);
    for(const stat of ['attack','defense','agility','luck'] as const) assert.equal(worn[stat]-before[stat],5);
    assert.equal(worn.armor,before.armor);
    assert.deepEqual(p.looks,base.looks);
    assert.deepEqual(p.wardrobe,base.wardrobe);
    assert.throws(()=>editProfile(p,{type:'saveLook',slot:1,look:expected}),/购买/);
    const changed={...p.look,skin:'02'};
    editProfile(p,{type:'saveLook',slot:2,look:changed});
    const saved=upgradeProfile(structuredClone(p));
    assert.deepEqual(visibleLook(saved),expected);
    editProfile(saved,{type:'suit',id,hidden:true});
    assert.deepEqual(visibleLook(saved),changed);
    assert.deepEqual(stats(saved),worn);
    assert.deepEqual(fighter(saved,'viewer').look,changed);
    editProfile(saved,{type:'suit',id,hidden:false});
    const other=gender==='male'?'female':'male';
    updateCharacterGender(saved,other);
    assert.deepEqual(visibleLook(saved),suitLook(id,other));
    editProfile(saved,{type:'suit',id:'',hidden:false});
    assert.equal(saved.suit,undefined);
    assert.deepEqual(visibleLook(saved),saved.looks[2]);
  }
});

test('套装接口校验配置和显隐，不能借穿戴修改 VIP 或写入任意搭配',()=>{
  const p=newProfile('云朵','male');
  const action={type:'suit' as const,id:'pilot',hidden:false};
  for(const input of [{id:'33'},{id:'',hidden:true},{vipLevel:99},{hidden:'yes'},{look:p.look}]) {
    assert.throws(()=>editProfile(p,{...action,...input} as typeof action),/套装/);
  }
  assert.equal(p.vipLevel,undefined);
  assert.equal(p.suit,undefined);
  assert.throws(()=>upgradeProfile({...p,suit:{id:'missing',hidden:false}}),/存档/);
  assert.throws(()=>upgradeProfile({...p,vipLevel:-1}),/存档/);
});

test('实时穿戴不会改写方案，空方案从默认装开始，套装和显隐随保存的方案恢复',()=>{
  for(const gender of ['male','female'] as const) {
    const p=newProfile('月光',gender);
    const original=structuredClone(p.look);
    const id=gender==='male'?'03':'04';
    p.outfits.push(id);
    p.wardrobe=ownedPieces(p.outfits);
    const outfit={...presetLook(id),back:id,glasses:id,hideGlasses:true,hideHat:true};
    editProfile(p,{type:'wearLook',look:outfit});
    assert.deepEqual(p.looks[0],original);
    editProfile(p,{type:'suit',id:'pilot',hidden:false,hideHat:true,hideGlasses:true});
    editProfile(p,{type:'saveLook',look:p.look,slot:0});
    const shown=visibleLook(p);
    assert.deepEqual(shown,{...suitLook('pilot',gender),back:id,hideHat:true,hideGlasses:true});
    assert.deepEqual(fighter(p,'1').look,shown);
    editProfile(p,{type:'switchLook',slot:1});
    assert.equal(p.suit,undefined);
    assert.deepEqual(p.look,original);
    assert.equal(p.looks[1],null);
    const reloaded=upgradeProfile(JSON.parse(JSON.stringify(p)));
    assert.equal(reloaded.activeLook,1);
    editProfile(reloaded,{type:'wearLook',look:starterLook(gender)});
    editProfile(reloaded,{type:'switchLook',slot:0});
    assert.deepEqual(visibleLook(reloaded),shown);
    editProfile(reloaded,{type:'suit',id:'pilot',hidden:true});
    assert.deepEqual(visibleLook(reloaded),outfit);
    editProfile(reloaded,{type:'saveLook',slot:2,look:reloaded.look});
    editProfile(reloaded,{type:'switchLook',slot:0});
    assert.deepEqual(visibleLook(reloaded),shown);
    editProfile(reloaded,{type:'switchLook',slot:2});
    assert.equal(reloaded.suit?.hidden,true);
    editProfile(reloaded,{type:'suit',id:'',hidden:false});
    editProfile(reloaded,{type:'saveLook',slot:2,look:reloaded.look});
    assert.equal(reloaded.savedSuits?.[2],undefined);
  }
});

test('换装和切换方案拒绝缺件、非法显隐和伪造的方案号，拒绝时不改玩家资料',()=>{
  const p=newProfile('月光','female'),before=structuredClone(p);
  for(const look of [presetLook('34'),{...p.look,hideGlasses:true},{...p.look,hideHat:true}]) {
    assert.throws(()=>editProfile(p,{type:'wearLook',look}));
  }
  assert.throws(()=>editProfile(p,{type:'switchLook',slot:3 as 0}));
  assert.throws(()=>editProfile(p,{type:'suit',id:'pilot',hidden:false,hideHat:'yes' as unknown as boolean}));
  assert.throws(()=>upgradeProfile({...p,savedSuits:{1:{id:'pilot',hidden:false}}}));
  assert.deepEqual(p,before);
});
