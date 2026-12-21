import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, comboCost, createArena, nextActor, validateShot, type Fighter } from '../assets/scripts/online/arena';
import { previewWalk } from '../assets/scripts/online/arena-aim';
import { actionDelay, addComboCard, critRate, duelPressure } from '../assets/scripts/online/combat';
import { duelAim, duelImpact, duelMap, duelMultiplier, duelStats, duelTurn } from '../assets/scripts/online/duel';
import { offhandHeal, weapons } from '../assets/scripts/online/progression-data';
import { fighter, newProfile, stats } from '../assets/scripts/online/progression';
import { addOrnament } from '../assets/scripts/online/pack';
import { activateVip } from '../assets/scripts/online/vip';
import { botFighter } from '../server/bots';
import { botTurn, duelView } from '../server/duel';

const combo={extra:2,boost:50,fork:false} as const;
const nine={...combo,fork:true};
function build(level=1,enhance=0,weapon='16',full=false) {
  const p=newProfile('星','male');
  p.weapon=weapon;
  p.level=level;
  p.weapons[weapon]={level:enhance,tier:enhance===12?3:0,active:full,bound:true};
  if(full) {
    p.pack.studies={jewel:5,train:5,card:5,core:5,etch:5};
    p.offhand='03';
    p.offhands['03']={level:10,active:true,bound:true};
    for(const [key,slot] of [['ruby','ring1'],['sapphire','ring2'],['jade','bracelet1'],['violet','bracelet2'],
      ['pendant','necklace'],['phoenix','flight'],['rank','rank'],['wedding','wedding']] as const) {
      addOrnament(p.pack,key);
      const uid=p.pack.owned[p.pack.owned.length-1]!;
      p.pack.instances[uid]!.level=5;
      p.pack.worn[slot]=uid;
    }
  }
  return fighter(p,'A');
}

function versus(p:Fighter,q:Fighter={...p,id:'B',name:'月'}) {
  const a=createArena(duelMap,1,[p,q],2,'easy',true);
  // Isolate the historical damage benchmark from the new terrain win condition.
  delete a.terrain;
  a.width=1280;
  a.players.forEach((p,i)=>{
    p.x=i?1050:230;
    p.facing=i?-1:1;
    delete p.y;
  });
  a.wind=0;
  a.critSeed=1234;
  return a;
}

test('只在竞技战局换算生命、伤害与行动延迟，保留角色与远征原数值',()=>{
  const hero=build(), before=structuredClone(hero);
  const a=versus(hero), p=a.players[0]!;
  act(a,p.id,{type:'shoot',...duelAim(a)!});
  assert.deepEqual([p.maxHp,p.damage,a.lastShot!.damage],[979,163,162]);
  assert.deepEqual(hero,before);
  const other=createArena(duelMap,1,[hero]).players[0]!;
  assert.deepEqual([other.hp,other.damage,other.stamina,other.duelTempo],[160,131,260,undefined]);
  assert.ok(duelStats({...hero,hp:1000}).hp>p.hp);
  assert.ok(duelStats({...hero,defense:100}).hp>p.hp);
  assert.ok(duelStats({...hero,damage:1000}).damage>p.damage);
  assert.ok(duelStats({...hero,attack:100}).duelTempo>p.duelTempo!);
  assert.ok(duelStats({...hero,agility:900}).duelTempo<p.duelTempo!);
  assert.ok(duelStats({...hero,speed:200}).duelTempo<p.duelTempo!);
});

