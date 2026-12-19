import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { act, createArena } from '../assets/scripts/online/arena';
import { distanceUnit } from '../assets/scripts/online/arena-aim';
import { fighter, newProfile, stats } from '../assets/scripts/online/progression';
import { addOrnament } from '../assets/scripts/online/pack';
import { BattleView } from '../web/battle';
import { hpFraction, lossConditions, windLabel } from '../web/battle-hud';
import { frameRatio, nearHome } from '../web/battle-map';
import { profileMarkup, profileTabs } from '../web/battle-profile';
import { firstTraining, trainingBonus, trainingNames, trainingStats } from '../assets/scripts/online/training';

const self = fighter(newProfile('小星'), 'self');
const friend = fighter(newProfile('小雨'), 'friend');

test('换风、换目标和重连都保留各座位上一发的实际角度，不重新锁定', () => {
  const a = createArena('first-seed',3,[self,friend]);
  act(a, a.active, { type:'shoot', angle:53, power:15, direction:1 });
  act(a, a.active, { type:'shoot', angle:40, power:15, direction:-1 });
  a.recommended = 'boss';
  a.wind = -8;
  for (const p of structuredClone(a.players)) {
    const view = Object.assign(Object.create(BattleView.prototype), {
      active:p, arena:a, assistAim:true, target:'boss', auto:true,
      choose() { assert.fail('不应重算推荐角度'); },
    });
    view.restoreAim();
    assert.deepEqual(view.aim,p.lastAim);
    assert.equal(view.aim.angle, p.id==='self' ? 53 : 40);
    assert.equal(view.auto,false);
    assert.equal(view.target,'');
  }
});

test('风向取地图方向，风力取绝对值，静风不指向任一方', () => {
  assert.deepEqual(windLabel(8),{arrow:'➜',direction:'向右',magnitude:'0.8'});
  assert.deepEqual(windLabel(-15),{arrow:'⬅',direction:'向左',magnitude:'1.5'});
  assert.equal(windLabel(0).direction,'无风');
});

test('开场和回合面板按关卡列出真实失败条件，跨关共享回合上限', () => {
  const a = createArena('snow-observatory',2,[self]);
  a.roundOffset = 18;
  a.limit = 182;
  assert.match(lossConditions(a)[1]!, /200/);
  assert.match(lossConditions(a)[2]!, /7 回合.*冰笼/);
  assert.match(lossConditions(createArena('sky-harbor',2,[self]))[2]!, /飞船/);
  assert.match(lossConditions(createArena('mushroom-crossing',2,[self]))[2]!, /蘑菇车/);
  assert.match(lossConditions(createArena('sand-workshop',1,[self]))[2]!, /积沙/);
  assert.equal(lossConditions(createArena('sand-workshop',2,[self])).length,2);
});

test('小地图宽度按十距视口计算，十一距地图可平移且不被吸回起点', () => {
  for (const n of [10,11,13,18,20]) assert.equal(frameRatio(n*distanceUnit),10/n);
  assert.equal(nearHome(11*distanceUnit,0,0),true);
  assert.equal(nearHome(11*distanceUnit,0.5*distanceUnit,0),false);
  assert.equal(nearHome(11*distanceUnit,distanceUnit,0),false);
});

