import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { createArena, type Bullet } from '../assets/scripts/online/arena';
import { fighter, newProfile } from '../assets/scripts/online/progression';
import { BattleArt } from '../web/battle-art';
import { prefs } from '../web/preferences';
import { impactMs, projectileStyle } from '../web/projectile';

const festival = [
  ['12','bubble'], ['13','porcelain'], ['14','scalpel'],
  ['15','orchard'], ['16','gale'], ['17','comet'], ['18','kiln'], ['19','bloom'],
] as const;
const themes = [
  ...festival,
  ['07', 'starplume'], ['08', 'bamboo'], ['09', 'lunacrest'], ['10', 'chick'], ['11', 'torch'],
] as const;

test('主题武器各有独立弹体、尾迹配色和六套贴图', () => {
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

for (const [weapon,name,gold] of [['07','星翎回环','#ffb516'],['08','竹灵团团','#ffb51c'],['09','曜晶裂月','#ffae17'],['10','啾啾飞航','#ffbc11'],['11','祥云火炬','#ffb827'],
  ['12','虹糖泡泡','#ffbf2b'],['13','青瓷破浪','#ffb134'],['14','星芒手术刀','#ffbc43'],
  ['15','引力果篮','#ffb72a'],['16','神风旋扇','#ffb529'],['17','星河飞帚','#ffb82e'],
  ['18','窑火金砖','#ffbe32'], ['19','鹿鸣花杖','#ffb426'],
] as const) {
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

test('主题弹体在缺图时可辨识，低动态保留静态命中，关闭尾迹不留残影', t => {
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

test('祥云火炬用真实技能区分普通三叉和虹焰流云，连击逐波清场，飞出地图不显示命中', () => {
  const c=createCanvas(960,480).getContext('2d') as unknown as CanvasRenderingContext2D;
  const requested:string[]=[];
  const art=new BattleArt(c,key=>{
    requested.push(key);
    return {naturalWidth:0} as HTMLImageElement;
  });
  const player={weapon:'11',form:3};
  const waves=[0,1100].flatMap(delay=>[-1,0,1].map(branch=>({
    delay,angle:45+branch*4,hit:'',damage:0,
    path:[{x:120,y:310},{x:340,y:125},{x:540+branch*136,y:240}],
  })));
  const before=structuredClone(waves);
  function draw(ms:number,skill:'basic'|'ultimate',offMap=false) {
    c.clearRect(0,0,960,480);requested.length=0;
    art.volley(player,offMap?waves.map(b=>({...b,offMap})):waves,ms,800,false,skill);
    assert.ok(c.getTransform().isIdentity);
    assert.equal(c.globalAlpha,1);
    return c.getImageData(0,0,960,480).data;
  }
  const ordinary=draw(960,'basic');
  assert.deepEqual(requested,Array(3).fill('vfx/torch-embers'));
  const special=draw(960,'ultimate');
  assert.notDeepEqual(special,ordinary);
  assert.deepEqual(draw(960,'ultimate'),special);
  draw(1100,'ultimate');
  assert.deepEqual(requested,Array(3).fill('vfx/11-04'));
  assert.ok(!draw(2060,'ultimate',true).some(x=>x));
  assert.ok(!draw(1900+impactMs,'ultimate').some(x=>x));
  assert.deepEqual(waves,before);
});

test('八款主题的普攻和必杀在实际弹道上分波显示，出界时不显示命中特效', () => {
  const c=createCanvas(660,340).getContext('2d') as unknown as CanvasRenderingContext2D;
  const requested:string[]=[];
  const art=new BattleArt(c,key=>{
    requested.push(key);
    return {naturalWidth:0} as HTMLImageElement;
  });
  const waves=[0,1100].flatMap(delay=>[-1,0,1].map(branch=>({
    delay,angle:45+branch*4,hit:'',damage:0,
    path:[{x:70,y:290},{x:242,y:145},{x:400+branch*140,y:195}],
  })));
  const saved=structuredClone(waves);
  for(const [weapon] of festival){
    const draw=(ms:number,skill:'basic'|'ultimate',offMap=false)=>{
      c.clearRect(0,0,660,340);requested.length=0;
      art.volley({weapon:'01',effect:weapon,form:5},offMap?waves.map(b=>({...b,offMap})):waves,ms,800,false,skill);
      assert.ok(c.getTransform().isIdentity);
      return c.getImageData(0,0,660,340).data;
    };
    for(const age of [70,400,920]){
      const ordinary=draw(age,'basic');
      if(age<800)assert.deepEqual(requested,Array(3).fill('vfx/'+weapon+'-05'));
      assert.notDeepEqual(draw(age,'ultimate'),ordinary,weapon);
    }
    draw(1100,'ultimate');
    assert.deepEqual(requested,Array(3).fill('vfx/'+weapon+'-05'));
    assert.equal(c.getImageData(399,194,3,3).data.some(v=>v),false);
    assert.ok(!draw(2010,'ultimate',true).some(v=>v));
    assert.ok(!draw(1900+impactMs,'ultimate').some(v=>v));
  }
  assert.deepEqual(waves,saved);
});
