import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { designs, fashion } from '../assets/scripts/online/fashion';
import { defaultCatalog } from '../assets/scripts/online/market';
import {
  applyPreset, canWearLook, changePart, compatibleLook, genderForPart, genderForSet, missingPieces,
  ownedPieces, pieces, presetLook, setPrice, starterLook, wearsPreset,
} from '../assets/scripts/online/look';
import { editProfile, fighter, newProfile, outfits, stats, upgradeProfile } from '../assets/scripts/online/progression';
import { artwork, pieceIcon, pieceTexture, windows } from '../web/avatar-art';
import { paintAvatar } from '../web/avatar';
import { usesMedicModel } from '../web/medic-model';

const slots = ['hat','top','bottom','shoes'] as const;
const starter = ownedPieces(['01']);
const num = (i: number) => String(i).padStart(2, '0');

test('新旧套装和收费散件都有穿戴性别，预设中被遮住的分装也须合规', () => {
  const catalog = defaultCatalog().items;
  assert.equal(presetLook('04').top,'00');
  assert.equal(presetLook('04').bottom,'00');
  for (const {id} of outfits) {
    const gender = ['01','03','07','08','09','10','11','12','13','14','15','16','29','30','33'].includes(id) ? 'male' : 'female';
    const other = gender === 'male' ? 'female' : 'male';
    assert.equal(genderForSet(id), gender);
    const look = presetLook(id);
    assert.ok(canWearLook(look, gender), id);
    assert.ok(canWearLook(look, null), id);
    assert.ok(!canWearLook(look, other), id);
    assert.deepEqual(missingPieces(look, ownedPieces([id])), []);
    assert.equal(catalog.find(g=>g.key==='outfit:'+id)?.gender, gender);
    for (const piece of pieces.filter(p=>p.id===id && p.price)) {
      assert.equal(genderForPart(piece.part,id), gender, piece.key);
      assert.equal(catalog.find(g=>g.key==='piece:'+piece.key)?.gender, gender, piece.key);
      const mixed = changePart(starterLook(other),piece.part,id);
      assert.ok(!canWearLook(mixed,other),piece.key);
      assert.ok(!canWearLook(mixed,null),piece.key);
    }
  }
  assert.equal(genderForSet('99'),undefined);
  assert.equal(genderForPart('hat',''),undefined);
  assert.equal(genderForPart('skin','06'),undefined);
  assert.equal(genderForPart('hairColor','03'),undefined);
});

test('旧搭配仅替换异性部位，处理隐藏和连衣裙，未选性别时以连衣裙或上衣为准', () => {
  const original = { ...presetLook('04'), top:'03', bottom:'23', hat:'08', hideHat:true,
    back:'02', hideBack:true, glasses:'03', skin:'05', hairColor:'03' };
  const expected = { ...original, top:'00', hat:'', hideHat:false, glasses:'' };
  assert.ok(!canWearLook(original,'female'));
  assert.ok(!canWearLook(original,null));
  for (const gender of ['female',null] as const) {
    assert.deepEqual(compatibleLook(original,gender), expected);
    assert.ok(canWearLook(expected,gender));
    assert.deepEqual(compatibleLook(expected,gender),expected);
  }
  assert.equal(original.hat,'08');
  const male = { ...starterLook('male'), hat:'07', hideHat:true, skin:'06', hairColor:'05' };
  const mixed = { ...male, back:'06', hideBack:true, shoes:'19', faceType:'01' };
  assert.deepEqual(compatibleLook(mixed,null),male);
  assert.deepEqual(compatibleLook(mixed,'male'),male);
});

test('跨性别切换套装预览不能带入被锁定或被裙装遮住的异性部件', () => {
  const old = {...presetLook('03'),hat:'09',hideHat:true,skin:'05'};
  const dress = applyPreset(old,'04',new Set(['hat','skin','faceType']));
  assert.ok(canWearLook(dress,'female'));
  assert.equal(dress.skin,'05');
  assert.equal(dress.top,'00');
  assert.equal(dress.bottom,'00');
  assert.equal(dress.hideHat,false);
  assert.deepEqual(missingPieces(dress,ownedPieces(['04'])),[]);
  const suit = applyPreset(dress,'15',new Set(['dress','shoes','skin']));
  assert.ok(canWearLook(suit,'male'));
  assert.equal(suit.dress,'');
  assert.equal(suit.skin,'05');
});

test('基础二十套和八款专属造型时装按件定价，整套含所需发型和脸型', () => {
  assert.deepEqual(outfits.slice(6).map(set=>set.id),Array.from({length:28},(_,i)=>num(i+7)));
  assert.equal(fashion.length,28);
  assert.equal(new Set(fashion.map(x=>x.name)).size,28);
  assert.deepEqual(['male','female'].map(g=>fashion.filter(x=>x.gender===g).length), [13,15]);
  const products = new Map(defaultCatalog().items.map(item=>[item.key,item]));
  const names = new Set<string>();
  for (const {id,price,gender,quality} of fashion) {
    const look = presetLook(id);
    const parts = pieces.filter(p=>p.id===id);
    assert.ok(designs[id]);
    assert.deepEqual(parts.map(p=>p.part),['27','28','29','30','31','32','33','34'].includes(id)?['frontHair','backHair','faceType',...slots]:slots);
    assert.deepEqual(missingPieces(look,starter),parts);
    assert.deepEqual(missingPieces(look,ownedPieces([id])),[]);
    assert.equal(setPrice(starter,id),price);
    assert.equal(setPrice(ownedPieces([id]),id),0);
    assert.ok(wearsPreset(look,id));
    const set = products.get('outfit:'+id)!;
    assert.equal(set.gender,gender);
    assert.equal(set.quality,quality);
    assert.equal(set.art,'costume/'+id);
    for (const part of parts) {
      names.add(part.name);
      assert.ok(part.price>0);
      assert.equal(look[part.part],id);
      const art = products.get('piece:'+part.key)!.art;
      assert.equal(art,'doll/'+pieceTexture(part.part,look));
      assert.ok(pieceIcon(part.part,look).includes('/game-art/'+art+'.webp'));
    }
  }
  assert.equal(names.size,136);
});

