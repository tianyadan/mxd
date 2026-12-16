import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, aim, createArena, dungeonFor, dungeons, stageOrder, type Fighter } from '../assets/scripts/online/arena';
import { bossHealth, bossPreview, pveImpact } from '../assets/scripts/online/encounter';
import { enemyRatings, multiplier } from '../assets/scripts/online/combat';

const veteran:Fighter={
  id:'A',name:'晴空',pet:'',weapon:'01',form:0,outfit:'01',hp:1500,damage:1800,
  agility:2100,shred:200,pierce:100,
};

test('前五本三档的高伤减免只吸收超额部分，装备、人数不改变单次曲线，必杀仍有优势',()=>{
  for(const d of dungeons.slice(0,5)) for(const difficulty of ['easy','normal','hard'] as const) {
    const stage=stageOrder(d,difficulty).at(-1)!;
    const getBoss=(damage:number,party:number)=>createArena(d.id,stage,[{...veteran,damage}],party,difficulty)
      .targets.find(t=>t.kind==='boss')!;
    const solo=getBoss(110,1), full=getBoss(1800,4);
    assert.equal(solo.hp,bossHealth(d,difficulty));
    assert.equal(solo.hp,getBoss(1800,1).hp);
    assert.equal(full.hp,bossHealth(d,difficulty,4));
    const at=(amount:number)=>pveImpact(d,difficulty,solo,amount,'basic');
    assert.equal(at(solo.hp*.3),solo.hp*.3);
    assert.ok(at(solo.hp*.3)<at(solo.hp) && at(solo.hp)<at(5000));
    assert.equal(at(5000),pveImpact(d,difficulty,full,5000,'basic'));
    const ultimate=pveImpact(d,difficulty,solo,5000,'ultimate');
    assert.ok(at(5000)<solo.hp*.46 && at(5000)<ultimate && ultimate<solo.hp*.58);
  }
});

test('一次九弹只结算一次减免，击中伤害、扣血和重连重播一致',()=>{
  const a=createArena('twilight-warden',2,[veteran]);
  a.critSeed=1701;
  const boss=a.targets.find(t=>t.kind==='boss')!;
  const replay=structuredClone(a);
  const command={type:'shoot',...aim(a,'boss')!,combo:{extra:2,fork:true,boost:50}} as const;
  for (const arena of [a,replay]) act(arena,'A',command);
  assert.deepEqual(a,replay);
  const shot=a.lastShot!;
  const expected=Math.round(pveImpact(dungeonFor(a.dungeonId),a.difficulty,boss,veteran.damage*4.05,'basic'));
  assert.equal(shot.bullets.length,9);
  assert.equal(shot.damage,expected);
  assert.equal(boss.maxHp-boss.hp,expected);
  assert.equal(a.phase,1);
  assert.ok(shot.bullets.every(b=>b.damage>0));
  assert.equal(shot.bullets.reduce((sum,b)=>sum+b.damage,0),expected);
  assert.equal(a.events.filter(e=>e.target==='boss'&&e.kind==='hit').reduce((sum,e)=>sum+e.amount!,0),expected);
});

test('近战重装兵防整组爆发，远程轻兵与集中必杀仍可快速击退',()=>{
  for(const skill of ['basic','ultimate'] as const) for(const guard of ['acorn','berry']) {
    const a=createArena('first-seed',2,[veteran]);
    a.players[0]!.rage=100;
    const mob=a.targets.find(t=>t.guard===guard)!;
    act(a,'A',{type:'shoot',...aim(a,mob.id)!,skill,combo:{extra:2,fork:false,boost:50}});
    const held=guard==='acorn' && skill==='basic';
    assert.equal(mob.hp>0,held);
    assert.equal(a.progress,held?0:1);
  }
});

test('远征手册普攻均伤按两种暴击结果分别减免，后续 23 本沿用原曲线',()=>{
  const d=dungeonFor('twilight-warden'), enemy=enemyRatings(d.rule,'easy',true,d.level);
  const player={shot:255,luck:100};
  const predicted=bossPreview(d,'easy',player,enemy);
  const normal=player.shot*multiplier(player,enemy);
  const crit=pveImpact(d,'easy',{kind:'boss',maxHp:predicted.maxHp},normal*1.5,'basic');
  assert.equal(predicted.average,Math.round((normal+crit)/2));
  assert.equal(predicted.resilient,true);

  for(const later of dungeons.slice(5)) {
    const maxHp=440+84*later.level+later.level**2;
    assert.equal(bossHealth(later,'easy'),maxHp);
    assert.equal(bossPreview(later,'easy',player,enemy).resilient,false);
    assert.equal(pveImpact(later,'easy',{kind:'boss',maxHp},99999,'basic'),99999);
    assert.equal(pveImpact(later,'hard',{kind:'enemy',maxHp:90,behavior:'melee'},99999,'basic'),99999);
  }
});
