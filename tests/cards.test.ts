import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cardBonuses, cardById, cardCost, cardDecks, cardDungeonPack, cardEffect, cardGroups,
  cardMax, cardPackIds, cardStarter, cardStats, cardUnlock, editCards, equippedCards, firstCards,
  validateCards, type CardAction, type CardPack, type Cards,
} from '../assets/scripts/online/cards';
import { fighter, newProfile, stats, upgradeProfile } from '../assets/scripts/online/progression';
import { dungeons } from '../assets/scripts/online/arena-data';

const fresh=()=>{
  const p=newProfile('小橙','female');
  p.level=cardUnlock;
  p.trade.supplies=Object.fromEntries(cardPackIds.map(id=>['cardPack:'+id,20]));
  return p;
};
const player=()=>({...fresh(),cards:firstCards()});
const open=(pack:CardPack,count:1|10=1)=>({type:'cards',op:'open',pack,count} as const);
const equip=(id:string,slot:number)=>({type:'cards',op:'equip',id,slot} as const);
const remove=(slot:number)=>({type:'cards',op:'remove',slot} as const);
const upgrade=(id:string)=>({type:'cards',op:'upgrade',id} as const);
const starter={type:'cards',op:'starter'} as const;
function rng(...numbers:number[]) {
  return (max:number)=>{
    const n=numbers.shift()!;
    assert.ok(n>=0&&n<max);
    return n;
  };
}

test('15 级后一次性领卡盒，旧守林者卡不清零，拒绝伪造卡片和抽取参数',()=>{
  const p=fresh();
  p.level=14;
  p.pack.studies.card=5;
  for(const a of [starter,open('1'),equip('1-1',1),remove(0),upgrade('1-1')])
    assert.throws(()=>editCards(p,a,rng()),/15/);
  assert.equal(p.cards,undefined);
  p.level=15;
  const before=stats(p);
  assert.deepEqual(editCards(p,starter,rng()),{'cardPack:any':cardStarter});
  assert.deepEqual(stats(upgradeProfile(p)),before);
  assert.throws(()=>editCards(p,starter,rng()),/已领取/);
  const copy=structuredClone(p);
  for(const req of [
    {...starter,id:'2-1'},{...open('any'),quality:2},{...open('any'),id:'relic-0'},
    {...open('any'),count:0},{...open('any'),count:1.5},{...open('any'),count:11},
    {...open('any'),pack:'__proto__'},equip('__proto__',1),equip('relic-0',0),upgrade('constructor'),remove(9),
  ]) assert.throws(()=>editCards(p,req as CardAction,()=>0));
  assert.deepEqual(p,copy);
});

test('六套各 5 张，主副卡与卡池完整，主题只能抽本套，通用盒可抽到全部 30 张',()=>{
  assert.equal(cardDecks.length,6);
  const p=player(), ids=new Set<string>();
  for(const deck of cardDecks) {
    assert.equal(deck.cards.length,5);
    assert.equal(deck.cards.filter(c=>c.main).length,1);
    for(const [i,card] of deck.cards.entries()) {
      editCards(p,open(deck.id),rng(i,0));
      assert.equal(p.cards.last[0]!.id,card.id);
      assert.equal(cardById[card.id],card);
    }
  }
  for(let i=0;i<30;i++) {
    editCards(p,open('any'),rng(i,0));
    ids.add(p.cards.last[0]!.id);
  }
  assert.equal(ids.size,30);
  assert.equal(Object.keys(p.cards.collection).length,30);
  assert.equal(new Set(Object.values(cardById).map(c=>c.art)).size,30);
  assert.deepEqual(dungeons.slice(0,6).map(d=>cardDungeonPack(d.id)),['1','2','3','4','5','any']);
});

