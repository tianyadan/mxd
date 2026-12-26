import { test } from 'node:test';
import { createCanvas } from '@napi-rs/canvas';
import assert from 'node:assert/strict';
import { act, createArena, playbackDuration, type Arena, type Fighter } from '../assets/scripts/online/arena';
import { enemyPhase, target } from '../assets/scripts/online/arena-enemies';
import { duelMap } from '../assets/scripts/online/duel';
import { arrivalMs } from '../assets/scripts/online/flight-clock';
import { duelView } from '../server/duel';
import { beginVolley, launchVolleyWave, volleyView } from '../server/live-volley';
import { BattleView } from '../web/battle';
import { healGreen } from '../web/healing';

const hero:Fighter={id:'A',name:'晴空',weapon:'18',hp:300,damage:130,agility:2000,pet:'',form:0,outfit:'01'};
const shot={type:'shoot',angle:48,power:43,direction:1,combo:{extra:2,fork:false,boost:0}} as const;

function duel(seed=0,weapon='18') {
  const a=createArena(duelMap,1,[{...hero,weapon},{...hero,id:'B',name:'星辰',weapon}],2,'easy',true,seed);
  a.wind=0;
  a.critSeed=0;
  return a;
}

function display(arena:Arena,selfId='B') {
  return Object.assign(Object.create(BattleView.prototype),{
    selfId,arena,latest:arena,active:arena.players[0],self:arena.players.find(p=>p.id===selfId),
    camera:0,effects:new Map(),floats:[],map:{invalidateMarkers(){}},refresh(){},
  });
}

test('连发锁定前每次落弹即刻挖坑并下落，重连和最终回放都不回跳，房间快照不变',()=>{
  const a=duel(), raw=structuredClone(a);
  const v=beginVolley(a,'A',shot,0);
  assert.equal(launchVolleyWave(a,v),undefined);
  assert.equal(launchVolleyWave(a,v),undefined);
  const partial=volleyView(a,v,'B',0);
  const first=arrivalMs(partial.shot!.bullets[0]!);
  assert.ok(first+250<v.next);
  const view=display(a);
  view.updateLiveVolley(partial,0);
  view.paintLiveTerrain(first-1);
  assert.equal(view.arena.terrain.holes.length,0);
  view.paintLiveTerrain(first+80);
  assert.equal(view.arena.terrain.holes.length,1);
  assert.ok(view.self.y>400 && view.self.y<426);
  view.paintLiveTerrain(first+250);
  assert.equal(view.self.y,426);
  const reconnect=display(a);
  reconnect.updateLiveVolley(volleyView(a,v,'B',first+250),first+250);
  reconnect.paintLiveTerrain(first+250);
  assert.equal(reconnect.self.y,426);
  assert.deepEqual(a,raw);
  const final=launchVolleyWave(a,v)!;
  view.latest=final;
  view.startPlayback(a,final.events.filter(e=>e.seq>a.seq),0,playbackDuration(final,a.seq),view.liveVolley);
  view.tickPlayback(v.next);
  assert.equal(view.self.y,426);
  const second=arrivalMs(final.lastShot!.bullets[1]!);
  view.tickPlayback(second+250);
  assert.equal(view.self.y,452);
  assert.equal(view.arena.terrain.holes.length,2);
  assert.deepEqual(a,raw);
});

test('隐身射手不显示弹道，受击者仍在每次落弹时看到自己的地面与位置变化',()=>{
  const a=duel();
  a.players[0]!.hidden=true;
  a.players[0]!.hideUntil=5;
  const before=duelView(a,'B');
  const v=beginVolley(a,'A',shot,0);
  launchVolleyWave(a,v);
  launchVolleyWave(a,v);
  const time=arrivalMs(v.shot!.bullets[0]!)+250;
  const partial=volleyView(a,v,'B',time);
  assert.equal(partial.shot,undefined);
  assert.equal(partial.angle,undefined);
  const view=display(before);
  view.updateLiveVolley(partial,time);
  view.paintLiveTerrain(time);
  assert.equal(view.arena.terrain.holes.length,1);
  assert.equal(view.self.y,426);
  Object.assign(view,{image(){},positionTools(){},el:()=>({})});
  Object.assign(view.map,{paint(){},flights(){}});
  view.updateCamera(view.arena,time);
  assert.ok(view.self.x-view.camera<1200);
  const final=duelView(launchVolleyWave(a,v)!,'B');
  assert.equal(final.lastShot,null);
  view.latest=final;
  view.startPlayback(before,final.events.filter(e=>e.seq>a.seq),0,playbackDuration(final,a.seq),view.liveVolley);
  view.tickPlayback(v.next);
  assert.equal(view.self.y,426);
  assert.equal(view.arena.terrain.holes.length,1);
  assert.equal(view.arena.players[0].y,undefined);
});

