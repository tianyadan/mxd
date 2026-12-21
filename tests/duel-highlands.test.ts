import { highlandLift } from '../web/duel-render';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { createArena, type Fighter } from '../assets/scripts/online/arena';
import { aim, distanceUnit, trajectory } from '../assets/scripts/online/arena-aim';
import { duelMap, duelTargets } from '../assets/scripts/online/duel';
import { duelMaps } from '../assets/scripts/online/duel-maps';
import { highlandMaps } from '../assets/scripts/online/duel-highlands';
import { duelSurface } from '../assets/scripts/online/duel-physics';
import { weapons } from '../assets/scripts/online/progression-data';
import { paintPlatforms } from '../web/duel-materials';

const seats=Array.from({length:8},(_,i):Fighter=>({
  id:String(i),name:String(i),hp:150,weapon:'01',damage:120,form:0,outfit:'01',pet:'',
}));

test('八人高地开局所有武器均能在顺风、逆风与无风时越过地标命中每位对手',()=>{
  for(const map of highlandMaps) {
    const match=createArena(duelMap,1,seats,8,'easy',true,duelMaps.indexOf(map));
    assert.equal(match.terrain?.mapId,map.id);
    assert.equal(match.players.length,8);
    for(const actor of match.players) {
      match.active=actor.id;
      const targets=duelTargets(match);
      assert.equal(targets.length,4);
      for(const {id} of targets) for(const weapon of weapons) for(const wind of [-12,0,12]) {
        actor.weapon=weapon.id;
        const arena={...match,targets,wind};
        const solution=aim(arena,id);
        const label=[map.name,actor.x,id,weapon.id,wind].join('/');
        assert.ok(solution,label);
        const {angle,power,direction}=solution;
        assert.equal(trajectory(arena,angle,power,direction).hit,id,label);
      }
    }
  }
});

test('八人高地全宽对称，地层深厚且八个出生平台都有双向移动空间',()=>{
  assert.deepEqual(highlandMaps.map(m=>m.width/distanceUnit).sort(),[24,25,26,27,28]);
  for(const map of highlandMaps) {
    assert.equal(map.eightOnly,true);
    assert.equal(map.spawns.length,8);
    const ground=duelSurface({mapId:map.id,holes:[]});
    for(let x=.5;x<map.width/2;x++) {
      const y=ground.floor(x,0)!;
      assert.ok(y<=440,map.name+' '+x);
      assert.equal(ground.floor(x,548),548);
      assert.equal(ground.floor(x,553),undefined);
      assert.ok(Math.abs(y-ground.floor(map.width-x,0)!)<.001,map.name+' '+x);
    }
    for(const [i,{x,y}] of map.spawns.entries()) {
      assert.equal(x+map.spawns[7-i]!.x,map.width);
      if(i)assert.ok(x-map.spawns[i-1]!.x>170);
      for(const dx of [-46,0,46]) {
        assert.equal(ground.floor(x+dx,0),y,map.name);
        assert.ok(ground.fits(x+dx,y));
      }
    }
  }
});

test('高地地标严守碰撞轮廓，拱门下方留有通道，地层连续且与底边齐平',()=>{
  for(const map of highlandMaps) {
    const ground=duelSurface({mapId:map.id,holes:[]});
    const c=createCanvas(map.width,560).getContext('2d');
    paintPlatforms(c as unknown as CanvasRenderingContext2D,map);
    const {data}=c.getImageData(0,0,map.width,560);
    const alpha=(x:number,y:number)=>data[(x+y*map.width)*4+3]!;
    for(let x=3;x<map.width;x+=5) {
      const y=Math.floor(ground.floor(x+.5,0)!);
      assert.equal(alpha(x,549),255,map.name);
      assert.equal(alpha(x,553),0,map.name);
      if([0,.25,.75,1].some(dx=>Math.abs(ground.floor(x+dx,0)!-y)>2))continue;
      assert.ok(alpha(x,y-3)<30,map.name+' '+x+' '+y);
      if(ground.floor(x+.5,y+2.5)===y+2.5)assert.ok(alpha(x,y+2)>150,map.name+' '+x+' '+y);
    }
    if(map.id==='33') {
      assert.equal(ground.floor(map.width/2,300),438);
      assert.equal(alpha(map.width/2,300),0);
    }
  }
});

test('高抛镜头向上延伸一屏，低抛不抖动，返回地面时保留低分支落点',()=>{
  assert.equal(highlandLift(0,[{y:244}],16),0);
  assert.equal(highlandLift(0,[{y:-240}],16),48);
  assert.equal(highlandLift(710,[{y:-1500}],32),720);
  assert.equal(highlandLift(0,[{y:-480},{y:225}],60),0);
  assert.equal(highlandLift(240,[],110),0);
});
