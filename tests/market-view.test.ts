import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultCatalog } from '../assets/scripts/online/market';
import { marketPage } from '../web/market-view';

const items = defaultCatalog().items.filter(g => g.shop && g.listed);

test('商城只取当前页的六件商品，尾页不重复，目录缩减后回到有效页', () => {
  const filter = { category:'道具' };
  const first = marketPage(items,filter);
  assert.deepEqual(first.items.map(g=>g.key),['genderCard','potion:1','potion:2','potion:3','potion:4','potion:5']);
  assert.deepEqual([first.page,first.pages,first.total],[1,2,9]);
  const last = marketPage(items,filter,2);
  assert.deepEqual(last.items.map(g=>g.key),['material:sand','material:stones','trainingPotion']);
  const fewer = marketPage(items.filter(g=>g.kind!=='material' && g.kind!=='trainingPotion'),filter,2);
  assert.deepEqual([fewer.page,fewer.pages,fewer.items.length],[1,1,6]);
});

test('搜索跨分类，品质、性别和子类先于分页生效，没有匹配结果时不返回商品', () => {
  const category = '服饰';
  const potions = marketPage(items,{category,query:'经验药水'});
  assert.deepEqual(potions.items.map(g=>g.key),['potion:1','potion:2','potion:3','potion:4','potion:5']);
  assert.deepEqual(marketPage(items,{category:'道具',filter:'修炼药水'}).items.map(g=>g.key),['trainingPotion']);
  const suits = marketPage(items,{category,filter:'套装',gender:'female',grade:'传说'});
  assert.deepEqual(suits.items.map(g=>g.key),['outfit:26','outfit:06']);
  const none = marketPage(items,{category,query:'不存在的商品'},12);
  assert.deepEqual(none.items,[]);
  assert.equal(none.total,0);
});
