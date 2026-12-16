import { stageOrder } from '../assets/scripts/online/arena-data';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { aim, createArena, dungeons, trajectory, type Fighter } from '../assets/scripts/online/arena';
import { weapons } from '../assets/scripts/online/progression-data';
import { screenWidth, distanceUnit } from '../assets/scripts/online/arena-aim';
import { BattleView } from '../web/battle';
import { followX, miniX, worldX } from '../web/battle-map';
import { beginRound, refresh } from '../assets/scripts/online/arena-rules';

const party: Fighter[] = Array.from({length:4}, (_,i) => ({
  id: String(i), name:'苔苔'+i, weapon:'01', pet:'', outfit:'01', form:0, hp:999, damage:36,
}));

test('战场横拖按画布比例平移，轻点才选敌，纵拖调角，观战也能查看全图', t => {
  const arena = createArena('first-seed', 1, party);
  const active = arena.players[0]!;
  class Board {
    getBoundingClientRect() { return {left:20, top:10, width:640, height:360}; }
    setPointerCapture(id: number) { assert.equal(id, 1); }
    closest() { return null; }
  }
  const board = new Board();
  const original = globalThis.Element;
  Object.assign(globalThis, {Element:Board});
  t.after(() => {
    if (original) globalThis.Element = original;
    else Reflect.deleteProperty(globalThis, 'Element');
  });
  const selected: string[] = [];
  const view = Object.assign(Object.create(BattleView.prototype), {
    arena, board, active, self:active, deadline:Infinity, camera:0, mode:'basic', hud:{},
    aim:{angle:60, power:35, direction:-1}, target:'left', auto:true,
    choose:(id: string) => selected.push(id), refresh:() => {},
  });
  const pointer = (x:number, y:number, pointerType='touch') => ({
    target:board, pointerId:1, clientX:x+20, clientY:y+10, button:0, isPrimary:true, pointerType,
    preventDefault:() => {},
  });
  const mob = arena.targets[0]!;
  const x = mob.x / 2, y = mob.y / 2;
  view.down(pointer(x,y));
  view.drag(pointer(x-3,y+2));
  assert.deepEqual(selected, []);
  assert.equal(view.manual, undefined);
  view.drag(pointer(x-80,y+3));
  assert.equal(view.manual, 160);
  view.up(pointer(x-250,y+3));
  assert.equal(view.manual, arena.width-screenWidth);
  assert.deepEqual(selected, []);
  assert.deepEqual([view.aim, view.target, view.auto], [{angle:60, power:35, direction:-1}, 'left', true]);

  view.camera = view.manual;
  const scrolledX = x - view.camera/2;
  view.down(pointer(scrolledX,y));
  view.up(pointer(scrolledX+2,y+2));
  assert.deepEqual(selected, [mob.id]);
  view.down(pointer(320,180,'mouse'));
  view.drag(pointer(320,100,'mouse'));
  view.up(pointer(320,100,'mouse'));
  assert.equal(view.auto,false);
  assert.equal(view.aim.direction,1);
  assert.equal(view.manual,arena.width-screenWidth);

  view.self = arena.players[1];
  view.down(pointer(120,150,'mouse'));
  view.up(pointer(430,150,'mouse'));
  assert.equal(view.manual, undefined);
  view.camera = 0;
  view.down(pointer(x,y));
  view.up(pointer(x,y));
  assert.deepEqual(selected, [mob.id]);
  view.down(pointer(400,150));
  view.drag(pointer(285,150));
  view.cancel();
  view.up(pointer(230,150));
  assert.equal(view.manual,230);
});

test('小地图反复往返时，离屏角色不污染下帧画布，归位后各座位只绘制一次', () => {
  // Run the real player renderer with a stand-in for the DOM-backed avatar textures.
  const arena = createArena('first-seed', 3, party);
  arena.width = screenWidth * 12; // Stress culling on an oversized synthetic map too.
  const ctx = createCanvas(1936, 1089).getContext('2d');
  const scale = ctx.canvas.width / screenWidth;
  ctx.scale(scale, scale);
  const at: number[] = [];
  const view = Object.assign(Object.create(BattleView.prototype), {
    arena, ctx, active:arena.players[0], effects:new Map(), reduced:true,
    playerArt: { draw(_: unknown, _player: unknown, x: number) { at.push(x); } },
  });
  for (const camera of [0, arena.width-screenWidth, screenWidth * 3, 0, 2300, 0]) {
    at.length = 0;
    ctx.save();
    ctx.translate(-camera, 0);
    view.camera = camera;
    for (const p of arena.players) view.drawPlayer(p, false, 0);
    ctx.restore();
    assert.equal(ctx.getTransform().e, 0);
    assert.ok(Math.abs(ctx.getTransform().a - scale) < 1e-6);
    assert.deepEqual(at, camera === 0 ? arena.players.map(p => p.x) : []);
  }
});

