import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newProfile, type Profile, type ProfileAction } from '../assets/scripts/online/progression';
import { defaultLook, type Look, ownedPieces, presetLook, starterLook, wearClothes } from '../assets/scripts/online/look';
import { goods, listings } from '../web/catalog';
import { EquipmentDialog } from '../web/inventory';
import { pieceIcon, pieceTexture } from '../web/avatar-art';

const front='frontHair:33', rear='backHair:33';
function harness(player = newProfile('试穿', 'male')) {
  const orders: {action: ProfileAction; charges: [string,number,number][]}[] = [];
  const dialog: {
    part: string; draft: Look; clicks: (()=>void)[];
    wardrobe(): string; hero(): string; selectPart(part: string): void;
  } = Object.assign(Object.create(EquipmentDialog.prototype), {
    player, draft: { ...player.look }, part: 'clothes', expression: 'idle', clicks: [],
    locks: new Set(), history: [], slot: 0, selected: {}, pending: false,
    render() {},
    order(_title: string, _description: string, action: ProfileAction, charges: [string,number,number][]) {
      orders.push({ action, charges });
    },
  });
  const click = (html: string, body: RegExp) => {
    const buttons = [...html.matchAll(/<button\b[^>]*data-inv="(\d+)"[^>]*>[\s\S]*?<\/button>/g)];
    const found = buttons.find(match => body.test(match[0]));
    assert.ok(found, String(body));
    dialog.clicks[Number(found[1])]!();
  };
  return { dialog, player, orders, click };
}

test('星轨王子在衣橱发型是一个入口，试穿同时换两层还原原色，不改脸型或衣服', () => {
  const { dialog, player, click } = harness();
  const saved = structuredClone(player);
  const browser = dialog.wardrobe();
  assert.doesNotMatch(browser, /浅金斜刘海/);
  click(browser, />发型<\/button>/);
  const page = dialog.wardrobe();
  assert.match(page, /data-part="hair"/);
  assert.equal((page.match(/aria-label="试穿星轨王子发型"/g)??[]).length, 1);
  assert.doesNotMatch(page, /浅金斜刘海|星芒短碎发/);
  const original=presetLook('33');
  const card = page.match(/<button\b[^>]*aria-label="试穿星轨王子发型"[^>]*>([\s\S]*?)<\/button>/)?.[1];
  assert.ok(card);
  assert.match(card, /rear-33-03\.webp[\s\S]*data-hair-mannequin[\s\S]*bangs-33-03\.webp/);
  assert.doesNotMatch(card, /moss-avatar|portraits-|hats-/);
  click(page, /aria-label="试穿星轨王子发型"/);
  assert.deepEqual(dialog.draft, { ...saved.look, frontHair:'33', backHair:'33', hairColor:original.hairColor });
  for (const slot of ['frontHair','backHair'] as const) {
    assert.equal(pieceTexture(slot,dialog.draft),pieceTexture(slot,original));
  }
  assert.deepEqual(player, saved);
  dialog.selectPart('backHair');
  assert.doesNotMatch(dialog.wardrobe(), /星芒短碎发/);
});

test('发型用一笔结算，只补买缺失的发片；已拥有的旧物品不动', () => {
  for (const owned of [[], [front], [rear], [front, rear]]) {
    const p = newProfile('试穿', 'male');
    p.wardrobe.push(...owned);
    const { dialog, orders, click } = harness(p);
    dialog.selectPart('hair');
    click(dialog.wardrobe(), /aria-label="试穿星轨王子发型"/);
    const html = dialog.wardrobe();
    const missing = [front, rear].filter(key => !owned.includes(key));
    if (!missing.length) {
      assert.doesNotMatch(html, /购买发型|补齐发型/);
      continue;
    }
    click(html, /(?:购买|补齐)发型/);
    assert.equal(orders.length, 1);
    assert.deepEqual(orders[0]!.action, {
      type:'checkout', revision:listings.revision, hairStyle:'33', lines:missing.map(key => ({key:'piece:'+key,count:1})),
    });
    assert.equal(orders[0]!.charges[0]![2], missing.reduce((sum,key)=>sum+goods('piece:'+key)!.price,0));
    assert.ok(owned.every(key => p.wardrobe.includes(key)));
  }
});

