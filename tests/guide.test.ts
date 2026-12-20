import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { stageFrames, drawStage } from '../web/star-stage';
import { stageParts, stageBody } from '../web/star-tailoring';
import { loadRig } from '../web/starter-fit';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { isMapleSet } from '../assets/scripts/online/fashion';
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
    assert.deepEqual(suits.slice(0,6).map(set=>[set.name,set.gender]),[
      ['星轨王子','male'],['虹音公主','female'],
      ['蓝莓之夏','male'],['夏日龙约','female'],['春日假期','male'],['喵酱','female'],
    ]);
    assert.deepEqual(suits.filter(e=>e.kind==='starter' && e.owned).map(e=>e.gender),[gender]);
    assert.deepEqual(suits.filter(e=>e.kind==='outfit' && e.owned).map(e=>e.id),p.outfits);
    const gear=guideEntries(p,'weapon');
    assert.equal(gear.length,weapons.length+offhands.length);
    assert.equal(new Set(gear.map(e=>e.kind+e.id)).size,gear.length);
    assert.deepEqual(gear.filter(e=>e.owned).map(e=>e.id),['01','16']);
    const angel=gear.find(e=>e.kind==='offhand' && e.id==='03')!;
    assert.deepEqual([angel.name,angel.art,angel.quality],['星羽天使','offhand/03','史诗']);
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

