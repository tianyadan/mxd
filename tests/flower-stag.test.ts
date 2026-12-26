import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { createArena } from '../assets/scripts/online/arena';
import { fighter, newProfile } from '../assets/scripts/online/progression';
import { BattleArt, type ArtCue } from '../web/battle-art';
import { stagMotion } from '../web/flower-stag-rig.mjs';
import { bossFrames } from '../web/boss-fx';

test('花冠鹿王的分层骨架共用图鉴素材，踏步、受击、蓄力和打断各自改变姿势',async()=>{
  const file='../tools/build-flower-stag.mjs';
  const {stagSheet}=await import(file);
  // Build from source in a clean checkout, without relying on dist.
  const image=await loadImage(stagSheet().toBuffer('image/png'));
  assert.deepEqual(bossFrames('01'),['boss/01-rig','weapon/19-06']);
  const c=createCanvas(1280,720).getContext('2d') as unknown as CanvasRenderingContext2D;
  const art=new BattleArt(c,name=>(name==='boss/01-rig'?image:{naturalWidth:0}) as HTMLImageElement);
  const a=createArena('first-seed',3,[fighter(newProfile('春风'),'a')]);
  const boss=a.targets.find(t=>t.kind==='boss')!;
  const snap=structuredClone(a);
  function draw(cue:ArtCue,reduced=false) {
    c.clearRect(0,0,1280,720);
    const top=art.enemy(a,boss,'01',cue,1800,reduced);
    assert.ok(c.getTransform().isIdentity);
    assert.equal(c.globalAlpha,1);
    return top;
  }
  const idle=draw({kind:'idle',t:0})!;
  assert.ok(c.getImageData(boss.x-70,255,140,225).data.some((v,i)=>i%4===3&&v===255));
  assert.ok(draw({kind:'hit',t:.24})!.x>idle.x+12);
  assert.ok(draw({kind:'warn',t:.45,spell:'万花齐放'})!.y<idle.y);
  assert.equal(draw({kind:'dead',t:1}),undefined);
  const steps=[.25,.75].map(t=>{
    draw({kind:'move',t,walkBy:-100});
    return c.getImageData(boss.x-126,486,244,24).data;
  });
  assert.notDeepEqual(steps[0],steps[1]);
  const to={x:a.players[0]!.x,y:462};
  for(const spell of ['鹿鸣追矢','飞枝落印','藤圈','万花齐放']) for(const reduced of [true,false]) {
    draw({kind:'attack',t:.79,spell,to},reduced);
    assert.ok(c.getImageData(to.x-35,to.y-32,70,65).data.some((v,i)=>i%4===3&&v>96),spell);
  }
  assert.deepEqual(a,snap);
});

test('鹿王待机眨眼，低动态关闭位移、步伐与摇晃',()=>{
  assert.ok(stagMotion({kind:'idle',t:0},4200,false).blink);
  assert.ok(stagMotion({kind:'interrupt',t:.2},0,false).blink);
  for(const kind of ['hit','attack','move','warn'] as const) {
    const p=stagMotion({kind,t:.29,walkBy:100},4300,true);
    assert.equal(p.dx,0);
    assert.equal(p.dy,0);
    assert.equal(p.walk,0);
    assert.equal(p.cycle,0);
    assert.equal(p.strike,0);
    assert.equal(p.breath,0);
  }
});