test('防御、护甲、抗暴分别生效，幸运兼顾穿防与暴击，连击分波削甲且有收益递减',()=>{
  const armor={defense:100,armor:150};
  const hit=duelMultiplier({},armor,0,false);
  for(const target of [{defense:100},{armor:150}]) {
    assert.ok(hit<duelMultiplier({},target,0,false));
    assert.ok(duelMultiplier({},target,0,false)<1);
  }
  assert.ok(duelMultiplier({luck:60},armor,0,false)>hit);
  assert.ok(duelMultiplier({},armor,1,false)>hit);
  assert.equal(duelMultiplier({pierce:100,shred:150},armor,0,false),1);
  assert.ok(critRate({luck:50},{})>critRate({luck:50},{resist:100}));
  assert.ok(duelMultiplier({surge:1e6},armor,0,true)<hit*1.6);
  for(const turn of [1,11,30]) {
    const impact=(n:number)=>duelImpact(n,1000,'basic',turn);
    assert.ok(impact(400)>impact(200));
    assert.ok(impact(600)-impact(400)<impact(400)-impact(200));
    assert.ok(impact(1e6)<360 && duelImpact(1e6,1000,'ultimate',turn)<480);
  }
});

test('竞技场重复追加按真实波次结算，增伤和每次追加共用一次整组上限',()=>{
  const hero={...build(),agility:1950};
  for(const [combo,count,left] of [
    [{extra:[2,2],fork:false,boost:50},5,0],
    [{extra:[1,2],fork:false,boost:30},4,15],
    [{extra:1,fork:false,boost:[50,50]},2,25],
  ] as const) {
    const a=versus(hero), rival=a.players[1]!;
    act(a,'A',{type:'shoot',...duelAim(a)!,combo});
    const s=a.lastShot!;
    assert.equal(a.players[0]!.stamina,left);
    assert.equal(s.bullets.length,count);
    assert.equal(new Set(s.bullets.map(b=>b.delay)).size,count);
    assert.ok(s.damage>0 && s.damage<=Math.round(rival.maxHp*.36));
    assert.equal(s.bullets.reduce((sum,b)=>sum+b.damage,0),s.damage);
    assert.equal(rival.maxHp-rival.hp,s.damage);
  }
});

test('全武器高配打新号，连击、九弹和自带三叉必杀共用整组上限，逐弹实扣可核对',()=>{
  for(const {id, fork} of weapons) {
    const veteran={...build(70,12,id,true),agility:3000,luck:9999};
    for(const skill of ['basic','ultimate'] as const) {
      const a=versus(veteran,{...build(),id:'B'});
      const rival=a.players[1]!;
      a.players[0]!.rage=100;
      a.critSeed=0; // the next sample is 0.236 and must crit
      act(a,'A',{type:'shoot',...duelAim(a)!,combo:skill==='ultimate'?combo:nine,skill});
      const s=a.lastShot!;
      assert.equal(s.critical,true,id);
      assert.equal(s.bullets.length,skill==='ultimate'&&!fork?3:9,id);
      assert.ok(s.damage>0 && s.damage<=Math.round(rival.maxHp*(skill==='ultimate' ? .48 : .36)),id);
      assert.equal(s.bullets.reduce((sum,b)=>sum+b.damage,0),s.damage,id);
      assert.equal(rival.maxHp-rival.hp,s.damage,id);
    }
  }
});

test('1v1、2v2、4v4 中真人与补位机器人均按各自的最终敏捷获得与副本相同的体力',()=>{
  const profile=newProfile('星','male');
  profile.level=70;
  profile.weapons['16']={level:12,tier:3,active:true,bound:true};
  profile.weapons['06']={level:12,tier:3,active:true,bound:true};
  profile.pack.studies.train=5;
  addOrnament(profile.pack,'jade');
  addOrnament(profile.pack,'jade');
  profile.pack.worn={bracelet1:'jade',bracelet2:'jade-2'};
  activateVip(profile,7,100000);
  const hero=fighter(profile,'A',100000);
  const bot=botFighter({id:'bot:moon',name:'月',gender:'male',outfit:'31',
    weapon:'16',level:35,enabled:true},hero,()=>.75);
  const sheet=stats(profile);
  assert.deepEqual([sheet.agility,sheet.maxStamina],[3150,345]);
  const pve=createArena(duelMap,1,[hero,bot]);
  assert.deepEqual(pve.players.map(p=>p.maxStamina),[345,353]);
  for(const size of [2,4,8]) {
    const others=Array.from({length:size-2},(_,i)=>({...build(),id:'P'+i}));
    const arena=createArena(duelMap,1,[hero,bot,...others],size,'easy',true);
    const view=duelView(arena,hero.id);
    assert.deepEqual(view.players.map(p=>[p.stamina,p.maxStamina]),
      [[345,345],[353,353],...others.map(()=>[260,260])]);
  }
});

