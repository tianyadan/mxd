import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createArena, trajectory, type Fighter } from '../assets/scripts/online/arena';
import { distanceUnit } from '../assets/scripts/online/arena-aim';
import { duelAim, duelMap, duelTarget } from '../assets/scripts/online/duel';
import { duelMaps, ordinaryMaps, duelSpawns, getDuelMap } from '../assets/scripts/online/duel-maps';
import { standingY } from '../assets/scripts/online/duel-physics';
import { weapons } from '../assets/scripts/online/progression-data';
import { botTurn, duelView } from '../server/duel';

function match(seed:number,weapon='16') {
  const player:Fighter={id:'A',name:'晓星',weapon,pet:'',outfit:'01',damage:130,hp:160,form:0};
  const a=createArena(duelMap,1,[player,{...player,id:'B',name:'辰月'}],2,'easy',true,seed);
  a.wind=0;
  a.critSeed=1234;
  a.windSeed=5678;
  return a;
}

test('36 张实体地图覆盖 10 到 28 距，全部出生点下有落脚面、上有趴姿净空',()=>{
  assert.equal(duelMaps.length,36);
  assert.equal(new Set(duelMaps.map(map=>map.name)).size,36);
  assert.equal(new Set(duelMaps.map(map=>JSON.stringify(map.solids.map(s=>s.points)))).size,36);
  assert.deepEqual(new Set(duelMaps.map(map=>map.width/distanceUnit)),
    new Set([...Array.from({length:11},(_,i)=>i+10),24,25,26,27,28]));
  for(const [index,map] of duelMaps.entries()) {
    assert.equal(map.id,String(index+1).padStart(2,'0'));
    const terrain={mapId:map.id,holes:[]};
    assert.equal(new Set(map.spawns.map(p=>p.x)).size,map.eightOnly?8:4);
    for(const {x,y} of map.spawns) {
      assert.ok(x>=100 && x<=map.width-100,map.name);
      for(const dx of [-35,0,35]) assert.equal(standingY(terrain,x+dx,y-95),y,map.name);
    }
  }
});

test('圣诞夜树顶、礼盒、拐杖糖可破坏，雪村背景不提供支撑',()=>{
  const {id,width}=getDuelMap('21'), x=width/2;
  const plain={mapId:id,holes:[]};
  assert.equal(standingY(plain,x,0),145);
  assert.equal(standingY(plain,656,0),369);
  assert.equal(standingY(plain,491,0),319);
  assert.equal(standingY(plain,574,0),undefined);
  const crater=(x:number,y:number)=>({...plain,holes:[{x,y,r:55}]});
  assert.ok(standingY(crater(x,176),x,0)!>225);
  assert.equal(standingY(crater(656,411),656,0),undefined);
  assert.ok(standingY(crater(491,342),491,0)!>395);
});

test('随机换边和调整座位不会拆散队伍，1v1 使用每侧一席，余下两席各留给一名队友',()=>{
  for(const [index,map] of ordinaryMaps.entries()) {
    const pairs=new Set<string>();
    for(let permutation=0;permutation<8;permutation++) {
      const seed=index+permutation*duelMaps.length;
      const seats=duelSpawns(map,seed);
      const [p,q,ally,rival]=seats;
      assert.deepEqual(new Set(seats),new Set(map.spawns));
      assert.equal(p.x<map.width/2,ally.x<map.width/2);
      assert.equal(q.x<map.width/2,rival.x<map.width/2);
      assert.notEqual(p.x<map.width/2,q.x<map.width/2);
      assert.ok(Math.abs(p.x-ally.x)<Math.abs(p.x-q.x));
      assert.ok(Math.abs(q.x-rival.x)<Math.abs(p.x-q.x));
      pairs.add([p.x,q.x].join('/'));
      const a=match(seed);
      assert.equal(a.width,map.width);
      assert.deepEqual(a.terrain,{mapId:map.id,holes:[]});
      assert.deepEqual(a.players.map(({x,y})=>({x,y})),[p,q]);
      assert.deepEqual(a.players.map(v=>v.facing),p.x<q.x?[1,-1]:[-1,1]);
    }
    assert.equal(pairs.size,8,map.name);
  }
});

