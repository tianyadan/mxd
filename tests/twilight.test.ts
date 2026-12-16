import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, aim, bossStage, createArena, dungeonFor, encounterArt, isFinal, nextStage, sceneKey, stageOrder,
  type Arena, type Difficulty, type Stage } from '../assets/scripts/online/arena';
import { bossGuarded, bossHealth } from '../assets/scripts/online/encounter';
import { strike } from '../assets/scripts/online/arena-enemies';
import { refresh } from '../assets/scripts/online/arena-rules';
import { lossConditions } from '../web/battle-hud';
import { npcWarning } from '../web/battle-dialogue';

const id='twilight-warden';
const player={id:'a',name:'夏',hp:900,weapon:'16',pet:'',outfit:'01',damage:220,form:0};
const scene=(difficulty:Difficulty,stage:Stage)=>createArena(id,stage,[player],1,difficulty);
const pass=(a:Arena)=>act(a,a.active,{type:'skip'});
function hit(a:Arena,id=a.recommended) {
  const solution=aim(a,id);
  assert.ok(solution,'无法击中 '+id);
  act(a,a.active,{type:'shoot',...solution});
  assert.equal(a.lastShot!.hit,id);
}
function gate(a:Arena) {
  const boss=a.targets.find(t=>t.id==='boss')!;
  strike(a,boss,50000);
  refresh(a);
  assert.equal(a.phase,2);
  assert.ok(boss.guarded && bossGuarded(a));
  assert.equal(strike(a,boss,50000),0);
  pass(a);
  return boss;
}

test('暮光守林者 · 三条路线互相隔离，只有最后一关给整本奖励',()=>{
  for(const [difficulty,count] of [['easy',2],['normal',3],['hard',4]] as const) {
    const d=dungeonFor(id,difficulty);
    assert.equal(d.stages.length,count);
    assert.deepEqual(stageOrder(d),stageOrder(dungeonFor(id),difficulty));
    assert.equal(d.deck.length,count);
    for(const stage of stageOrder(d)) {
      const a=scene(difficulty,stage);
      assert.equal(isFinal(a),stage===count);
      assert.equal(nextStage(a),stage<count?stage+1:undefined);
      assert.equal(bossStage(a),a.targets.some(t=>t.kind==='boss'));
      assert.equal(a.width,d.distances[stage-1]!*128);
      assert.ok(!sceneKey(d,stage,difficulty==='hard').includes('undefined'));
    }
  }
  assert.throws(()=>scene('normal',4),/找不到关卡/);
  assert.throws(()=>scene('easy',3),/找不到关卡/);
  assert.equal(scene('easy',2).targets[0]!.name,'暮光守林者');
  assert.equal(sceneKey(dungeonFor(id,'normal'),2,false),'stage/03-firefly');
  assert.equal(sceneKey(dungeonFor(id,'hard'),2,true),'stage/03-briar');
});

test('流萤按近远中点亮，栈道每轮仅在未破核时损失一格，重连不重复结算',()=>{
  const a=scene('normal',2);
  hit(a,'glade1');
  assert.equal(a.progress,0);
  for(const n of [0,2,1]) hit(a,'glade'+n);
  assert.equal(a.status,'won');
  const b=scene('hard',2);
  assert.ok(lossConditions(b).some(m=>m.includes('栈道')));
  for(let i=0;i<10;i++) refresh(b);
  assert.equal(b.durability,4);
  hit(b); assert.equal(b.durability,4);
  const copy=JSON.parse(JSON.stringify(b));
  for(const state of [copy,b]) for(let n=0;n<4;n++) pass(state);
  assert.deepEqual(JSON.parse(JSON.stringify(copy)),JSON.parse(JSON.stringify(b)));
  assert.equal(b.status,'lost');
  assert.match(b.message,/栈道坍塌/);
});

test('月翎枭王 · 困难版强化生命和护甲，双落点，双月印，鸣钟可打断',()=>{
  const normal=scene('normal',3),hard=scene('hard',3);
  assert.equal(encounterArt(hard),encounterArt(normal));
  const [owl,elder]=[normal.targets[0]!,hard.targets[0]!];
  assert.equal(owl.name,'月翎枭王');
  assert.equal(owl.maxHp,1238);
  assert.equal(elder.maxHp,1485);
  assert.ok(elder.armor!>owl.armor! && elder.pierce!>owl.pierce!);
  assert.equal(hard.intents.length,2);
  assert.notEqual(hard.intents[0]!.x,hard.intents[1]!.x);
  assert.equal(normal.intents.length,1);
  assert.ok(npcWarning(hard,0)?.lines.some(line=>line.includes('羽')));
  pass(hard);pass(hard);
  assert.equal(hard.intents[0]?.text,'午夜鸣钟');
  assert.equal(hard.intents[0]?.all,true);
  hit(hard);assert.equal(hard.intents.length,0);
  for(const a of [normal,hard]) {
    gate(a);
    hit(a);
    if(a===hard) {assert.ok(bossGuarded(a));hit(a);}
    assert.equal(a.phase,3);assert.equal(bossGuarded(a),false);
  }
});

test('烬冠棘龙 · 火坑原地复燃、冷泉救场、三次破心减弱脉冲',()=>{
  const a=scene('hard',4),x=a.players[0]!.x;
  assert.equal(a.intents[0]!.text,'熔核坠击');
  act(a,'a',{type:'move',dx:65});pass(a);
  assert.equal(a.players[0]!.hp,player.hp);
  assert.equal(a.intents[0]!.x,x);
  assert.deepEqual(a.intents.map(i=>i.text),['余烬复燃','棘尾横扫']);
  pass(a);
  assert.equal(a.intents[0]!.text,'焚林龙息');
  const hp=a.players[0]!.hp; hit(a,'ember');
  assert.equal(a.players[0]!.hp,hp);
  const boss=gate(a);
  assert.equal(encounterArt(a),'03-dragon');
  assert.equal(boss.maxHp,bossHealth(dungeonFor(id),'hard'));
  assert.equal(boss.hp,1080);
  for(const amount of [27,22,17]) {
    assert.ok(bossGuarded(a));
    assert.equal(a.intents[0]!.amount,amount);hit(a);
  }
  assert.equal(a.phase,3);
  assert.equal(strike(a,boss,9000),1080);assert.equal(a.status,'won');
});
