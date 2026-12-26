import assert from 'node:assert/strict';
import { test } from 'node:test';
import { editProfile, newProfile, outfits, type Profile, type ProfileAction } from '../assets/scripts/online/progression';
import { defaultLook, genderForSet, ownedPieces, presetLook, wardrobeCategories, wearClothes, type WardrobePart } from '../assets/scripts/online/look';
import { bagRows } from '../assets/scripts/online/market';
import { listings } from '../web/catalog';
import { EquipmentDialog } from '../web/inventory';
import { pieceIcon, pieceTexture } from '../web/avatar-art';
import { grantCard } from '../server/loot';

function harness(player:Profile) {
  const orders:ProfileAction[]=[], messages:string[]=[];
  const dialog:{
    filter:WardrobePart; clicks:(()=>void)[]; pageIndex:number; bagGrid():string; hero():string;
    styleInfo(part:WardrobePart):string; popup?:{kind:string;part:WardrobePart};
  }=Object.assign(Object.create(EquipmentDialog.prototype),{
    player,bag:'style',genderFilter:player.gender,rows:bagRows(player,listings.items),
    clicks:[],pageIndex:0,filter:'clothes',render(){},
    perform(action:ProfileAction) {editProfile(player,action);},
    order(_title:string,description:string,action:ProfileAction) {orders.push(action);messages.push(description);},
  });
  const click=(html:string,label:string)=>{
    const buttons=[...html.matchAll(/<button\b[^>]*data-inv="(\d+)"[^>]*>[\s\S]*?<\/button>/g)];
    const found=buttons.find(match=>match[0].includes('aria-label="'+label+'"') || match[0].includes('>'+label+'</button>'));
    assert.ok(found,label);
    assert.doesNotMatch(found[0],/\bdisabled\b/);
    dialog.clicks[Number(found[1])]!();
  };
  const grid=(part:WardrobePart)=>{
    dialog.filter=part;
    return dialog.bagGrid().split('class="inv-outfits"')[1]!.split('class="inv-pages"')[0]!;
  };
  return {dialog,orders,messages,grid,click};
}

function collect(p:Profile,ids:string[]) {
  p.outfits=[...new Set([...p.outfits,...ids])];
  p.wardrobe=ownedPieces(p.outfits);
}

