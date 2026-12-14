import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas';
import { drawFriends, gesture, type Friend } from '../web/summer-party';
import { entrance } from '../web/views';

const four:Friend[]=['spring','dragon','kitty','berry'];

test('四位同伴各自眨眼、抬手、左右挥手并回到原姿，错开招手时刻',()=>{
  const frames=Array.from({length:400},(_,i)=>four.map(id=>gesture(id,i*20)));
  for (const i of four.keys()) {
    const poses=frames.map(frame=>frame[i]!);
    assert.equal(poses[0]!.blink,0);
    assert.equal(poses[0]!.wave,0);
    assert.ok(poses.filter(p=>p.blink===1).length>=2);
    assert.ok(poses.some(p=>p.blink>0 && p.blink<1));
    assert.ok(poses.some(p=>p.wave===1 && p.swing>.85));
    assert.ok(poses.some(p=>p.wave===1 && p.swing<-.85));
    assert.equal(poses.at(-1)!.wave,0);
  }
  for (const f of frames)assert.ok(f.filter(p=>p.wave>0).length<=1);
});

test('账号登录和创建页使用同一组同伴，注册选人仍显示真实初始穿搭',()=>{
  for(const create of [false,true]) {
    const screen=entrance(create,'');
    assert.match(screen,/class="companions"/);
    assert.equal((screen.match(/<moss-avatar /g)||[]).length,create?2:0);
    assert.match(screen,/id="account"/);
  }
});

test('原画大小、眼睛位置与动作匹配，静止帧可复现，绘制结束后画布状态复原',async t=>{
  const previous=globalThis.Path2D;
  Object.assign(globalThis,{Path2D});
  t.after(()=>{Object.assign(globalThis,{Path2D:previous});});
  const sheet=await loadImage('art-source/ui-review/bloom/friends.png');
  assert.deepEqual([sheet.width,sheet.height],[1254,1254]);
  const canvas=createCanvas(800,560);
  const ctx=canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  const render=(time:number)=>{
    drawFriends(ctx,sheet as unknown as CanvasImageSource,time);
    assert.equal(ctx.globalAlpha,1);
    assert.equal(ctx.getTransform().e,0);
  };
  render(0);
  const idle=canvas.toBuffer('image/png');
  for(const [i,[x,y]] of ([[100,222],[414,207],[244,347],[590,331]] as const).entries()) {
    render(0);
    const eyes=()=>ctx.getImageData(x-15,y-14,51,35).data;
    const opened=eyes();
    assert.ok(opened.filter((v,j)=>j%4===3 && v>240).length>1000);
    const when=Array.from({length:400},(_,n)=>n*20).find(n=>gesture(four[i]!,n).blink===1)!;
    render(when);
    assert.notDeepEqual(eyes(),opened);
  }
  for(const ms of [1400,3200,5500,7500])render(ms);
  render(0);
  assert.deepEqual(canvas.toBuffer('image/png'),idle);
});