test('概率分界、重复转卡魂、保留高品质和等级，10 连与逐张抽取结算相同',()=>{
  const a=player(), b=player(), pack='relic';
  const rolls=[0,74,75,96,97,99,5,75,99,0], id='relic-0';
  const sequence=rolls.flatMap(roll=>[0,roll]);
  assert.deepEqual(editCards(a,open(pack,10),rng(...sequence)),{'cardPack:relic':-10});
  for(const roll of rolls) editCards(b,open(pack),rng(0,roll));
  assert.equal(a.cards.souls,b.cards.souls);
  assert.deepEqual(a.cards.collection,b.cards.collection);
  assert.deepEqual(a.cards.last.map(r=>r.quality),[0,0,1,1,2,2,0,1,2,0]);
  assert.deepEqual(a.cards.last.map(r=>r.souls),[5,20,20,40,40,105,20,40,105,20]);
  assert.equal(a.cards.collection[id]!.quality,2);
  const p=player();
  editCards(p,open(pack),rng(0,1));
  editCards(p,open(pack),rng(0,0));
  editCards(p,upgrade(id),rng());
  editCards(p,equip(id,0),rng());
  editCards(p,open(pack),rng(0,99));
  assert.deepEqual(equippedCards(p),[{id,quality:2,level:1}]);
  assert.equal(p.cards.last[0]!.kind,'promote');
  const before=structuredClone(p);
  assert.throws(()=>editCards(p,open(pack,10),()=>100),/异常/);
  assert.deepEqual(p,before);
});

test('装备主副卡、替换和卸下，同套 2/4/5 张逐档叠加，两套可并存，快照只显示装备',()=>{
  const p=player(), plain=stats(p);
  for(const d of ['1','2'] as const) for(let i=0;i<5;i++) editCards(p,open(d),rng(i,0));
  assert.deepEqual(stats(p),plain);
  assert.equal(fighter(p,'id').display?.cards,undefined);
  assert.throws(()=>editCards(p,equip('1-0',1),rng()),/对应/);
  assert.throws(()=>editCards(p,equip('1-1',0),rng()),/对应/);
  for(let i=0;i<5;i++) {
    editCards(p,equip('1-'+i,i),rng());
    assert.equal(cardBonuses(equippedCards(p)).length,[0,1,1,2,3][i]);
  }
  assert.throws(()=>editCards(p,equip('1-1',3),rng()),/出战/);
  const bonus=cardStats(p), f=fighter(p,'id');
  assert.deepEqual(bonus,{attack:2,defense:6,hp:84,agility:20,luck:2});
  for(const k of ['attack','defense','hp','agility','luck'] as const) assert.equal(f[k],plain[k]+bonus[k]);
  assert.deepEqual(f.display?.cards,equippedCards(p));
  assert.ok(stats(p).power>plain.power);
  editCards(p,equip('2-1',1),rng());
  editCards(p,equip('2-2',2),rng());
  assert.equal(cardGroups(equippedCards(p)).filter(g=>g.active.length).length,2);
  for(let i=0;i<5;i++) editCards(p,remove(i),rng());
  assert.deepEqual(stats(p),plain);
  assert.equal(Object.keys(p.cards.collection).length,10);
});

test('消耗卡魂逐级升级，30 级封顶，各品质都高于前一档，每次升级均涨属性',()=>{
  const p=player();
  editCards(p,open('2'),rng(0,74));
  const id='2-0';
  assert.throws(()=>editCards(p,upgrade(id),rng()),/卡魂不足/);
  p.cards.souls=700;
  for(let i=0;i<cardMax;i++) {
    assert.equal(cardCost(i),[10,20,40][Math.floor(i/10)]);
    editCards(p,upgrade(id),rng());
    assert.equal(p.cards.collection[id]!.level,i+1);
  }
  assert.equal(p.cards.souls,0);
  assert.throws(()=>editCards(p,upgrade(id),rng()),/满级/);
  for(const {id,stat} of Object.values(cardById)) {
    for(let quality=0;quality<3;quality++) {
      const effect=cardEffect({id,quality,level:5});
      if(quality) assert.ok(effect[stat]>cardEffect({id,quality:quality-1,level:5})[stat]);
      assert.ok(effect.hp>cardEffect({id,quality,level:4}).hp);
    }
  }
});

test('无效品质、卡位、等级与卡魂存档均无法读取',()=>{
  const valid=player();
  editCards(valid,open('1'),rng(1,43));
  editCards(valid,equip('1-1',1),rng());
  validateCards(valid.cards);
  const corruptions:((b:Cards)=>void)[]=[
    b=>b.collection['1-1']!.quality=3,b=>b.collection['1-1']!.level=31,
    b=>b.slots[0]='1-1',b=>b.slots[2]='1-1',b=>b.slots[3]='1-2',b=>b.slots.pop(),
    b=>b.souls=-1,b=>b.last[0]!.id='constructor',
  ];
  for(const spoil of corruptions) {
    const p=structuredClone(valid);
    spoil(p.cards);
    assert.throws(()=>upgradeProfile(p),/卡牌存档/);
  }
});
