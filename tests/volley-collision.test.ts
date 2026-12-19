import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, aim, comboAngles, createArena, trajectory, type Fighter } from '../assets/scripts/online/arena';
import { target } from '../assets/scripts/online/arena-enemies';
import { arrivalMs } from '../assets/scripts/online/flight-clock';

const hero:Fighter={id:'A',name:'晴空',weapon:'01',hp:300,damage:1000,agility:2000,pet:'',form:0,outfit:'01'};
const shot={type:'shoot',angle:21,power:35,direction:1} as const;
const repeat={extra:2,fork:false,boost:0} as const;
function line() {
  const a=createArena('first-seed',2,[hero,{...hero,id:'B'}]);
  a.wind=0;
  a.critSeed=1701;
  a.targets=[275,475,610].map((x,i)=>({...target('mob'+i,'莓果哨',x,458,'enemy',43,100),guard:'berry'}));
  return a;
}

test('退场目标即使暂留在回放快照中也不能挡弹，零血的机关和架势怪仍可交互',()=>{
  const a=line(), front=a.targets[0]!;
  front.hp=0;
  assert.equal(trajectory(a,shot.angle,shot.power).hit,'mob1');
  assert.equal(aim(a,front.id),null);
  front.stance=1;
  assert.equal(trajectory(a,shot.angle,shot.power).hit,'mob0');
  delete front.stance;
  front.kind='mechanism';
  assert.equal(trajectory(a,shot.angle,shot.power).hit,'mob0');
});

test('连发依次穿过已击倒的前排，重新计算每波飞行和发射时间，每个目标只死亡一次',()=>{
  const a=line(), replay=structuredClone(a);
  for(const scene of [a,replay]) act(scene,'A',{...shot,combo:repeat});
  assert.deepEqual(replay,a);
  const {bullets,damage}=a.lastShot!;
  assert.deepEqual(bullets.map(b=>b.hit),['mob0','mob1','mob2']);
  assert.equal(damage,300);
  assert.deepEqual(bullets.map(b=>b.damage),[100,100,100]);
  assert.deepEqual(a.events.filter(e=>e.kind==='death').map(e=>e.bullet),[0,1,2]);
  for(const i of [1,2]) {
    const current=bullets[i]!, previous=bullets[i-1]!;
    assert.ok(current.delay>previous.delay && arrivalMs(current)>arrivalMs(previous));
    assert.ok(current.flightMs!>previous.flightMs!);
  }
  assert.equal(a.events.find(e=>e.kind==='shoot')!.duration,arrivalMs(bullets.at(-1)!));
  assert.equal(a.events.some(e=>e.text==='已击败'),false);
});

test('三叉中先到的下路击倒目标，空中的中路和上路继续飞行，主轨与回放同步',()=>{
  const a=line(),combo={...repeat,extra:0,fork:true} as const;
  const initial=comboAngles(hero.weapon,shot.angle,combo).map(angle=>trajectory(a,angle,shot.power));
  assert.ok(initial.every(b=>b.hit==='mob0'));
  assert.ok(initial[2]!.simMs!<initial[0]!.simMs!);
  act(a,'A',{...shot,combo});
  const {bullets,hit,path}=a.lastShot!;
  assert.deepEqual(bullets.map(b=>b.hit),['mob1','mob2','mob0']);
  assert.deepEqual(a.events.filter(e=>e.kind==='death').map(e=>e.bullet),[2,0,1]);
  assert.equal(hit,bullets[0]!.hit);
  assert.deepEqual(path,bullets[0]!.path);
  const cast=a.events.find(e=>e.kind==='shoot')!;
  assert.equal(cast.target,hit);
  assert.deepEqual(cast.to,path.at(-1));
});

test('溅射击倒相邻目标后两具躯体都不再挡弹，余弹可落地且不重复扣血',()=>{
  const a=line();
  a.targets[1]!.x=300;
  act(a,'A',{...shot,combo:repeat});
  assert.deepEqual(a.lastShot!.bullets.map(b=>b.hit),['mob0','mob2','']);
  assert.deepEqual(a.lastShot!.bullets.map(b=>b.damage),[200,100,0]);
  assert.equal(a.events.filter(e=>e.kind==='death').length,3);
  assert.equal(a.events.filter(e=>e.kind==='miss' && e.bullet===2 && !e.target).length,1);
});

test('保留未被首发击倒的目标，第二发才致死时，仅第三发穿透',()=>{
  const a=line();
  a.players[0]!.damage=100;
  act(a,'A',{...shot,combo:repeat});
  assert.deepEqual(a.lastShot!.bullets.map(b=>b.hit),['mob0','mob0','mob1']);
  assert.deepEqual(a.lastShot!.bullets.map(b=>b.damage),[60,40,60]);
  assert.deepEqual(a.events.filter(e=>e.kind==='death').map(e=>e.bullet),[1]);
});