test('八种站位、双向强风和无风时，每张图开局所有武器都有越过实体的命中解',()=>{
  for(const [index,map] of ordinaryMaps.entries()) {
    for(let permutation=0;permutation<8;permutation++) {
      const a=match(index+permutation*duelMaps.length);
      const actor=a.players[0]!;
      const target=duelTarget(a);
      assert.equal(target.footY,a.players[1]!.y);
      for(const {id} of weapons) for(const wind of [-12,0,12]) {
        a.wind=wind;
        actor.weapon=id;
        const solution=duelAim(a);
        const label=[map.name,permutation,id,wind].join('/');
        assert.ok(solution,label);
        const {angle,power,direction}=solution;
        const route=trajectory({...a,targets:[target]},angle,power,direction);
        assert.equal(route.hit,target.id,label);
        assert.equal(route.path[0]!.y,actor.y!-42,label);
      }
    }
  }
});

test('所有武器的普攻与必杀命中后都能破坏地形，飞出场外不凭空留坑',()=>{
  for(const weapon of weapons) for(const skill of ['basic','ultimate'] as const) {
    const a=match(1,weapon.id);
    const [me,rival]=a.players;
    const y=rival!.y!;
    me!.rage=100;
    act(a,me!.id,{type:'shoot',...duelAim(a)!,skill});
    const bullets=a.lastShot!.bullets;
    assert.ok(bullets.every(b=>b.crater && b.crater.r>0),weapon.id);
    const contacts=[...bullets].sort((x,y)=>x.delay-y.delay || x.simMs!-y.simMs!);
    assert.deepEqual(a.terrain!.holes,contacts.map(b=>b.crater));
    assert.ok(rival!.y!>y,weapon.id);
  }
  const a=match(0);
  act(a,a.active,{type:'shoot',angle:32,power:100,direction:-1});
  const shot=a.lastShot!.bullets[0]!;
  assert.ok(shot.path.at(-1)!.x<0);
  assert.equal(shot.crater,undefined);
  assert.deepEqual(a.terrain!.holes,[]);
});

test('隐身期间坐标、投射起点不外泄，机器人的选择不依赖隐身者位置',()=>{
  const a=match(0);
  const me=a.players[0]!, rival=a.players[1]!;
  act(a,me.id,{type:'hide'});
  act(a,me.id,{type:'move',dx:35});
  act(a,me.id,{type:'shoot',...duelAim(a)!});
  const snap=duelView(a,rival.id);
  const concealed=snap.players[0]!;
  assert.equal(concealed.x,a.width/2);
  assert.equal(concealed.y,undefined);
  assert.equal(concealed.lastAim,null);
  assert.ok(snap.events.filter(e=>e.kind!=='fall').every(e=>!e.from && !e.to && !e.flight));
  const drop=snap.events.find(e=>e.kind==='fall')!;
  assert.equal(drop.target,rival.id);
  assert.deepEqual(drop.to,{x:rival.x,y:rival.y});
  assert.equal(snap.lastShot,null);
  assert.equal(duelView(a,me.id).players[0]!.y,me.y);
  assert.ok(me.y && me.x!==concealed.x);
  assert.equal(a.active,rival.id);
  assert.equal(duelAim(a),null);
  const b=structuredClone(a);
  const moved=b.players[0]!;
  Object.assign(moved,getDuelMap(a.terrain!.mapId).spawns[1]);
  for(const state of [a,b]) botTurn(state,()=>.5);
  const choice=({angle,power,direction}:NonNullable<typeof a.lastShot>)=>({angle,power,direction});
  assert.deepEqual(choice(a.lastShot!),choice(b.lastShot!));
});

const barrage={extra:2,fork:false,boost:0} as const;