test('鹿王翻牌按性别发衣服和鹿冠，背包可分开穿戴且保留脸型与发型',()=>{
  for(const [gender,id,garment,crown] of [['male','38','花冠祭衣','金枝鹿冠'],['female','39','花冠祭裙','花角鹿冠']] as const) {
    const p=newProfile('鹿鸣',gender), original={...p.look};
    grantCard(p,{key:'outfit/38',weight:6,count:1});
    const {grid,orders,click}=harness(p);
    const clothes=grid('clothes');
    assert.ok(clothes.includes('clothing-'+id));
    assert.doesNotMatch(clothes,/购买|试穿|\/hero\/|\/costume\//);
    click(clothes,'穿戴'+garment);
    editProfile(p,orders[0]!);
    assert.deepEqual(p.look,wearClothes(original,presetLook(id)));
    click(grid('hat'),'穿戴'+crown);
    if(orders[1])editProfile(p,orders[1]);
    assert.equal(p.look.hat,id);
    assert.equal(p.look.top,id);
  }
});

test('所有分类只列已有物品，空位填满 20 格，衣服无头部，套装也用单格缩略图',()=>{
  for(const gender of ['male','female'] as const) {
    const p=newProfile('试装',gender);
    const {dialog,grid}=harness(p);
    for(const part of Object.keys(wardrobeCategories) as WardrobePart[]) {
      const html=grid(part);
      assert.equal((html.match(/class="inv-outfit"|<i aria-hidden="true">/g)??[]).length,20);
      assert.doesNotMatch(dialog.bagGrid(),/试穿|购买|衣橱|卸下|点券|钻石|虹音公主|星轨王子|枫糖书信/);
      if(part==='suits') {
        assert.equal(html.match(/<moss-avatar/g)?.length,2);
        assert.equal(html.match(/class="inv-outfit"/g)?.length,2);
      } else assert.doesNotMatch(html,/moss-avatar/);
    }
    assert.match(grid('clothes'),new RegExp('starter-2d-'+gender+'-clothes'));
    assert.doesNotMatch(grid('clothes'),/portraits-|hats-|salon-|bangs-|rear-|\/(hero|costume)\//);
  }
});

test('同分类满 20 件才翻页，尾页没有重复，换分类返回第一页',()=>{
  const p=newProfile('云', 'female');
  collect(p,outfits.filter(o=>genderForSet(o.id)==='female').map(o=>o.id));
  const {dialog,grid,click}=harness(p);
  const cards=()=>[...grid('clothes').matchAll(/class="inv-outfit"[^>]*aria-label="([^"]+)"/g)].map(m=>m[1]);
  const first=cards();
  assert.equal(first.length,20);
  click(dialog.bagGrid(),'下一页');
  assert.equal(dialog.pageIndex,1);
  const all=first.concat(cards());
  assert.equal(all.length,p.outfits.filter(id=>genderForSet(id)==='female').length+2);
  assert.equal(new Set(all).size,all.length);
  click(dialog.bagGrid(),'发型');
  assert.equal(dialog.pageIndex,0);
  assert.equal(dialog.filter,'hair');
});

test('专属发型需拥有全部发片，穿戴确认后同时换前后发和原色，保留其他部件和原方案',()=>{
  for(const id of ['27','28','29','30','31','32','33','34','37']) {
    const gender=genderForSet(id)!;
    const p=newProfile('拾光',gender), name=outfits.find(s=>s.id===id)!.name+'发型';
    p.wardrobe.push('frontHair:'+id);
    assert.ok(!harness(p).grid('hair').includes(name));
    p.wardrobe.push('backHair:'+id);
    const {grid,orders,click,dialog}=harness(p);
    const layers=presetLook(id), original={...p.look};
    const html=grid('hair');
    assert.equal(html.split('aria-label="穿戴'+name+'"').length,2);
    assert.ok(html.includes('rear-'+id+'-'+layers.hairColor) && html.includes('bangs-'+id+'-'+layers.hairColor));
    click(html,'穿戴'+name);
    assert.equal(orders.length,1);
    assert.equal(orders[0]!.type,'wearLook');
    assert.deepEqual(p.look,original);
    editProfile(p,orders[0]!);
    assert.deepEqual(p.look,{...original,frontHair:id,backHair:id,hairColor:layers.hairColor});
    assert.deepEqual(p.looks[0],original);
    click(grid('hair'),'已穿戴'+name);
    assert.deepEqual(dialog.popup,{kind:'style',part:'hair'});
    click(dialog.styleInfo('hair'),'卸下');
    assert.deepEqual(p.look,original);
    click(grid('hair'),'穿戴'+name);
    assert.equal(orders.length,1,'已绑定直接换装');
    assert.equal(p.look.frontHair,id);
  }
});

test('樱糖只简化发型名，穿戴确认、格子和详情一致，原礼裙与发片编号保留',()=>{
  const p=newProfile('拾光','female');
  collect(p,['04']);
  const {dialog,orders,messages,grid,click}=harness(p);
  assert.match(grid('clothes'),/穿戴樱糖礼裙/);
  const hair=grid('hair');
  assert.doesNotMatch(hair,/樱糖礼裙/);
  click(hair,'穿戴樱糖');
  assert.match(messages[0]!,/^樱糖<br>/);
  editProfile(p,orders[0]!);
  assert.deepEqual([p.look.frontHair,p.look.backHair,p.look.hairColor],['04','04','04']);
  click(grid('hair'),'已穿戴樱糖');
  assert.match(dialog.styleInfo('hair'),/>樱糖</);
});

test('点击衣服只换衣服，点击穿戴槽位进入右侧详情，卸下恢复默认衣服，保留眼睛与饰品',()=>{
  const p=newProfile('春日','female');
  collect(p,['02','28','34','37']);
  const base={...presetLook('34'),faceType:'28',hideHat:true};
  editProfile(p,{type:'saveLook',look:base,slot:0});
  const {dialog,grid,orders,click}=harness(p);
  click(grid('clothes'),'穿戴枫糖书信');
  editProfile(p,orders[0]!);
  assert.deepEqual(p.look,wearClothes(base,presetLook('37')));
  assert.deepEqual(p.looks[0],base);
  click(dialog.hero(),'衣服');
  assert.deepEqual(dialog.popup,{kind:'style',part:'clothes'});
  const info=dialog.styleInfo('clothes');
  assert.match(info,/枫糖书信/);
  assert.doesNotMatch(info,/购买|试穿/);
  click(info,'卸下');
  assert.deepEqual(p.look,wearClothes(base,defaultLook('female')));
});

test('备用衣服保留独立的库存入口和衣服缩略图',()=>{
  const p=newProfile('背包','female');
  collect(p,['37']);
  p.trade.reserve.push({key:'outfit:37',count:1,bound:true});
  const html=harness(p).grid('clothes');
  assert.match(html,/data-stock="outfit:37"/);
  assert.match(html,/备用/);
  assert.equal(html.match(/clothing-37\.webp/g)?.length,2);
  assert.doesNotMatch(html,/moss-avatar|portraits-|bangs-/);
});

test('分件发型使用同一片浅肤色无五官底模，保留原发色和图层', () => {
  const lightBase = /<image data-hair-mannequin=""[^>]*href="data:image\/svg\+xml,[^"]+"[^>]*\/>/;
  const prince = presetLook('33');
  const starter = newProfile('试穿', 'male').look;
  const match = pieceIcon('frontHair', prince).match(lightBase)?.[0];
  assert.ok(match);
  for (const style of ['00','01','02','03','04','05','06','27','28','29','30','31','32','33','34']) {
    const look = { ...starter, frontHair:style, backHair:style, hairColor:'03' };
    const frontOnly = pieceIcon('frontHair', look);
    const rearOnly = pieceIcon('backHair', look);
    assert.equal(frontOnly.match(lightBase)?.[0], match);
    assert.equal(rearOnly.match(lightBase)?.[0], match);
    assert.ok(frontOnly.indexOf(match) < frontOnly.indexOf(pieceTexture('frontHair', look) + '.webp'));
    assert.ok(rearOnly.indexOf(pieceTexture('backHair', look) + '.webp') < rearOnly.indexOf(match));
    assert.doesNotMatch(frontOnly + rearOnly, /portraits-|hats-|moss-avatar/);
  }
  assert.doesNotMatch(pieceIcon('faceType', prince), lightBase);
});

test('发型展示底模使用轻柔肤色渐变，无描边或五官', () => {
  const icon = pieceIcon('frontHair', presetLook('33'));
  const encoded = icon.match(/data:image\/svg\+xml,([^"]+)/)?.[1];
  assert.ok(encoded);
  const svg = decodeURIComponent(encoded);
  assert.match(svg, /<linearGradient[\s\S]*#e8bdab[\s\S]*#fff0df/);
  assert.equal((svg.match(/<path /g) ?? []).length, 1);
  assert.doesNotMatch(svg, /stroke=|<(?:ellipse|circle|image)\b/);
});
