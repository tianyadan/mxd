import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { defaultCatalog } from '../assets/scripts/online/market';
import { changePart, presetLook, starterLook, genderForSet } from '../assets/scripts/online/look';
import { newProfile, offhands, outfits, pets, weapons, weaponStats } from '../assets/scripts/online/progression';
import { installCatalog, listings } from '../web/catalog';
import { guideEntries, guideWeapon } from '../web/guide';
import { additionalTextures, fitting, regions, textile, costumeSlots } from '../web/wardrobe-art';
import { artwork } from '../web/avatar-art';

test('图鉴列出所有款式，未收集和下架的条目也能预览，不改变人物', () => {
  for (const gender of ['female','male'] as const) {
    const p=newProfile('图鉴',gender), before=structuredClone(p);
    const suits=guideEntries(p,'outfit');
    assert.equal(suits.length,outfits.length+2);
    assert.deepEqual(suits.slice(0,4).map(set=>[set.name,set.gender]),[
      ['蓝莓之夏','male'],['夏日龙约','female'],['春日假期','male'],['喵酱','female'],
    ]);
    assert.deepEqual(suits.filter(e=>e.kind==='starter' && e.owned).map(e=>e.gender),[gender]);
    assert.deepEqual(suits.filter(e=>e.kind==='outfit' && e.owned).map(e=>e.id),p.outfits);
    const gear=guideEntries(p,'weapon');
    assert.equal(gear.length,weapons.length+offhands.length);
    assert.equal(new Set(gear.map(e=>e.kind+e.id)).size,gear.length);
    assert.deepEqual(gear.filter(e=>e.owned).map(e=>e.name),[weapons[0]!.name]);
    assert.ok(gear.some(e=>e.quality==='传说' && !e.owned));
    const species=guideEntries(p,'pet');
    assert.equal(species.length,pets.length);
    assert.ok(species.every(e=>!e.owned));
    for (const w of weapons) for(const [step,frame] of [1,2,3,4,5,5,6].entries()) {
      assert.equal(guideWeapon(w.id,step).art,'weapon/'+w.id+'-0'+frame);
      assert.equal(guideWeapon(w.id,step).effect,'vfx/'+w.id+'-0'+frame);
    }
    assert.deepEqual(p,before);
  }
});

for (const [id,name] of [['07','星翎回环'],['08','竹灵团团'],['09','曜晶裂月'],['10','啾啾飞航'],['11','祥云火炬']] as const) {
  test(`${name}的图鉴封面跟随持有进度，预览其他外观不改变进阶`, () => {
    const p=newProfile('星羽','female');
    const cover=()=>guideEntries(p,'weapon').find(e=>e.id===id && e.kind==='weapon')!;
    assert.equal(cover().name,name);
    assert.equal(cover().art,'weapon/'+id+'-01');
    assert.equal(cover().form,undefined);
    p.weapons[id]={level:12,tier:3,active:true};
    assert.equal(cover().art,'weapon/'+id+'-06');
    assert.equal(guideWeapon(id,0).art,'weapon/'+id+'-01');
    assert.equal(cover().form,6);
  });
}

test('图鉴与商城共用管理员设置和服务端强化公式', () => {
  const original=listings;
  const data=defaultCatalog();
  const item=data.items.find(x=>x.key==='weapon:07')!;
  item.name='镜海回声';item.quality='史诗';
  item.weapon={damage:145,base:[4,5,2,3],effect:'03'};
  try {
    installCatalog(data);
    const row=guideEntries(newProfile('星尘','male'),'weapon').find(x=>x.id==='07')!;
    assert.equal(row.name,item.name);
    assert.equal(row.quality,item.quality);
    assert.equal(guideWeapon('07',6).effect,'vfx/03-06');
    for(const [step,level] of [0,5,9,12,12,12,12].entries()) {
      assert.deepEqual(guideWeapon('07',step).stats,weaponStats('07',level,Math.max(0,step-3),item.weapon));
    }
  } finally {installCatalog(original);}
});

