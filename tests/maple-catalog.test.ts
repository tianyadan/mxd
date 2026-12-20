import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultCatalog, stock } from '../assets/scripts/online/market';
import { canWearLook, genderForSet, missingPieces, ownedPieces, pairedHairIds, pieces, presetLook, starterLook, wardrobeCategories } from '../assets/scripts/online/look';
import { editProfile, newProfile } from '../assets/scripts/online/progression';
import { suits } from '../assets/scripts/online/suits';

const maple='37';
test('Maple letter is a single paid female clothing listing, not a free suit or public hairstyle',()=>{
  assert.equal(wardrobeCategories.clothes,'衣服');
  assert.equal(genderForSet(maple),'female');
  assert.ok(!suits.some(suit=>suit.id===maple));
  assert.ok(!pairedHairIds.includes(maple));
  const matches=defaultCatalog().items.filter(item=>item.key.endsWith(':'+maple)&&/^(?:outfit|piece):/.test(item.key));
  assert.equal(matches.filter(item=>item.listed && item.shop).length,1);
  const offer=matches.find(item=>item.kind==='outfit')!;
  assert.equal(offer.key,'outfit:'+maple);
  assert.equal(offer.name,'枫糖书信');
  assert.equal(offer.gender,'female');
  assert.ok(matches.filter(item=>item.kind==='piece').every(item=>item.retired && !item.hairBundle && !item.shop && !item.listed));
});
test('Maple letter rejects old single-part purchase but whole purchase owns every fitted layer',()=>{
  const buyer=newProfile('枫糖测试','female');
  buyer.pollen=1000;
  const look=presetLook(maple);
  assert.ok(canWearLook(look,'female'));
  assert.ok(!canWearLook(look,'male'));
  assert.ok(missingPieces(look,buyer.wardrobe).length>0);
  for(const entry of pieces.filter(piece=>piece.id===maple)) {
    assert.throws(()=>editProfile(buyer,{type:'buyPart',part:entry.part,id:maple}),/散件已下架/);
  }
  const item=defaultCatalog().items.find(goods=>goods.key==='outfit:'+maple)!;
  editProfile(buyer,{type:'buy',kind:'outfit',id:maple});
  assert.equal(buyer.pollen,1000-item.price);
  assert.ok(buyer.outfits.includes(maple));
  assert.deepEqual(missingPieces(look,buyer.wardrobe),[]);
  assert.ok(ownedPieces([maple]).every(key=>buyer.wardrobe.includes(key)));
  assert.ok(!stock(buyer,defaultCatalog().items).some(row=>row.key.startsWith('piece:')&&row.key.endsWith(':'+maple)));
  editProfile(buyer,{type:'saveLook',slot:0,look});
  assert.deepEqual(buyer.look,look);
  assert.notDeepEqual(buyer.look,starterLook('female'));
});
