import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abandon, act, createArena, trajectory, validatePlane, type Arena, type Player } from '../assets/scripts/online/arena';
import { duelAim, duelMap, duelTargets } from '../assets/scripts/online/duel';
import { companion, giftReason, soulGifts, soulTurn, type Gift } from '../assets/scripts/online/duel-souls';
import { botTurn, duelView } from '../server/duel';
import { duelMaps, duelPool } from '../assets/scripts/online/duel-maps';
import { frontierMaps } from '../assets/scripts/online/duel-frontiers';
import { syncSoul } from '../web/duel-souls';

function party(seed=21,ghost='C',owner='A') {
  const seats=[owner,'B',ghost,'D'].map(id=>({id,name:id,weapon:'16',hp:300,damage:100,pet:'',form:0,outfit:'01'}));
  const a=createArena(duelMap,1,seats,4,'easy',true,seed);
  a.active=owner;
  a.critSeed=2001;
  a.wind=0;
  const p=a.players[2]!,q=a.players[0]!;
  p.hp=0;
  soulTurn(a);
  return {a,p,q};
}
const gift=(a:Arena,p:Player,gift:Gift)=>act(a,p.id,{type:'soulGift',gift});

test('坠落灵魂出现在死亡点附近，每回合只能沿一次移动路径拾取，不影响行动队列',()=>{
  const {a,p,q}=party();
  const grave=p.x;
  delete p.soul;
  p.y=660;
  soulTurn(a);
  assert.equal(p.soul!.x,p.x);
  assert.ok(p.soul!.y<510);
  assert.equal(p.soul!.points.length,7);
  const start=a.turn, move={type:'soulMove',...p.soul!.points[0]!} as const;
  for(const x of [NaN,-1,a.width+1,Infinity]) assert.throws(()=>act(a,p.id,{...move,x}));
  assert.throws(()=>act(a,q.id,move));
  act(a,p.id,move);
  assert.ok(p.spirit>0);
  assert.equal(p.soul!.points.length+p.spirit,7);
  assert.equal(p.x,grave);
  const earned=p.spirit, pending={...p.soul!.points[0]!};
  act(a,p.id,{type:'soulMove',x:0,y:0});
  act(a,p.id,{type:'soulMove',...pending});
  assert.throws(()=>act(a,p.id,{...move,y:721}));
  assert.deepEqual(p.soul!.queued,pending);
  assert.equal(p.soul!.x,move.x);
  assert.equal(p.spirit,earned);
  assert.equal(a.turn,start);
  assert.equal(a.active,q.id);
  assert.equal(duelView(a,'B').players[2]!.soul,undefined);
  assert.ok(duelView(a,q.id).players[2]!.soul);
  act(a,q.id,{type:'skip'});
  assert.equal(p.soul!.queued,undefined);
  assert.equal(p.soul!.x,pending.x);
  assert.equal(p.soul!.y,pending.y);
  assert.equal(p.soul!.movedTurn,a.turn);
  assert.ok(p.spirit>earned);
  act(a,p.id,{type:'soulMove',x:a.width-2,y:655});
  assert.equal(p.soul!.x,pending.x);
  act(a,a.active,{type:'skip'});
  assert.equal(p.soul!.x,a.width-2);
  act(a,a.active,{type:'skip'});
  assert.ok(p.soul!.movedTurn<a.turn);
  abandon(a,p.id);
  assert.throws(()=>act(a,p.id,move));
  assert.equal(p.soul,undefined);
});

test('敌方回合灵魂可移动与预选，全部道具禁用且不扣灵力，机器人同样受限',()=>{
  for(const id of ['C','bot:friend']) {
    const {a,p,q}=party(21,id);
    p.spirit=8;
    q.hp=1;
    const total=p.soul!.total;
    act(a,q.id,{type:'skip'});
    assert.equal(companion(a,p),undefined);
    assert.equal(p.soul!.total,total);
    assert.equal(q.hp,1);
    if(id==='C') act(a,p.id,{type:'soulMove',...p.soul!.points[0]!});
    assert.equal(p.soul!.movedTurn,a.turn);
    assert.ok(p.spirit>8);
    const before=structuredClone(a);
    for(const name of Object.keys(soulGifts) as Gift[]) {
      assert.equal(giftReason(a,p,q,name),'当前回合不可使用');
      assert.throws(()=>gift(a,p,name),/当前回合不可使用/);
    }
    assert.deepEqual(a,before);
  }
});

