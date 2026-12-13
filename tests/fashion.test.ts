import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { designs, fashion } from '../assets/scripts/online/fashion';
import { defaultCatalog } from '../assets/scripts/online/market';
import {
  applyPreset, changePart, missingPieces, ownedPieces, pieces, presetLook, setPrice, starterLook, wearsPreset,
} from '../assets/scripts/online/look';
import { editProfile, fighter, newProfile, outfits, stats, upgradeProfile } from '../assets/scripts/online/progression';
import { artwork, pieceIcon, pieceTexture, windows } from '../web/avatar-art';
import { paintAvatar } from '../web/avatar';

const slots = ['hat','top','bottom','shoes'] as const;
const starter = ownedPieces(['01']);
const num = (i: number) => String(i).padStart(2, '0');

test('男女各十套，八十件散件独立定价，整套不附加需另购的发型或脸型', () => {
  assert.deepEqual(outfits.slice(6).map(set=>set.id),Array.from({length:20},(_,i)=>num(i+7)));
  assert.equal(fashion.length,20);
  assert.equal(new Set(fashion.map(x=>x.name)).size,20);
  assert.deepEqual(['male','female'].map(g=>fashion.filter(x=>x.gender===g).length), [10,10]);
  const products = new Map(defaultCatalog().items.map(item=>[item.key,item]));
  const names = new Set<string>();
  for (const {id,price,gender,quality} of fashion) {
    const look = presetLook(id);
    const parts = pieces.filter(p=>p.id===id);
    assert.ok(designs[id]);
    assert.deepEqual(parts.map(p=>p.part),slots);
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
  assert.equal(names.size,80);
});

test('四款混穿可保存并同步到战斗，帽子隐藏仍检查归属，不新增战力', () => {
  const p=newProfile('墨竹','female'), before=stats(p);
  const ids = ['07','13','23','19'];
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
  assert.deepEqual(missingPieces(hidden,p.wardrobe.filter(k=>k!=='hat:07')).map(x=>x.key),['hat:07']);
  const locked=applyPreset(hidden,'26',new Set(['hat','skin','bottom']));
  assert.equal(locked.skin,'06');
  assert.equal(locked.bottom,'23');
  assert.equal(locked.top,'26');
  assert.ok(locked.hideHat);
  assert.equal(changePart(hidden,'hat','16').hideHat,false);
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
      paintAvatar(c,look,a,{pose,x:width/2,y:height,height,time:50,walk:.25},draw);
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
