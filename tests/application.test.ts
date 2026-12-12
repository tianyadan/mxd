import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameApp } from '../assets/scripts/core/GameApp';
import { SaveRepository } from '../assets/scripts/save/SaveRepository';
import { fixture, MemoryStorage, noDraw, playTurn, tap } from './helpers';
import { parseContent } from '../assets/scripts/config/Content';
import { actorCollisionVolumes } from '../assets/scripts/terrain/Trajectory';

test('完整应用流程：菜单点击→三关战斗→结算下一关→重载存档', () => {
  const storage = new MemoryStorage();
  const app = new GameApp(fixture(), new SaveRepository(storage));
  const scenes: string[] = [];
  app.onSceneChange(scene => scenes.push(scene));
  tap(app, 970, 434); assert.equal(app.screen, 'dungeons');
  assert(!app.startDungeon('twilight-warden'));
  tap(app, 250, 570); assert.equal(app.screen, 'battle');
  for (let stage = 0; stage < 3; stage++) {
    let frames = 0;
    while (app.screen === 'battle' && frames++ < 30000) {
      if (app.battle?.phase === 'aiming') playTurn(app.battle);
      app.update(1 / 60);
    }
    assert.equal(app.screen, 'result');
    assert.equal(app.battle?.phase, 'victory');
    if (stage < 2) tap(app, 640, 480);
  }
  assert.equal(Object.keys(app.save.progress.cleared).length, 3);
  assert.equal(app.save.progress.pollen, 340);
  tap(app, 640, 552); assert.equal(app.screen, 'dungeons');
  assert.equal(new SaveRepository(storage).progress.pollen, 340);
  assert(scenes.includes('result'));
});
test('触摸滑条、键盘、暂停遮罩和取消手势共用同一套控制逻辑', () => {
  const app = new GameApp(fixture(), new SaveRepository(new MemoryStorage()));
  app.keyDown('Enter'); app.keyUp('Enter');
  app.startDungeon('first-seed'); app.render(noDraw);
  app.pointerDown({ x: 735, y: 626 }); app.pointerMove({ x: 953, y: 626 }); app.pointerUp({ x: 953, y: 626 });
  assert.equal(app.battle!.angle, 80);
  app.keyDown('ArrowDown'); app.update(0.1); app.keyUp('ArrowDown');
  assert(app.battle!.angle < 80);
  app.keyDown('Digit2'); app.keyUp('Digit2'); assert.equal(app.battle!.selectedSkill, 'nova');
  app.keyDown('Escape'); app.keyUp('Escape'); app.render(noDraw);
  const hp = app.battle!.player.hp, round = app.battle!.round;
  app.keyDown('Space'); app.keyUp('Space'); app.update(1);
  assert.equal(app.battle!.phase, 'aiming'); assert.equal(app.battle!.player.hp, hp);
  assert.equal(app.battle!.round, round);
  tap(app, 1115, 620); assert(app.paused, '遮罩应阻断底层发射按钮');
  tap(app, 640, 380); assert(!app.paused);
  app.render(noDraw);
  app.pointerDown({ x: 1110, y: 620 }); app.cancelPointer(); app.pointerUp({ x: 1110, y: 620 });
  assert.equal(app.battle!.phase, 'aiming');
  tap(app, 900, 518);
  const endpoint = app.battle!.preview().at(-1)!;
  assert(actorCollisionVolumes(app.battle!.actors[1]!).some(volume => Math.hypot(endpoint.x - volume.center.x, endpoint.y - volume.center.y) <= volume.radius + app.battle!.weapon.projectileRadius + 0.01));
  app.keyDown('Space'); app.keyUp('Space'); assert.equal(app.battle!.phase, 'projectile');
});
test('放弃战斗不奖励，点击起点以外或离开按钮不会触发行动', () => {
  const app = new GameApp(fixture(), new SaveRepository(new MemoryStorage()));
  app.openDungeons(); app.startDungeon('first-seed'); app.render(noDraw);
  app.pointerDown({ x: 1110, y: 620 }); app.pointerUp({ x: 750, y: 500 });
  assert.equal(app.battle!.phase, 'aiming');
  app.openDungeons(); assert.equal(app.save.progress.pollen, 0);
  assert.equal(Object.keys(app.save.progress.cleared).length, 0);
});

test('仅使用触摸按钮完成教学关，发射和结算按钮有实际响应', () => {
  const app = new GameApp(fixture(), new SaveRepository(new MemoryStorage()));
  tap(app, 970, 434); tap(app, 250, 570);
  let frames = 0;
  while (app.screen === 'battle' && frames++ < 15000) {
    if (app.battle!.phase === 'aiming') { tap(app, 900, 518); tap(app, 1115, 620); }
    app.update(1 / 60);
  }
  assert.equal(app.screen, 'result'); assert.equal(app.battle!.phase, 'victory');
  assert.equal(app.save.progress.pollen, 60);
  tap(app, 640, 480); assert.equal(app.battle!.dungeon.id, 'mushroom-crossing');
});

test('增加新关卡配置即可分页进入，不需要修改战斗逻辑或资源导入列表', () => {
  const content = fixture();
  const pagesToNewDungeon = Math.floor(content.dungeons.length / 3);
  content.dungeons.push({ ...structuredClone(content.dungeons[0]!), id: 'fourth-clearing', name: '新林地', prerequisites: [] });
  const app = new GameApp(parseContent(content, content.maps), new SaveRepository(new MemoryStorage()));
  app.openDungeons();
  for (let page = 0; page < pagesToNewDungeon; page++) tap(app, 1140, 656);
  tap(app, 250, 570);
  assert.equal(app.screen, 'battle');
  assert.equal(app.battle!.dungeon.id, 'fourth-clearing');
  assert.equal(app.battle!.livingMonsters.length, 1);
});