test('同一性别的四款散件可保存并同步到战斗，帽子隐藏仍检查归属，不新增战力', () => {
  const p=newProfile('墨竹','female'), before=stats(p);
  p.pollen = 360;
  const ids = ['17','20','23','19'];
  let look=starterLook('female');
  for (const [i,part] of slots.entries()) {
    const id=ids[i]!;
    editProfile(p,{type:'buyPart',part,id});
    look=changePart(look,part,id);
  }
  assert.deepEqual(missingPieces(look,p.wardrobe),[]);
  assert.equal(look.dress,'');
  const hidden={...look,hideHat:true,skin:'06'};
  assert.equal(artwork(hidden,'face').hat,'');
  assert.deepEqual(missingPieces(hidden,p.wardrobe.filter(k=>k!=='hat:17')).map(x=>x.key),['hat:17']);
  const locked=applyPreset(hidden,'26',new Set(['hat','skin','bottom']));
  assert.equal(locked.skin,'06');
  assert.equal(locked.bottom,'23');
  assert.equal(locked.top,'26');
  assert.ok(locked.hideHat);
  assert.equal(changePart(hidden,'hat','25').hideHat,false);
  assert.throws(()=>missingPieces({...look,dress:'19'},p.wardrobe));
  assert.throws(()=>missingPieces({...look,faceType:'19'},p.wardrobe));
  editProfile(p,{type:'saveLook',slot:1,look:hidden});
  assert.deepEqual(stats(p),before);
  assert.deepEqual(fighter(upgradeProfile(structuredClone(p)),'p1').look,hidden);
});

test('新旧上下装和鞋子在三种姿态及六种肤色下使用有效图层和关节', t => {
  const original = globalThis.Path2D;
  Object.assign(globalThis,{Path2D});
  t.after(()=>{ Object.assign(globalThis,{Path2D:original}); });
  const c = createCanvas(598,546).getContext('2d') as unknown as CanvasRenderingContext2D;
  for(const {id} of fashion) for(let i=0;i<=6;i++) {
    const legacy=num(i), skin=num(i||1);
    const fresh={...presetLook(id),skin};
    const outfits=[fresh, {...fresh,shoes:legacy}, {...fresh,top:legacy}, {...fresh,bottom:legacy}];
    for(const look of outfits) for(const pose of ['stand','prone','face'] as const) {
      if(usesMedicModel(look)) continue; // Dedicated renderer covered by medic-model.test.ts.
      const a=artwork(look,pose);
      const [width,height]=windows[pose];
      const layers=new Set(Object.values(a).filter(Boolean));
      const drawn=new Set<string>();
      const draw=(ctx: CanvasRenderingContext2D,key:string,...coords:(number | undefined)[])=>{
        assert.equal(ctx,c);
        assert.ok(layers.has(key),key);
        assert.ok(coords.every(Number.isFinite),key);
        drawn.add(key);
      };
      // Freeze the open-eye frame. Animated blink offsets vary by hairstyle.
      paintAvatar(c,look,a,{pose,x:width/2,y:height,height,time:0,walk:.25},draw);
      assert.ok(c.getTransform().isIdentity);
      assert.ok(drawn.has('hats-'+id));
      assert.ok(drawn.has('portraits-'+look.faceType+'-'+skin));
      if(pose==='face') {
        assert.equal(a.top+a.bottom+a.feet+a.sleeve+a.hand+a.legs,'');
        continue;
      }
      for(const key of [a.top,a.bottom,a.feet]) assert.ok(drawn.has(key),key);
      if(look.top===id) {
        assert.ok(drawn.has((pose==='stand'?'sleeve-':'cuff-')+id));
        if(pose==='stand') assert.ok(drawn.has('hand-'+skin));
      }
      if(look.bottom===id && pose==='stand') assert.ok(drawn.has('legs-'+skin));
    }
  }
});

test('星港医师接替旧时装槽位，保留已购和已保存搭配', () => {
  const id='08';
  const p=newProfile('星港旅人','male');
  p.pollen=240;
  editProfile(p,{type:'buy',kind:'outfit',id});
  const look=presetLook(id);
  editProfile(p,{type:'saveLook',slot:2,look});
  const saved=upgradeProfile(structuredClone(p));
  assert.equal(saved.pollen,120);
  assert.equal(saved.outfit,id);
  assert.deepEqual(saved.looks[2],look);
  assert.equal(setPrice(saved.wardrobe,id),0);
  const catalog=defaultCatalog().items;
  assert.equal(catalog.find(item=>item.key==='outfit:'+id)?.name,'星港医师');
  assert.ok(!catalog.some(item=>item.name.includes('枫火小狐')));
  assert.deepEqual(pieces.filter(p=>p.id===id).map(p=>p.part),slots);
});
