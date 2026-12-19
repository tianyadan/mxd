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

test('独立套装覆盖装扮并同步到战斗和公开资料，允许在覆盖时修改基础方案，无额外属性和散件',()=>{
  for(const gender of ['male','female'] as const) for(const {id} of suits) {
    const p=newProfile('花火',gender);
    const base=structuredClone(p);
    const expected=suitLook(id,gender);
    assert.ok(canWearLook(expected,gender));
    assert.ok(expected.glasses && expected.hat && expected.faceType);
    editProfile(p,{type:'suit',id,hidden:false});
    assert.deepEqual(visibleLook(p),expected);
    assert.deepEqual(fighter(p,'viewer').look,expected);
    assert.deepEqual(stats(p),stats(base));
    assert.deepEqual(p.looks,base.looks);
    assert.deepEqual(p.wardrobe,base.wardrobe);
    assert.throws(()=>editProfile(p,{type:'saveLook',slot:1,look:expected}),/购买/);
    const changed={...p.look,skin:'02'};
    editProfile(p,{type:'saveLook',slot:2,look:changed});
    const saved=upgradeProfile(structuredClone(p));
    assert.deepEqual(visibleLook(saved),expected);
    editProfile(saved,{type:'suit',id,hidden:true});
    assert.deepEqual(visibleLook(saved),changed);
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
