import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { CharacterFactory, CharacterResourceManager } from '../assets/scripts/character';
import { CanvasCharacterRenderer } from '../web/character-studio/CanvasCharacterRenderer';
import { characterFixture, part } from './character-helpers';
test('Canvas 正式图层与图集帧实际绘制、世界变换与透明度生效', async () => {
  const { config } = await characterFixture();
  config.assets.push({
    id: 'atlas-test',
    kind: 'atlas',
    path: 'character/test-only.png',
    width: 16,
    height: 16,
    frame: { x: 16, y: 0, width: 16, height: 16 },
  });
  config.outfits.push(
    part('image-body', ['BODY'], {
      layers: [
        {
          id: 'sprite',
          slot: 'BODY',
          bone: 'root',
          resource: 'atlas-test',
          zIndex: 1,
          offsetX: 10,
          offsetY: -20,
          opacity: 0.5,
          anchorX: 0,
          anchorY: 0,
        },
      ],
    }),
  );
  const source = createCanvas(32, 16),
    sourceContext = source.getContext('2d');
  sourceContext.fillStyle = '#ff0000';
  sourceContext.fillRect(0, 0, 16, 16);
  sourceContext.fillStyle = '#00ff00';
  sourceContext.fillRect(16, 0, 16, 16);
  const factory = new CharacterFactory(
    { config },
    new CharacterResourceManager(config.assets, {
      async load(asset) {
        return { asset, image: source };
      },
      release() {},
    }),
  );
  const character = await factory.create();
  await character.equip('image-body');
  const canvas = createCanvas(100, 100),
    context = canvas.getContext('2d'),
    renderer = new CanvasCharacterRenderer(
      context as unknown as CanvasRenderingContext2D,
      character,
    );
  await renderer.initialize();
  renderer.view = { x: 40, y: 60, height: 896 };
  renderer.render(character.getRenderData());
  const pixel = context.getImageData(55, 45, 1, 1).data;
  assert.equal(pixel[0], 0);
  assert.equal(pixel[1], 255);
  assert(pixel[3]! >= 127 && pixel[3]! <= 129);
  assert.equal(context.getImageData(0, 0, 1, 1).data[3], 0);
  renderer.dispose();
  character.dispose();
  assert.equal(factory.resources.stats.entries, 0);
});
test('套装专属效果按完整性启停，专属待机与展示动作走统一控制器', async () => {
  const { config } = await characterFixture();
  config.outfits.push(part('foot-effect', ['FOOT_EFFECT']));
  config.sets[1]!.effects = ['foot-effect'];
  config.animations.push({ ...config.animations[0]!, id: 'moon-idle' });
  config.sets[1]!.animations!.idle = 'moon-idle';
  const factory = new CharacterFactory(
      { config },
      new CharacterResourceManager(config.assets, {
        async load() {
          return {};
        },
        release() {},
      }),
    ),
    character = await factory.create();
  await character.equipSet('moon-traveler');
  assert.equal(character.animation.clipId, 'moon-idle');
  assert(character.getRenderData().layers.some((layer) => layer.itemId === 'foot-effect'));
  assert(character.playSetDisplay());
  character.update(2);
  assert.equal(character.animation.state, 'IDLE');
  await character.equip('sun-wave');
  assert(!character.getRenderData().layers.some((layer) => layer.itemId === 'foot-effect'));
  character.dispose();
});
test('动态服装局部轨道与主呼吸动作共用 update，卸下后停止影响骨骼', async () => {
  const { config } = await characterFixture();
  config.animations.push({
    id: 'sleeve-wave',
    state: 'EMOTE',
    duration: 1,
    loop: true,
    tracks: [
      {
        bone: 'armLeft',
        property: 'rotation',
        keys: [
          { time: 0, value: 0 },
          { time: 0.5, value: 20 },
          { time: 1, value: 0 },
        ],
      },
    ],
  });
  config.outfits.push(part('dynamic-sleeve', ['SLEEVE_LEFT'], { animations: ['sleeve-wave'] }));
  const factory = new CharacterFactory(
      { config },
      new CharacterResourceManager(config.assets, {
        async load() {
          return {};
        },
        release() {},
      }),
    ),
    character = await factory.create();
  await character.equip('dynamic-sleeve');
  character.update(0.5);
  const animated = character.getRenderData().bones.find((bone) => bone.id === 'armLeft')!.matrix;
  assert(Math.abs(animated[1]) > 0.2);
  await character.unequip('dynamic-sleeve');
  const restored = character.getRenderData().bones.find((bone) => bone.id === 'armLeft')!.matrix;
  assert(Math.abs(restored[1]) < 0.01);
  character.dispose();
});
