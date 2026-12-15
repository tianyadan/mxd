import {parseSettings} from '../shared/preferences';
import {Battle} from '../client/battle';
import {Stage} from '../client/ui';
import type {Control,GameHost,Touch} from '../client/platform';
import type {Input} from '../assets/scripts/online/protocol';
import type {Session} from '../client/session';
import type {Artwork} from '../client/art';

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas} from '@napi-rs/canvas';
import {createArena,emit,type Bullet,type Shot} from '../assets/scripts/online/arena';
import {fighter,newProfile} from '../assets/scripts/online/progression';
import {BattleArt} from '../web/battle-art';
import {Camera,visibleUnit} from '../client/camera';
import {Playback,currentWave} from '../client/playback';

const start=()=>createArena('first-seed',1,[fighter(newProfile('晨星'),'me')]);

test('相机缓动、有界、手动浏览和复位不修改角色或场景坐标',()=>{
  const a=start();a.width=5120;
  const before=structuredClone(a),c=new Camera();
  c.update(a,100,1000);
  assert.equal(c.x,0);
  c.update(a,100,1016,760);
  assert.equal(c.x,0);
  c.update(a,100,1032,2520);
  assert.ok(c.x>0&&c.x<=36);
  c.pan(a,-10);assert.equal(c.x,0);
  c.pan(a,a.width);assert.equal(c.x,3840);
  c.home();
  c.update(a,100,1048);
  assert.ok(c.x<3840&&c.x>=3804);
  assert.deepEqual(a,before);
});

test('逐波追踪命中的分支，血量只在各次命中时变化，轮询不重播',()=>{
  const a=start(),next=structuredClone(a);
  const t=next.targets[0]!;
  a.targets[0]!.hp=a.targets[0]!.maxHp=100;
  t.maxHp=100;t.hp=52;
  const bullet=(delay:number,damage:number):Bullet=>({delay,damage,hit:damage?t.id:'',angle:45,
    path:[{x:110,y:470},{x:385,y:-900},{x:780,y:454}]});
  const first=bullet(0,0);
  next.lastShot={...first,playerId:'me',direction:1,turn:a.turn,skill:'basic',power:52,damage:48,
    bullets:[first,bullet(0,23),bullet(1320,25)],critical:false} satisfies Shot;
  emit(next,{kind:'shoot',source:'me',target:t.id,duration:2320});
  emit(next,{kind:'hit',source:'me',target:t.id,after:77,before:100,amount:23,bullet:1});
  emit(next,{kind:'hit',source:'me',target:t.id,after:52,before:77,amount:25,bullet:2});
  next.turn++;
  const before=structuredClone(next),view=new Playback();
  view.sync(a,0,1000);
  view.sync(next,2320,2000);
  const replay=view.replay!;
  assert.equal(currentWave(replay,2600).focus.damage,23);
  assert.equal(currentWave(replay,3400).focus.damage,25);
  assert.ok(replay.shot.bullets[0]!.path[1]!.y>=60);
  assert.equal(view.arena.targets[0]!.hp,100);
  view.sync(structuredClone(next),1100,3220);
  assert.equal(view.arena.targets[0]!.hp,77);
  assert.equal(view.replay?.start,2000);
  view.sync(next,0,4330);
  assert.equal(view.arena.targets[0]!.hp,52);
  assert.equal(view.floats.length,1);
  assert.deepEqual(next,before);
});

test('共享粒子与关节蒙版无需 DOM 和 Path2D，十个系列与所有首领均可绘制',()=>{
  const canvas=createCanvas(1280,720),sprite=createCanvas(64,64);
  sprite.getContext('2d').fillRect(0,0,64,64);
  const c=canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  const art=new BattleArt(c,()=>sprite as unknown as HTMLImageElement);
  const a=start(),p=a.players[0]!;
  const shots:Bullet[]=[{angle:35,delay:0,damage:1,hit:'boss',path:[{x:100,y:424},{x:420,y:257},{x:740,y:432}]}];
  for(let i=1;i<=10;i++){
    p.weapon=String(i).padStart(2,'0');p.form=6;
    for(const time of [75,321,645,1080])art.volley(p,shots,time,600,false);
  }
  const t={...a.targets[0]!,id:'boss',kind:'boss' as const,x:800,hp:100,maxHp:100};
  for(let i=1;i<=28;i++)for(const kind of ['move','attack','hit','dead'] as const)
    art.enemy(a,t,String(i).padStart(2,'0'),{kind,t:.41,to:{x:201,y:475}},1210,false);
  assert.ok(c.getImageData(0,0,1280,720).data.some(v=>v>0));
  assert.equal(c.getTransform().a,1);
});

test('重连只补当前纸飞机，跳过不改变快照，过期战报不能拉回上一位置',()=>{
  const a=start(),p=a.players[0]!,old=structuredClone(a);
  const from={x:p.x,y:510},to={x:1430,y:510};
  emit(a,{source:'me',target:'me',kind:'hit',before:300,after:p.hp,duration:522});
  emit(a,{source:'me',target:'me',kind:'move',from,to,duration:1170,
    flight:{hit:'ground',path:[from,{x:987,y:91},to]}});
  p.x=to.x;
  const snapshot=structuredClone(a);
  const view=new Playback();
  view.sync(a,680,1700);
  assert.equal(view.arena.players[0]!.x,from.x);
  assert.equal(view.floats.length,0);
  view.skip();
  assert.equal(view.arena.players[0]!.x,to.x);
  view.sync(a,630,1750);
  assert.equal(view.arena.players[0]!.x,to.x);
  view.sync(old,0,1820);
  assert.equal(view.arena.players[0]!.x,to.x);
  assert.deepEqual(snapshot,a);
});

