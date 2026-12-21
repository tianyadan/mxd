import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { act, createArena, playbackDuration, type Arena, type Fighter } from '../assets/scripts/online/arena';
import { duelAim, duelMap } from '../assets/scripts/online/duel';
import { arrivalMs } from '../assets/scripts/online/flight-clock';
import { botTurn, duelView } from '../server/duel';
import { BattleView } from '../web/battle';
import { BattleArt } from '../web/battle-art';

function duel(ids=['bot:A','B'],seed=13) {
  const players:Fighter[]=ids.map(id=>({id,name:id,weapon:'01',hp:300,damage:130,pet:'',form:0,outfit:'01'}));
  const a=createArena(duelMap,1,players,players.length,'easy',true,seed);
  a.wind=0;
  a.windSeed=1;
  a.critSeed=0;
  return a;
}

// Exercise the snapshot entry point, event clock, camera and real projectile
// renderer. Only the surrounding DOM and textures are replaced.
function screen(t:TestContext,a:Arena,selfId='B') {
  let clock=5000;
  t.mock.method(performance,'now',()=>clock);
  const old=globalThis.Path2D;
  Object.assign(globalThis,{Path2D});
  t.after(()=>{Object.assign(globalThis,{Path2D:old});});
  const ctx=createCanvas(1280,720).getContext('2d') as unknown as CanvasRenderingContext2D;
  const before=duelView(structuredClone(a),selfId);
  const view=Object.assign(Object.create(BattleView.prototype),{
    arena:before,latest:before,selfId,self:before.players.find(p=>p.id===selfId),active:before.players[0],
    camera:0,cameraAt:0,effects:new Map(),floats:[],soundedSeconds:new Set(),petStrikes:[],
    artboard:new BattleArt(ctx,()=>({naturalWidth:0} as HTMLImageElement)),
    map:{paint(){},flights(){},invalidateMarkers(){}},refresh(){},positionTools(){},image(){},el:()=>({}),
  });
  function receive(left:number) {
    const snapshot=structuredClone(duelView(a,selfId));
    const copy=structuredClone(snapshot);
    view.update(snapshot,selfId,a.status==='playing'?10000:0,'',{playbackMs:left});
    assert.deepEqual(snapshot,copy,'回放不改动服务器弹道和伤害');
  }
  function checkFlight() {
    const replay=view.replay;
    assert.ok(replay,'应保留这次出手的弹道');
    const b=replay.shot.bullets[0],launch=replay.start+b.delay;
    const hit=replay.start+arrivalMs(b),end=view.playback.end;
    const victim=()=>view.arena.players.find((p:Fighter)=>p.id===b.hit);
    const before=victim().hp;
    assert.ok(b.damage>0);
    let drawn=false;
    for(;clock<hit;clock+=16) {
      view.tickPlayback(clock);
      const live=view.updateCamera(view.arena,clock);
      assert.equal(victim().hp,before,'空中不得提前扣血');
      if(clock<launch) continue;
      assert.equal(live.length,1);
      const x=live[0].x-view.camera;
      assert.ok(x>0 && x<1280,'跟随画面始终能看到主弹的横坐标');
      if(!drawn && clock>launch+b.flightMs*.9) {
        ctx.clearRect(0,0,1280,720);
        ctx.save();
        ctx.translate(-view.camera,0);
        view.drawShot(replay,clock);
        ctx.restore();
        const pixels=ctx.getImageData(x-8,live[0].y-8,16,16).data;
        drawn=pixels.some((v,i)=>i%4===3 && v>64);
      }
    }
    assert.ok(drawn,'落地前确实绘制了弹体');
    assert.equal(view.arena.terrain.holes.length,a.terrain!.holes.length-1);
    view.tickPlayback(hit);
    const target=a.players.find(p=>p.id===b.hit)!;
    assert.equal(victim().hp,target.hp);
    assert.equal(view.arena.terrain.holes.length,a.terrain!.holes.length);
    view.tickPlayback(end-1);
    assert.equal(victim().y,target.y,'补播中的下落也应在下一回合前完成');
    view.tickPlayback(end+1);
    assert.equal(view.arena,view.latest);
    clock=end+1450;
  }
  return {view,receive,checkFlight};
}

test('推送丢失后轮询到机器人出手，即使计时已过也先播弹道再扣血，重复快照不跳播',t=>{
  const a=duel(), display=screen(t,a);
  botTurn(a,()=>.5);
  display.receive(0);
  assert.ok(display.view.playback);
  const pending=display.view.playback;
  assert.equal(display.view.deadline,performance.now()+10000,'倒计时仍按服务器剩余时间计算');
  assert.ok(pending.end-performance.now()<=1000,'补播不能占用整个下一回合');
  display.receive(0);
  assert.equal(display.view.playback,pending);
  display.checkFlight();
  display.receive(0);
  assert.equal(display.view.playback,undefined,'同一条射击事件只播一次');
});

test('机器人致命一击到达结算快照时仍能看完弹道和命中，再展示胜负',t=>{
  const a=duel();
  a.players[0]!.rage=100;
  a.players[1]!.hp=1;
  const display=screen(t,a);
  botTurn(a,()=>.5);
  assert.equal(a.status,'won');
  assert.equal(a.lastShot!.skill,'ultimate');
  display.receive(0);
  assert.equal(display.view.arena.status,'playing');
  assert.ok(performance.now()+display.view.remainingPlaybackMs>display.view.replay.impact);
  display.checkFlight();
  assert.equal(display.view.arena.status,'lost');
});

test('2v2 阵亡后观战三名机器人连续出手，迟到快照仍按实际射手和每发命中时刻播放',t=>{
  const a=duel(['bot:A','bot:B','bot:C','D']);
  a.players[3]!.hp=0;
  const display=screen(t,a,'D');
  display.view.watch='bot:B';
  for(let i=0;i<3;i++) {
    const {active,seq}=a;
    botTurn(a,()=>.5);
    display.receive(playbackDuration(a,seq)-1400);
    assert.equal(display.view.replay?.player.id,active);
    display.checkFlight();
    assert.equal(display.view.self.hp,0);
  }
});

test('竞技场手动看向另一端后跟回机器人发射点，预调角度不改变在飞弹体',t=>{
  const a=duel(), display=screen(t,a);
  display.view.manual=display.view.camera=a.width-1280;
  display.view.cameraAt=performance.now()-16;
  display.view.nextDuelAngle=35;
  botTurn(a,()=>.5);
  display.receive(playbackDuration(a,0)-50);
  assert.equal(display.view.replay.shot.angle,a.lastShot!.angle);
  display.checkFlight();
  assert.equal(display.view.aim.angle,35);
});

test('真人的正常出手维持服务器飞行时间，隐身射手与不连续历史不补造弹道',t=>{
  for(const mode of ['normal','hidden','gap']) {
    const a=duel(['A','B'],0);
    if(mode==='hidden') Object.assign(a.players[0]!,{hidden:true,hideUntil:5});
    const display=screen(t,a);
    act(a,'A',{type:'shoot',...duelAim(a)!});
    if(mode==='gap') a.events.shift();
    display.receive(playbackDuration(a,0));
    if(mode==='normal') {
      assert.deepEqual(display.view.replay.shot,a.lastShot);
      display.checkFlight();
    } else assert.equal(display.view.replay,undefined);
  }
});