test('所有时装在站姿、侧身、头像都选择对应的 2D 骨骼，单件混搭服从可见部件', () => {
  for(const {id} of outfits) {
    const look=presetLook(id);
    for(const pose of ['stand','prone','face'] as const) {
      const fit=fitting(look,pose)!;
      assert.equal(fit.suit,genderForSet(id));
      assert.ok(fit.head);
      assert.equal(artwork(look,pose).hat,'hats-'+id);
      const layers=additionalTextures(fit,pose);
      assert.equal(layers.includes(textile(id)),pose!=='face');
      assert.ok(!layers.some(s=>s.includes('undefined')));
      if(pose==='face') assert.ok(!fit.blouse && !fit.skirt && !fit.footwear);
    }
  }
  const mix={...starterLook('female'),top:'19',bottom:'22',shoes:'26'};
  for (const pose of ['stand','prone'] as const) {
    assert.deepEqual(additionalTextures(fitting(mix,pose)!,pose),['silk-19','silk-22','silk-26']);
    const dress=fitting(changePart(mix,'dress','06'),pose)!;
    assert.equal(dress.blouse,'06');
    assert.equal(dress.skirt,'06');
    assert.equal(dress.footwear,'26');
  }
  for(const key of ['skin','hairColor','faceType'] as const) {
    const dyed=changePart(presetLook('04'),key,'01'===presetLook('04')[key]?'05':'01');
    const fit=fitting(dyed,'stand')!;
    assert.ok(!fit.head);
    assert.equal(fit.blouse,'04');
    assert.equal(fitting(dyed,'face'),undefined);
  }
});

test('六套专属发型独立染色，混搭后恢复单件渲染并保留隐藏发饰', () => {
  for(const [id,other] of [['28','27'],['27','28'],['29','30'],['30','29'],['31','32'],['32','31']] as const) {
    const o={...presetLook(id),hairColor:'04',skin:'06',hideHat:true};
    const layers=additionalTextures(fitting(o,'face')!,'face');
    assert.deepEqual(layers,['portraits-'+id+'-06','portraits-blink-'+id+'-06',
      'portraits-aim-'+id+'-06','bangs-'+id+'-04','rear-'+id+'-04']);
    const mixed={...o,backHair:other,hairColor:'03'};
    assert.equal(fitting(mixed,'stand')!.salon,undefined);
    const shown=artwork(mixed,'face');
    assert.equal(shown.hat,'');
    const dye=['27','28'].includes(id) ? '03-mix' : '03';
    assert.equal(shown.rear,'rear-'+other+'-'+dye);
    assert.equal(shown.fringe,'bangs-'+id+'-'+dye);
  }
});

test('时装原画的各个图集区有有效像素，挥手、鞋和趴姿使用独立部件',async () => {
  const c=createCanvas(896,690).getContext('2d');
  for(const {id} of outfits) {
    const sheet=await loadImage('art-source/wardrobe/'+id+'.webp');
    c.clearRect(0,0,896,690);
    c.drawImage(sheet,0,0);
    for(const [part,[x,y,w,h]] of Object.entries(regions)) {
      if(id==='01' && (part==='wave'||part==='boot')) continue;
      const pixels=c.getImageData(x,y,w,h).data;
      let ink=0;
      for(let i=3;i<pixels.length;i+=4) if(pixels[i]!>150) ink++;
      assert.ok(ink>w*h*.06,id+': '+part+' 图片为空');
    }
    const o=presetLook(id);
    for(const pose of ['stand','prone'] as const) {
      const slots=costumeSlots(fitting(o,pose)!,o,pose,
        k=>k===textile(id)?sheet as unknown as HTMLImageElement:undefined);
      const use=(s:string)=>slots(c as unknown as CanvasRenderingContext2D,s,s);
      if(pose==='stand') {
        assert.ok(use('top') && use('bottom') && use('armL') && use('armR'));
        assert.equal(use('greeting'),id!=='01');
        assert.equal(use('bootR'),id!=='01');
        assert.ok(!use('prone'));
      } else assert.ok(use('prone') && use('heel'));
    }
  }
});
