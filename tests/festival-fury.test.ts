import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { createCanvas } from '@napi-rs/canvas';
import { BattleArt } from '../web/battle-art';
import { festivalRelease } from '../web/festival-fx';
import { prefs } from '../web/preferences';
import { festivalMotifs, impactMs } from '../web/projectile';

const ids = ['11', ...Object.keys(festivalMotifs)];

// Compare silhouettes, so an alternative palette alone cannot satisfy the test.
function mask(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const pixels = c.getImageData(x, y, w, h).data;
  const alpha = pixels.filter((_, i) => i % 4 === 3);
  return alpha.some(Boolean) ? createHash('sha256').update(alpha).digest('hex') : '';
}

test('七款主题武器使用同一套颜色时仍有不同的必杀起手，默认释放保留普攻', () => {
  const c = createCanvas(224, 224).getContext('2d') as unknown as CanvasRenderingContext2D;
  const paint = { light: '#fdfbaa', accent: '#f7973a', shade: '#8149ca' };
  const shapes = new Set<string>();
  for (const motif of Object.values(festivalMotifs)) {
    const pose = (ultimate?: boolean) => {
      c.clearRect(0, 0, 224, 224);
      c.save();
      c.translate(112, 112);
      festivalRelease(c, motif, paint, 26, .48, ultimate);
      c.restore();
      return mask(c, 0, 0, 224, 224);
    };
    const special = pose(true);
    assert.equal(pose(), pose(false));
    assert.notEqual(special, pose(false), motif);
    shapes.add(special);
  }
  assert.equal(shapes.size, Object.keys(festivalMotifs).length);
});

test('火炬与节庆武器的必杀分区验证起手、主体、尾迹和命中，低画质与静态模式可独立关闭尾迹', t => {
  const { trails, quality } = prefs;
  t.after(() => { Object.assign(prefs, { trails, quality }); });
  const c = createCanvas(1120, 440).getContext('2d') as unknown as CanvasRenderingContext2D;
  const art = new BattleArt(c, () => ({ naturalWidth: 0 } as HTMLImageElement));
  const path = Array.from({ length: 81 }, (_, i) => ({ x: 100 + 10 * i, y: 220 }));
  const bullets = [{ damage: 0, hit: '', delay: 0, angle: 0, path }];
  for (const weapon of ids) {
    const render = (ms: number, ultimate: boolean, reduced = false) => {
      c.clearRect(0, 0, 1120, 440);
      art.volley({ weapon, form: 3 }, bullets, ms, 1000, reduced, ultimate ? 'ultimate' : 'basic');
      assert.ok(c.getTransform().isIdentity);
      assert.equal(c.globalAlpha, 1);
    };
    const emission = () => mask(c, 14, 133, 143, 174);
    const trail = () => mask(c, 350, 172, 46, 96);
    const body = () => mask(c, 443, 155, 114, 130);
    const hit = () => mask(c, 701, 18, 398, 402);
    for (const [ms, region] of [[180, emission], [500, trail], [500, body], [1290, hit]] as const) {
      prefs.trails = region === trail;
      prefs.quality = 'high';
      render(ms, false);
      const ordinary = region();
      render(ms, true);
      assert.ok(region(), weapon + ' ' + region.name);
      assert.notEqual(region(), ordinary, weapon + ' ' + region.name);
    }
    prefs.quality = 'low';
    prefs.trails = false;
    render(500, true);
    assert.ok(body());
    assert.equal(trail(), '');
    prefs.trails = true;
    render(500, true);
    assert.ok(trail());
    render(500, true, true);
    assert.ok(body());
    assert.equal(trail(), '');
    render(1140, true, true);
    const still = hit();
    assert.ok(still);
    render(1410, true, true);
    assert.equal(hit(), still);
    render(1000 + impactMs, true, true);
    assert.equal(hit(), '');
  }
});
