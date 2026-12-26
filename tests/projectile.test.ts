import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, Path2D, loadImage } from '@napi-rs/canvas';
import { act, createArena, type Bullet } from '../assets/scripts/online/arena';
import { flightStride, recoveryMs, windupMs } from '../assets/scripts/online/flight-clock';
import { FIXED_STEP } from '../assets/scripts/terrain/Trajectory';
import { fighter, newProfile, weaponForm, weapons } from '../assets/scripts/online/progression';
import { throwArm, throwFrame } from '../web/throw-motion';
import { starterLook } from '../assets/scripts/online/look';
import { BattleArt, type ArtCue } from '../web/battle-art';
import { artKey, flightRibbon, impactMs, projectileStyle } from '../web/projectile';

function player() {
  const original={...newProfile('测试'),weapon:'01'};
  return createArena('first-seed', 1, [fighter(original, 'a')]).players[0]!;
}

function renderer(t: TestContext) {
  const original = globalThis.Path2D;
  Object.assign(globalThis, {Path2D});
  t.after(() => { Object.assign(globalThis, {Path2D:original}); });
  const c = createCanvas(1280,720).getContext('2d') as unknown as CanvasRenderingContext2D;
  const requested: string[] = [];
  // No texture loaded. Even in this state the vector cue must be visible.
  const art = new BattleArt(c, name => {
    requested.push(name);
    return {naturalWidth: 0,naturalHeight:0} as HTMLImageElement;
  });
  const visible = (x: number, y: number) =>
    c.getImageData(x-8, y-8, 16,16).data.filter((v,i) => i % 4 === 3 && v > 32).length;
  const clear = () => { c.clearRect(0,0,1280,720); requested.length = 0; };
  return { c, requested, art, visible, clear };
}

function bullet(x: number, y: number, hit = '', damage = 0): Bullet {
  return {hit, damage, angle: 45, delay: 0, path: [{x:120, y:468}, {x:360, y:240}, {x,y}]};
}

test('同档每级增强弹体与尾迹，每件武器分别使用六套美术和七档演出', () => {
  for (const {id} of weapons) {
    const gear = {weapon:id};
    let last = 0, tail = 0;
    for (let i = 0; i <= 15; i++) {
      const level = Math.min(i,12);
      const form = weaponForm({level, tier: i - level});
      const p = {...gear, weaponLevel:level, form};
      const fx = projectileStyle(p, false);
      assert.equal(artKey(p), id + '-0' + [1,2,3,4,5,5,6][form]);
      assert.equal(fx.image, 'vfx/' + artKey(p));
      assert.ok(fx.radius > last && fx.length > tail);
      last = fx.radius;
      tail = fx.length;
    }
  }
});

test('尾迹从弹体沿轨迹倒推，短轨迹、折线和重复点不超出路径', () => {
  const path = [{x:0,y:0},{x:60,y:0},{x:60,y:0},{x:60,y:80}];
  const ribbon = flightRibbon(path, 1, 100);
  assert.deepEqual(ribbon.map(q=>[q.x,q.y]), [[60,80],[60,0],[40,0]]);
  assert.equal(ribbon[ribbon.length - 1]!.weight, 0);
  assert.equal(flightRibbon(path, 1/6, 100)[0]!.x, 30);
  assert.deepEqual(flightRibbon([], .5, 100), []);
});

test('单发、空地、机关、溅射和贴边落地均在实际终点展示完整主题，低动态和缺图也可见', t => {
  const {c, requested, art, visible, clear} = renderer(t);
  const p = player();
  for (const reduced of [true,false]) {
    for (const b of [bullet(720,502), bullet(590,360,'boss',37), bullet(545,420,'switch'),
      bullet(945,502,'',13), bullet(1,502), bullet(1279,502)]) {
      const end = b.path[b.path.length - 1]!;
      clear();
      art.volley(p, [b], 770, 500, reduced);
      assert.deepEqual(requested, ['vfx/01-01']);
      assert.ok(visible(end.x,end.y) > 60);
      assert.equal(visible(360,240),0);
      assert.ok(c.getTransform().isIdentity);
      assert.equal(c.globalAlpha,1);
      clear();
      art.volley(p, [b], 500+impactMs, 500, reduced);
      assert.equal(visible(end.x,end.y),0);
    }
  }
});

