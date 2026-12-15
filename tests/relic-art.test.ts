import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { createArena, type Bullet } from '../assets/scripts/online/arena';
import { fighter, newProfile } from '../assets/scripts/online/progression';
import { BattleArt } from '../web/battle-art';
import { prefs } from '../web/preferences';
import { impactMs, projectileStyle } from '../web/projectile';

const themes = [
  ['07', 'starplume'], ['08', 'bamboo'], ['09', 'lunacrest'], ['10', 'chick'], ['11', 'torch'],
] as const;

test('卓越武器各有独立弹体、尾迹配色和六套贴图', () => {
  const colors = new Set();
  for (const [weapon, motif] of themes) {
    const images = new Set();
    for (let form = 0; form <= 6; form++) {
      const fx = projectileStyle({ weapon, form }, false);
      assert.equal(fx.motif, motif);
      assert.ok(fx.image.startsWith('vfx/' + weapon + '-'));
      images.add(fx.image);
      if (form===0) colors.add(fx.light);
    }
    assert.equal(images.size, 6);
  }
  assert.equal(colors.size, themes.length);
});

for (const [weapon,name,gold] of [['07','星翎回环','#ffb516'],['08','竹灵团团','#ffb51c'],['09','曜晶裂月','#ffae17'],['10','啾啾飞航','#ffbc11'],['11','祥云火炬','#ffb824']] as const) {
  test(`${name}进阶一、二共用外观，进阶三使用金色特效`, () => {
    const effects = Array.from({length:7}, (_,form)=>projectileStyle({weapon,form},false));
    assert.equal(new Set(effects.map(fx=>fx.light)).size,6);
    assert.equal(effects[4]!.image,'vfx/'+weapon+'-05');
    assert.equal(effects[5]!.image,effects[4]!.image);
    assert.equal(effects[5]!.accent,effects[4]!.accent);
    assert.equal(effects[6]!.image,'vfx/'+weapon+'-06');
    assert.equal(effects[6]!.accent,gold);
  });
}

test('各款卓越弹体在缺图时可辨识，低动态保留静态命中，关闭尾迹不留残影', t => {
  const original = globalThis.Path2D, trails = prefs.trails;
  Object.assign(globalThis, { Path2D });
  t.after(() => { Object.assign(globalThis, { Path2D:original }); prefs.trails = trails; });
  const c = createCanvas(800,480).getContext('2d') as unknown as CanvasRenderingContext2D;
  const art = new BattleArt(c, () => ({ naturalWidth:0 } as HTMLImageElement));
  const user = createArena('first-seed', 1, [fighter(newProfile('测试'), 'a')]).players[0]!;
  const b: Bullet = {
    damage:0, hit:'', angle:45, delay:0,
    path:Array.from({length:61}, (_,i) => ({x:40+i*10, y:240})),
  };
  for (const [weapon] of themes) {
    const p = {...user, weapon, form:6, weaponLevel:12};
    const draw = (ms: number, reduced: boolean) => {
      c.clearRect(0,0,800,480);
      art.volley(p,[b],ms,600,reduced);
      assert.ok(c.getTransform().isIdentity);
      assert.equal(c.globalAlpha,1);
    };
    const alpha = (x: number) => c.getImageData(x,240,1,1).data[3];
    for (const showTrails of [true,false]) {
      prefs.trails = showTrails;
      draw(300,false);
      assert.ok(alpha(340));
      assert.equal(Boolean(alpha(205)),showTrails);
    }
    const impact = (ms: number, reduced: boolean) => {
      draw(ms+600,reduced);
      assert.ok(alpha(640));
      return c.getImageData(535,135,210,210).data;
    };
    assert.deepEqual(impact(180,true),impact(360,true));
    assert.notDeepEqual(impact(180,false),impact(360,false));
    draw(600+impactMs,false);
    assert.equal(alpha(640),0);
  }
});

test('祥云火炬按出手技能区分普通三叉与虹焰流云，定制打击特效也按快照播放',()=>{
  const c=createCanvas(800,240).getContext('2d') as unknown as CanvasRenderingContext2D;
  const art=new BattleArt(c,()=>undefined);
  const branches=[200,400,600].map((x,i)=>({
    angle:39+i*6,delay:0,hit:'',damage:0,path:[{x:10,y:120},{x,y:120}],
  }));
  const render=(skill:'basic'|'ultimate',weapon='11',effect?:string)=>{
    c.clearRect(0,0,800,240);
    art.volley({weapon,form:3,effect},branches,910,600,false,skill);
    assert.ok(c.getTransform().isIdentity);
    return c.getImageData(120,40,560,160).data;
  };
  const basic=render('basic'),special=render('ultimate');
  assert.notDeepEqual(special,basic);
  assert.deepEqual(render('ultimate','01','11'),special);
  assert.deepEqual(render('basic','11','07'),render('basic','07'));
});
