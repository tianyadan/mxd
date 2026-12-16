import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createArena, type Fighter } from '../assets/scripts/online/arena';
import { planeRoute, previewWalk } from '../assets/scripts/online/arena-aim';
import { duelAim, duelMap } from '../assets/scripts/online/duel';
import { DuelSurface, standingY } from '../assets/scripts/online/duel-physics';
import { polygon, type Crater } from '../assets/scripts/online/duel-shapes';

function match(weapon:string,craterStars?:number) {
  const actor:Fighter={id:'a',name:'甲',hp:160,damage:130,form:0,weapon,craterStars,outfit:'01',pet:''};
  const a=createArena(duelMap,1,[actor,{...actor,id:'b',name:'乙',weapon:'01',craterStars:2}],2,'easy',true,0);
  a.wind=0;
  a.critSeed=1234;
  return a;
}

function fire(weapon:string,stars?:number,direct=true) {
  const a=match(weapon,stars);
  const aim=direct?duelAim(a)!:{angle:45,power:0,direction:1 as const};
  act(a,a.active,{type:'shoot',...aim});
  const hole=a.terrain!.holes[0]!;
  assert.equal(!!a.lastShot!.bullets[0]!.terrainHit,!direct);
  const x=direct?a.players[1]!.x:hole.x;
  const floor=standingY(a.terrain!,x,400)!;
  assert.ok(floor>400 && floor<499);
  if(direct) assert.equal(a.players[1]!.y,floor);
  return {a,hole,floor};
}

test('同一弹道落地或直击时，破坏星级逐级加深两种坑，不改变直伤',()=>{
  for(const weapon of ['01','18']) for(const direct of [false,true]) {
    let previous=400,damage:number|undefined;
    for(let stars=1;stars<=5;stars++) {
      const {a,floor}=fire(weapon,stars,direct);
      assert.ok(floor>previous,weapon+' '+stars+'★ '+floor+' ≤ '+previous);
      previous=floor;
      damage??=a.lastShot!.damage;
      assert.equal(a.lastShot!.damage,damage);
    }
  }
});

test('旧快照缺省和非法星级回到二星，旧圆坑在重连后保持原半径和弧度',()=>{
  for(const stars of [undefined,2,0,6,2.5,NaN]) {
    const {a,hole}=fire('01',stars,false);
    assert.deepEqual(hole,{x:190,y:400,r:40});
    assert.equal(standingY(JSON.parse(JSON.stringify(a.terrain)),214,400),432);
  }
});

test('金砖直击形成直壁平底，两个方向都能在坑内走动但不能一步脱坑',()=>{
  const {a,hole,floor}=fire('18',2);
  assert.equal(hole.shape,'square');
  const victim=a.players[1]!;
  for(const direction of [-1,1]) {
    assert.equal(standingY(a.terrain!,hole.x+direction*(hole.r-1),400),floor);
    assert.equal(standingY(a.terrain!,hole.x+direction*(hole.r+1),400),400);
    const step=previewWalk(a,victim,direction*160);
    assert.ok(step.distance>0 && Math.abs(step.x-hole.x)<hole.r);
    assert.equal(step.y,floor);
  }
});

const bridge=polygon([[0,40],[200,40],[200,100],[0,100]]);
const pit:Crater={x:80,y:40,r:20,shape:'square'};

test('方坑四边使用真实弹体半径，切掉坑肩后落向下一层，空中的切口不挡弹',()=>{
  const s=new DuelSurface([bridge],[pit]);
  assert.equal(s.floor(61,0),60);
  assert.equal(s.sweep({x:80,y:0},{x:80,y:100},4),.56);
  assert.equal(s.sweep({x:80,y:50},{x:120,y:50},4),.4);
  assert.equal(s.sweep({x:80,y:50},{x:40,y:50},4),.4);
  assert.equal(s.sweep({x:0,y:30},{x:160,y:30},4),Infinity);
  assert.equal(s.sweep({x:80,y:37},{x:120,y:37},5),.4);
  const lower=polygon([[0,130],[200,130],[200,140],[0,140]]);
  const open=new DuelSurface([bridge,lower],[pit,{...pit,y:80}]);
  assert.equal(open.floor(62,0),130);
  assert.equal(open.sweep({x:67,y:0},{x:67,y:200},5),.625);
});

test('圆坑叠加方坑时角点能挡弹，挖掉的直壁和圆弧不会变成隐形墙',()=>{
  const s=new DuelSurface([bridge],[pit,{x:100,y:55,r:13}]);
  // The arc intersects the flat floor at (88,60).
  assert.equal(s.floor(88,40),60);
  assert.equal(s.sweep({x:91,y:50},{x:91,y:70},5),.3);
  assert.equal(s.sweep({x:80,y:55},{x:130,y:55},3),.6);
});

test('二星金砖开局三连命中后仍有落脚面，五星连击能挖穿。回放按命中记录平底和坠落',()=>{
  for(const stars of [2,5]) {
    const a=match('18',stars);
    a.players[0]!.effect='01'; // Cosmetic overrides cannot change the shape.
    act(a,a.active,{type:'shoot',...duelAim(a)!,combo:{extra:2,fork:false,boost:0}});
    const victim=a.players[1]!;
    const holes=a.terrain!.holes;
    const drops=a.events.filter(e=>e.kind==='fall');
    assert.equal(drops.length,holes.length);
    for(const [i,hole] of holes.entries()) {
      const drop=drops[i]!;
      assert.equal(drop.bullet,i);
      assert.equal(hole.shape,'square');
      if(drop.after) assert.equal(drop.to!.y,hole.y+hole.r);
      else assert.equal(drop.after,0);
    }
    if(stars===2) {
      assert.equal(holes.length,3);
      assert.ok(victim.hp && victim.y!>400 && victim.y!<499);
    } else {
      assert.equal(victim.hp,0);
      assert.equal(a.duel!.winner,'a');
      assert.equal(standingY(JSON.parse(JSON.stringify(a.terrain)),victim.x,400),undefined);
    }
  }
});

test('直壁没有附带禁飞或定身。纸飞机可以飞出五星方坑并在原平台落地',()=>{
  const {a,hole}=fire('18',5);
  a.wind=0;
  const flight=planeRoute(a,65,20,1);
  assert.equal(flight.hit,'ground');
  assert.ok(flight.landing!.x>hole.x+hole.r);
  assert.equal(flight.landing!.y,400);
});