test('4 对 4 多个灵魂各自移动，自动支援正在行动的队友，同类增益和治疗不可叠加',()=>{
  const seats=Array.from('ABCDEFGH',id=>({id,name:id,weapon:'16',hp:300,damage:100,pet:'',form:0,outfit:'01'}));
  const a=createArena(duelMap,1,seats,8,'easy',true,duelMaps.indexOf(duelPool(8)[0]!));
  const first=a.players[0]!, p=a.players[2]!, q=a.players[4]!, other=a.players[6]!;
  a.active=q.id;
  p.hp=other.hp=0;
  q.hp=1;
  soulTurn(a);
  for(const ghost of [p,other]) {
    assert.equal(companion(a,ghost),q);
    act(a,ghost.id,{type:'soulMove',...ghost.soul!.points[0]!});
    assert.ok(ghost.spirit>0);
    ghost.spirit=10;
  }
  gift(a,p,'boost40');
  gift(a,p,'heal');
  assert.equal(first.soulBuff,undefined);
  assert.equal(q.soulBuff?.boost,40);
  assert.equal(q.hp,1+Math.ceil(q.maxHp*.2));
  assert.throws(()=>gift(a,other,'boost50'));
  assert.throws(()=>gift(a,other,'heal'));
  assert.equal(other.spirit,10);
  gift(a,other,'ward');
  assert.equal(q.ward,true);
  assert.equal(first.ward,false);
  assert.ok(a.events.every(e=>e.target===q.id));
});

test('灵魂面板在敌方回合保留移动提示，所有道具置灰并说明原因',()=>{
  const {a,p,q}=party();
  p.spirit=10;
  const flags=new Set<string>();
  const classList={toggle:(key:string,on:boolean)=>on?flags.add(key):flags.delete(key)};
  const buttons=Object.keys(soulGifts).map(gift=>({
    dataset:{gift},classList,title:'',disabled:'',
    setAttribute(name:string,value:string) { if(name==='aria-disabled') this.disabled=value; }
  }));
  const labels:Record<string,{textContent:string}>={};
  const panel={classList,hidden:true,querySelector:(key:string)=>labels[key]??={textContent:''},querySelectorAll:()=>buttons};
  const root={querySelector:(key:string)=>key==='.mb-soul'?panel:{}} as unknown as HTMLElement;
  a.active='B';
  syncSoul(root,a,p,false,false);
  assert.equal(panel.hidden,false);
  assert.ok(flags.has('enemy-turn'));
  assert.match(labels.em!.textContent,/当前回合不可使用/);
  assert.match(labels['header span']!.textContent,/移动/);
  assert.ok(buttons.every(b=>b.disabled==='true' && b.title.includes('当前回合不可使用')));
  a.active=q.id;
  syncSoul(root,a,p,false,false);
  assert.ok(!flags.has('enemy-turn'));
  assert.match(labels.em!.textContent,/支援 A/);
  assert.ok(buttons.some(b=>b.disabled==='false'));
});

test('回放、连发及等待请求时连续点选保留最后落点，恢复后只发送一次',async()=>{
  const {BattleView}=await import('../web/battle');
  const {a,p}=party();
  const sent:number[]=[];
  const view=Object.assign(Object.create(BattleView.prototype),{
    arena:a,self:p,deadline:Infinity,playback:{},camera:110,refresh:()=>{},
    board:{getBoundingClientRect:()=>({left:0,top:0,width:640,height:360})},
    send:async(move:{type:'soulMove';x:number;y:number})=>{ sent.push(move.x); act(a,p.id,move); }
  });
  const tap=(x:number)=>view.field({x,y:100},{clientX:x,clientY:100},true);
  tap(10);tap(20);
  view.playback=undefined;
  view.room={volley:{}};
  tap(30);
  view.flushSoulMove();
  assert.deepEqual(sent,[]);
  view.room=undefined;
  view.flushSoulMove();
  tap(40);tap(50);
  assert.deepEqual(sent,[170]);
  await new Promise(resolve=>setImmediate(resolve));
  view.flushSoulMove();
  await new Promise(resolve=>setImmediate(resolve));
  view.flushSoulMove();
  assert.deepEqual(sent,[170,210]);
  assert.equal(p.soul!.x,170);
  assert.deepEqual(p.soul!.queued,{x:210,y:200});
});

