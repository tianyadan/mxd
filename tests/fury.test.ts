import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, aim, createArena, finisher, playbackDuration, shotRatio, ultimateMs, validateShot,
  type Arena, type ArenaAction, type Fighter } from '../assets/scripts/online/arena';
import { weapons } from '../assets/scripts/online/progression-data';
import { fieldPoint } from '../web/farm-walk';

const unit:Fighter = { id:'a', name:'叶子', weapon:'01', pet:'', outfit:'01', hp:2000, form:0, damage:20 };
const skip=(a:Arena)=>act(a,'a',{type:'skip'});
// Let another seat finish the stage. A solo action would already have started
// the user's next turn before we could take a stage-end snapshot.
const duo=()=>createArena('first-seed',1,[unit,{...unit,id:'b'}]);
const fly={type:'fly',angle:45,power:16,direction:1} as const;

test('纸飞机不计次，必须间隔一个个人回合，跨关不能刷新',()=>{
  const a=duo();
  act(a,'a',fly);
  assert.equal(a.active,'b');
  const b=createArena('first-seed',2,[a.players[0]!]);
  assert.throws(()=>act(b,'a',fly),/冷却/);
  for(let i=0;i<4;i++){
    skip(b);
    act(b,'a',fly);
    assert.throws(()=>act(b,'a',fly),/冷却/);
  }
});

test('隐身包含施放回合，间隔两次行动，整场共用三次',()=>{
  const a=duo();
  const hide={type:'hide'} as const;
  act(a,'a',hide);
  assert.equal(a.players[0]!.hidden,true);
  skip(a);
  assert.equal(a.active,'b');
  const b=createArena('first-seed',2,[a.players[0]!]);
  const p=b.players[0]!;
  assert.equal(p.hideUses,1);
  assert.equal(p.hidden,true);
  assert.throws(()=>act(b,'a',hide),/冷却/);
  skip(b);
  assert.equal(p.hidden,false);
  assert.throws(()=>act(b,'a',hide),/冷却/);
  skip(b);
  for(let i=2;i<=3;i++){
    act(b,'a',hide);
    assert.equal(p.hideUses,i);
    skip(b); skip(b); skip(b);
  }
  const c=createArena('first-seed',3,b.players);
  assert.throws(()=>act(c,'a',hide),/次数/);
  assert.equal(c.players[0]!.stamina,c.players[0]!.maxStamina);
});

test('携带宠物只开启宠物能量，角色不能施放旧技能或空槽技能',()=>{
  for(const pet of ['','01','02']){
    const a=createArena('first-seed',1,[{...unit,pet,skills:['','','']}]);
    const p=a.players[0]!;
    assert.equal(p.petEnergy,pet?30:0);
    assert.throws(()=>act(a,'a',fly),/携带/);
    assert.throws(()=>act(a,'a',{type:'hide'}),/携带/);
    for(const skill of ['fire','heal','shield','dew','pet']){
      assert.throws(()=>act(a,'a',{type:'skill',skill} as ArenaAction));
    }
    skip(a);skip(a);skip(a);skip(a);
    assert.equal(p.petEnergy,pet?60:0);
    assert.equal(p.rooted,0);
  }
});

function fire(weapon:string,ultimate:boolean) {
  const a=createArena('first-seed',2,[{...unit,weapon}]);
  a.critSeed=77;
  const p=a.players[0]!;
  const hint=aim(a)!;
  assert.ok(hint);
  const combo={extra:0,fork:true,boost:0} as const;
  const shot={type:'shoot',...hint,skill:'ultimate'} as const;
  assert.throws(()=>validateShot(p,'ultimate'),/怒气/);
  if(ultimate) {
    p.rage=100;
    assert.throws(()=>validateShot(p,'ultimate',combo),/三叉/);
    assert.throws(()=>act(a,'a',{...shot,combo}),/三叉/);
    assert.equal(p.rage,100);
    assert.equal(p.stamina,p.maxStamina);
    assert.equal(a.lastShot,null);
  }
  const seq=a.seq;
  act(a,'a',{...shot,skill:ultimate?'ultimate':'basic'});
  if(ultimate) {
    const events=a.events.filter(e=>e.seq>seq);
    assert.equal(events[0]!.kind,'ultimate');
    assert.equal(events[0]!.duration,ultimateMs);
    assert.equal(events[0]!.text,finisher(weapon).name);
    assert.equal(events[1]!.kind,'shoot');
    assert.ok(playbackDuration(a,seq)>=ultimateMs+events[1]!.duration);
    assert.ok(p.rage<100);
  } else assert.ok(!a.events.some(e=>e.kind==='ultimate'));
  return a.lastShot!;
}
test('图鉴各款武器与战斗必杀同名，三叉自带三条轨迹，单发和三叉均有实际增伤',()=>{
  const basic=fire('01',false);
  assert.ok(basic.damage>0);
  for(const w of weapons) {
    const shot=fire(w.id,true);
    const expected=['04','07','10','11','12','15','17'].includes(w.id)?3:1;
    assert.equal(finisher(w.id).name,w.ultimate);
    assert.equal(shot.bullets.length,expected);
    assert.equal(new Set(shot.bullets.map(b=>b.angle)).size,expected);
    assert.ok(shot.damage>basic.damage,w.name);
    const boost=shotRatio(w.id,'ultimate',{extra:0,boost:50,fork:false});
    assert.ok(boost>shotRatio(w.id,'ultimate'));
  }
});

test('农场移动使用人物脚底坐标，边界避开河水、屋顶和近景树篱',()=>{
  assert.deepEqual(fieldPoint(576,477),{x:576,y:477});
  assert.deepEqual(fieldPoint(-100,-30),{x:104,y:510});
  assert.deepEqual(fieldPoint(1500,910),{x:1300,y:625});
  assert.equal(fieldPoint(1220,20).y,556);
  assert.equal(fieldPoint(610,879).y,768);
});
