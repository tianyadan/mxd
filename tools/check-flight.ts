// From the repository root: node --import tsx tools/check-flight.ts
// Exercise real opening snapshots. Do not remove obstacles or move targets
// to make a solution easier. Log reproducible cases even if several fail.
import assert from 'node:assert/strict';
import {
  aim, angleRange, createArena, dungeons, stageOrder, trajectory,
  type Aim, type Arena, type Fighter,
} from '../assets/scripts/online/arena';
import { duelAim, duelMap, duelTarget } from '../assets/scripts/online/duel';
import { duelMaps, ordinaryMaps } from '../assets/scripts/online/duel-maps';
import { dungeonModes } from '../assets/scripts/online/arena-data';
import { weapons } from '../assets/scripts/online/progression-data';
import { botTurn } from '../server/duel';

const hero: Fighter = { id:'A', name:'星', weapon:'16', pet:'', outfit:'01', damage:130, hp:160, form:0 };
const totals = { pve:0, pvp:0, bot:0 };
let failures = 0;

function check(group:keyof typeof totals, label:string, run:()=>void) {
  totals[group]++;
  try {
    run();
  } catch (error) {
    failures++;
    console.error(group, label, error instanceof Error ? error.message : String(error));
  }
}

function verify(a:Arena, target:string, hint:Aim|null) {
  assert.ok(hint, '无命中解');
  const { angle, power, direction } = hint;
  const [low, high] = angleRange(a.players[0]!.weapon);
  assert.ok(angle>=low && angle<=high && Number.isInteger(power) && power>=0 && power<=100);
  const route = trajectory(a, angle, power, direction);
  assert.equal(route.hit, target);
  assert.ok(!route.offMap && !route.terrainHit && (route.simMs??0)>0);
}

// All legal opening targets (pressure plates require movement), every
// wind value in each dungeon's configured range, plus calm weather.
for (const d of dungeons) for (const difficulty of dungeonModes(d)) {
  if(difficulty!=='easy' && d.rule!=='twilight-warden' && d.rule!=='first-seed') continue;
  for (const stage of stageOrder(d,difficulty)) {
    const a = createArena(d.id,stage,[hero],1,difficulty);
    for (const {id} of weapons) {
      a.players[0]!.weapon = id;
      for (let w=-d.wind; w<=d.wind; w++) {
        a.wind = w;
        for (const t of a.targets) if (t.kind!=='plate') {
          check('pve', [d.id,difficulty,stage,id,w,t.id].join('/'), ()=>verify(a,t.id,aim(a,t.id)));
        }
      }
    }
  }
}

// Each seed fixes a map, side and both seats. Use the temporary hit volume
// that the authoritative duel resolver builds only when a player fires.
for (const [index,map] of ordinaryMaps.entries()) for (let seat=0; seat<8; seat++) {
  const seed = index+seat*duelMaps.length;
  const a = createArena(duelMap,1,[hero,{...hero,id:'B'}],2,'easy',true,seed);
  assert.equal(a.terrain?.mapId,map.id);
  const target = duelTarget(a);
  for (const [i,{id}] of weapons.entries()) {
    a.players[0]!.weapon = id;
    for (let w=-12; w<=12; w++) {
      a.wind = w;
      check('pvp', [map.id,seat,id,w].join('/'), ()=>{
        verify({...a,targets:[target]},target.id,duelAim(a));
      });
    }

    // Neutral aim must hit. The two extreme errors may miss but must
    // produce legal server actions, including a charged finisher.
    for (const roll of [.5,0,.999]) {
      const wind = (seed*weapons.length+i)%25-12;
      check('bot',[map.id,seat,id,wind,roll].join('/'),()=>{
        const game = structuredClone(a);
        game.wind = wind;
        game.windSeed = seed;
        game.critSeed = 1234;
        if (roll>.5) game.players[0]!.rage = 100;
        botTurn(game,()=>roll);
        const shot = game.lastShot;
        assert.ok(shot && shot.bullets.length);
        assert.equal(shot.skill,roll>.5?'ultimate':'basic');
        assert.ok(game.turn>a.turn || game.status!=='playing');
        const event = game.events.find(e=>e.kind==='shoot');
        assert.ok(event && event.duration>0);
        assert.equal(event.duration,Math.max(...shot.bullets.map(b=>b.delay+b.flightMs!)));
        if (roll===.5) assert.ok(shot.hit===target.id && shot.damage>0);
      });
    }
  }
}

console.log({ dungeons:dungeons.length, maps:ordinaryMaps.length, weapons:weapons.length, ...totals, failures });
if (failures) process.exitCode = 1;