test('助战只支援同队存活者，限制价格、重复增益、每回合两次及每场二十次',()=>{
  const {a,p,q}=party();
  assert.throws(()=>gift(a,p,'guide'),/灵力/);
  p.spirit=10;
  assert.throws(()=>gift(a,p,'__proto__' as Gift));
  assert.throws(()=>gift(a,p,'heal'),/已满/);
  q.hp=10;
  gift(a,p,'boost40');
  assert.throws(()=>gift(a,p,'boost10'));
  gift(a,p,'heal');
  assert.equal(q.hp,10+Math.ceil(q.maxHp*.2));
  assert.equal(p.spirit,3);
  assert.equal(q.soulBuff!.boost,40);
  assert.equal(a.players[1]!.soulBuff,undefined);
  assert.throws(()=>gift(a,p,'ward'),/两次/);
  act(a,q.id,{type:'skip'});
  while(a.active!==q.id && a.status==='playing') act(a,a.active,{type:'skip'});
  p.soul!.total=19;
  p.spirit=10;
  gift(a,p,'hide');
  assert.equal(q.hidden,true);
  assert.equal(duelView(a,'B').players[0]!.x,a.width/2);
  assert.throws(()=>gift(a,p,'guide'),/上限/);
  assert.equal(p.spirit,7);
});

test('赠送的飞机独立于携带、体力与冷却，真人和机器人都可用',()=>{
  for(const owner of ['A','bot:A']) {
    const {a,p,q}=party(21,'C',owner);
    p.spirit=5;
    q.skills=[];q.flyAt=30;q.stamina=0;
    gift(a,p,'plane');
    gift(a,p,'ward');
    assert.equal(q.ward,true);
    assert.equal(validatePlane(q).cost,0);
    if(owner==='A') act(a,q.id,{type:'fly',direction:1,angle:45,power:40});
    else botTurn(a);
    assert.ok(a.events.some(e=>e.flight));
    assert.equal(q.flyAt,30);
    assert.throws(()=>validatePlane(q));
  }
});

test('增伤与核弹在下一次投射生效，固定地形照常判伤且不收核弹费用',()=>{
  for(const map of frontierMaps) {
    const {a,p,q}=party(duelMaps.indexOf(map));
    const shot={type:'shoot',...duelAim(a)!} as const;
    const control=structuredClone(a);
    act(control,q.id,shot);
    const before=a.players.map(t=>t.y);
    a.terrain!.indestructible=true;
    q.skills=['noPit'];
    assert.throws(()=>act(a,q.id,{type:'tactic',id:'noPit'}),/地形固定/);
    p.spirit=10;
    assert.throws(()=>gift(a,p,'nuke'),/地形固定/);
    assert.equal(p.spirit,10);
    gift(a,p,'boost50');
    act(a,q.id,shot);
    assert.ok(a.lastShot!.damage>control.lastShot!.damage);
    assert.equal(q.soulBuff,undefined);
    assert.deepEqual(a.players.map(t=>t.y),before);
    assert.equal(a.terrain!.indestructible,true);
    assert.equal(a.terrain!.holes.length,0);
    assert.ok(control.terrain!.holes.length);
    assert.ok(control.players.every(t=>t.hp || t.id===p.id),map.name);
    const fresh=party(duelMaps.indexOf(map));
    fresh.p.spirit=5;
    gift(fresh.a,fresh.p,'nuke');
    act(fresh.a,q.id,{...shot,combo:{extra:2,boost:0,fork:false}});
    assert.ok(fresh.a.terrain!.holes.length>0);
    for(const b of fresh.a.lastShot!.bullets) assert.equal(b.crater?.r,b.offMap?undefined:158,map.name);
    assert.equal(fresh.q.soulBuff,undefined);
  }
});

