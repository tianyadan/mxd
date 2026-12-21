import { test } from 'node:test';
import assert from 'node:assert/strict';
import { farmRequest } from '../server/farm';
import { Store } from '../server/store';
import { dialogView, fieldView, type Selection } from '../web/farm-view';
import { gachaView } from '../web/farm-gacha';

const selection:Selection={page:'',plot:1,item:0,amount:1,pet:'01',eating:false,gacha:{currency:'coins'}};

test('成熟作物在自家和访客视角先展示地块信息，给出不同的操作入口',async t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const id=store.authenticate(await store.register('杏子','123456','female'));
  const board=farmRequest(store,id,{});
  const profile=store.profile(id);
  const own=fieldView(board,selection,board.now,profile);
  assert.match(own,/2 号地 · 胡萝卜 · 沃土/);
  assert.match(own,/data-farm="harvest"/);
  assert.match(own,/data-farm="gacha"/);
  assert.doesNotMatch(own,/领养|data-farm="adopt"|data-farm="steal"/);
  const guest={...board,home:undefined};
  const visit=fieldView(guest,selection,board.now,profile);
  assert.match(visit,/data-farm="steal"/);
  assert.doesNotMatch(visit,/data-farm="(?:harvest|gacha|land)"/);
  const wild=fieldView(guest,{...selection,plot:0},board.now,profile);
  assert.match(wild,/1 号地 · 荒地/);
  assert.doesNotMatch(wild,/data-farm="(?:land|steal)"/);
});

test('奖池按配置展示数量和概率，十连显示总价，余额不足禁用，钻石确认与结果分开',async t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const id=store.authenticate(await store.register('橘子','123456','male'));
  const h=farmRequest(store,id,{}).home!;
  h.gacha.coins.price=8;
  h.gacha.coins.rewards[0]!.weight=60;
  h.gacha.coins.rewards[1]!.weight=40;
  const coins=gachaView(h,{currency:'coins'});
  assert.match(coins,/60%/);
  assert.match(coins,/40%/);
  assert.match(coins,/data-farm="draw:10"[^>]*80 农场币" disabled/);
  assert.doesNotMatch(coins,/data-farm="draw:1"[^>]*disabled/);
  h.diamonds=90;
  h.gacha.diamonds.price=7;
  h.eggDraws=8;
  const diamonds=gachaView(h,{currency:'diamonds'});
  assert.match(diamonds,/再扭 2 次必得四星蛋/);
  assert.match(diamonds,/egg03.webp/);
  assert.doesNotMatch(coins,/必得四星蛋/);
  const confirm=gachaView(h,{currency:'diamonds',confirm:10});
  assert.match(confirm,/本次必得一枚随机四星宠物蛋/);
  assert.match(confirm,/花费 <strong>70<\/strong> 钻石/);
  assert.match(confirm,/扣款后剩余 20 钻石/);
  assert.match(confirm,/data-farm="confirm"/);
  const result=gachaView(h,{currency:'diamonds',result:{
    currency:'diamonds',cost:70,mailed:true,rewards:Array(10).fill({key:'material:stones',count:3}),
  }});
  assert.equal(result.match(/class="fm-prize"/g)?.length,10);
  assert.match(result,/进阶石 × 30/);
  assert.match(result,/邮箱/);
  assert.doesNotMatch(result,/data-farm="draw:/);
  const egg=gachaView(h,{currency:'diamonds',result:{
    currency:'diamonds',cost:7,mailed:false,rewards:[{key:'egg:03-4',count:1}],
  }});
  assert.match(egg,/data-rare="true"/);
  assert.match(egg,/egg03-4.webp/);
  assert.match(egg,/背包 → 道具/);
  assert.doesNotMatch(egg,/宠物 → 孵化/);
});

test('农场入口、手册和空状态统一称为宠物',async t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const id=store.authenticate(await store.register('杏仁','123456','female'));
  const board=farmRequest(store,id,{});
  board.home!.pets['01']={level:1,xp:0,stars:1,active:0};
  const dock=fieldView(board,{...selection,plot:-1},board.now,store.profile(id));
  assert.match(dock,/data-farm="pets" class="fm-icon"[^>]*><img[^>]*><b>宠物<\/b>/);
  const help=dialogView(board,{...selection,page:'help'});
  const empty=dialogView(board,{...selection,page:'pets',pet:''});
  assert.doesNotMatch(dock+help+empty,/伙伴/);
  assert.match(empty,/还没有宠物/);
});