test('左右朝向连发改角时，每组三叉只做一次投掷，掌中弹体与中心弹道无缝衔接',()=>{
  for (const direction of [-1,1] as const) {
    const a=createArena('first-seed',1,[fighter(newProfile('投手'),'a')]);
    const feet={x:640,y:510};
    a.players[0]!.x=feet.x;
    const angles=[45,32,58];
    act(a,'a',{type:'shoot',power:28,angle:45,direction,combo:{extra:2,fork:true,boost:0}},angles);
    const shot=a.lastShot!;
    const before=structuredClone(shot);
    const frame=(t:number)=>throwFrame(shot,t,feet);
    assert.equal(shot.bullets.length,9);
    assert.equal(frame(-1),undefined);
    for (const [i,angle] of angles.entries()) {
      const b=shot.bullets[i*3]!, t=b.delay;
      const lift=frame(t-windupMs)!, back=frame(t-110)!, release=frame(t)!, reach=frame(t+42)!;
      assert.equal(lift.show,0);
      assert.ok(back.coil>0 && back.ball.x<lift.ball.x);
      assert.ok(release.split && release.bullet===b && release.bullet.angle===angle);
      assert.equal(release.ball.x*direction+feet.x,b.path[0]!.x);
      assert.equal(release.ball.y+feet.y,b.path[0]!.y);
      const prev=frame(t-.01)!.ball;
      const slope=Math.atan2(prev.y-release.ball.y,release.ball.x-prev.x);
      assert.ok(Math.abs(slope-angle*Math.PI/180)<.001);
      assert.ok(reach.open>.95 && reach.recoil>0);
      assert.ok(frame(t+recoveryMs-1)!.show<.001);
    }
    assert.equal(frame(shot.bullets.at(-1)!.delay+recoveryMs),undefined);
    assert.deepEqual(shot,before);
  }
});

test('起手沿用在飞弹体的武器素材，近侧手臂绘制不影响后续画布',t=>{
  const {art,requested,clear,c}=renderer(t);
  const a=createArena('first-seed',1,[player()]);
  act(a,'a',{type:'shoot',power:50,angle:45,direction:1});
  const cast=throwFrame(a.lastShot!,windupMs-90,{x:a.players[0]!.x,y:510})!;
  for (const {id} of weapons) {
    clear();
    const p={weapon:id,form:3};
    c.save();
    c.translate(120,200);
    throwArm(c,starterLook(),cast);
    assert.equal(c.globalAlpha,1);
    assert.equal(c.getTransform().e,120);
    assert.equal(c.getTransform().f,200);
    art.heldProjectile(p,cast.split,0,cast.size,cast.skill);
    c.restore();
    assert.deepEqual(requested,[projectileStyle(p,false).image]);
  }
});

test('三叉加两次连发逐拍发射，飞出地图的九枚均无爆炸演出', t => {
  const arena = createArena('first-seed', 1, [fighter(newProfile('多发'), 'a')]);
  const p = arena.players[0]!;
  act(arena, p.id, {type:'shoot',power:58,angle:45,direction:-1,combo:{extra:2,fork:true,boost:0}});
  const bullets = arena.lastShot!.bullets;
  assert.equal(bullets.length,9);
  assert.ok(bullets.every(b=>b.offMap && !b.hit && !b.damage && b.flightMs!>0));
  const {requested, art, clear, c} = renderer(t);
  const before = structuredClone(arena);
  let lastEnd=-1;
  for(let i=0;i<9;i+=3) {
    const wave=bullets.slice(i,i+3);
    const start=wave[0]!.delay;
    if (i) {
      // These low shots exit the near boundary before a full throw can cycle.
      assert.ok(start>bullets[i-3]!.delay && start<lastEnd+320);
    }
    assert.ok(wave.every(b=>b.delay===start));
    const ends=wave.map(b=>start+b.flightMs!);
    assert.ok(new Set(ends).size>1);
    for(const ms of [start,...ends]) {
      clear();
      art.volley(p,bullets,ms,1220,false);
      const active=bullets.filter(b=>b.delay<=ms && ms<b.delay+b.flightMs!);
      assert.deepEqual(requested,Array(active.length).fill('vfx/16-01'));
    }
    lastEnd=Math.max(...ends);
  }
  assert.equal(lastEnd,arena.events.find(e=>e.kind==='shoot')!.duration);
  clear();
  art.volley(p,bullets,lastEnd,1220,false);
  assert.ok(!c.getImageData(0,0,1280,720).data.some(v=>v));
  art.volley(p,bullets,lastEnd+20,1220,true);
  assert.ok(!c.getImageData(0,0,1280,720).data.some(v=>v));
  assert.deepEqual(arena,before);
});

test('同波三叉提前命中、出界和继续飞行分别按各自的时钟渲染', t=>{
  const {art,clear,visible}=renderer(t);
  const branches:Bullet[]=[250,500,1000].map((flightMs,i)=>{
    const samples=Math.round(flightMs/(1000*FIXED_STEP*flightStride));
    const path=Array.from({length:1+samples},(_,j)=>({x:100+800*j/samples,y:120+240*i}));
    return {angle:45,hit:'',damage:0,delay:120,flightMs,simMs:flightMs,path};
  });
  branches[1]!.offMap=true;
  const before=structuredClone(branches);
  for(const {id} of weapons) for(const skill of ['basic','ultimate'] as const) {
    clear();
    art.volley({weapon:id,form:1},branches,620,1220,false,skill);
    assert.ok(visible(900,120),id+' 先落地的分支已经爆炸');
    assert.equal(visible(900,360),0,id+' 刚出界的分支没有爆炸');
    assert.ok(visible(500,600),id+' 慢分支刚走完一半');
    assert.equal(visible(900,600),0,id+' 慢分支不能提前命中');
  }
  assert.deepEqual(branches,before);
});