test('所有关卡开场站位分散，首领和斥候完整落在可见战场内', () => {
  for (const d of dungeons) for (const stage of stageOrder(d)) {
    for (const size of [1,2,3,4]) {
      const a = createArena(d.id,stage,party.slice(0,size));
      const unit = a.targets.find(t => t.id === (stage === d.stages.length ? 'boss' : 'mob0'))!;
      const radius = stage !== d.stages.length ? 52 + 24 : unit.stance === undefined ? 146 : 94;
      const label = [d.id,stage,size].join('/');
      assert.ok(unit.x + radius <= screenWidth - 80, label);
      for (const p of a.players) {
        assert.ok(p.x >= 120 && p.x + 165 < unit.x, label);
        assert.ok(a.players.every(other => p===other || Math.abs(p.x-other.x)>=90),label);
      }
    }
  }
});

test('所有座位使用各款武器，在开场风和双向最大风下都能命中各个可选目标', () => {
  for (const d of dungeons) for (const stage of stageOrder(d)) {
    for (const size of [1,2,3,4]) for (const {id:weapon} of weapons) {
      const a = createArena(d.id,stage,party.slice(0,size).map(p => ({...p,weapon})));
      const winds = [a.wind, d.wind, -d.wind];
      for (const p of a.players) for (const wind of winds) {
        a.active = p.id;
        a.wind = wind;
        for (const t of a.targets) {
          if (t.kind === 'plate') continue;
          const hint = aim(a,t.id);
          const label = [d.id,stage,size,p.id,weapon,wind,t.id].join('/');
          assert.ok(hint,label);
          assert.equal(trajectory(a,hint.angle,hint.power,hint.direction).hit,t.id,label);
        }
      }
    }
  }
});

test('推进时不重置墙边队友位置，也不平移巡逻中心与机关', () => {
  const a = createArena('mushroom-crossing',1,party);
  const scout = a.targets.find(t => t.id === 'mob0')!;
  const patrol = scout.spawnX!;
  a.players[1]!.x = a.width - 175;
  a.players[3]!.x = a.width - 70;
  const seats = a.players.map(p => p.x);
  a.progress = 2;
  beginRound(a);
  refresh(a);
  assert.equal(a.origin, 0);
  assert.deepEqual(a.players.map(p => p.x - a.origin), seats);
  assert.equal(scout.spawnX, patrol + a.origin);
  assert.equal(scout.x, scout.spawnX);
  assert.equal(a.targets.find(t => t.id === 'right')!.x, a.origin + 960);
  assert.equal(a.intents[0]!.x, a.players[0]!.x);
});

test('十至二十距的首、中、末区域，拖动坐标可逆，归位视窗与出生区域对齐', () => {
  for (let units = 10; units <= 20; units++) {
    const width = units * distanceUnit;
    for (const origin of [0, (width-screenWidth)/2, width-screenWidth]) {
      for (const local of [126,180,396,640,820]) {
        const x = origin + local;
        const mapped = worldX(width, miniX(width,x) / 206);
        assert.ok(Math.abs(mapped-x) < 1e-6);
        assert.equal(followX({width,origin},x),origin);
      }
      for (const x of [60, origin+1200, width-130, width-60]) {
        const camera = followX({width,origin},x);
        assert.ok(camera>=0 && camera+screenWidth<=width);
        assert.ok(x>camera && x<camera+screenWidth);
      }
    }
  }
});

test('同屏连发镜头稳定，跨屏落点和下一波起点之间平滑跟随', () => {
  const arena=createArena('first-seed',2,party.slice(0,1));
  const active=arena.players[0]!;
  const start={x:active.x+26,y:460}, end={x:1140,y:460};
  const track=[start,end];
  const shot={ bullets: [0,1540].map(delay=>({path:track,delay,damage:1})) };
  const replay={shot,track,start:1000,impact:3760,end:4090};
  const view=Object.assign(Object.create(BattleView.prototype),{
    active, self:active, replay, camera:0, cameraAt:0, playback:{actions:[]},
    map:{flights(){},paint(){}}, root:{classList:{toggle(){}}}, image(){}, el:()=>({}),
  });
  for(let t=1000;t<=4080;t+=16){
    view.updateCamera(arena,t);
    assert.equal(view.camera,0,'同屏内不追着弹体左右移动');
  }
  end.x=arena.width-80;
  view.cameraAt=0;
  let previous=0,furthest=0;
  const x=active.x;
  for(let t=1000;t<=4850;t+=16){
    view.updateCamera(arena,t);
    assert.ok(Math.abs(previous-view.camera)<=36,'跨屏连发或归位不应突然跳到另一端');
    previous=view.camera;
    furthest=Math.max(furthest,view.camera);
  }
  assert.ok(furthest>400);
  assert.equal(previous,0);
  assert.equal(active.x,x);
});
