import assert from 'node:assert/strict';
import { test } from 'node:test';
import { duelStats } from '../assets/scripts/online/duel';
import { editProfile, fighter, newProfile, stats, upgradeProfile } from '../assets/scripts/online/progression';
import {
  editTraining, firstTraining, trainingBonus, trainingNeed, trainingStats, trainingStatus,
  type TrainingAction, type TrainingStat,
} from '../assets/scripts/online/training';

const now=Date.UTC(2026,5,28,11);
const train=(stat:TrainingStat,count=1)=>({type:'training',op:'train',stat,count} as const);
function character(level=25,rank=0) {
  const p={...newProfile('星野','female'),level,training:firstTraining()};
  p.trade.trainingPotions=999;
  for(const stat of trainingStats) p.training.tracks[stat].level=rank;
  return p;
}

test('每十级需要五项达标，批量与单瓶升级一致，阶段余量保留',()=>{
  const p=character(), other=structuredClone(p);
  const max=trainingStatus(p,'attack',now).maximum;
  assert.equal(max,61);
  assert.throws(()=>editTraining(p,train('attack',max+1),now),/上限/);
  assert.equal(editTraining(p,train('attack',max),now),-max);
  for(let n=0;n<max;n++) editTraining(other,train('attack'),now);
  assert.deepEqual(p,other);
  assert.equal(p.training.tracks.attack.level,10);
  assert.equal(trainingStatus(p,'attack',now).maximum,0);

  const q=character(25,9);
  for(const stat of trainingStats) q.training.tracks[stat].xp=trainingNeed(9)-1;
  for(const stat of trainingStats) {
    assert.equal(trainingStatus(q,'attack',now).cap,10);
    editTraining(q,train(stat),now);
    assert.deepEqual(q.training.tracks[stat],{level:10,xp:29});
    if(stat!=='defense') assert.throws(()=>editTraining(q,train('attack'),now),/五项/);
  }
  assert.equal(trainingStatus(q,'attack',now).cap,20);
  editTraining(q,train('attack'),now);
  assert.deepEqual(q.training.tracks.attack,{level:10,xp:59});
});

test('修炼等级不超过角色，升级只增加当日额度，70 级永久封顶',()=>{
  const p=character(25,24);
  p.training.tracks.hp.xp=trainingNeed(24)-37;
  assert.equal(trainingStatus(p,'hp',now).maximum,2);
  assert.throws(()=>editTraining(p,train('hp',3),now),/上限/);
  assert.equal(editTraining(p,train('hp',2),now),-2);
  assert.deepEqual(p.training.tracks.hp,{level:25,xp:23});
  const capped=structuredClone(p);
  assert.throws(()=>editTraining(p,train('hp'),now),/角色等级/);
  assert.deepEqual(p,capped);
  p.level++;
  assert.equal(trainingStatus(p,'hp',now).available,102);
  editTraining(p,train('hp'),now);
  assert.equal(p.training.tracks.hp.xp,53);

  const full=character(70,69);
  full.training.tracks.luck.xp=trainingNeed(69)-8;
  editTraining(full,train('luck'),now);
  assert.deepEqual(full.training.tracks.luck,{level:70,xp:0});
  assert.equal(trainingStatus(full,'luck',now).maximum,0);
  assert.throws(()=>editTraining(full,train('luck'),now),/满级/);
});

test('修炼只接受合法操作，不能提交额度、加成或自行绕开库存结算',()=>{
  const p=character(), initial=structuredClone(p);
  const a=train('attack');
  for(const invalid of [
    ...[0,-1,1.5,NaN,Number.MAX_SAFE_INTEGER].map(count=>train('hp',count)),
    {...a,stat:'__proto__'},{...a,day:1},{...a,bonus:100},{...a,used:0},
    {type:'training',op:'daily',count:999},
  ]) assert.throws(()=>editTraining(p,invalid as TrainingAction,now));
  assert.throws(()=>editProfile(p,a));
  assert.deepEqual(p,initial);
});

test('拒绝等级超限、跨阶段、经验越界或超过每日次数的存档',()=>{
  for(const invalid of [
    {level:26,xp:0},{level:11,xp:0},{level:2,xp:trainingNeed(2)},{level:1,xp:-1},
  ]) {
    const p=character();
    p.training.tracks.luck=invalid;
    assert.throws(()=>upgradeProfile(p),/修炼存档/);
  }
  const p=character();
  p.training.used=101;
  assert.throws(()=>upgradeProfile(p),/修炼存档/);
});

test('五项数值与经验曲线，面板、战力、副本和竞技场只计入一次，快照不带私有进度',()=>{
  assert.deepEqual([26,29,30].map(trainingNeed),[9558,12240,13206]);
  assert.deepEqual([26,29,30].map(n=>trainingBonus('agility',n)),[172,208,222]);
  const plain=character(46), p=upgradeProfile(character(46,30));
  const before=stats(plain), after=stats(p);
  const old=fighter(plain,'a'), current=fighter(p,'a');
  const delta={attack:36,defense:36,agility:222,hp:180,luck:30};
  for(const stat of trainingStats) {
    assert.equal(after[stat]-before[stat],delta[stat]);
    assert.equal(current[stat],after[stat]);
  }
  assert.ok(after.power>before.power && after.maxStamina>before.maxStamina);
  assert.ok(current.damage>old.damage);
  assert.deepEqual(current.display?.training,{attack:30,defense:30,hp:30,agility:30,luck:30});
  const a=duelStats(old), b=duelStats(current);
  assert.ok(b.hp>a.hp && b.damage>a.damage && b.stamina>a.stamina);
});

test('旧疾风步法在 25 级前后保留，不能继续用碎片提升',()=>{
  const old=newProfile('旧玩家','male');
  old.level=24;
  old.pack.fragments.spirit=100;
  delete old.trade.trainingPotions;
  const base=stats(old).agility;
  old.pack.studies.train=3;
  const p=upgradeProfile(old);
  assert.equal(stats(p).agility,base+450);
  assert.throws(()=>editProfile(p,{type:'study',id:'train'}),/修炼药水/);
  assert.throws(()=>editTraining(p,train('agility'),now),/25/);
  p.level=25;
  p.trade.trainingPotions=1;
  editTraining(p,train('agility'),now);
  assert.equal(stats(p).agility,base+450+2);
});