test('实际助战触发护盾、治疗飘字，服务端提前结束时不再等待本地时钟',()=>{
  const a=start(),b=structuredClone(a),p=b.players[0]!;
  p.hp=120;
  a.players[0]!.hp=102;
  const from={x:250,y:440},to={x:p.x,y:440};
  emit(b,{kind:'heal',source:'ally',target:p.id,from,to,duration:480,before:102,after:120,text:'暖芽'});
  emit(b,{kind:'shield',source:'ally',target:p.id,from,to,duration:480,before:0,after:12,text:'微光护佑'});
  p.barrier=12;
  const view=new Playback();
  view.sync(a,0,100);
  view.sync(b,960,300);
  view.sync(b,400,860);
  assert.equal(view.arena.players[0]!.hp,120);
  assert.equal(view.arena.players[0]!.barrier,0);
  assert.equal(view.floats[0]?.text,'+18');
  view.sync(b,0,1180);
  assert.equal(view.arena.players[0]!.barrier,12);
  assert.equal(view.floats.at(-1)?.text,'微光护佑');
});

test('竞技场隐身目标不显示为小地图标记，己方仍可见',()=>{
  const a=start(),p=a.players[0]!;
  p.hidden=true;
  a.duel={};
  assert.ok(visibleUnit(p,a,p.id));
  assert.equal(visibleUnit(p,a,'opponent'),false);
});

function battleScreen(){
  const arena=start();
  const room={arena,phase:'battle',seats:arena.players,playbackMs:0,chargingId:''};
  const sent:Input[]=[];
  const g={settings:parseSettings(null),state:{room,self:'me'},remaining:9600,elapsed:0,play:(input:Input)=>sent.push(input),chime(){}} as unknown as Session;
  const view=new Battle();
  let buttons:readonly Control[]=[];
  type Event=(e:{changedTouches:Touch[]})=>void;
  let down:Event,end:Event,cancel:Event;
  const stage=new Stage({
    createCanvas:()=>createCanvas(1280,720),
    createOffscreenCanvas:({width,height}:{width:number;height:number})=>createCanvas(width,height),
    getWindowInfo:()=>({windowWidth:1280,windowHeight:720,pixelRatio:1}),
    onTouchStart:(fn:Event)=>down=fn,onTouchEnd:(fn:Event)=>end=fn,onTouchCancel:(fn:Event)=>cancel=fn,
    controls:(list:readonly Control[])=>buttons=list,
  } as unknown as GameHost);
  stage.art={image(){},avatar(){}} as unknown as Artwork;
  function frame(time=Date.now(),busy=false){
    stage.begin();stage.now=time;
    view.draw(stage,g);
    if(busy)stage.block();
    stage.end(busy);
  }
  function touch(x:number,y:number,identifier=1){
    const e={changedTouches:[{clientX:x,clientY:y,identifier}]};
    down(e);
    return {up:()=>end(e),cancel:()=>cancel(e)};
  }
  frame();
  return {sent,room,stage,frame,touch,get:(name:string)=>buttons.find(b=>b.label===name)};
}

test('原 H5 右侧四键与底部圆形发射键使用同一套命中区域，蓄力时第二指只调角',()=>{
  const {sent,room,frame,touch,get}=battleScreen();
  for(const [i,key] of ['追加 +1','追加 +2','三叉','增伤'].entries()){
    const b=get(key)!;
    assert.deepEqual([b.x,b.y,b.w,b.h],[1212,274+66*i,56,56]);
  }
  assert.equal(get('按住蓄力')?.x,1130);
  touch(1240,302).up();frame();
  touch(1240,434).up();frame();
  touch(1240,500).up();frame();
  assert.ok(get('增伤 50%'));
  touch(903,458).up();frame();
  const fire=touch(1198,636);
  assert.equal(sent[0]?.type,'charge');
  if(sent[0]?.type!=='charge')return;
  assert.deepEqual(sent[0].combo,{extra:1,fork:true,boost:0},'不足时保留原组合');
  Object.assign(room,{chargingId:'me',chargingCombo:sent[0].combo,chargeMs:480});
  frame();
  touch(119,588,2).up();frame();
  assert.equal(sent.length,1);
  fire.up();frame();
  assert.equal(sent[1]?.type,'shoot');
  if(sent[1]?.type==='shoot')assert.equal(sent[1].angle,36);
});

test('长按移动每步读取当前状态，等待服务端时不叠加，触摸取消和按键松开均停止',()=>{
  const {sent,stage,frame,touch}=battleScreen();
  const step=touch(166,682),now=Date.now();
  frame(now+100);
  assert.equal(sent.length,1);
  frame(now+900,true);
  assert.equal(sent.length,1);
  frame(now+960);
  assert.equal(sent.length,2);
  step.cancel();frame(now+1400);
  assert.equal(sent.length,2);
  stage.pressKey('向左移动','arrowleft');
  stage.release('arrowleft');frame(now+2400);
  assert.deepEqual(sent.map(input=>input.type==='move'?input.dx:input.type),[32,32,-32]);
});