test('同一波三叉的慢弹与已下落的新碰撞体接触，不能在原来的头顶凭空爆炸',()=>{
  const a=duel(2,'16');
  act(a,'A',{...shot,angle:50,power:36,combo:{...shot.combo,extra:0,fork:true}});
  const [middle,,lower]=a.lastShot!.bullets;
  assert.ok(arrivalMs(lower!)<arrivalMs(middle!));
  const first=a.events.find(e=>e.kind==='fall')!;
  assert.equal(first.bullet,2);
  assert.equal(lower!.hit,'B');
  // The first crater is centred seven units left of the rival's feet.
  const lowered=364+Math.sqrt(35**2-7**2);
  assert.ok(Math.abs(first.to!.y-lowered)<.001);
  assert.equal(middle!.hit,'B');
  const contact=middle!.path.at(-1)!;
  // The explosion centre enters the prone sprite itself after the drop.
  assert.ok(Math.abs(Math.hypot(contact.x-980,contact.y-(lowered-37))-24)<.001);
  assert.ok(middle!.crater!.y>lower!.crater!.y);
});

test('同一发命中多个目标时独立显示暴击与普通伤害，吸血只显示绿色加号和数字',()=>{
  const a=createArena('first-seed',2,[{...hero,weapon:'01',crit:900,drain:100}]);
  a.wind=0;
  a.critSeed=0;
  a.players[0]!.hp=200;
  a.targets=[275,300].map((x,i)=>({...target('mob'+i,'莓果哨',x,458,'enemy',43,500),guard:'berry',resist:i*1000}));
  act(a,'A',{type:'shoot',angle:21,power:35,direction:1});
  const view=display(a,'A');
  const hits=a.events.filter(e=>e.kind==='hit' && e.source==='A');
  assert.equal(hits.length,2);
  const [crit,normal]=hits;
  const heal=a.events.find(e=>e.kind==='heal' && e.text==='吸血')!;
  for(const e of [crit!,normal!,heal]) view.effect(e,100);
  const [red,ordinary,green]=view.floats;
  assert.equal(red.text,String(crit!.amount));
  assert.equal(red.color,'#ff3131');
  assert.equal(ordinary.text,'−'+normal!.amount);
  assert.equal(ordinary.color,'#ffe94e');
  assert.equal(green.text,'+'+heal.amount);
  assert.equal(green.color,healGreen);
  const ctx=createCanvas(600,500).getContext('2d');
  view.ctx=ctx;
  view.drawFloatingText(140);
  const pixels=ctx.getImageData(0,0,600,500).data;
  const rows=(r:number,g:number,b:number)=>{
    const ys=new Set<number>();
    for(let i=0;i<pixels.length;i+=4) {
      if(pixels[i]===r && pixels[i+1]===g && pixels[i+2]===b && pixels[i+3]===255) ys.add(Math.floor(i/2400));
    }
    return ys.size;
  };
  const normalHeight=rows(255,233,78);
  assert.ok(normalHeight>0 && rows(255,49,49)>normalHeight*1.2);
  assert.ok(rows(85,255,148)>0);
  view.drawFloatingText(1500);
  assert.equal(view.floats.length,0);
});

test('竞技投射与副本敌方造成的暴击都标记在实际命中事件',()=>{
  const a=duel();
  a.players[0]!.crit=900;
  act(a,'A',shot);
  const pve=createArena('first-seed',2,[hero]);
  for(const enemy of pve.targets) enemy.crit=1500;
  enemyPhase(pve);
  for(const scene of [a,pve]) {
    const hit=scene.events.find(e=>e.kind==='hit' && e.target===scene.players.at(-1)!.id);
    assert.ok(hit?.amount);
    const view=display(scene,hit.target);
    view.effect(hit,100);
    assert.equal(view.floats[0].text,String(hit.amount));
    assert.equal(view.floats[0].color,'#ff3131');
  }
});