test('高敏捷玩家可在竞技场预留 340 点体力增伤，移动和投射扣费后下次行动回满',()=>{
  const a=versus({...build(),agility:3150}), p=a.players[0]!;
  const boosted=addComboCard({extra:0,fork:false,boost:0},'boost',p.stamina,false,true)!;
  assert.deepEqual(boosted.boost,[50,50,50,50]);
  const move=previewWalk(a,p,20,comboCost(boosted));
  assert.deepEqual([move.distance,move.cost],[10,5]);
  act(a,p.id,{type:'move',dx:move.distance});
  act(a,p.id,{type:'shoot',...duelAim(a)!,combo:boosted});
  assert.equal(a.events.find(e=>e.kind==='shoot')!.staminaAfter,0);
  for(let i=0;i<2 && a.active!==p.id;i++) act(a,a.active,{type:'skip'});
  assert.deepEqual([p.turns,p.stamina,p.maxStamina,p.moved],[2,345,345,0]);
});

test('体力门槛和移动共用，预览与行动顺序一致，同速平局不会固定偏向首座',()=>{
  const hero=build();
  const a=versus({...hero,agility:1950});
  const p=a.players[0]!;
  assert.equal(p.stamina,305);
  assert.equal(duelStats({...hero,agility:1949}).stamina,304);
  assert.equal(duelStats({...hero,agility:1980}).stamina,306);
  assert.equal(duelStats({...hero,agility:1e6}).stamina,33573);
  validateShot(p,'basic',nine);
  const delay=actionDelay(p);
  act(a,p.id,{type:'move',dx:2});
  assert.equal(p.stamina,304);
  assert.throws(()=>validateShot(p,'basic',nine),/体力/);
  assert.ok(actionDelay(p)>delay && actionDelay(p,nine)>actionDelay(p));
  for(const seed of [0,0x80000000]) {
    const b=versus(hero);
    act(b,'A',{type:'skip'});
    b.windSeed=seed;
    assert.equal(nextActor(b),seed?'自己':'星');
    act(b,'B',{type:'skip'});
    assert.equal(b.active,seed?'B':'A');
  }
});

test('第 11 次行动开始增伤减疗，副手按战场生命结算，护符只挡一次',()=>{
  const hero={...build(),offhand:'02',uses:1};
  const a=versus(hero);
  const p=a.players[0]!;
  act(a,'A',{type:'skill',skill:'offhand'});
  assert.equal(a.events.find(e=>e.kind==='shield')?.amount,Math.ceil(p.maxHp*.15));
  act(a,'B',{type:'shoot',...duelAim(a)!});
  assert.equal(p.ward,false);
  assert.ok(a.lastShot!.damage<30);
  while(a.turn<11){
    assert.equal(duelPressure(a.turn),0);
    assert.doesNotMatch(a.objective,/增伤/);
    act(a,a.active,{type:'skip'});
  }
  assert.equal(a.objective,'增伤 +20% · 治疗 −20%');
  assert.equal(duelPressure(12),20);
  assert.equal(duelPressure(30),90);
  assert.equal(duelImpact(100,1000,'basic',a.turn),120);
  assert.equal(offhandHeal('01',1000),30);
  assert.equal(offhandHeal('01',1000,1),150);
  const healer=a.players.find(q=>q.id===a.active)!;
  healer.hp=100;
  healer.offhand='03';
  healer.uses=1;
  act(a,healer.id,{type:'skill',skill:'offhand'});
  assert.equal(healer.hp,100+Math.ceil(Math.ceil(healer.maxHp*.3)*.80));
});

