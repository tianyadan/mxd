import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { act, aim, createArena, playbackDuration, type Arena } from '../assets/scripts/online/arena';
import { target } from '../assets/scripts/online/arena-enemies';
import { flightProgress } from '../assets/scripts/online/flight-clock';
import { fighter, newProfile } from '../assets/scripts/online/progression';
import type { Input } from '../assets/scripts/online/protocol';
import { BattleView } from '../web/battle';
import { petArt } from '../web/pet-art';
import { drawPetStrike, type PetStrike } from '../web/pet-cast';
import { petButtons } from '../web/pet-battle';
import { flightRibbon } from '../web/projectile';

function scene(id:string,level:number) {
  const p=newProfile('冒险者');
  p.pet=id;
  p.pets[id]={level,stars:1,active:0,xp:0};
  const a=createArena('first-seed',2,[fighter(p,'a')]);
  a.wind=0;
  a.targets=[{...target('dummy','木桩',610,458,'enemy',48,5000),guard:'berry'}];
  return a;
}

function display(a:Arena) {
  const self=a.players[0]!;
  return Object.assign(Object.create(BattleView.prototype),{
    selfId:self.id,arena:a,latest:a,active:self,self,
    camera:0,effects:new Map(),petStrikes:[],floats:[],refresh(){},
    hud:{showConditions(){}},deadline:performance.now()+15000,
    aim:aim(a,'dummy'),combo:{extra:2,fork:true,boost:10},mode:'ultimate',
  });
}

test('一个宠物按钮，按键和触屏均提交单发蓄力与释放，移出按钮可取消',async()=>{
  assert.equal(petButtons.match(/<button/g)?.length,1);
  assert.match(petButtons,/aria-keyshortcuts="F"/);
  for(const method of ['keyboard','pointer','cancel']) {
    const a=scene('03',20), view=display(a);
    const inputs:Input[]=[];
    view.send=async(i:Input)=>{inputs.push(i)};
    view.el=()=>({getBoundingClientRect:()=>({left:50,right:120,top:90,bottom:160})});
    view.castPet(method==='keyboard'?'pet':3);
    const combo={extra:0,fork:false,boost:0};
    assert.deepEqual(inputs,[{type:'charge',skill:'pet',combo}]);
    assert.equal(view.gesture.pet,true);
    if(method==='keyboard') view.release();
    else view.up({pointerId:3,clientX:method==='cancel'?240:85,clientY:120});
    assert.equal(inputs[1]!.type,method==='cancel'?'cancel':'shoot');
    if(inputs[1]!.type==='shoot') {
      assert.equal(inputs[1]!.skill,'pet');
      assert.equal(inputs[1]!.angle,view.aim.angle);
      assert.deepEqual(inputs[1]!.combo,combo);
    }
    assert.equal(a.players[0]!.petEnergy,30);
    assert.equal(view.gesture,undefined);
  }
});

test('六宠三个阶段都用当前形态飞行，位置匹配服务端弹道，冲撞伤害在接触时显示',t=>{
  const original=globalThis.Path2D;
  Object.assign(globalThis,{Path2D});
  t.after(()=>{Object.assign(globalThis,{Path2D:original})});
  const canvas=createCanvas(1280,720);
  const ctx=canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  const sprite=createCanvas(16,16);
  const brush=sprite.getContext('2d');
  brush.fillStyle='#ff00ff';
  brush.fillRect(0,0,16,16);
  Object.assign(sprite,{naturalWidth:16});
  const art=sprite as unknown as HTMLImageElement;
  const variants=new Set<string>();
  for(const id of ['01','02','03','04','05','06']) for(const level of [1,20,40]) {
    const a=scene(id,level), view=display(a), self=a.players[0]!;
    variants.add(petArt(self));
    view.image=(name:string)=>{
      assert.equal(name,petArt(self));
      return art;
    };
    view.ctx=ctx;
    const play=(skill:'basic'|'pet')=>{
      view.latest=structuredClone(a);
      act(view.latest,self.id,{type:'shoot',skill,...view.aim});
      const events=view.latest.events.filter((e:{seq:number})=>e.seq>a.seq);
      view.startPlayback(a,events,0,playbackDuration(view.latest,a.seq));
    };
    play('pet');
    const replay=view.replay;
    const bullet=replay.shot.bullets[0];
    const age=bullet.flightMs*.44;
    const [point]=flightRibbon(bullet.path,flightProgress(bullet,age,0),0);
    ctx.clearRect(0,0,1280,720);
    view.drawShot(replay,age+bullet.delay);
    assert.deepEqual([...ctx.getImageData(Math.round(point!.x),Math.round(point!.y),1,1).data],[255,0,255,255]);
    view.drawShot(replay,replay.impact+50);
    assert.equal(view.active.petEnergy,0);
    assert.equal(self.petEnergy,30);
    assert.ok(ctx.getTransform().isIdentity);
    play('basic');
    const fx:PetStrike=view.petStrikes[0];
    assert.equal(fx.start,view.replay.impact);
    assert.equal(fx.to.x,a.targets[0]!.x);
    assert.equal(view.playback.actions.find((e:{action:{petStrike:string}})=>e.action.petStrike).at,fx.impact);
    ctx.clearRect(0,0,1280,720);
    drawPetStrike(ctx,fx,art,fx.impact-1,false);
    assert.deepEqual([...ctx.getImageData(fx.to.x,fx.to.y,1,1).data],[255,0,255,255]);
    assert.ok(ctx.getTransform().isIdentity);
  }
  assert.equal(variants.size,18);
});