test('旧混搭进衣橱不自动改发型，女角色不显示王子试穿卡', () => {
  const p: Profile = newProfile('旧搭配', 'male');
  p.look = { ...p.look, frontHair:presetLook('33').frontHair };
  const {dialog} = harness(p);
  dialog.selectPart('hair');
  dialog.wardrobe();
  assert.deepEqual(dialog.draft, p.look);
  const other = harness(newProfile('试穿', 'female')).dialog;
  other.selectPart('hair');
  assert.doesNotMatch(other.wardrobe(), /试穿星轨王子发型/);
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

test('虹音公主只有一个发型入口，保留原色和其他装扮', () => {
  const { dialog, player, click } = harness(newProfile('试穿', 'female'));
  const original = presetLook('34');
  const saved = structuredClone(player);
  click(dialog.wardrobe(), />发型<\/button>/);
  const html = dialog.wardrobe();
  assert.equal((html.match(/aria-label="试穿虹音公主发型"/g) ?? []).length, 1);
  const card = html.match(/<button\b[^>]*aria-label="试穿虹音公主发型"[^>]*>([\s\S]*?)<\/button>/)?.[1];
  assert.ok(card);
  const rear = pieceTexture('backHair', original);
  const front = pieceTexture('frontHair', original);
  assert.ok(card.indexOf(rear) >= 0 && card.indexOf(rear) < card.indexOf('data-hair-mannequin'));
  assert.ok(card.indexOf(front) > card.indexOf('data-hair-mannequin'));
  assert.doesNotMatch(card, /moss-avatar|portraits-|hats-/);
  click(html, /aria-label="试穿虹音公主发型"/);
  assert.deepEqual(dialog.draft, { ...saved.look, frontHair:original.frontHair, backHair:original.backHair, hairColor:original.hairColor });
  assert.deepEqual(player,saved);
  for (const part of ['frontHair','backHair']) {
    dialog.selectPart(part);
    assert.doesNotMatch(dialog.wardrobe(), /(?:rear|bangs)-34-/);
  }
  const prince = harness().dialog;
  prince.selectPart('hair');
  assert.doesNotMatch(prince.wardrobe(), /试穿虹音公主发型/);
});

test('虹音公主发型结算只补齐未购发片，不动原持有记录', () => {
  const keys = ['frontHair:34','backHair:34'];
  for (const owned of [[], [keys[0]!], [keys[1]!], keys]) {
    const p = newProfile('试穿', 'female');
    p.wardrobe.push(...owned);
    const {dialog, click, orders} = harness(p);
    dialog.selectPart('hair');
    click(dialog.wardrobe(), /aria-label="试穿虹音公主发型"/);
    const html = dialog.wardrobe(), missing = keys.filter(key => !owned.includes(key));
    if (!missing.length) {
      assert.doesNotMatch(html,/购买发型|补齐发型/);
      continue;
    }
    click(html,/(?:购买|补齐)发型/);
    assert.equal(orders.length,1);
    assert.deepEqual(orders[0]!.action,{
      type:'checkout',revision:listings.revision,hairStyle:'34',
      lines:missing.map(key=>({key:'piece:'+key,count:1})),
    });
    assert.equal(orders[0]!.charges[0]![2],missing.reduce((sum,key)=>sum+goods('piece:'+key)!.price,0));
    assert.ok(owned.every(key=>p.wardrobe.includes(key)));
  }
});

const dedicatedHair = [
  ['29','蓝莓之夏','male'], ['30','春日假期','male'],
  ['27','雏菊学园','female'], ['28','菠萝晴空','female'],
  ['31','夏日龙约','female'], ['32','喵酱','female'],
] as const;

test('六款专属发型在对应性别下各有一张卡，只替换前后发和原版发色', () => {
  for (const [id,name,gender] of dedicatedHair) {
    const label = '试穿' + name + '发型';
    const {dialog,player,click}=harness(newProfile(name,gender));
    const before = structuredClone(player);
    const original=presetLook(id);
    dialog.selectPart('hair');
    const html=dialog.wardrobe();
    const card=html.match(new RegExp('<button\\b[^>]*aria-label="'+label+'"[^>]*>([\\s\\S]*?)<\\/button>'))?.[1];
    assert.ok(card, label);
    assert.equal(html.split('aria-label="'+label+'"').length - 1, 1);
    const rear=pieceTexture('backHair',original), front=pieceTexture('frontHair',original);
    assert.match(card,new RegExp(rear+'[\\s\\S]*data-hair-mannequin[\\s\\S]*'+front));
    assert.doesNotMatch(card,/moss-avatar|portraits-|hats-/);
    click(html,new RegExp('aria-label="'+label+'"'));
    assert.deepEqual(dialog.draft,{...before.look,frontHair:id,backHair:id,hairColor:original.hairColor},name);
    assert.deepEqual(player,before,name);
    for (const part of ['frontHair','backHair']) {
      dialog.selectPart(part);
      assert.doesNotMatch(dialog.wardrobe(),new RegExp('(?:rear|bangs)-'+id+'-'));
    }
    const other=harness(newProfile(name,gender==='male'?'female':'male')).dialog;
    other.selectPart('hair');
    assert.ok(!other.wardrobe().includes('aria-label="'+label+'"'));
  }
});

test('切换菠萝晴空到雏菊学园后，详情和结算都跟随所选发型', () => {
  const profile=newProfile('试穿','female');
  profile.wardrobe.push('backHair:28');
  const {dialog,orders,click}=harness(profile);
  dialog.selectPart('hair');
  click(dialog.wardrobe(),/aria-label="试穿菠萝晴空发型"/);
  const pineapple=dialog.wardrobe();
  assert.match(pineapple,/<b>菠萝晴空发型<\/b>/);
  click(pineapple,/补齐发型/);
  click(dialog.wardrobe(),/aria-label="试穿雏菊学园发型"/);
  const daisy=dialog.wardrobe();
  assert.match(daisy,/<b>雏菊学园发型<\/b>/);
  click(daisy,/购买发型/);
  assert.deepEqual(orders.map(order=>order.action),[
    {type:'checkout',revision:listings.revision,hairStyle:'28',lines:[{key:'piece:frontHair:28',count:1}]},
    {type:'checkout',revision:listings.revision,hairStyle:'27',lines:[{key:'piece:frontHair:27',count:1},{key:'piece:backHair:27',count:1}]},
  ]);
});

test('衣橱与整身试穿共用八种分类，归档图层不再单独展示', () => {
  const {dialog} = harness();
  for(const page of [dialog.wardrobe(), (dialog as unknown as {presetDialog(id:string):string}).presetDialog('33')]) {
    assert.doesNotMatch(page,/>(?:搭配|肤色|帽饰|上衣|下装|前发|后发|发色|连衣裙|外套|鞋子|脸型)<|aria-label="(?:锁定|解锁)(?:搭配|肤色|帽饰|上衣|下装|前发|后发|发色|连衣裙|外套|鞋子|脸型)"/);
  }
  const labels=(page:string)=>[...page.match(/class="inv-strip fashion-tabs".*?<\/div>/s)![0].matchAll(/>([^<>]+)<\/button>/g)].map(m=>m[1]);
  const expected=['帽子','发型','眼睛','脸饰','衣服','套装','背饰','眼镜'];
  assert.deepEqual(labels(dialog.wardrobe()),expected);
  const bag=Object.assign(dialog,{bag:'style',section:'',rows:[],filter:'clothes',genderFilter:'male'});
  assert.deepEqual(labels((bag as unknown as {bagGrid():string}).bagGrid()),expected);
});

test('衣橱、背包和备用衣服用独立衣服缩略图，只有试穿镜显示人物', () => {
  for (const [gender, id, name] of [['male','33','星轨王子'],['female','37','枫糖书信']] as const) {
    const player=newProfile('衣架',gender);
    player.outfits.push(id);
    player.wardrobe=ownedPieces(player.outfits);
    const {dialog,click}=harness(player);
    const bag=Object.assign(dialog,{bag:'style',section:'',filter:'clothes',genderFilter:gender,
      rows:[{key:'outfit:'+id,slot:0,count:1,bound:true}]});
    const closet=dialog.wardrobe();
    const stock=(bag as unknown as {bagGrid():string}).bagGrid();
    assert.match(closet,/class="inv-hero"/);
    for (const html of [closet,stock]) {
      const grid=html.match(/data-part="clothes">([\s\S]*?)<\/div>/)?.[1];
      assert.ok(grid);
      assert.doesNotMatch(grid,/moss-avatar|portraits-|hats-|salon-|bangs-|rear-|\/(hero|costume)\//);
      const cards=grid.match(/<button\b[\s\S]*?<\/button>/g) ?? [];
      assert.ok(cards.length>=3);
      for(const card of cards) {
        assert.equal(card.match(/\/doll\/(?:clothing-\d+(-light)?|starter-2d-\w+-clothes)\.webp/g)?.length,1,card);
      }
      assert.match(grid,new RegExp('starter-2d-'+gender+'-clothes'));
      assert.match(grid,new RegExp('clothing-'+id+'\\.webp'));
    }
    assert.match(stock,/data-stock="outfit:[0-9]+"/);
    assert.match(closet,gender==='male'?/clothing-01\.webp/:/clothing-02-light\.webp/);
    click(stock,new RegExp('aria-label="试穿'+name+'"'));
    assert.deepEqual(dialog.draft,wearClothes(player.look,presetLook(id)));
    assert.match(dialog.wardrobe(),new RegExp('衣服 · '+name));
  }
});

test('衣服试穿只替换身体与姿势，保留眼睛、头发、配饰和显隐，撤销后恢复', () => {
  const player = newProfile('试穿','female');
  player.look={...presetLook('32'),skin:'03',face:'04',glasses:'04',back:'04',hideHat:true,hideBack:true};
  const {dialog,click,orders}=harness(player);
  const before=structuredClone(player);
  click(dialog.wardrobe(),/aria-label="试穿虹音公主"/);
  assert.deepEqual(dialog.draft,{...before.look,top:'34',bottom:'34',shoes:'34'});
  click(dialog.wardrobe(),/>撤销</);
  assert.deepEqual(dialog.draft,before.look);
  click(dialog.wardrobe(),/aria-label="试穿月光法师"/);
  assert.deepEqual(dialog.draft,{...before.look,dress:'02',coat:'02',shoes:'02'});
  assert.deepEqual(player,before);
  assert.deepEqual(orders,[]);
});

test('新角色可免费换一件衣服，换眼睛与套装操作互相独立', () => {
  for (const [gender,variant,eyes,id] of [
    ['male','林间游侠','流星幻瞳','33'], ['female','月光轻装','虹彩星眸','34'],
  ] as const) {
    const {player,dialog,click,orders}=harness(newProfile('试穿',gender));
    click(dialog.wardrobe(),new RegExp('aria-label="试穿'+variant+'"'));
    assert.notDeepEqual(dialog.draft,player.look);
    assert.doesNotMatch(dialog.wardrobe(),/未购 \d+ 件/);
    const look={...dialog.draft};
    dialog.selectPart('faceType');
    click(dialog.wardrobe(),new RegExp('aria-label="试穿'+eyes));
    assert.deepEqual(dialog.draft,{...look,faceType:id});
    click(dialog.wardrobe(),/>未购 1 件</);
    assert.deepEqual(orders[0]?.action,{type:'checkout',revision:listings.revision,
      lines:[{key:'piece:faceType:'+id,count:1}]});
    dialog.selectPart('suits');
    const page=dialog.wardrobe();
    assert.match(page,/class="inv-panel inv-closet"[\s\S]*?class="pack-suits"[\s\S]*?穿上套装/);
    assert.doesNotMatch(page.split('class="inv-panel inv-closet"')[0]!,/套装/);
    assert.deepEqual(dialog.draft,{...look,faceType:id});
  }
});

test('背包时装栏不展示脸型，头发入口直达整套发型', () => {
  const {dialog,click}=harness();
  const bag=Object.assign(dialog,{bag:'style',section:'',rows:[],go(tab:string){assert.equal(tab,'outfit');}});
  const html=bag.hero();
  assert.doesNotMatch(html,/aria-label="(?:脸型|套装|泡泡)"/);
  assert.match(html,/aria-label="眼睛"/);
  click(html,/aria-label="发型"/);
  assert.equal(dialog.part,'hair');
});

test('衣橱从枫糖书信混搭、逐项卸下和整身还原都只改试穿草稿',()=>{
  const p=newProfile('小枫','female');
  p.outfits.push('37');
  p.wardrobe=ownedPieces(p.outfits);
  p.look=presetLook('37');
  p.looks[0]={...p.look};
  const before=structuredClone(p);
  const {dialog,click}=harness(p);
  const tryOn=(label:string)=>click(dialog.wardrobe(),new RegExp('aria-label="试穿'+label+'"'));
  const base=defaultLook('female');
  tryOn('橘花旅人');
  assert.deepEqual(dialog.draft,wearClothes(p.look,starterLook('female')));
  click(dialog.wardrobe(),/>卸下衣服</);
  assert.deepEqual(dialog.draft,wearClothes(p.look,base));
  dialog.selectPart('hat');
  click(dialog.wardrobe(),/>摘除</);
  assert.deepEqual(dialog.draft,{...wearClothes(p.look,base),hat:''});
  tryOn('枫糖头饰');
  dialog.selectPart('hair');
  click(dialog.wardrobe(),/>卸下发型</);
  assert.equal(dialog.draft.frontHair,base.frontHair);
  assert.equal(dialog.draft.faceType,'37');
  tryOn('枫糖书信发型');
  dialog.selectPart('faceType');
  click(dialog.wardrobe(),/>卸下眼睛</);
  assert.equal(dialog.draft.faceType,base.faceType);
  assert.equal(dialog.draft.frontHair,'37');
  tryOn('琥珀秋眸');
  assert.deepEqual(dialog.draft,wearClothes(p.look,base));
  click(dialog.wardrobe(),/全部卸下/);
  assert.deepEqual(dialog.draft,base);
  dialog.selectPart('clothes');
  tryOn('枫糖书信');
  assert.deepEqual(dialog.draft,wearClothes(base,p.look));
  assert.deepEqual(p,before);
});