test('暴击数字在命中时弹出并收拢，减少动态效果时保留醒目轮廓且不移动',()=>{
  const view=display(duel());
  const ctx=createCanvas(480,400).getContext('2d');
  view.ctx=ctx;
  view.effect({kind:'hit',target:'B',to:{x:240,y:300},bullet:0,amount:789,critical:true},100);
  const frame=(ms:number)=>{
    ctx.clearRect(0,0,480,400);
    view.drawFloatingText(ms);
    assert.ok(ctx.getTransform().isIdentity);
    assert.equal(ctx.globalAlpha,1);
    return ctx.getImageData(0,0,480,400).data;
  };
  const width=(image:Uint8ClampedArray)=>{
    let left=480,right=-1;
    for(let i=3;i<image.length;i+=4) if(image[i]!>128){
      const x=(i>>2)%480;
      left=Math.min(left,x);right=Math.max(right,x);
    }
    return right-left+1;
  };
  const pop=frame(190),settled=frame(660);
  assert.ok(width(pop)>width(settled)*1.25);
  assert.ok(width(settled)>100);
  view.reduced=true;
  const still=frame(190);
  assert.ok(width(still)>100);
  assert.deepEqual(still,frame(660));
  assert.ok(!frame(1400).some(v=>v));
  assert.equal(view.floats.length,0);
});

test('三叉同拍暴击合并数字，相邻落点的多次暴击与普通伤害错开',()=>{
  for(const y of [216,300,450]){
    const view=display(duel());
    const hit={kind:'hit',target:'B',to:{x:580,y},critical:true};
    view.effect({...hit,bullet:0,amount:96},100);
    view.effect({...hit,bullet:1,amount:102},100);
    view.effect({...hit,bullet:2,amount:190},125);
    view.effect({...hit,bullet:3,amount:155,critical:false},160);
    view.effect({...hit,bullet:4,amount:125,to:{x:600,y}},170);
    const labels: {text:string;x:number;y:number}[]=view.floats;
    assert.deepEqual(labels.map(f=>f.text),['198','190','−155','125']);
    for(const [i,a] of labels.entries()) for(const b of labels.slice(i+1)){
      assert.ok(Math.abs(a.y-b.y)>94 || Math.abs(a.x-b.x)>146);
    }
  }
});

test('最后一击致死不会抹去前两击仍存活时的下落',()=>{
  const a=duel();
  a.players[1]!.hp=200;
  const v=beginVolley(a,'A',shot,0);
  launchVolleyWave(a,v);
  launchVolleyWave(a,v);
  const partial=volleyView(a,v,'B',v.next);
  assert.deepEqual(partial.falls?.map(f=>f.to),[426,452]);
  const final=launchVolleyWave(a,v)!;
  assert.deepEqual(final.lastShot!.bullets.map(b=>b.hit),['B','B','B']);
  const hits=final.events.filter(e=>e.kind==='hit');
  assert.equal(hits[2]!.after,0);
  const falls=final.events.filter(e=>e.kind==='fall');
  assert.deepEqual(falls.map(e=>e.to!.y),[426,452]);
  assert.equal(falls[0]!.after,hits[0]!.after);
  assert.equal(falls[1]!.after,hits[1]!.after);
  assert.equal(final.players[1]!.y,452);
});

test('错过最终回放时清除无限期的临时弹道，避免镜头锁在旧落点',()=>{
  const a=duel();
  const v=beginVolley(a,'A',shot,0);
  launchVolleyWave(a,v);
  launchVolleyWave(a,v);
  const view=display(a);
  view.present=()=>{};
  view.updateLiveVolley(volleyView(a,v,'B',0),0);
  assert.ok(view.replay);
  const final=launchVolleyWave(a,v)!;
  view.update(final,'B',0,'',{playbackMs:0});
  assert.equal(view.liveVolley,undefined);
  assert.ok(!view.replay);
});

test('隐身受击者的下落位置仅向本方公开，减少动态效果模式立即落至支撑面',()=>{
  const a=duel();
  a.players[1]!.hidden=true;
  const v=beginVolley(a,'A',shot,0);
  launchVolleyWave(a,v);
  launchVolleyWave(a,v);
  const time=arrivalMs(v.shot!.bullets[0]!);
  const actor=volleyView(a,v,'A',time);
  assert.ok(!actor.falls?.length);
  const view=display(a);
  view.reduced=true;
  view.updateLiveVolley(volleyView(a,v,'B',time),time);
  view.paintLiveTerrain(time);
  assert.equal(view.self.y,426);
  assert.equal(a.players[1]!.y,400);
});
