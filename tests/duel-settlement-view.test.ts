import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Room } from '../assets/scripts/online/protocol';
import { duelCardsMarkup, duelPrizeMarkup, duelVerdictMarkup } from '../web/settlement';

const room={match:'test-match',seats:[{id:'a',name:'甲<&'},{id:'b',name:'不能显示在左栏'}],
  duelSettlement:{introMs:0,pickMs:5000,xp:40,gold:100},
  arena:{duel:{winner:'a'},players:[{id:'a',name:'甲<&',team:0},{id:'b',name:'不能显示在左栏',team:1}]}} as unknown as Room;

test('竞技结算只展示自己的角色与基础奖励，且有九张未翻开的牌',()=>{
  const html=duelCardsMarkup(room,'a');
  assert.equal([...html.matchAll(/data-go="flip:[0-8]"/g)].length,9);
  assert.match(html,/甲&lt;&amp;/);
  assert.doesNotMatch(html,/不能显示在左栏/);
  assert.ok(html.includes('经验</span><b>+40'));
  assert.ok(html.includes('金币</span><b>+100'));
});

test('战果标识按本账号区分胜负，翻牌不渲染未选中的内容',()=>{
  assert.match(duelVerdictMarkup(room,'a'),/winner.*胜利/);
  assert.match(duelVerdictMarkup(room,'b'),/loser.*失败/);
  const prize={name:'金币',count:3,art:'coin'};
  assert.equal(duelPrizeMarkup(prize,'a'),'');
  assert.match(duelPrizeMarkup({...prize,owner:'a'},'a'),/>我<.*金币 ×3/);
  assert.match(duelPrizeMarkup({...prize,owner:'b',ownerName:'乙<&'},'a'),/对手 · 乙&lt;&amp;.*金币 ×3/);
});
