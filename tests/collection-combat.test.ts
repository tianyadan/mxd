import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createArena, shotRatio } from '../assets/scripts/online/arena';
import { incoming } from '../assets/scripts/online/arena-enemies';
import { fighter, newProfile, stats } from '../assets/scripts/online/progression';
import { cardEffects, cardDecks, firstCards } from '../assets/scripts/online/cards';
import { duelAim, duelMap, duelMultiplier } from '../assets/scripts/online/duel';
import { prizeList } from '../web/views';
import { profileMarkup, profileTabs } from '../web/battle-profile';

function veteran() {
  const p=newProfile('星辰','female');
  p.level=60;
  p.weapons[p.weapon]!.level=12;
  p.look.hat='01';
  p.pack.studies.card=3;
  return p;
}
const max={level:10,misses:0};
const skills={weapon:10,body:10,hat:10};

test('战斗页只公开出战卡，套牌、旧卡与铁匠铺叠加一次，换卡后旧战局快照不变',()=>{
  const p=veteran(), base=stats(p);
  const cards=p.cards=firstCards();
  cards.souls=8161;
  cards.collection['5-1']={quality:0,level:1};
  for(const [i,spec] of cardDecks[0]!.cards.entries()) {
    cards.slots[i]=spec.id;
    cards.collection[spec.id]={quality:2,level:12};
  }
  p.smith={'inlay.bird':{level:2,misses:0},'gild.body':{level:1,misses:0},'awaken.weapon':max};
  const player=createArena('first-seed',1,[fighter(p,'me')]).players[0]!;
  const equipped=player.display!.cards!;
  assert.equal(equipped.length,5);
  const total=cardEffects(equipped);
  assert.equal(player.attack,base.attack+total.attack+6);
  assert.equal(player.defense,base.defense+total.defense+6);
  assert.equal(player.agility,base.agility+total.agility);
  assert.equal(player.hp,base.hp+total.hp+60);
  assert.equal(player.luck,base.luck+total.luck);
  assert.equal(player.gilded?.body,true);
  const tab=profileTabs.indexOf('卡牌');
  const view=profileMarkup(player,tab);
  assert.match(view,/五大神器 5 件/);
  assert.match(view,/守林者卡 防御 \+3/);
  assert.match(profileMarkup(player),/武器启灵.*必杀伤害 \+10%.*衣服镀金/s);
  assert.doesNotMatch(JSON.stringify(player),/souls|collection|misses|supplies|5-1"/);
  assert.doesNotMatch(view,/8161|undefined|卡魂升级/);
  cards.slots[0]=null;
  cards.collection['relic-1']!.level=15;
  assert.equal(profileMarkup(player,tab),view);
  assert.doesNotMatch(profileMarkup({...player,id:'bot:2'},tab),/五大神器/);
});

test('启灵强化必杀，衣帽分别减免直伤与暴击额外伤害，PVE 预告和 PVP 结算均生效',()=>{
  const p=veteran();
  p.smith={'awaken.weapon':max,'awaken.body':max,'awaken.hat':max};
  const hero=fighter(p,'me');
  assert.deepEqual(hero.awakened,skills);
  assert.equal(shotRatio(p.weapon,'basic',undefined,hero),shotRatio(p.weapon,'basic'));
  assert.equal(shotRatio(p.weapon,'ultimate',undefined,hero),shotRatio(p.weapon,'ultimate')*1.1);
  const field=createArena('first-seed',1,[hero]);
  const user=field.players[0]!, enemy=field.targets[0]!;
  const source=enemy.id;
  const intent={source,target:'me',amount:1000,radius:0,x:0,text:'命中'};
  const bare={...user,awakened:undefined}, hat={...user,awakened:{...skills,body:0}};
  enemy.behavior='ranged';
  enemy.crit=0;
  enemy.luck=0;
  assert.equal(incoming(field,bare,intent),incoming(field,hat,intent));
  assert.ok(Math.abs(incoming(field,user,intent)-.95*incoming(field,bare,intent))<1);
  enemy.crit=9999;
  field.round=1;
  assert.ok(incoming(field,user,intent)<incoming(field,hat,intent));
  assert.ok(incoming(field,hat,intent)<incoming(field,bare,intent));
  assert.equal(duelMultiplier({},{awakened:skills},0,false),.95);
  assert.equal(duelMultiplier({},{awakened:skills},0,true),.95*(1+.35*.7));
});

test('竞技场中相同角色开启武器启灵只提高必杀，衣服降低实际所受伤害且仍遵循单回合限额',()=>{
  function duel(skill:'basic'|'ultimate',boost=false,guard=false) {
    const half=fighter(newProfile('星环','male'),'A');
    const a=createArena(duelMap,1,[{...half,awakened:boost?skills:undefined},
      {...half,id:'B',awakened:guard?skills:undefined}],2,'easy',true);
    delete a.terrain;
    a.width=1280;
    a.wind=0;
    a.critSeed=1234;
    a.players.forEach((u,i)=>{u.x=i?1050:230;u.facing=i?-1:1;u.rage=100;delete u.y;});
    act(a,'A',{type:'shoot',...duelAim(a)!,skill});
    const target=a.players[1]!;
    const dealt=target.maxHp-target.hp;
    assert.equal(dealt,a.lastShot?.damage);
    assert.ok(dealt>0 && dealt<=Math.round(target.maxHp*(skill==='basic'?.36:.48)));
    return dealt;
  }
  assert.equal(duel('basic'),duel('basic',true));
  assert.ok(duel('basic',true,true)<duel('basic',true));
  assert.ok(duel('ultimate',true)>duel('ultimate'));
});

test('远征补给预览与独立翻卡分开，展示主题、药水、材料和各自的等级门槛',()=>{
  const hard=prizeList([[],[]],2,'snow-observatory','hard');
  assert.match(hard,/15 级起 ×3.*霜羽卡盒/s);
  assert.match(hard,/25 级起 ×8.*修炼药水/s);
  assert.match(hard,/30 级起 ×3.*启灵珠/s);
  assert.match(hard,/4 种随机 1 种/);
  const normal=prizeList([[],[]],2,'sky-harbor','normal');
  assert.match(normal,/15 级起 ×2.*星轨卡盒/s);
  assert.doesNotMatch(normal,/四象|朱雀石|霜羽卡盒/);
  assert.doesNotMatch(prizeList([[],[]],1,'snow-observatory','hard'),/霜羽卡盒|随机 1 种/);
});
