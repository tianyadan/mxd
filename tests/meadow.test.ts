import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, aim, createArena, dungeons, nextStage, sceneKey, stageOrder, type Arena } from '../assets/scripts/online/arena';
import { distanceUnit } from '../assets/scripts/online/arena-aim';
import { strike } from '../assets/scripts/online/arena-enemies';
import { fighter, newProfile } from '../assets/scripts/online/progression';
import { guards, guardSprites } from '../assets/scripts/online/meadow';

const starter = fighter(newProfile('朝露'), 'p1');
const acorn = fighter({...newProfile('朝露'),weapon:'01'},'p1');
const meadow = (hero=starter) => createArena('first-seed', 2, [hero]);
function shoot(a: Arena, id = a.recommended) {
  const prediction = aim(a, id);
  assert.ok(prediction, id);
  act(a, a.active, { type:'shoot', ...prediction });
}

test('第一颗种子普通档开放水渠，旧草甸存档仍可进入原鹿王场景', () => {
  const seed = dungeons.find(d => d.id === 'first-seed')!;
  assert.deepEqual(seed.stages, ['晨露苗圃','露风水渠','金叶温室']);
  assert.deepEqual(stageOrder(seed), [1,3]);
  assert.deepEqual(stageOrder(seed,'normal'), [1,2,3]);
  assert.equal(nextStage(meadow()), 3);
  assert.equal(sceneKey(seed, 2, false), 'stage/01-meadow');
  assert.equal(sceneKey(seed, 3, true), 'stage/01-2');
  for (const d of dungeons.filter(d => d !== seed)) {
    assert.deepEqual(stageOrder(d), [1,2]);
    assert.equal(nextStage({dungeonId:d.id, stage:2}), undefined);
    assert.throws(() => createArena(d.id, 3, [starter]), /找不到关卡/);
  }
});

test('新号在 15 距草甸依次打完三波，不刷重复目标，清场才获胜', () => {
  let a = meadow();
  const seen = new Set<string>();
  assert.equal(a.width, 15*distanceUnit);
  assert.equal(new Set(guardSprites).size, 8);
  for (let wave=0; wave<3; wave++) {
    assert.equal(a.status, 'playing');
    assert.equal(a.origin, wave*320);
    assert.equal(a.players[0]!.x, 180);
    assert.equal(a.targets.length, 4);
    assert.equal(a.intents.length, 4);
    assert.match(a.objective, new RegExp('第 '+(wave+1)+'/3 波'));
    for (const t of a.targets) {
      assert.ok(t.guard && t.hp && t.hp===t.maxHp && t.stance===undefined);
      assert.equal(t.name, guards[t.guard].name);
      assert.equal(t.hp, guards[t.guard].hp);
      assert.ok(t.x > a.players[0]!.x && t.x < a.width);
      assert.ok(!seen.has(t.id));
      seen.add(t.id);
    }
    const goal = (wave+1)*4;
    while (a.progress < goal) {
      assert.equal(a.status, 'playing');
      assert.ok(a.targets.every(t => seen.has(t.id)));
      a = JSON.parse(JSON.stringify(a));
      shoot(a);
    }
    assert.equal(a.progress, goal);
  }
  assert.equal(seen.size, 12);
  assert.equal(a.status, 'won');
  assert.deepEqual(a.targets, []);
  assert.deepEqual(a.intents, []);
});

test('落空不增加进度，盾卫会逼近，离开蓝圈只躲开落露，点名仍然生效', () => {
  const a = meadow(acorn);
  const start = a.targets[0]!.x, player = a.players[0]!;
  const locked = a.intents.find(i => i.source==='mob2')!.x;
  act(a, player.id, {type:'move', dx:90});
  assert.ok(player.x-locked>65);
  act(a, player.id, {type:'shoot', angle:45, direction:-1, power:0});
  assert.equal(a.progress, 0);
  assert.ok(a.targets[0]!.x < start);
  assert.ok(a.events.some(e => e.source==='mob2' && e.kind==='miss'));
  assert.ok(a.events.some(e => e.source==='mob1' && e.kind==='hit' && e.target===player.id));
  assert.ok(a.events.some(e => e.source==='mob3' && e.kind==='hit' && e.target===player.id));
});

test('同一投射按玩家攻击、目标护甲与队伍配置结算，击退后取消该兵行动', () => {
  const damage = (power:number, armor:number) => {
    const a = createArena('first-seed', 2, [{...starter, damage:power}]);
    const shield = a.targets[0]!;
    shield.armor = armor;
    a.critSeed = 0xffffffff;
    shoot(a, shield.id);
    return shield.maxHp - shield.hp;
  };
  assert.ok(damage(70,78)>damage(35,78));
  assert.ok(damage(70,78)<damage(70,0));
  const a = meadow();
  const party = createArena('first-seed',2,[acorn,{...acorn,id:'p2'}],2,'easy');
  assert.ok(party.targets[0]!.maxHp > a.targets[0]!.maxHp);
  act(party,'p1',{type:'skip'});
  act(party,'p2',{type:'skip'});
  const bell = party.events.filter(e => e.source==='mob3' && e.kind==='hit');
  assert.deepEqual(bell.map(e => e.target).sort(), ['p1','p2']);
  shoot(a,'mob3');
  assert.equal(a.progress,1);
  assert.ok(!a.events.some(e => e.kind==='attack' && e.source==='mob3'));
});

test('最后一个芽灵由持续伤害击退时也能结算，死亡不会重复计数', () => {
  for (const effect of ['burn','poison']) {
    const a = meadow();
    while (a.progress < 11) shoot(a);
    const last = a.targets[0]!;
    last.hp = 1;
    if (effect==='burn') last.burn = 1;
    else last.poison = {amount:1,left:1};
    act(a,a.active,{type:'skip'});
    assert.equal(a.status, 'won');
    assert.equal(strike(a,last,1), 0);
    assert.equal(a.progress, 12);
    assert.ok(a.events.some(e => e.kind==='death' && e.source===effect));
  }
});
