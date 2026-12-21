import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createArena, type ArenaAction } from '../assets/scripts/online/arena';
import { defaultSkills, tactics } from '../assets/scripts/online/arena-data';
import { duelMap } from '../assets/scripts/online/duel';
import { fighter, newProfile } from '../assets/scripts/online/progression';
import { tacticInfo, tacticMaxLevel, type TacticId } from '../assets/scripts/online/tactics';
import { BattleView } from '../web/battle';
import { tacticButtonState } from '../web/battle-hud';
import { equipTactic, fieldKit } from '../web/field-kit';
import { tile } from '../web/skill-art';

test('道具整备的图标各不相同，快捷槽与匹配锁定均来自当前房间',()=>{
  const p=newProfile('春星');
  const ids=Object.keys(tactics) as TacticId[];
  const html=fieldKit(p);
  assert.match(html,/data-kit="guide"/);
  assert.equal((html.match(/class="fk-item"/g)??[]).length,ids.length);
  assert.equal(new Set(ids.map(id=>tile(id))).size,ids.length);
  assert.notEqual(tile('enrage'),tile('ultimate'));
  for(const id of ids) assert.ok(html.includes(tile(id)) && html.includes(tactics[id]));
  assert.match(html,/携带到 C/);
  p.tacticLevels={teamHeal:tacticMaxLevel};
  p.skills=['teamHeal','enrage','cleanse'];
  const full=fieldKit(p);
  assert.ok(full.includes(tacticInfo('teamHeal',tacticMaxLevel).description));
  assert.match(full,/已满级/);
  const locked=fieldKit(p,['fly','hide','weaken'],true);
  assert.match(locked,/不限次数/);
  assert.match(locked,/匹配中/);
  assert.doesNotMatch(locked,/data-kit="(equip|preview|confirm)"/);
});

test('引导在战斗道具栏显示升级后的体力和生效状态，发射后恢复冷却提示',()=>{
  const p=newProfile('春星');
  p.skills=equipTactic(defaultSkills(),'guide',2);
  p.tacticLevels={guide:3};
  assert.match(fieldKit(p),/引导 3 级，已携带到 C/);
  const a=createArena(duelMap,1,[fighter(p,'A'),fighter(p,'B')],2,'easy',true,0);
  const self=a.players.find(q=>q.id===a.active)!;
  const state=(reserved=0)=>tacticButtonState(a,self,'guide',reserved,false,false);
  assert.equal(state().cost,tacticInfo('guide',3).cost);
  assert.match(state(self.stamina-state().cost+1).reason,/体力/);
  act(a,self.id,{type:'tactic',id:'guide'});
  assert.equal(state().status,'引导中');
  act(a,self.id,{type:'shoot',angle:48,power:46});
  assert.match(state().status,/冷却/);
});

test('移动、交换、卸下和替换道具不修改原有的三槽配置',()=>{
  const slots=defaultSkills();
  assert.deepEqual(equipTactic(slots,'fly',2),['','hide','fly']);
  assert.deepEqual(equipTactic(slots,'fly',1),['hide','fly','']);
  assert.deepEqual(equipTactic(slots,'hide',1),['fly','','']);
  assert.deepEqual(equipTactic(slots,'heal',0),['heal','hide','']);
  assert.deepEqual(slots,defaultSkills());
});

for(const duel of [false,true]) test((duel?'竞技场锁定':'副本可取消')+'纸飞机，按升级后价格预留体力，激怒补充怒气',()=>{
  const p=newProfile('春星');
  p.skills=['enrage','fly','teamHeal'];
  p.tacticLevels={enrage:3,fly:5};
  const arena=createArena(duel?duelMap:'first-seed',1,[fighter(p,'A'),fighter(p,'B')],2,'easy',duel,0);
  const self=arena.players.find(hero=>hero.id===arena.active)!;
  self.rage=0;
  const calls:ArenaAction[]=[], messages:string[]=[];
  const view=Object.assign(Object.create(BattleView.prototype),{
    arena,self,hud:{},deadline:Infinity,mode:'basic',combo:{extra:0,fork:false,boost:0},
    refresh(){},notice(text:string){messages.push(text);},
    commit(action:ArenaAction){calls.push(action);act(arena,self.id,action);},
  });
  const info=tacticInfo('enrage',3);
  const state=(id:TacticId,reserved=0)=>tacticButtonState(arena,self,id,reserved,false,false);
  assert.match(state('enrage',self.stamina-info.cost+1).reason,/体力/);
  assert.ok(state('teamHeal').endsTurn);
  assert.match(state('teamHeal').reason,/已满/);
  view.useTactic('enrage');
  assert.deepEqual(calls,[{type:'tactic',id:'enrage'}]);
  assert.equal(self.rage,info.value);
  assert.equal(state('enrage').label,tactics.enrage+'×'+(info.limit-1));
  assert.equal(state('enrage').status,'冷却 '+info.cooldown);
  view.useTactic('enrage');
  assert.match(messages[0]!,/冷却/);
  view.useTactic('fly');
  assert.equal(view.flying,true);
  assert.equal(view.reserved,tacticInfo('fly',5).cost);
  const fly=tacticButtonState(arena,self,'fly',view.reserved,true,false);
  assert.equal(fly.cancel,!duel);
  assert.equal(fly.label.includes('取消'),!duel);
  view.useTactic('fly');
  assert.equal(view.flying,duel);
  assert.equal(calls.length,1);
  self.tacticUses!.enrage!.used=info.limit;
  assert.equal(state('enrage').status,'已用完');
});