test('寒霜只影响下一次投射，行动结束中毒与击倒同时发生按双倒结算',()=>{
  const a=versus(build());
  const p=a.players[0]!;
  p.frost=30;
  const delay=actionDelay(p);
  act(a,'A',{type:'shoot',...duelAim(a)!});
  assert.ok(a.lastShot!.damage>105 && a.lastShot!.damage<120);
  assert.equal(p.frost,undefined);
  assert.equal(p.readyAt,delay);
  const b=versus(build());
  b.players[0]!.poison={amount:3,left:1};
  for(const player of b.players) player.hp=1;
  act(b,'A',{type:'shoot',...duelAim(b)!});
  assert.equal(b.duel?.winner,'');
  assert.equal(b.message,'双方同时倒下');
});

// Exercise the real solver, turn clock, poison, rage, support and victory
// rules. Fixed seeds keep this study repeatable without mocking Math.random.
function simulate(hero:Fighter,seed:number,accuracy:number,mode:'basic'|'burst'|'heal'|'bot') {
  let state=Math.imul(seed+1,0x9e3779b9)>>>0;
  // Use a generator distinct from the combat PRNG so aim errors and
  // critical rolls do not accidentally share their next sample.
  const random=()=>{
    state^=state<<13; state^=state>>>17; state^=state<<5;
    return (state>>>0)/4294967296;
  };
  const rival=mode==='bot' ? botFighter({id:'bot:sim',name:'月',gender:'male',outfit:'31',
    weapon:hero.weapon,level:35,enabled:true},hero,random) : {...hero,id:'B'};
  const a=seed%2?versus(hero,rival):versus(rival,hero);
  a.critSeed=Math.floor(random()*4294967296);
  a.windSeed=a.critSeed^0x56c4179a;
  duelTurn(a);
  while(a.status==='playing') {
    const p=a.players.find(q=>q.id===a.active)!;
    if(p.id.startsWith('bot:')) botTurn(a,random);
    else if(mode==='heal' && p.uses && p.hp<.48*p.maxHp) act(a,p.id,{type:'skill',skill:'offhand'});
    else {
      const aim=random()<accuracy ? duelAim(a)! : {angle:35,power:1,direction:p.facing};
      act(a,p.id,{type:'shoot',...aim,skill:mode!=='basic'&&p.rage>=100?'ultimate':'basic',
        combo:mode==='burst'?combo:undefined});
    }
  }
  return {turns:a.turn,limit:a.players.every(p=>p.hp>0),first:a.duel!.winner===a.players[0]!.id};
}

test('固定种子镜像对战与实际补位机器人，满命中、半命中和双治疗的行动数分布',t=>{
  for(const hero of [build(),build(10,5),build(20,8,'08'),build(35,12,'11'),build(70,12,'06',true),build(70,12,'09',true)]) {
    const row=[hero.display!.level+'级 '+hero.weapon];
    for(const mode of ['basic','burst','bot','heal'] as const) {
      if(mode==='heal'&&!hero.uses) continue;
      for(const accuracy of mode==='bot'?[.5]:[1,.5]) {
        const results=Array.from({length:100},(_,i)=>simulate(hero,i,accuracy,mode));
        const mean=results.reduce((sum,r)=>sum+r.turns,0)/results.length;
        const limit=results.filter(r=>r.limit).length;
        row.push(mode+' '+accuracy+' 行动 '+mean.toFixed(1)+' 触顶 '+limit+'%');
        assert.ok(mean>=6 && mean<27,row.join(' / '));
        assert.ok(limit<=(mode==='heal'?16:6),row.join(' / '));
        if(mode==='basic'&&accuracy===1) {
          const first=results.filter(r=>r.first).length;
          assert.ok(first>=30&&first<=70,'镜像先手胜率 '+first+'%');
        }
      }
    }
    t.diagnostic(row.join(' / '));
  }
});
