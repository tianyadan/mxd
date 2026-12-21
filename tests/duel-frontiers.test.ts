import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { act, createArena, type Fighter } from '../assets/scripts/online/arena';
import { aim, distanceUnit } from '../assets/scripts/online/arena-aim';
import { duelMap, duelTargets } from '../assets/scripts/online/duel';
import { duelMaps } from '../assets/scripts/online/duel-maps';
import { frontierMaps } from '../assets/scripts/online/duel-frontiers';
import { duelSurface } from '../assets/scripts/online/duel-physics';
import { weapons } from '../assets/scripts/online/progression-data';
import { paintPlatforms } from '../web/duel-materials';

const seats=Array.from({length:4},(_,i):Fighter=>({
  id:String(i),name:String(i),hp:150,weapon:'01',damage:120,form:0,outfit:'01',pet:'',
}));

test('四人长图全宽有实心地层，地标与地表镜像对称，出生平台有双向移动空间',()=>{
  assert.equal(frontierMaps.length,10);
  for(const map of frontierMaps) {
    assert.equal(map.frontier,true);
    assert.ok([18,19,20].includes(map.width/distanceUnit));
    const ground=duelSurface({mapId:map.id,holes:[]});
    for(let x=.5;x<map.width;x++) {
      const y=ground.floor(x,0)!;
      assert.ok(y<=450,map.name+' '+x);
      assert.equal(ground.floor(x,548),548);
      assert.equal(ground.floor(x,560),undefined);
      assert.ok(Math.abs(y-ground.floor(map.width-x,0)!)<.001,map.name+' '+x);
    }
    for(const {x,y} of map.spawns) {
      for(const dx of [-46,0,46]) {
        assert.equal(ground.floor(x+dx,0),y,map.name);
        assert.ok(ground.fits(x+dx,y));
      }
    }
  }
});

test('四人长图 40 个出生点都能在逆风、无风和顺风下用全部武器直接命中任一敌人',()=>{
  for(const map of frontierMaps) {
    const match=createArena(duelMap,1,seats,4,'easy',true,duelMaps.indexOf(map));
    assert.equal(match.terrain?.mapId,map.id);
    for(const actor of match.players) {
      match.active=actor.id;
      const targets=duelTargets(match);
      assert.equal(targets.length,2);
      for(const {id} of targets) for(const weapon of weapons) for(const wind of [-12,0,12]) {
        actor.weapon=weapon.id;
        match.wind=wind;
        const label=[map.name,actor.x,id,weapon.id,wind].join('/');
        const solution=aim({...match,targets},id);
        assert.ok(solution,label);
        const arena=structuredClone(match);
        act(arena,actor.id,{type:'shoot',...solution});
        assert.equal(arena.lastShot!.hit,id,label);
      }
    }
  }
});

test('四人长图每个出生位承受普通三连射后，弹坑下仍有稳固落脚面',()=>{
  for(const map of frontierMaps) {
    const match=createArena(duelMap,1,seats,4,'easy',true,duelMaps.indexOf(map));
    match.wind=0;
    for(const target of match.players) {
      const a=structuredClone(match);
      a.active=a.players.find(p=>p.team!==target.team)!.id;
      const solution=aim({...a,targets:duelTargets(a)},target.id);
      assert.ok(solution,map.name);
      act(a,a.active,{type:'shoot',...solution,combo:{extra:2,fork:false,boost:0}});
      const victim=a.players.find(p=>p.id===target.id)!;
      assert.equal(a.terrain!.holes.length,3,map.name);
      assert.ok(victim.hp>0 && victim.y!>target.y! && victim.y!<520,map.name);
      assert.equal(duelSurface(a.terrain!).floor(target.x,target.y!),victim.y,map.name);
    }
  }
});

test('四人地图实体绘制紧贴碰撞轮廓，地层无透明断口',()=>{
  for(const map of frontierMaps) {
    const c=createCanvas(map.width,720).getContext('2d');
    paintPlatforms(c as unknown as CanvasRenderingContext2D,map);
    const {data}=c.getImageData(0,0,map.width,720);
    const alpha=(x:number,y:number)=>data[(x+y*map.width)*4+3]!;
    const ground=duelSurface({mapId:map.id,holes:[]});
    for(let x=2;x<map.width;x+=4) {
      const y=Math.floor(ground.floor(x+.5,0)!);
      if([0,.25,.75,1].some(dx=>Math.abs(ground.floor(x+dx,0)!-y)>2)) continue;
      assert.ok(alpha(x,y-3)<30,map.name+' '+x+' '+y);
      if(ground.floor(x+.5,y+2.5)!==y+2.5) continue;
      assert.ok(alpha(x,y+2)>150,map.name+' '+x+' '+y);
      for(let row=430;row<551;row+=19) assert.equal(alpha(x,row),255);
      assert.equal(alpha(x,553),0);
    }
  }
});