test('三叉连发混合命中角色和平台，每次按实际到达顺序扣血、挖坑并下落',()=>{
  const a=match(2);
  const rival=a.players[1]!;
  let hp=rival.hp,feet=rival.y!;
  act(a,a.active,{type:'shoot',angle:50,power:37,direction:1,combo:{...barrage,fork:true}});
  const {bullets}=a.lastShot!;
  assert.equal(bullets.length,9);
  assert.ok(bullets.some(b=>b.terrainHit) && bullets.some(b=>b.hit===rival.id));
  const order=bullets.map((_,i)=>i).sort((i,j)=>{
    const x=bullets[i]!,y=bullets[j]!;
    return (x.delay+x.flightMs!)-(y.delay+y.flightMs!);
  });
  // As the rival drops, the middle branch passes overhead in wave two.
  // The upper branch then overtakes the middle one in wave three.
  assert.deepEqual(order,[2,0,1,5,3,4,8,7,6]);
  assert.equal(bullets[0]!.hit,rival.id);
  assert.ok(bullets[3]!.terrainHit);
  assert.deepEqual(a.terrain!.holes,order.map(i=>bullets[i]!.crater));
  const drops=a.events.filter(e=>e.kind==='fall' && e.target===rival.id);
  for(const [index,i] of order.entries()) {
    const hit=a.events.find(e=>e.kind==='hit' && e.bullet===i);
    if(hit) {
      assert.equal(hit.before,hp);
      hp-=hit.amount!;
      assert.equal(hit.after,hp);
    }
    const surface={...a.terrain!,holes:a.terrain!.holes.slice(0,index+1)};
    const next=standingY(surface,rival.x,feet)!;
    if(next>feet) {
      const drop=drops.shift()!;
      assert.equal(drop.bullet,i);
      assert.equal(drop.from!.y,feet);
      assert.equal(drop.to!.y,next);
      feet=next;
    }
  }
  assert.equal(drops.length,0);
  assert.equal(rival.y,feet);
  assert.equal(rival.hp,hp);
});

test('原有薄地形连续挖同侧脚下，后续炮弹随地表下降，仍有剩余生命时坠落判负',()=>{
  for(const [index,map] of ordinaryMaps.entries()) {
    if(map.frontier) continue; // Thick fields have their own survival checks in duel-frontiers.
    let a=match(index);
    const start=a.players[1]!;
    let direct=0;
    while(a.status==='playing') {
      if(a.active!==a.players[0]!.id) { act(a,a.active,{type:'skip'}); continue; }
      a.wind=0;
      const solution=duelAim(a);
      assert.ok(solution,map.name);
      const prevY=a.players[1]!.y!, before=a.terrain!;
      act(a,a.active,{type:'shoot',...solution,combo:barrage});
      const {bullets,damage}=a.lastShot!;
      direct+=damage;
      // A repeat can clear the lowered player and leave the map.
      for(const b of bullets) assert.equal(!!b.crater,!b.offMap);
      assert.deepEqual(a.terrain!.holes,[...before.holes,...bullets.filter(b=>!b.offMap).map(b=>b.crater)]);
      assert.ok(a.players[1]!.y!>prevY,map.name);
      if(a.status==='playing') {
        const q=a.players[1]!;
        assert.equal(standingY(a.terrain!,q.x,prevY),q.y);
        // Room reconstruction must not depend on the previous surface cache.
        a=JSON.parse(JSON.stringify(a));
      }
    }
    const fatal=a.events.find(e=>e.kind==='fall' && e.after===0)!;
    assert.equal(fatal.target,start.id);
    assert.ok(direct>0 && direct<start.maxHp,map.name);
    assert.equal(fatal.before,start.maxHp-direct);
    assert.equal(a.players[1]!.hp,0);
    assert.equal(a.duel!.winner,a.players[0]!.id);
    assert.match(a.message,/坠落/);
  }
});

test('坠入自己挖的洞也判负，脚下被挖穿后不再从半空继续连击',()=>{
  const a=match(0,'02');
  const me=a.players[0]!, rival=a.players[1]!;
  act(a,me.id,{type:'shoot',angle:30,power:0,direction:me.facing,combo:barrage});
  const {bullets}=a.lastShot!;
  assert.equal(bullets.length,2);
  assert.ok(bullets[0]!.crater!.y<bullets[1]!.crater!.y);
  assert.equal(a.events.find(e=>e.kind==='fall' && e.after===0)?.bullet,bullets.length-1);
  assert.equal(me.hp,0);
  assert.equal(rival.hp,rival.maxHp);
  assert.equal(a.duel?.winner,rival.id);
});

test('风车挡住机器人时会打通眼前实体，下一次同轨迹会深入弹坑',()=>{
  const a=match(1,'04');
  const bot=a.players[0]!;
  bot.x=624;
  bot.y=standingY(a.terrain!,bot.x,0);
  assert.ok(bot.y);
  assert.equal(duelAim(a),null);
  botTurn(a,()=>.5);
  const {angle,power,direction,bullets}=a.lastShot!;
  const first=bullets[0]!;
  assert.ok(first.terrainHit && first.crater);
  assert.ok(first.crater.x>bot.x);
  const repeat=trajectory({...a,active:bot.id,wind:0},angle,power,direction);
  assert.ok(repeat.path.at(-1)!.x>first.path.at(-1)!.x+10);
});
