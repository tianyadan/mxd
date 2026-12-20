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

test('道具整备的九张图标各不相同，快捷槽与匹配锁定均来自当前房间',()=>{
  const p=newProfile('春星');
  const ids=Object.keys(tactics) as TacticId[];
  const html=fieldKit(p);
  assert.equal((html.match(/class="fk-item"/g)??[]).length,9);
  assert.equal(new Set(ids.map(id=>tile(id))).size,9);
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

test('移动、交换、卸下和替换道具不修改原有的三槽配置',()=>{
  const slots=defaultSkills();
  assert.deepEqual(equipTactic(slots,'fly',2),['','hide','fly']);
  assert.deepEqual(equipTactic(slots,'fly',1),['hide','fly','']);
  assert.deepEqual(equipTactic(slots,'hide',1),['fly','','']);
  assert.deepEqual(equipTactic(slots,'heal',0),['heal','hide','']);
  assert.deepEqual(slots,defaultSkills());
});

for(const duel of [false,true]) test((duel?'竞技场':'副本')+'道具按键会校验体力，激怒补充怒气，纸飞机可取消且按升级后价格预留体力',()=>{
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
  view.useTactic('fly');
  assert.equal(view.flying,false);
  assert.equal(calls.length,1);
  self.tacticUses!.enrage!.used=info.limit;
  assert.equal(state('enrage').status,'已用完');
});