test('脚下血条按实际生命填充，自己、队友和首领分别使用绿蓝红', () => {
  const a = createArena('first-seed',3,[self,friend]);
  const ctx = createCanvas(150,30).getContext('2d');
  const view = Object.assign(Object.create(BattleView.prototype),{ctx,selfId:'self',arena:a});
  const boss = a.targets.find(t=>t.kind==='boss')!;
  const colors = [[82,237,70],[41,165,255],[255,57,38]];
  for (const [i,unit] of [...a.players,boss].entries()) {
    unit.hp = unit.maxHp/2;
    assert.equal(hpFraction(unit),.5);
    view.healthBar(unit,75,10);
    assert.deepEqual(Array.from(ctx.getImageData(64,19,1,1).data).slice(0,3),colors[i]);
    assert.deepEqual(Array.from(ctx.getImageData(85,19,1,1).data).slice(0,3),[53,23,9]);
  }
  view.arena=createArena('snow-observatory',1,[self,friend],2,'easy',true);
  view.self=view.arena.players[0];
  view.healthBar(view.arena.players[1],75,10);
  assert.deepEqual(Array.from(ctx.getImageData(64,19,1,1).data).slice(0,3),colors[2]);
  view.arena = createArena('snow-observatory',1,[self,friend,{...self,id:'ally'},{...friend,id:'rival'}],4,'easy',true);
  view.self = view.arena.players[0];
  for (const p of view.arena.players.slice(1)) {
    view.healthBar(p,75,10);
    assert.deepEqual(Array.from(ctx.getImageData(64,19,1,1).data).slice(0,3),colors[p.team===view.self.team?1:2]);
  }
});

test('战斗与背包资料仅含公开属性、当前状态和已穿戴物品，无法触发编辑', () => {
  const profile = newProfile('甲<&乙');
  addOrnament(profile.pack,'phoenix');
  addOrnament(profile.pack,'ruby');
  profile.pack.worn.flight = 'phoenix';
  profile.level=20;
  profile.pack.studies.jewel = 2;
  const baseDamage=stats(profile).damage;
  const p = createArena('first-seed',1,[fighter(profile,'seat')]).players[0]!;
  p.shield = 2;
  profile.pack.studies.jewel = 0;
  assert.deepEqual(Object.keys(p.display!).sort(),['baseDamage','level','petLevel','power','studies','worn','xp']);
  assert.equal(p.display!.baseDamage,baseDamage);
  assert.ok(profileMarkup(p,0).includes('伤害<b>'+baseDamage+'</b>'));
  assert.deepEqual(p.display!.worn,{flight:'phoenix'});
  assert.match(profileMarkup(p), /减伤/);
  assert.match(profileMarkup(p), /甲&lt;&amp;乙/);
  assert.match(profileMarkup(p,0), /流金火凤/);
  assert.match(profileMarkup(p,1), /赤焰宝珠.*Lv.2/s);
  for (let tab=-1;tab<profileTabs.length;tab++) {
    assert.doesNotMatch(profileMarkup(p,tab), /data-go|<input|<form|绯红戒指|卸下|穿戴|undefined/);
  }
});

test('战斗资料只展示五项修炼等级与加成，旧版步法单列，机器人资料保持隐藏', () => {
  const tab = profileTabs.indexOf('修炼');
  const profile = newProfile('小雨');
  profile.pack.studies.train = 2;
  profile.level = 24;
  const snapshot = () => createArena('first-seed',1,[fighter(profile,'seat')]).players[0]!;
  assert.match(profileMarkup(snapshot(),tab), /25 级开放修炼.*疾风步法 Lv.2.*敏捷 \+300/);
  profile.level = 25;
  assert.match(profileMarkup(snapshot(),tab), /攻击 0级/);
  const levels = { attack:3, defense:6, hp:4, luck:7, agility:5 };
  profile.training = firstTraining();
  for (const stat of trainingStats) profile.training.tracks[stat].level = levels[stat];
  const p = snapshot();
  profile.training.tracks.attack.level++;
  assert.deepEqual(p.display?.training,levels);
  const markup = profileMarkup(p,tab);
  for (const stat of trainingStats) {
    const level = levels[stat];
    assert.ok(markup.includes(trainingNames[stat]+' '+level+'级'));
    assert.ok(markup.includes('<span>+'+trainingBonus(stat,level)+'</span>'));
  }
  assert.match(markup,/疾风步法 Lv.2.*敏捷 \+300/);
  assert.doesNotMatch(markup,/药水|一键修炼|<form|<input|data-go|undefined/);
  assert.equal(profileMarkup(p,tab),markup);
  assert.equal(profileMarkup({...p,id:'bot:1'},tab),'<p class="bp-empty">资料已隐藏</p>');
});
