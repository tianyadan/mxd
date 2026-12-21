import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createArena, type Arena, type Player } from '../assets/scripts/online/arena';
import { duelMap } from '../assets/scripts/online/duel';
import { duelMaps, duelPool } from '../assets/scripts/online/duel-maps';
import { soulTurn, type Gift } from '../assets/scripts/online/duel-souls';
import type { Input, Room } from '../assets/scripts/online/protocol';
import { BattleView } from '../web/battle';
import { restoreSelection } from '../web/duel-items';
import { activeGifts, syncSoul } from '../web/duel-souls';

function battle(size:2|4|8=2) {
  const seats=Array.from('ABCDEFGH'.slice(0,size),id=>({
    id,name:id,weapon:'16',hp:300,damage:100,pet:'03',form:0,outfit:'01',offhand:'02',
  }));
  return createArena(duelMap,1,seats,size,'easy',true,duelMaps.indexOf(duelPool(size)[0]!));
}
function control(arena:Arena) {
  const self=arena.players[0]!;
  self.rage=100;
  const inputs:Input[]=[];
  const view=Object.assign(Object.create(BattleView.prototype),{
    self,arena,active:self,deadline:Infinity,mode:'basic',flying:false,combo:{extra:0,boost:0,fork:false},
    hud:{showConditions(){}},aim:{angle:45,power:10,direction:1},refresh(){},notice(){},
    send:async (input:Input)=>{inputs.push(input);},commit:(input:Input)=>inputs.push(input),
  });
  return {view,self,inputs};
}

test('竞技场三叉、连击及增伤只能追加，切换武器、必杀、飞行和宠物都不会清空组合',()=>{
  for(const size of [2,4,8] as const) {
    const {view,self,inputs}=control(battle(size));
    self.stamina=320;
    view.changeCombo('fork');
    view.changeCombo('plus1');
    view.changeCombo('boost');
    const original={fork:true,extra:1,boost:50};
    view.changeCombo('clear');
    view.select('ultimate');
    view.select('offhand');
    view.useTactic('fly');
    view.castPet('pet');
    assert.deepEqual(view.combo,original);
    assert.equal(view.mode,'basic');
    assert.equal(view.flying,false);
    assert.equal(view.reserved,305);
    assert.equal(inputs.length,0);
    view.start('space');
    view.cancel();
    view.start('space');
    view.release();
    assert.deepEqual(inputs.map(i=>i.type),['charge','cancel','charge','shoot']);
    assert.deepEqual(inputs[2],{type:'charge',skill:'basic',combo:original});
  }
});

test('重连后追加增伤只花剩余体力，不替换已选档位',()=>{
  const {view,self}=control(battle());
  self.stamina=140;
  view.combo.boost=10;
  view.changeCombo('boost');
  assert.deepEqual(view.combo.boost,[10,50]);
  assert.equal(view.reserved,135);
});

test('竞技场必杀允许追加连击，重复按键不能取消必杀或副手',()=>{
  for(const mode of ['ultimate','offhand']) {
    const {view,inputs}=control(battle());
    view.select(mode);
    view.select(mode);
    view.select('basic');
    view.changeCombo('plus2');
    view.changeCombo('clear');
    view.useTactic('fly');
    view.castPet('pet');
    assert.equal(view.mode,mode);
    assert.equal(view.combo.extra,mode==='ultimate'?2:0);
    assert.equal(view.flying,false);
    assert.equal(inputs.length,0);
  }
});

test('免费飞行不占体力，无需携带纸飞机，不能切换、撤销或改用结束回合的道具',()=>{
  const a=battle(4);
  const {self,view,inputs}=control(a);
  self.soulBuff={plane:true};
  self.skills=['heal'];
  self.hp--;
  self.stamina=35;
  const button={hidden:true,disabled:true,textContent:''};
  const root={querySelector:(key:string)=>key==='[data-airlift]'?button:{}} as unknown as HTMLElement;
  syncSoul(root,a,self,false,false);
  assert.equal(button.hidden,false);
  assert.equal(button.disabled,false);
  view.useTactic('fly');
  view.useTactic('fly');
  view.changeCombo('clear');
  view.changeCombo('plus1');
  view.select('ultimate');
  view.useTactic('heal');
  view.castPet('pet');
  assert.equal(view.flying,true);
  assert.equal(view.reserved,0);
  syncSoul(root,a,self,false,true);
  assert.equal(button.disabled,true);
  assert.doesNotMatch(button.textContent,/取消/);
  view.start('space');
  view.release();
  assert.deepEqual(inputs.map(i=>i.type),['charge','fly']);
});

test('刷新只恢复本局本回合的选择，服务端已锁定技能优先于不兼容的本地选择',t=>{
  let saved='';
  const previous=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
    getItem:()=>saved,setItem:(_:string,value:string)=>{saved=value;},
  }});
  t.after(()=>previous?Object.defineProperty(globalThis,'sessionStorage',previous):Reflect.deleteProperty(globalThis,'sessionStorage'));
  const a=battle(),{view,self}=control(a);
  const room=view.room={match:'first'} as Room;
  view.changeCombo('plus2');
  assert.deepEqual(restoreSelection(a,self,room)?.combo,view.combo);
  assert.equal(restoreSelection(a,self,{...room,match:'second'}),undefined);
  assert.equal(restoreSelection({...a,turn:a.turn+1},self,room),undefined);
  room.chargingCombo={extra:1,boost:0,fork:false};
  room.chargingSkill='ultimate';
  assert.deepEqual(restoreSelection(a,self,room),{combo:room.chargingCombo,mode:'ultimate',flying:false});
});

test('2v2 和 4v4 的灵魂与存活队友看到同一组助战图标，即刻与持续技能不重复，敌方不可见',()=>{
  for(const size of [4,8] as const) {
    const a=battle(size),actor=a.players[0]!,rival=a.players[1]!;
    const souls=a.players.filter((_,i)=>i>0 && i%2===0);
    for(const p of souls) p.hp=0;
    actor.hp=1;
    soulTurn(a);
    const pairs:Gift[][]=[['boost50','guide'],['nuke','ward'],['heal','hide']];
    for(const [i,p] of souls.entries()) {
      p.spirit=10;
      for(const gift of pairs[i]!) act(a,p.id,{type:'soulGift',gift});
    }
    const expected=pairs.slice(0,souls.length).flat();
    const icons=(viewer:Player)=>[...activeGifts(a,actor,viewer)];
    for(const p of [actor,...souls]) assert.deepEqual(icons(p),expected);
    assert.deepEqual(icons(rival),[]);
    a.turn++;
    assert.deepEqual(icons(actor),size===4?['boost50','guide']:['boost50','guide','nuke']);
    delete actor.soulBuff;
    assert.deepEqual(icons(actor),[]);
  }
});
