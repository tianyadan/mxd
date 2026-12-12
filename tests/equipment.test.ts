import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameApp } from '../assets/scripts/core/GameApp';
import { BattleEngine } from '../assets/scripts/battle/BattleEngine';
import { SaveRepository } from '../assets/scripts/save/SaveRepository';
import { resolveLoadout } from '../assets/scripts/player/Equipment';
import { parseContent } from '../assets/scripts/config/Content';
import { actorCollisionVolumes, advance, collision } from '../assets/scripts/terrain/Trajectory';
import { fixture, MemoryStorage, tap, until, playTurn } from './helpers';

test('触摸换装、保存、重载、进入战斗保持相同的三层装扮和武器', () => {
  const content = fixture(), storage = new MemoryStorage();
  const app = new GameApp(content, new SaveRepository(storage));
  tap(app, 895, 510); assert.equal(app.screen, 'wardrobe');
  tap(app, 850, 287); assert.equal(app.draftLoadout.clothes, 'moon-mage');
  tap(app, 760, 165); tap(app, 850, 280); assert.equal(app.draftLoadout.hair, 'moon-twin');
  tap(app, 940, 165); tap(app, 850, 280); assert.equal(app.draftLoadout.hat, 'star-witch');
  tap(app, 1120, 165); tap(app, 1100, 280); assert.equal(app.draftLoadout.weapon, 'moon-launcher');
  tap(app, 1130, 678);
  const reloaded = new SaveRepository(storage);
  assert.deepEqual(reloaded.progress.loadout, app.draftLoadout);
  tap(app, 100, 65); tap(app, 970, 434); tap(app, 250, 570);
  const look = app.battle!.player.appearance!;
  assert.equal(look.clothes.id, 'moon-mage'); assert.equal(look.hair.id, 'moon-twin');
  assert.equal(look.hat.id, 'star-witch'); assert.equal(app.battle!.weapon.id, 'moon-launcher');
  assert(!app.chooseEquipment('acorn-cannon'), '不能在战斗中途从衣橱切换属性');
});

test('试穿取消不覆盖存档，未知装备逐槽回退，旧版进度不丢失', () => {
  const content = fixture(), storage = new MemoryStorage();
  storage.setItem('mosslight.progress.v1', JSON.stringify({ version: 1, pollen: 60, cleared: { 'first-seed': { stars: 3, bestRounds: 2 } }, settings: {} }));
  const app = new GameApp(content, new SaveRepository(storage));
  app.openWardrobe(); app.chooseEquipment('moon-mage'); app.keyDown('Escape'); app.keyUp('Escape');
  assert.equal(app.loadout.clothes, content.defaultLoadout.clothes);
  assert.equal(app.save.progress.pollen, 60); assert.equal(app.save.progress.cleared['first-seed']!.stars, 3);
  assert.deepEqual(resolveLoadout(content, { hair: 'bad', hat: 'star-witch', clothes: 'bad', weapon: 'bad' }), { ...content.defaultLoadout, hat: 'star-witch' });
});

test('武器配置实际改变投射伤害、爆炸半径、弹体碰撞大小与特效类型', () => {
  const content = fixture();
  for (const weapon of content.weapons) {
    const battle = new BattleEngine(content, content.dungeons[1]!, 42, { ...content.defaultLoadout, weapon: weapon.id });
    assert(battle.fire());
    assert.equal(battle.projectile!.damage, weapon.damage);
    assert.equal(battle.projectile!.blastRadius, 35 + weapon.blastBonus);
    assert.equal(battle.projectile!.radius, weapon.projectileRadius);
    assert.equal(battle.projectile!.effect, weapon.effect);
    const events: string[] = [];
    battle.events.subscribe(event => { if (event.type === 'impact') events.push(event.effect ?? ''); });
    until(battle, () => battle.phase !== 'projectile');
    assert.equal(battle.actors[1]!.hp, Math.max(0, 52 - weapon.damage));
    assert(events.includes(weapon.effect));
    if (weapon.blastBonus > 0) assert(battle.actors[2]!.hp < battle.actors[2]!.maxHp, '榴弹应打中邻近怪物');
  }
});

test('六个副本与每把武器都能通过真实 AI/弹道完成，不依赖修改怪物生命', () => {
  const content = fixture();
  for (const weapon of content.weapons) {
    for (const dungeon of content.dungeons) {
      const battle = new BattleEngine(content, dungeon, 42, { ...content.defaultLoadout, weapon: weapon.id });
      let actions = 0;
      while (!battle.finished && actions++ < dungeon.victory.maxRounds) {
        playTurn(battle); until(battle, () => battle.finished || battle.phase === 'aiming');
      }
      assert.equal(battle.phase, 'victory', `${weapon.name}/${dungeon.name} 剩余生命 ${battle.player.hp}`);
    }
  }
});

test('移动有回合预算、不穿过障碍、非玩家回合禁止移动，新回合重置', () => {
  const content = fixture();
  const dungeon = structuredClone(content.dungeons[0]!);
  const battle = new BattleEngine(content, dungeon, 42);
  const start = battle.player.x;
  assert.equal(battle.movePlayer(1000), 90); assert.equal(battle.player.x, start + 90);
  assert.equal(battle.movePlayer(-10), 0);
  battle.setAim(80, 280); battle.fire(); assert.equal(battle.movePlayer(-50), 0);
  until(battle, () => battle.phase === 'aiming'); assert.equal(battle.movementLeft, 90);
  battle.map.obstacles.push({ x: battle.player.x + 35, y: 450, width: 50, height: 100 });
  assert(battle.movePlayer(90) <= 7);
  const current = battle.player.x; battle.movePlayer(NaN); assert.equal(battle.player.x, current);
});

test('风力同时影响实际投射与瞄准预览，非法装备配置启动时拒绝', () => {
  const content = fixture();
  const battle = new BattleEngine(content, content.dungeons[3]!, 42);
  battle.wind = 20;
  const predicted = battle.preview().at(-1)!;
  let impact = { x: NaN, y: NaN };
  battle.events.subscribe(event => { if (event.type === 'impact') impact = event.position; });
  battle.fire(); assert.equal(battle.projectile!.wind, 20);
  const shot = { ...battle.projectile! }, start = shot.x, vx = shot.vx;
  advance(shot, 1); assert.equal(shot.x, start + vx + 10);
  until(battle, () => battle.phase !== 'projectile');
  assert(Math.hypot(predicted.x - impact.x, predicted.y - impact.y) < 0.01);
  const invalid = structuredClone(content); invalid.weapons[0]!.damage = 0;
  assert.throws(() => parseContent(invalid, invalid.maps), /武器/);
  const badDefault = structuredClone(content); badDefault.defaultLoadout.hat = 'moon-mage';
  assert.throws(() => parseContent(badDefault, badDefault.maps), /装扮/);
});

test('大头区域可被命中，帽子与衣服不会改变命中范围', () => {
  const content = fixture(), battle = new BattleEngine(content, content.dungeons[0]!, 42);
  const enemy = battle.actors[1]!, head = actorCollisionVolumes(enemy)[0]!;
  assert(head.center.y < enemy.y - enemy.radius);
  battle.fire();
  const shot = { ...battle.projectile!, x: enemy.x + 70, y: head.center.y };
  const hit = collision({ x: enemy.x - 70, y: head.center.y }, shot, battle.actors, battle.map);
  assert.equal(hit?.actor?.id, enemy.id);
  const original = actorCollisionVolumes(battle.player);
  battle.player.appearance!.hat = content.outfits.find(item => item.id === 'star-witch')!;
  assert.deepEqual(actorCollisionVolumes(battle.player), original);
});
