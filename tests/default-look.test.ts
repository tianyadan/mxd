import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultIds, defaultLook, missingPieces, ownedPieces, pieces, presetLook,
  starterLook, unequipStyle, wearClothes, type LookPart } from '../assets/scripts/online/look';
import { defaultCatalog, stock } from '../assets/scripts/online/market';
import { editProfile, fighter, newProfile, outfits, stats, upgradeProfile } from '../assets/scripts/online/progression';
import { useMaplePainting } from '../web/maple-visual';
import { fitting, additionalTextures } from '../web/wardrobe-art';
import { artwork } from '../web/avatar-art';
import { keysFor } from '../web/avatar';

for(const gender of ['male','female'] as const) {
  const id=defaultIds[gender], base=defaultLook(gender);
  test(gender+' 默认装不占背包、不进时装目录、不参与买卖，跨性别或伪造槽位不能存档',()=>{
    const player=newProfile('小星',gender);
    assert.deepEqual(player.look,base);
    assert.notDeepEqual(base,starterLook(gender));
    assert.deepEqual(missingPieces(base,ownedPieces([])),[]);
    assert(!player.wardrobe.some(key=>key.endsWith(':'+id)));
    assert(!outfits.some(o=>o.id===id));
    assert(!pieces.some(piece=>piece.id===id));
    const goods=defaultCatalog().items;
    assert(!goods.some(g=>g.key==='outfit:'+id || g.key.startsWith('piece:')&&g.key.endsWith(':'+id)));
    assert(!stock(player,goods).some(row=>row.key.endsWith(':'+id)));
    for(const part of ['hat','coat','back','dress','glasses','skin','hairColor','face'] as LookPart[]) {
      assert.throws(()=>editProfile(player,{type:'saveLook',slot:1,look:{...base,[part]:id}}));
    }
    const other=defaultLook(gender==='male'?'female':'male');
    assert.throws(()=>editProfile(player,{type:'saveLook',slot:1,look:other}),/性别/);
    assert.throws(()=>editProfile(player,{type:'buy',kind:'outfit',id}));
    assert.deepEqual(player.looks,[base,null,null]);
  });

  test(gender+' 逐项卸下只移除指定部位的加成，原方案和已购衣服保留',()=>{
    const p=newProfile('小星',gender);
    const set=gender==='male'?'33':'34';
    p.outfits.push(set);
    p.wardrobe=ownedPieces(p.outfits);
    const before=stats(p);
    const look={...presetLook(set),hideHat:true,skin:'04'};
    editProfile(p,{type:'saveLook',slot:0,look});
    const plain=unequipStyle(look,gender,'clothes');
    assert.deepEqual(plain,{...look,top:id,bottom:id,shoes:id});
    const bare=unequipStyle(plain,gender,'hat');
    assert.deepEqual(bare,{...plain,hat:'',hideHat:false});
    const eyes=unequipStyle(bare,gender,'faceType');
    assert.deepEqual(eyes,{...bare,faceType:id});
    assert.deepEqual(unequipStyle(eyes,gender,'hair'),{...base,skin:'04'});
    editProfile(p,{type:'saveLook',slot:1,look:plain});
    const reloaded=upgradeProfile(JSON.parse(JSON.stringify(p)));
    assert.deepEqual(reloaded.looks,[look,plain,null]);
    assert.deepEqual(fighter(reloaded,'a').look,plain);
    const after=stats(reloaded);
    assert.equal(after.armor,50);
    for(const stat of ['attack','defense','agility','luck'] as const) assert.equal(after[stat]-before[stat],15);
    editProfile(reloaded,{type:'wearLook',look:base});
    assert.deepEqual(stats(reloaded),before);
    assert.deepEqual(wearClothes(plain,look),look);
    assert.deepEqual(reloaded.wardrobe,p.wardrobe);
  });

  test(gender+' 站姿和趴姿使用对应默认服装，头像只预加载五官和发型',()=>{
    for(const pose of ['stand','face','prone'] as const) {
      const fit=fitting(base,pose)!;
      assert.equal(fit.suit,gender);
      const keys=additionalTextures(fit,pose);
      assert.equal(keys.includes('silk-'+id),pose!=='face');
      for(const key of ['rear','bangs','portraits','portraits-blink','portraits-aim'])
        assert.ok(keys.includes(key+'-'+id+'-01'));
    }
  });
}

test('从枫糖书信单换橘花旅人保留原头部，单换帽子或眼睛不再被整幅立绘覆盖',()=>{
  const maple=presetLook('37');
  assert.ok(useMaplePainting(maple));
  const mixed=wearClothes(maple,starterLook('female'));
  for(const o of [mixed,unequipStyle(maple,'female','hat'),unequipStyle(maple,'female','faceType')]) {
    assert.ok(!useMaplePainting(o));
    for(const pose of ['stand','face','prone'] as const) {
      const keys=keysFor(artwork(o,pose),o,pose);
      assert(keys.has('bangs-37-01') && keys.has('rear-37-01'));
      assert.equal(keys.has('hats-37'),!!o.hat);
      assert(keys.has('portraits-'+o.faceType+'-01'));
      assert.equal(keys.has('silk-37'),o.top==='37'&&pose!=='face');
    }
  }
});
