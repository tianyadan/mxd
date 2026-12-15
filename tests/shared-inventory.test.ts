import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultCatalog,maxSaleRows} from '../assets/scripts/online/market';
import {Batch,groupStacks,allowedSale,type Entry} from '../client/batch';

const sand=defaultCatalog().items.find(i=>i.key==='material:sand')!;
const entry=(bound=false,count=3,slot?:number,lock?:string):Entry=>({
  item:sand,row:{key:sand.key,bound,count,slot,lock},
});

test('跨页勾选保留同物品的绑定分组和每个备用格，取消本页不影响前一页',()=>{
  const basket=new Batch('a',12);
  basket.toggle([entry(false,3),entry(true,5),entry(false,1,0),entry(false,1,-1)]);
  assert.equal(basket.size,3);
  const second=[entry(false,1,1),entry(false,1,2),entry(false,1,3,'已装备')];
  basket.toggle(second);
  assert.equal(basket.size,5);
  assert.equal(basket.total,11*sand.sell);
  basket.toggle(second);basket.toggle([entry(true,5)]);
  assert.deepEqual(basket.lines(),[
    {key:sand.key,bound:false,count:3,slot:undefined},
    {key:sand.key,bound:false,count:1,slot:0},
  ]);
  assert.ok(!basket.valid('b',12)&&!basket.valid('a',13)&&basket.valid('a',12));
});
test('全选跳过锁定与无价物品，超出出售上限时不产生半页选择',()=>{
  const basket=new Batch('p',0);
  const unavailable=entry();unavailable.item={...sand,sell:0};
  assert.ok(!allowedSale(unavailable));
  basket.toggle(Array.from({length:maxSaleRows-1},(_,i)=>entry(false,1,i)));
  assert.equal(basket.toggle([entry(false,1,444),entry(false,1,445)]),false);
  assert.equal(basket.size,maxSaleRows-1);
});
test('整理清单只包含存在两种绑定状态的可叠加物品',()=>{
  const other=entry(false,7);other.row.key='material:stones';
  const mixed=groupStacks([entry(true,5),entry(false,6),other,entry(true,1,2)]);
  assert.equal(mixed.length,1);
  assert.equal(mixed[0]!.free,6);
  assert.equal(mixed[0]!.bound,5);
});