test('全部弹体和必杀在高抛时跨过屏顶，返回画面后仍对齐真实轨迹',t=>{
  const {art,c,requested,clear,visible}=renderer(t);
  const a=createArena('first-seed',1,[fighter(newProfile('高抛'),'a')]);
  a.wind=0;
  act(a,'a',{type:'shoot',angle:80,power:95,direction:1});
  const b=a.lastShot!.bullets[0]!;
  assert.ok(b.sky && b.flightMs);
  const dt=1000*FIXED_STEP*flightStride;
  const landing=b.path.length-5;
  for(const {id} of weapons) for(const skill of ['basic','ultimate'] as const) {
    const actor={weapon:id,form:3};
    clear();
    art.volley(actor,[b],b.delay+b.flightMs/2,1220,false,skill);
    assert.deepEqual(requested,[],id+' 屏外时无需绘制贴图');
    assert.ok(!c.getImageData(0,0,1280,120).data.some(v=>v),id+' 屏幕上沿没有残影');
    for(const i of [4,landing]) {
      clear();
      const {x,y}=b.path[i]!, offset=i===landing?400:0;
      const sim=i*dt-(i===landing?b.sky.saved:0);
      const age=b.delay+sim*b.flightMs/(b.simMs!-b.sky.saved);
      c.save();
      c.translate(-offset,0);
      art.volley(actor,[b],age,1220,i===landing,skill);
      c.restore();
      assert.ok(visible(x-offset,y),id+' / '+skill+' / '+i);
    }
  }
});

test('前五名首领使用专属移动、施法和受击素材，技能在目标处有可见落点',t=>{
  const {requested,clear,art,c}=renderer(t);
  const ids=['first-seed','mushroom-crossing','twilight-warden','sand-workshop','snow-observatory'];
  for(const [n,id] of ids.entries()){
    const a=createArena(id,n===0?3:2,[fighter(newProfile('小莓'),'a')]);
    const boss=a.targets.find(t=>t.kind==='boss')!;
    const snap=structuredClone(a);
    for(const kind of ['move','attack','hit'] as const){
      clear();
      art.enemy(a,boss,'0'+(n+1),{kind,t:kind==='attack'?.8:.42,to:{x:180,y:460}},1800,false);
      const sprite=id==='first-seed'?'boss/01-rig':id==='mushroom-crossing' ? 'boss/02-night' : 'boss/0'+(n+1)+'-'+kind;
      assert.ok(requested.includes(sprite),id+' '+kind);
      if(kind==='attack')assert.ok(c.getImageData(110,370,140,145).data.some((v,i)=>i%4===3&&v>70),id);
    }
    assert.deepEqual(a,snap);
  }
});

test('菇王左右脚交替落地，受击、暴怒和招式分别演出，低动态也显示命中范围',async t=>{
  const {c,clear}=renderer(t);
  const texture=await loadImage('art-source/ui-review/v15/gatekeeper.png');
  const art=new BattleArt(c,()=>texture as unknown as HTMLImageElement);
  const a=createArena('mushroom-crossing',2,[fighter(newProfile('小莓'),'a')]);
  const boss=a.targets.find(t=>t.kind==='boss')!;
  const saved=structuredClone(a);
  function draw(cue:ArtCue,reduced=false) {
    clear();
    const head=art.enemy(a,boss,'02',cue,1800,reduced);
    assert.ok(c.getTransform().isIdentity);
    assert.equal(c.globalAlpha,1);
    return head;
  }
  function foot(dx:number) {
    return c.getImageData(boss.x+dx-12,501,24,7).data.some((v,i)=>i%4===3 && v>200);
  }
  draw({kind:'move',t:.25,walkBy:-150});
  assert.ok(foot(-67) && !foot(67));
  draw({kind:'move',t:.75,walkBy:-150});
  assert.ok(!foot(-67) && foot(67));
  const idle=draw({kind:'idle',t:0})!;
  const hit=draw({kind:'hit',t:.25})!;
  const angry=draw({kind:'phase',t:.5})!;
  assert.ok(hit.x>idle.x+25 && angry.y<idle.y);
  for(const spell of ['碎轨重锤','爆裂孢子','追踪毒菇','震地冲击']) {
    const to=spell==='碎轨重锤'?{x:379,y:344}:{x:a.players[0]!.x,y:462};
    for(const reduced of [false,true]) {
      draw({kind:'attack',t:.83,to,spell},reduced);
      assert.ok(c.getImageData(to.x-42,to.y-49,84,106).data.some((v,i)=>i%4===3 && v>95),spell);
    }
  }
  assert.deepEqual(a,saved);
});
