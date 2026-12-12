import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BattleEngine } from '../assets/scripts/battle/BattleEngine';
import { actorCollisionVolumes, collision, segmentCircle } from '../assets/scripts/terrain/Trajectory';
import { applyStatus } from '../assets/scripts/skill/SkillSystem';
import { Projectile } from '../assets/scripts/types/GameTypes';
import { fixture, playTurn, until } from './helpers';

test('六个副本使用真实弹道、AI、治疗、冷却能完整通关', () => {
  const content = fixture();
  for (const dungeon of content.dungeons) {
    for (const seed of [1, 42, 20261212]) {
      const battle = new BattleEngine(content, dungeon, seed);
      let actions = 0;
      const enemyTurns = new Set<string>();
      battle.events.subscribe(event => { if (event.type === 'turn' && event.actorId !== 'player') enemyTurns.add(event.actorId); });
      while (!battle.finished && actions < 30) {
        playTurn(battle); actions++;
        until(battle, () => battle.finished || battle.phase === 'aiming');
      }
      assert.equal(battle.phase, 'victory', `${dungeon.name} seed=${seed} 生命=${battle.player.hp}`);
      assert(actions > 1 && actions < dungeon.victory.maxRounds);
      assert(enemyTurns.size > 0);
      console.log(`${dungeon.id}, seed=${seed}: ${actions} actions, hp=${battle.player.hp}`);
    }
  }
});
test('高速路径碰撞不会穿透角色，障碍物先于后方角色生效', () => {
  const content = fixture();
  const battle = new BattleEngine(content, content.dungeons[0]!, 1);
  const shot: Projectile = { x: 1000, y: 518, vx: 100000, vy: 0, radius: 8, age: 0, ownerId: 'player', team: 'player', skillId: 'seed', damage: 36, color: '#ffffff' };
  const hit = collision({ x: 500, y: 518 }, shot, battle.actors, battle.map);
  assert.equal(hit?.actor?.team, 'monster');
  assert(hit && hit.point.x < 900);
  const blocked = collision({ x: 500, y: 518 }, shot, battle.actors, { ...battle.map, obstacles: [{ x: 600, y: 450, width: 20, height: 100 }] });
  assert(blocked && !blocked.actor && blocked.point.x < 600);
  assert.equal(segmentCircle({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 }, 2), null);
});
test('轨迹预览终点与实际直击目标一致，一次点击只消耗一个行动', () => {
  const content = fixture();
  const battle = new BattleEngine(content, content.dungeons[0]!, 1);
  const endpoint = battle.preview().at(-1)!;
  assert(actorCollisionVolumes(battle.actors[1]!).some(volume => Math.hypot(endpoint.x - volume.center.x, endpoint.y - volume.center.y) <= volume.radius + battle.weapon.projectileRadius + 0.01));
  assert(battle.fire()); assert(!battle.fire());
  until(battle, () => battle.phase !== 'projectile');
  assert.equal(battle.actors[1]!.hp, 16);
});
test('每轮多怪物各执行一次，玩家回合再恢复能量', () => {
  const content = fixture();
  const battle = new BattleEngine(content, content.dungeons[1]!, 1);
  const turns: string[] = [];
  battle.events.subscribe(event => { if (event.type === 'turn') turns.push(event.actorId); });
  battle.selectSkill('shell'); battle.fire();
  until(battle, () => battle.phase === 'aiming');
  assert.equal(battle.round, 2);
  assert.deepEqual(turns, ['bud-0', 'stone-1', 'bud-2', 'player']);
  assert.equal(battle.mana, 3);
  assert(battle.player.hp < battle.player.maxHp, '敌方真实弹道应造成伤害');
});
test('燃烧击败排队怪物后跳过它，剩余回合仍继续', () => {
  const content = fixture();
  const battle = new BattleEngine(content, content.dungeons[1]!, 1);
  const target = battle.actors[1]!;
  target.hp = 4;
  applyStatus(target, 'burn', 2, 5);
  const turns: string[] = [];
  battle.events.subscribe(event => { if (event.type === 'turn') turns.push(event.actorId); });
  battle.selectSkill('shell'); battle.fire();
  until(battle, () => battle.phase === 'aiming');
  assert.equal(target.hp, 0);
  assert(!turns.includes(target.id));
  assert(turns.includes('stone-1') && turns.includes('bud-2'));
});
test('护盾减伤，治疗不超最大生命，技能冷却确实阻止重复使用', () => {
  const content = fixture();
  const plain = new BattleEngine(content, content.dungeons[0]!, 42);
  const shielded = new BattleEngine(content, content.dungeons[0]!, 42);
  plain.setAim(80, 280); plain.fire();
  shielded.selectSkill('shell'); shielded.fire();
  until(plain, () => plain.phase === 'aiming');
  until(shielded, () => shielded.phase === 'aiming');
  assert(shielded.player.hp > plain.player.hp);
  assert.equal(shielded.cooldowns.shell, 2);
  shielded.selectSkill('shell'); assert(!shielded.fire());
  shielded.player.hp = shielded.player.maxHp - 2;
  shielded.selectSkill('bloom'); assert(shielded.fire());
  assert.equal(shielded.player.hp, shielded.player.maxHp);
});
test('冷却在规定轮数后恢复，结束战斗不会继续行动', () => {
  const content = fixture();
  const battle = new BattleEngine(content, content.dungeons[0]!, 1);
  battle.selectSkill('shell'); battle.fire();
  until(battle, () => battle.phase === 'aiming');
  assert.equal(battle.cooldowns.shell, 2);
  for (let index = 0; index < 2; index++) {
    battle.selectSkill('seed'); battle.setAim(80, 280); battle.fire();
    until(battle, () => battle.phase === 'aiming');
  }
  assert.equal(battle.cooldowns.shell, 0);
  battle.selectSkill('shell'); assert(battle.canUse());
  battle.actors[1]!.hp = 1;
  battle.selectSkill('seed'); battle.aimAt(battle.actors[1]!); battle.fire();
  until(battle, () => battle.finished);
  const round = battle.round, hp = battle.player.hp;
  battle.update(10); assert(!battle.fire());
  assert.equal(battle.round, round); assert.equal(battle.player.hp, hp);
});
test('生命耗尽与回合上限均可结算失败，不会死锁', () => {
  const content = fixture();
  const limited = new BattleEngine(content, { ...content.dungeons[0]!, victory: { type: 'defeatAll', maxRounds: 1 } }, 1);
  limited.setAim(80, 280); limited.fire();
  until(limited, () => limited.finished);
  assert.equal(limited.phase, 'defeat');
  const fragile = new BattleEngine(content, content.dungeons[0]!, 1);
  fragile.player.hp = 1; fragile.setAim(80, 280); fragile.fire();
  until(fragile, () => fragile.finished);
  assert.equal(fragile.phase, 'defeat');
});
test('不同帧率得到相同战斗结果，异常时间与瞄准值不会污染状态', () => {
  const content = fixture();
  const first = new BattleEngine(content, content.dungeons[0]!, 42);
  const second = new BattleEngine(content, content.dungeons[0]!, 42);
  first.fire(); second.fire();
  for (let index = 0; index < 1000 && first.phase !== 'aiming'; index++) first.update(1 / 30);
  for (let index = 0; index < 4000 && second.phase !== 'aiming'; index++) second.update(1 / 120);
  assert.deepEqual(first.actors.map(actor => actor.hp), second.actors.map(actor => actor.hp));
  first.setAim(NaN, Infinity); first.update(NaN); first.update(-1);
  assert(Number.isFinite(first.angle) && Number.isFinite(first.power));
});
