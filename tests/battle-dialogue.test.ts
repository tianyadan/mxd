import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createArena, dungeons, stageOrder, type BattleEvent, type Stage } from '../assets/scripts/online/arena';
import { fighter, newProfile } from '../assets/scripts/online/progression';
import { DialogueHistory, npcReaction, npcWarning, placeBubble } from '../web/battle-dialogue';

function scene(id:string,stage:Stage) {
  return createArena(id,stage,[fighter(newProfile('花栗鼠','female'),'hero')],2,'easy');
}
const event=(props: Partial<BattleEvent>):BattleEvent=>({
  seq:1, round:1, turn:1, stage:1, kind:'attack', source:'hero', target:'mob0', duration:220, ...props,
});

test('前五副本的 10 个简单场景有各自台词，按真实预告对象轮换，摄像机外的 NPC 保持安静',()=>{
  const initial=new Set<string>();
  for(const d of dungeons.slice(0,5)) for(const stage of stageOrder(d)) {
    const arena=scene(d.id,stage);
    const history=new DialogueHistory();
    let previous:string|undefined;
    for(let round=1;round<=6;round++) {
      arena.round=round;
      const cue=npcWarning(arena,0)!;
      assert.ok(arena.intents.some(i=>i.source===cue.id));
      assert.ok(arena.targets.some(t=>t.id===cue.id && ['boss','enemy'].includes(t.kind)));
      assert.equal(npcWarning(arena,arena.width),undefined);
      const line=history.choose(cue,round);
      assert.ok(line);
      assert.notEqual(line,previous);
      previous=line;
      if(round===1) initial.add(line);
    }
  }
  assert.equal(initial.size,10);
});

test('玩家技能和道具的服务端气泡不冒充 NPC 台词，打断由受击 NPC 说话，死亡不留悬空气泡',()=>{
  const arena=scene('mushroom-crossing',2);
  for(const kind of ['item','assist','heal','shield','shoot','hit','miss','mechanism','death'] as const) {
    assert.equal(npcReaction(arena,event({kind,bubble:'玩家发言'})),undefined);
  }
  const interrupted=event({kind:'block',target:'boss',text:'碎轨重锤已打断'});
  const line=npcReaction(arena,interrupted)!;
  assert.equal(line.id,'boss');
  assert.match(line.lines[0]!,/车长/);
  assert.equal(npcReaction(arena,event({kind:'death',source:'boss',target:'hero'})),undefined);
  arena.targets.find(t=>t.id==='boss')!.hp=0;
  assert.equal(npcReaction(arena,interrupted),undefined);
  arena.duel={};
  assert.equal(npcWarning(arena,0),undefined);
  assert.equal(npcReaction(arena,event({kind:'miss',source:'mob1'})),undefined);
});

test('同一场战斗中随技能与阶段换词，草甸守卫的台词与兵种一一对应',()=>{
  const meadow=scene('first-seed',2);
  const actors=new Set([1,2,3,4].map(round=>npcWarning({...meadow,round},0)?.id));
  assert.equal(actors.size,4);
  const lines=new Set();
  for(const intent of meadow.intents) {
    const cue=npcWarning({...meadow,intents:[intent]},0)!;
    assert.equal(cue.id,intent.source);
    lines.add(cue.lines[0]);
  }
  assert.equal(lines.size,4);
  const snow=scene('snow-observatory',1);
  assert.match(npcWarning(snow,0)!.lines[0]!,/右/);
  snow.threat='left';
  assert.match(npcWarning(snow,0)!.lines[0]!,/左/);
  const boss=scene('twilight-warden',2);
  assert.match(npcReaction(boss,event({kind:'phase',source:'boss',text:'树皮护盾破裂'}))!.lines[0]!,/叶钥/);
  assert.match(npcWarning({...boss,phase:2},0)!.lines[0]!,/树皮/);
});

test('没有玩家站在灯下时，雪团兽仍在扑灯，下一轮按实际受威胁方换词',()=>{
  const snow=scene('snow-observatory',1);
  const right=npcWarning(snow,0)!;
  assert.match(right.lines[0]!,/右/);
  while (snow.round===1 && snow.status==='playing') act(snow,snow.active,{type:'skip'});
  const emptyZone=snow.events.find(e=>e.kind==='miss'&&e.target==='zone')!;
  assert.ok(emptyZone);
  assert.equal(npcReaction(snow,emptyZone),undefined);
  const left=npcWarning(snow,0)!;
  assert.equal(left.id,right.id);
  assert.match(left.lines[0]!,/左/);
});

test('受限位置可用两行布局避开灯和技能，车长与障碍之间仍可指向芽灵',()=>{
  const light=[{left:922,right:1038,top:282,bottom:425},{left:1201,right:1280,top:248,bottom:536}];
  const snow={x:1126,y:407};
  assert.equal(placeBubble(snow,174,39,light),undefined);
  const compact=placeBubble(snow,138,63,light)!;
  assert.equal(compact.left+compact.tail,snow.x);
  const cart=[{left:299,right:459,top:247,bottom:420},{left:502,right:618,top:207,bottom:350}];
  const pea=placeBubble({x:525,y:407},192,39,cart)!;
  assert.equal(pea.left,459);
  assert.equal(pea.left+pea.tail,525);
});

test('气泡在边缘和机关旁只挪动文字框，尾巴一直跟着实际头顶',()=>{
  const blocks=[{left:300,right:435,top:270,bottom:445}];
  for(const x of [32,80,155,242,462,565,1001,1076,1194,1240]) {
    const pos=placeBubble({x,y:392},181,40,blocks)!;
    assert.equal(pos.tail+pos.left,x);
    assert.equal(pos.top+40,392-15);
    assert(pos.left>=8&&pos.left+181<=1272);
    assert(pos.left+181<=300||pos.left>=435);
    assert(pos.tail>=19&&pos.tail<=181-19);
  }
  for(const x of [-7,361,1295]) assert.equal(placeBubble({x,y:392},181,40,blocks),undefined);
});
