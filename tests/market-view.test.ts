import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultCatalog } from '../assets/scripts/online/market';
import { marketPage, marketHairOffer } from '../web/market-view';
import { newProfile } from '../assets/scripts/online/progression';

const items = defaultCatalog().items.filter(g => g.shop && g.listed);

test('商城只取当前页的六件商品，尾页不重复，目录缩减后回到有效页', () => {
  const filter = { category:'道具' };
  const first = marketPage(items,filter);
  assert.deepEqual(first.items.map(g=>g.key),['renameCard','genderCard','potion:1','potion:2','potion:3','potion:4']);
  assert.deepEqual([first.page,first.pages,first.total],[1,5,25]);
  const pages = Array.from({length:first.pages},(_,i)=>marketPage(items,filter,i+1));
  assert.deepEqual(pages.map(page=>page.items.length),[6,6,6,6,1]);
  assert.deepEqual(pages.flatMap(page=>page.items),items.filter(g=>g.category===filter.category));
  const fewer = marketPage(items.filter(g=>g.kind==='genderCard' || g.kind==='potion'),filter,4);
  assert.deepEqual([fewer.page,fewer.pages,fewer.items.length],[1,1,6]);
});

test('服饰的衣服页每页四行五列，男女筛选和尾页都不漏衣服', () => {
  for (const gender of ['female','male'] as const) {
    const filter = {category:'服饰',filter:'衣服',gender};
    const expected=items.filter(g=>g.kind==='outfit' && g.gender===gender);
    const first=marketPage(items,filter);
    assert.equal(first.items.length,Math.min(20,expected.length));
    const pages=Array.from({length:first.pages},(_,i)=>marketPage(items,filter,i+1));
    assert.deepEqual(pages.flatMap(p=>p.items),expected);
    assert.equal(marketPage(items,{category:'服饰',gender}).items.length,6);
  }
});

test('搜索跨分类，品质、性别和子类先于分页生效，没有匹配结果时不返回商品', () => {
  const category = '服饰';
  const potions = marketPage(items,{category,query:'经验药水'});
  assert.deepEqual(potions.items.map(g=>g.key),['potion:1','potion:2','potion:3','potion:4','potion:5']);
  assert.deepEqual(marketPage(items,{category:'道具',filter:'洗髓丹'}).items.map(g=>g.key),['petPill']);
  assert.deepEqual(marketPage(items,{category:'道具',filter:'修炼药水'}).items.map(g=>g.key),['trainingPotion']);
  for(const [filter,kind] of [['卡盒','cardPack'],['铁匠铺','smith']] as const) {
    const first=marketPage(items,{category:'道具',filter});
    const second=marketPage(items,{category:'道具',filter},2);
    assert.deepEqual([first.filter,first.total,first.pages,second.items.length],[filter,7,2,1]);
    assert.ok([...first.items,...second.items].every(g=>g.kind===kind));
  }
  const suits = marketPage(items,{category,filter:'衣服',gender:'female',grade:'传说'});
  assert.deepEqual(suits.items.map(g=>g.key),['outfit:26','outfit:06']);
  const none = marketPage(items,{category,query:'不存在的商品'},12);
  assert.deepEqual(none.items,[]);
  assert.equal(none.total,0);
});

test('商城服饰与背包分类一致，眼镜和脸饰可筛选，空分类不会回到全部', () => {
  const category = '服饰';
  assert.deepEqual(marketPage(items,{category}).choices,
    ['帽子','发型','眼睛','脸饰','衣服','套装','背饰','眼镜']);
  for (const [filter,part] of [['帽子','hat'],['眼镜','glasses'],['脸饰','face'],['眼睛','faceType'],['背饰','back']]) {
    const page = marketPage(items,{category,filter});
    assert.equal(page.clothingGrid,true);
    assert.equal(page.items.length,Math.min(20,page.total));
    assert.ok(page.total > 0);
    assert.ok(page.items.every(g=>g.key.startsWith('piece:'+part+':')));
  }
  assert.ok(marketPage(items,{category,filter:'衣服'}).items.every(g=>g.kind==='outfit'));
  assert.ok(!items.some(g=>/^piece:(top|bottom|skin|dress|coat|shoes):/.test(g.key)));
  const empty = marketPage(items,{category,filter:'套装'});
  assert.equal(empty.filter,'套装');
  assert.equal(empty.total,0);
  assert.deepEqual(marketPage(items,{category,filter:'鞋子'}).filter,'');
});

test('商城整款发型只补缺件，退役散件不能被单独购买', () => {
  const p = newProfile('测试发型', 'male');
  const catalog = defaultCatalog();
  const id = '33';
  const full = marketHairOffer(p,catalog.items,id)!;
  assert.deepEqual(full.lines.map(line=>line.key),['piece:frontHair:33','piece:backHair:33']);
  assert.equal(full.costs.pollen,46);
  assert.equal(full.allowed,true);
  p.wardrobe.push('frontHair:33');
  const partial = marketHairOffer(p,catalog.items,id)!;
  assert.deepEqual(partial.lines,[{key:'piece:backHair:33',count:1}]);
  assert.equal(partial.costs.pollen,23);
  assert.equal(marketHairOffer(p,catalog.items,'34')?.allowed,false);
  const disabled = catalog.items.map(g=>g.key==='piece:backHair:33'?{...g,hairBundle:false}:g);
  assert.equal(marketHairOffer(p,disabled,id),undefined);
  p.wardrobe.push('backHair:33');
  assert.deepEqual(marketHairOffer(p,catalog.items,id)?.lines,[]);
});

test('服饰默认按角色性别浏览，手动切换另一个性别，通用款跟随两边展示', () => {
  const category = '服饰';
  const neutral = {...items.find(g=>g.key.startsWith('piece:hat:'))!, key:'piece:hat:shared', name:'通用帽饰', gender:undefined};
  for (const wearer of ['male','female'] as const) {
    const other = wearer==='male' ? 'female' : 'male';
    for (const gender of [undefined,other] as const) {
      const criteria = {category,wearer,gender};
      const first = marketPage([...items,neutral],criteria);
      assert.equal(first.gender,gender??wearer);
      assert.equal(first.hasGender,true);
      const rows = Array.from({length:first.pages},(_,i)=>marketPage([...items,neutral],criteria,i+1).items).flat();
      assert.ok(rows.some(g=>g.gender===(gender??wearer)));
      assert.ok(rows.every(g=>!g.gender || g.gender===(gender??wearer)));
      assert.ok(rows.some(g=>g.key===neutral.key));
    }
  }
  const empty = marketPage([],{category,wearer:'male',gender:'female',filter:'脸饰'});
  assert.equal(empty.gender,'female');
  assert.equal(empty.hasGender,true);
});

test('搜索时装不混合性别，也不影响跨分类的道具结果', () => {
  const catalog = items.map(g=>({...g,name:'同名'+g.name}));
  const page = marketPage(catalog,{category:'服饰',query:'同名',wearer:'male'});
  const results = Array.from({length:page.pages},(_,i)=>marketPage(catalog,{category:'服饰',query:'同名',wearer:'male'},i+1).items).flat();
  assert.ok(results.some(g=>g.category==='服饰' && g.gender==='male'));
  assert.ok(results.some(g=>g.category==='道具'));
  assert.ok(results.every(g=>g.category!=='服饰' || !g.gender || g.gender==='male'));
  const tools = marketPage(catalog,{category:'道具',wearer:'female'});
  assert.equal(tools.hasGender,false);
  assert.equal(tools.total,25);
});