for (const [id,name] of [['07','星翎回环'],['08','竹灵团团'],['09','曜晶裂月'],['10','啾啾飞航'],['11','祥云火炬'],
    ['12','虹糖泡泡'],['13','青瓷破浪'],['14','星芒手术刀'],['15','引力果篮'],['16','神风旋扇'],['17','星河飞帚'],
    ['18','窑火金砖']] as const) {
  test(`${name}的图鉴封面跟随持有进度，预览其他外观不改变进阶`, () => {
    const p=newProfile('星羽','female');
    const cover=()=>guideEntries(p,'weapon').find(e=>e.id===id && e.kind==='weapon')!;
    assert.equal(cover().name,name);
    assert.equal(cover().art,'weapon/'+id+'-01');
    assert.equal(cover().form,id==='16'?0:undefined);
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

test('八套专属发型独立染色，混搭后恢复单件渲染并保留隐藏发饰', () => {
  for(const [id,other] of [['28','27'],['27','28'],['29','30'],['30','29'],['31','32'],['32','31'],['33','30'],['34','31']] as const) {
    const o={...presetLook(id),hairColor:'04',skin:'06',hideHat:true};
    const layers=additionalTextures(fitting(o,'face')!,'face');
    assert.deepEqual(layers,['portraits-'+id+'-06','portraits-blink-'+id+'-06',
      'portraits-aim-'+id+'-06','bangs-'+id+'-04','rear-'+id+'-04']);
    const mixed={...o,backHair:other,hairColor:'03'};
    assert.equal(fitting(mixed,'stand')!.salon,undefined);
    const shown=artwork(mixed,'face');
    assert.equal(shown.hat,'');
    const dye=(key:string)=>['27','28','33','34'].includes(key) ? '03-mix' : '03';
    assert.equal(shown.rear,'rear-'+other+'-'+dye(other));
    assert.equal(shown.fringe,'bangs-'+id+'-'+dye(id));
  }
});

test('时装原画的各个图集区有有效像素，挥手、鞋和趴姿使用独立部件',async () => {
  const c=createCanvas(896,690).getContext('2d');
  for(const {id} of outfits) {
    if(isMapleSet(id)) continue; // Maple uses its own painted poses, not legacy rig slices.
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

test('枫糖书信趴战图集包含九格可绘制动作，而不是旧式散件图集', async () => {
  const sheet=await loadImage('art-source/wardrobe/maple-letter/maple-prone.webp');
  assert.deepEqual([sheet.width,sheet.height],[1794,1134]);
  const c=createCanvas(sheet.width,sheet.height).getContext('2d');
  c.drawImage(sheet,0,0);
  for(let tile=0;tile<9;tile++) {
    const pixels=c.getImageData(tile%3*598,Math.floor(tile/3)*378,598,378).data;
    let ink=0;
    for(let i=3;i<pixels.length;i+=4) if(pixels[i]!>150) ink++;
    assert.ok(ink>598*378*.06,'枫糖书信图集第 '+tile+' 格为空');
  }
});

test('星轨坐姿和虹音舞姿随衣服，场景只需载入舞台身体，头像和趴姿共用独立头部', () => {
  for(const id of ['33','34']) {
    const look=presetLook(id);
    const keys=(o:typeof look,pose:'stand'|'prone'|'face')=>additionalTextures(fitting(o,pose)!,pose);
    for(const pose of ['stand','prone','face'] as const) {
      assert.equal(keys(look,pose).includes('duet-'+id),pose==='stand');
      assert.ok(keys(look,pose).includes('portraits-'+id+'-01'));
      assert.equal(!!fitting(look,pose)?.stage,pose==='stand');
    }
    const starter=starterLook(genderForSet(id));
    for(const part of ['hat','shoes','top','bottom','frontHair','backHair','faceType'] as const) {
      const fit=fitting(changePart(look,part,starter[part]),'stand')!;
      assert.equal(!!fit.stage,part!=='top');
      assert.equal(!!fit.salon?.original,['top','bottom','shoes'].includes(part));
    }
    for(const change of [{hideHat:true},{skin:'02'},{hairColor:'01'}]) {
      const fit=fitting({...look,...change},'stand')!;
      assert.ok(fit.stage);
      assert.equal(fit.salon?.original,undefined);
    }
  }
});

test('舞台姿势能替换下装和鞋子，新手散件只读取贴图',async()=>{
  const cloth=createCanvas(172,172);
  const ink=cloth.getContext('2d');
  ink.fillStyle='#317bde';ink.fillRect(0,0,172,172);
  for(const id of ['33','34']) {
    const original=presetLook(id), starter=starterLook(genderForSet(id));
    assert.deepEqual(stageParts(original),{hem:'',shoes:''});
    for(const part of ['bottom','shoes'] as const) {
      const look=changePart(original,part,starter[part]);
      const keys=Object.values(stageParts(look)).filter(Boolean);
      assert.deepEqual(keys,['starter-2d-'+genderForSet(id)+'-'+part]);
      await loadRig(keys[0]!);
      const ctx=createCanvas(704,430).getContext('2d');
      stageBody(ctx as unknown as CanvasRenderingContext2D,look,k=>{
        assert.equal(k,keys[0]);
        return cloth as unknown as HTMLCanvasElement;
      },()=>{});
      assert.ok(ctx.getTransform().isIdentity);
      assert.ok(ctx.getImageData(0,0,704,430).data.some(v=>v>0));
    }
  }
});

test('两套舞台导出的头、身体、眨眼及伴唱均有独立内容，完整绘制后复原画布', async t => {
  const root='../tools/starter-2d/';
  const {buildDuet}=await import(root+'star-salon.mjs');
  const dir=await mkdtemp(path.join(tmpdir(),'stage-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=(key:string)=>path.join(dir,key+'.webp');
  await buildDuet(file);
  for(const id of ['33','34']) {
    const img=await loadImage(file('duet-'+id));
    const c=createCanvas(img.width,img.height).getContext('2d');
    c.drawImage(img,0,0);
    for(const [name,[x,y,w,h]] of Object.entries(stageFrames)) {
      const pixels=c.getImageData(x,y,w,h).data;
      let ink=0;
      for(let i=3;i<pixels.length;i+=4) if(pixels[i]!>150) ink++;
      if(name==='bird' && id==='33') assert.equal(ink,0);
      else assert.ok(ink>w*h*.15,id+' '+name);
    }
    const scene=createCanvas(400,546).getContext('2d');
    const frame=(blink:boolean)=>{
      scene.clearRect(0,0,400,546);
      drawStage(scene as unknown as CanvasRenderingContext2D,img as unknown as HTMLImageElement,id,
        {x:200,y:546,height:546},blink);
      assert.ok(scene.getTransform().isIdentity);
      return scene.getImageData(0,0,400,546).data;
    };
    const open=frame(false), closed=frame(true);
    assert.notDeepEqual(open,closed);
    assert.deepEqual(open.slice(400*345*4),closed.slice(400*345*4));
  }
});

test('舞台服装盖住后发，后发与前发共用呼吸时的下颌位置',()=>{
  const scene=createCanvas(400,546).getContext('2d');
  const atlas=createCanvas(704,1280);
  for(const id of ['33','34']) for(const time of [0,785,2356]) {
    const order:string[]=[];
    const positions:number[][]=[];
    const head=(name:string)=>()=>{
      order.push(name);
      const m=scene.getTransform();
      positions.push([m.a,m.b,m.c,m.d,m.e,m.f]);
    };
    drawStage(scene as unknown as CanvasRenderingContext2D,atlas as unknown as CanvasImageSource,id,
      {x:200,y:546,height:546,time},false,{
        rear:head('后发'), body:paint=>{order.push('衣服');paint();}, head:head('脸和前发'),
      });
    assert.deepEqual(order,['后发','衣服','脸和前发']);
    assert.deepEqual(positions[0],positions[1]);
    assert.ok(scene.getTransform().isIdentity);
  }
});