test('核弹只扣一次灵力，三叉与连发各弹按实际接触顺序开巨坑，越界不挖坑',()=>{
  const {a,p,q}=party();
  p.spirit=5;
  gift(a,p,'nuke');
  act(a,q.id,{type:'shoot',angle:70,power:52,direction:1,combo:{extra:2,boost:0,fork:true}},[70,48,70]);
  const {bullets}=a.lastShot!;
  assert.equal(bullets.length,9);
  assert.ok(bullets.slice(0,3).every(b=>b.terrainHit));
  assert.ok(bullets.slice(3).some(b=>b.hit));
  const contacts=bullets.filter(b=>!b.offMap).sort((x,y)=>(x.delay+x.flightMs!)-(y.delay+y.flightMs!));
  // The high branch on the second wave passes through a new opening.
  assert.equal(contacts.length,8);
  assert.equal(bullets[4]!.offMap,true);
  for(const b of contacts) assert.equal(b.crater?.r,158);
  for(const b of bullets.filter(b=>b.offMap)) assert.equal(b.crater,undefined);
  assert.deepEqual(a.terrain!.holes,contacts.map(b=>b.crater));
  assert.equal(p.spirit,0);
  assert.equal(q.soulBuff,undefined);
});

test('三叉首枚命中免坑角色仍判伤，不会消耗后续弹体的核爆',()=>{
  const {a,p,q}=party();
  const rival=a.players[1]!;
  rival.noPit=2;
  const before=rival.y;
  const shot={type:'shoot',angle:56,power:52,direction:1,combo:{extra:0,boost:0,fork:true}} as const;
  const control=structuredClone(a);
  act(control,q.id,shot);
  p.spirit=5;
  gift(a,p,'nuke');
  act(a,q.id,shot);
  assert.equal(a.lastShot!.damage,control.lastShot!.damage);
  const [first,...rest]=[...a.lastShot!.bullets].sort((x,y)=>x.flightMs!-y.flightMs!);
  assert.equal(first!.hit,rival.id);
  assert.ok(first!.damage>0);
  assert.equal(first!.crater,undefined);
  assert.equal(rival.y,before);
  assert.ok(rest.some(b=>b.crater?.r===158));
  assert.ok(a.terrain!.holes.every(h=>h.r===158));
});

test('引导可使原本擦过的弹道命中，隐身目标不会被锁定，近墙仍阻挡炮弹',()=>{
  const {a,p}=party();
  a.targets=duelTargets(a);
  const aim=duelAim(a)!;
  const before=structuredClone(a);
  p.spirit=3;
  gift(a,p,'guide');
  for(let power=aim.power+1;power<=100;power++) {
    const route=(scene:Arena)=>trajectory(scene,aim.angle,power,aim.direction);
    const miss=route(before), hit=route(a);
    if(miss.hit || !hit.hit) continue;
    assert.notDeepEqual(hit.path,miss.path);
    for(const t of a.targets) t.hidden=true;
    assert.deepEqual(route(a),miss);
    const wall=party();
    const actor=wall.q;
    actor.soulBuff={guide:true};
    actor.x=wall.a.width/2;
    actor.y=500;
    wall.a.targets=duelTargets(wall.a);
    wall.a.targets[0]!.x=actor.x+100;
    assert.equal(route(wall.a).terrainHit,true);
    return;
  }
  assert.fail('没有发现引导修正的擦边球');
});

test('机器人灵魂自动移动并按相同价格给我方治疗，结束时不复活也不拖延结算',()=>{
  const {a,p,q}=party(22,'bot:friend');
  assert.equal(p.soul!.movedTurn,a.turn);
  q.hp=1;
  for(let i=0;i<5 && q.hp===1;i++) act(a,a.active,{type:'skip'});
  assert.ok(q.hp>1);
  assert.ok(p.soul!.total>0);
  assert.equal(p.hp,0);
  q.poison={amount:q.maxHp,left:1};
  a.active=q.id;
  act(a,q.id,{type:'skip'});
  assert.equal(a.status,'won');
  assert.throws(()=>gift(a,p,'heal'));
});
