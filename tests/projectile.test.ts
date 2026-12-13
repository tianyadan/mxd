import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { act, createArena, type Bullet } from '../assets/scripts/online/arena';
import { fighter, newProfile, weaponForm, weapons } from '../assets/scripts/online/progression';
import { BattleArt } from '../web/battle-art';
import { artKey, flightRibbon, impactMs, projectileStyle } from '../web/projectile';

function player() {
  return createArena('first-seed', 1, [fighter(newProfile('测试'), 'a')]).players[0]!;
}

function renderer(t: TestContext) {
  const original = globalThis.Path2D;
  Object.assign(globalThis, {Path2D});
  t.after(() => { Object.assign(globalThis, {Path2D:original}); });
  const c = createCanvas(1280,720).getContext('2d') as unknown as CanvasRenderingContext2D;
  const requested: string[] = [];
  // No texture loaded. Even in this state the vector cue must be visible.
  const art = new BattleArt(c, name => {
    requested.push(name);
    return {naturalWidth: 0} as HTMLImageElement;
  });
  const visible = (x: number, y: number) =>
    c.getImageData(x-8, y-8, 16,16).data.filter((v,i) => i % 4 === 3 && v > 32).length;
  const clear = () => { c.clearRect(0,0,1280,720); requested.length = 0; };
  return { c, requested, art, visible, clear };
}

function bullet(x: number, y: number, hit = '', damage = 0): Bullet {
  return {hit, damage, angle: 45, delay: 0, path: [{x:120, y:468}, {x:360, y:240}, {x,y}]};
}

test('同档每级增强弹体与尾迹，六件主手分别使用六套美术和七档演出', () => {
  for (const {id} of weapons) {
    const gear = {weapon:id};
    let last = 0, tail = 0;
    for (let i = 0; i <= 15; i++) {
      const level = Math.min(i,12);
      const form = weaponForm({level, tier: i - level});
      const p = {...gear, weaponLevel:level, form};
      const fx = projectileStyle(p, false);
      assert.equal(artKey(p), id + '-0' + [1,2,3,4,5,5,6][form]);
      assert.equal(fx.image, 'vfx/' + artKey(p));
      assert.ok(fx.radius > last && fx.length > tail);
      last = fx.radius;
      tail = fx.length;
    }
  }
});

test('尾迹从弹体沿轨迹倒推，短轨迹、折线和重复点不超出路径', () => {
  const path = [{x:0,y:0},{x:60,y:0},{x:60,y:0},{x:60,y:80}];
  const ribbon = flightRibbon(path, 1, 100);
  assert.deepEqual(ribbon.map(q=>[q.x,q.y]), [[60,80],[60,0],[40,0]]);
  assert.equal(ribbon[ribbon.length - 1]!.weight, 0);
  assert.equal(flightRibbon(path, 1/6, 100)[0]!.x, 30);
  assert.deepEqual(flightRibbon([], .5, 100), []);
});

test('单发、空地、机关、溅射和贴边落地均在实际终点展示完整主题，低动态和缺图也可见', t => {
  const {c, requested, art, visible, clear} = renderer(t);
  const p = player();
  for (const reduced of [true,false]) {
    for (const b of [bullet(720,502), bullet(590,360,'boss',37), bullet(545,420,'switch'),
      bullet(945,502,'',13), bullet(1,502), bullet(1279,502)]) {
      const end = b.path[b.path.length - 1]!;
      clear();
      art.volley(p, [b], 770, 500, reduced);
      assert.deepEqual(requested, ['vfx/01-01']);
      assert.ok(visible(end.x,end.y) > 60);
      assert.equal(visible(360,240),0);
      assert.ok(c.getTransform().isIdentity);
      assert.equal(c.globalAlpha,1);
      clear();
      art.volley(p, [b], 500+impactMs, 500, reduced);
      assert.equal(visible(end.x,end.y),0);
    }
  }
});

test('三叉加两次连发逐拍发射，飞出地图的九枚均无爆炸演出', t => {
  const arena = createArena('first-seed', 1, [fighter(newProfile('多发'), 'a')]);
  const p = arena.players[0]!;
  act(arena, p.id, {type:'shoot',power:58,angle:45,direction:-1,combo:{extra:2,fork:true,boost:0}});
  const bullets = arena.lastShot!.bullets;
  assert.equal(bullets.length,9);
  assert.ok(bullets.every(b=>!b.hit && !b.damage));
  const {requested, art, clear, c} = renderer(t);
  const before = structuredClone(arena);
  for (const [ms,count] of [[0,3], [145,6], [300,9], [500,6], [640,3], [780,0]] as const) {
    clear();
    art.volley(p,bullets,ms,500,false);
    assert.deepEqual(requested,Array(count).fill('vfx/01-01'));
  }
  assert.ok(!c.getImageData(0,0,1280,720).data.some(v=>v));
  art.volley(p,bullets,800,500,true);
  assert.ok(!c.getImageData(0,0,1280,720).data.some(v=>v));
  assert.deepEqual(arena,before);
});
