import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CharacterFactory,
  CharacterResourceManager,
  Skeleton,
  IDENTITY,
  matrix,
  multiply,
  transformPoint,
  decomposeAffine,
  validateCharacterConfig,
  resolveOutfit,
  ExpressionController,
  AnimationController,
  clone,
} from '../assets/scripts/character';
import { characterFixture, part } from './character-helpers';
import { SaveRepository } from '../assets/scripts/save/SaveRepository';
import { MemoryStorage } from './helpers';
test('长发与背饰层序变体、眼镜遮挡脸饰按标签计算且卸下恢复', async () => {
  const { config } = await characterFixture();
  const hair = part('long-hair', ['HAIR_BACK'], { tags: ['long_hair'] });
  hair.layers[0]!.zIndex = 20;
  hair.layers[0]!.variants = { with_back: { zIndex: 240 } };
  config.outfits.push(
    hair,
    part('wings', ['BACK_ACCESSORY'], { tags: ['back_accessory'] }),
    part('face-paint', ['FACE_ACCESSORY']),
    part('glasses', ['GLASSES'], { tags: ['wide_glasses'] }),
  );
  config.compatibility.push(
    { id: 'hair-back-order', when: { equippedTags: ['long_hair', 'back_accessory'] }, actions: [{ type: 'useVariant', slot: 'HAIR_BACK', variant: 'with_back' }] },
    { id: 'glasses-mask', when: { equippedTags: ['wide_glasses'] }, actions: [{ type: 'hideSlot', slot: 'FACE_ACCESSORY' }] },
  );
  const character = await new CharacterFactory({ config }, new CharacterResourceManager(config.assets, { async load() { return {}; }, release() {} })).create();
  for (const id of ['long-hair', 'wings', 'face-paint', 'glasses']) await character.equip(id);
  assert.equal(character.getRenderData().layers.find(layer => layer.itemId === 'long-hair')!.zIndex, 240);
  assert(!character.getOutfitResolution().visibleItems.includes('face-paint'));
  await character.unequip('glasses'); await character.unequip('wings');
  assert(character.getOutfitResolution().visibleItems.includes('face-paint'));
  assert.equal(character.getRenderData().layers.find(layer => layer.itemId === 'long-hair')!.zIndex, 20);
  character.dispose();
});
const near = (actual: number, expected: number) =>
  assert(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);

test('人物创建、销毁和共享资源引用归零，接口返回独立的序列化外观', async () => {
  const { factory, loads, releases } = await characterFixture();
  const first = await factory.create(),
    second = await factory.create({ bodyId: 'female_default' });
  assert.deepEqual(loads, ['legacy:composite']);
  assert.equal(factory.resources.stats.references, 2);
  const copy = first.getAppearance();
  copy.equipped.length = 0;
  assert(first.getAppearance().equipped.length > 0);
  first.dispose();
  first.dispose();
  assert.equal(factory.resources.stats.references, 1);
  second.dispose();
  assert.equal(factory.resources.stats.entries, 0);
  assert.deepEqual(releases, ['legacy:composite']);
  assert.throws(() => first.getRenderData(), /销毁/);
});
test('骨骼继承旋转、平移、缩放和可见性；父节点缺失与循环拒绝', () => {
  const skeleton = new Skeleton({
    id: 'test',
    bones: [
      { id: 'child', parentId: 'root', x: 3, y: 0 },
      { id: 'root', x: 10, y: 20, rotation: 90, scaleX: 2, scaleY: 3 },
    ],
    attachments: [{ id: 'tip', bone: 'child', x: 1, y: 0 }],
  });
  const world = skeleton.resolve();
  near(world.get('child')!.matrix[4], 10);
  near(world.get('child')!.matrix[5], 26);
  const hidden = skeleton.resolve({ root: { visible: false } });
  assert(!hidden.get('child')!.visible);
  assert.throws(
    () =>
      new Skeleton({ id: 'bad', bones: [{ id: 'child', parentId: 'missing' }], attachments: [] }),
    /父骨骼/,
  );
  assert.throws(
    () =>
      new Skeleton({
        id: 'bad',
        bones: [
          { id: 'one', parentId: 'two' },
          { id: 'two', parentId: 'one' },
        ],
        attachments: [],
      }),
    /循环/,
  );
});
test('Cocos 双旋转分解可还原剪切和镜像仿射矩阵', () => {
  for (const value of [
    multiply(
      matrix({ rotation: 35, scaleX: 2, scaleY: 1 }),
      matrix({ rotation: 22, scaleX: -1, scaleY: 3 }),
    ),
    matrix({ rotation: 90, scaleX: 0, scaleY: 2 }),
    IDENTITY,
  ]) {
    const decomposition = decomposeAffine(value);
    const restored = multiply(
      matrix({
        rotation: decomposition.outerRotation,
        scaleX: decomposition.scaleX,
        scaleY: decomposition.scaleY,
      }),
      matrix({ rotation: decomposition.innerRotation }),
    );
    for (let index = 0; index < 4; index++) near(restored[index]!, value[index]!);
  }
});
test('脚底为定位原点，左右镜像不改变脚底和设计尺寸', async () => {
  const { factory } = await characterFixture(),
    character = await factory.create();
  character.update(0.8);
  const right = character.getRenderData();
  character.setFacing('left');
  const left = character.getRenderData();
  for (const bone of right.bones) {
    const other = left.bones.find((item) => item.id === bone.id)!;
    near(other.matrix[4], -bone.matrix[4]);
    near(other.matrix[5], bone.matrix[5]);
  }
  const root = transformPoint(left.bones.find((bone) => bone.id === 'root')!.matrix);
  near(root.x, 0);
  near(root.y, 0);
  assert.equal(left.body.designWidth, 768);
  character.dispose();
});
test('同槽冲突确定、多个配饰共存、脱掉覆盖件恢复底层装扮', async () => {
  const { config } = await characterFixture();
  config.outfits.push(
    part('top', ['TOP']),
    part('pants', ['BOTTOM']),
    part('dress', ['SUIT'], { hideSlots: ['TOP', 'BOTTOM'] }),
    part('ear-left', ['EARRING_LEFT']),
    part('ear-right', ['EARRING_RIGHT']),
  );
  const resources = new CharacterResourceManager(config.assets, {
      async load() {
        return {};
      },
      release() {},
    }),
    factory = new CharacterFactory({ config }, resources),
    character = await factory.create();
  await character.equip('top');
  await character.equip('pants');
  await character.equip('ear-left');
  await character.equip('ear-right');
  await character.equip('dress');
  const covered = character.getOutfitResolution();
  assert(!covered.visibleItems.includes('top'));
  assert(covered.visibleItems.includes('ear-left') && covered.visibleItems.includes('ear-right'));
  assert(character.getAppearance().equipped.includes('top'));
  await character.unequip('SUIT');
  assert(character.getOutfitResolution().visibleItems.includes('top'));
  assert(character.getOutfitResolution().visibleItems.includes('pants'));
  character.dispose();
});
test('帽子隐藏发顶、保留刘海后发；有适配变体则使用，缺少变体回退', async () => {
  const { config } = await characterFixture();
  config.outfits.push(part('modular-hair', ['HAIR_FRONT', 'HAIR_BACK', 'HAIR_TOP']));
  config.outfits.at(-1)!.layers[0]!.variants = { with_hat: { offsetY: 12 } };
  const appearance = {
    version: 1 as const,
    bodyId: 'male_default',
    equipped: ['modular-hair', 'forest-beret'],
    overrides: {},
  };
  const resolution = resolveOutfit(config, appearance);
  assert.equal(resolution.layers.find((layer) => layer.slot === 'HAIR_TOP')!.visible, false);
  assert.equal(resolution.layers.find((layer) => layer.slot === 'HAIR_BACK')!.visible, true);
  assert.equal(resolution.layers.find((layer) => layer.slot === 'HAIR_FRONT')!.offsetY, 12);
  delete config.outfits.at(-1)!.layers[0]!.variants;
  assert.match(
    resolveOutfit(config, appearance).layers.find((layer) => layer.slot === 'HAIR_FRONT')!.reason!,
    /基础变体/,
  );
});
test('套装完整性、散件覆盖、卸下套装后原先装扮恢复', async () => {
  const { factory } = await characterFixture(),
    character = await factory.create();
  await character.equipSet('moon-traveler');
  assert(character.wardrobe.setStatus(character.getAppearance(), 'moon-traveler').complete);
  await character.equip('sun-wave');
  assert(!character.wardrobe.setStatus(character.getAppearance(), 'moon-traveler').complete);
  await character.unequipSet();
  const resolution = character.getOutfitResolution();
  assert(resolution.visibleItems.includes('sun-wave'));
  assert(resolution.visibleItems.includes('forest-ranger'));
  assert(resolution.visibleItems.includes('forest-beret'));
  character.dispose();
});
test('同装扮可按素体选择不同图层，不兼容素体拒绝装备', async () => {
  const { config } = await characterFixture();
  const item = part('body-specific', ['TOP']);
  item.bodyLayers = { female_default: [{ ...item.layers[0]!, offsetX: 22 }] };
  config.outfits.push(item, part('male-only', ['GLASSES'], { compatibleBodies: ['male_default'] }));
  const factory = new CharacterFactory(
      { config },
      new CharacterResourceManager(config.assets, {
        async load() {
          return {};
        },
        release() {},
      }),
    ),
    character = await factory.create({ bodyId: 'female_default' });
  await character.equip(item.id);
  assert.equal(
    character.getOutfitResolution().layers.find((layer) => layer.itemId === item.id)!.offsetX,
    22,
  );
  await assert.rejects(character.equip('male-only'), /不兼容/);
  character.dispose();
});
test('表情优先级、恢复、默认回退和自动眨眼不修改玩家眼睛装扮', async () => {
  const { config, factory } = await characterFixture();
  const expression = new ExpressionController(config.expressions);
  assert(expression.play('smile', { duration: 2000, priority: 1 }));
  assert(expression.play('hurt', { duration: 800, priority: 10, restorePrevious: true }));
  assert(!expression.play('angry', { priority: 2 }));
  expression.update(0.9);
  assert.equal(expression.current.id, 'smile');
  expression.update(2.1);
  assert.equal(expression.current.id, 'neutral');
  const blink = new ExpressionController(config.expressions);
  blink.update(3.575);
  assert(blink.current.eyeOpen < 0.1);
  blink.update(0.2);
  assert(blink.current.eyeOpen > 0.9);
  const character = await factory.create(),
    before = character.getAppearance();
  character.expression.play('missing');
  character.update(0.1);
  assert.deepEqual(character.getAppearance(), before);
  assert.equal(character.expression.current.id, 'neutral');
  character.dispose();
});
test('动画过渡、暂停、速度、局部骨骼轨道与一次性完成事件', async () => {
  const { config } = await characterFixture(),
    controller = new AnimationController(config.animations);
  controller.update(0.8);
  assert.notEqual(controller.sample().root!.scaleY, 1);
  assert(controller.play('display_default', { priority: 5, transition: 0.2 }));
  assert(!controller.play('IDLE', { priority: 1 }));
  controller.paused = true;
  controller.update(2);
  assert.notEqual(controller.clipId, 'idle_default');
  controller.paused = false;
  controller.speed = 2;
  let completed = 0;
  controller.events.subscribe(() => completed++);
  controller.update(1);
  controller.update(1);
  assert.equal(completed, 1);
  assert(controller.play('IDLE'));
  assert(!controller.play('WALK'));
  controller.dispose();
});
test('配置校验拒绝坏骨骼、坏资源、坏槽位、套装引用与关键帧', async () => {
  const { config } = await characterFixture();
  for (const mutate of [
    (value: typeof config) => (value.skeletons[0]!.bones[0]!.parentId = 'missing'),
    (value: typeof config) => (value.layers[0]!.resource = 'missing'),
    (value: typeof config) => (value.compatibility[0]!.actions[0]!.slot = 'UNREGISTERED'),
    (value: typeof config) => value.sets[0]!.items.push('missing'),
    (value: typeof config) => (value.animations[0]!.tracks[0]!.keys[0]!.value = NaN),
  ]) {
    const value = clone(config);
    mutate(value);
    assert.throws(() => validateCharacterConfig(value));
  }
});
test('旧存档无人物字段仍保留进度，新外观仅保存 ID 和参数', async () => {
  const storage = new MemoryStorage();
  storage.setItem(
    'mosslight.progress.v1',
    JSON.stringify({
      version: 1,
      pollen: 340,
      cleared: { 'first-seed': { stars: 3, bestRounds: 2 } },
      settings: {},
      loadout: {
        hair: 'moon-twin',
        hat: 'star-witch',
        clothes: 'moon-mage',
        weapon: 'moon-launcher',
      },
    }),
  );
  const save = new SaveRepository(storage);
  assert.equal(save.progress.pollen, 340);
  assert.equal(save.progress.characterAppearance, undefined);
  const { factory } = await characterFixture(),
    character = await factory.create();
  await character.equipSet('moon-traveler');
  save.persist({ ...save.progress, characterAppearance: character.getAppearance() });
  const reloaded = new SaveRepository(storage);
  assert.equal(reloaded.progress.characterAppearance!.activeSetId, 'moon-traveler');
  assert.equal(reloaded.progress.pollen, 340);
  assert(!JSON.stringify(reloaded.progress.characterAppearance).includes('matrix'));
  assert(!JSON.stringify(reloaded.progress.characterAppearance).includes('expression'));
  character.dispose();
});
test('多角色实例隔离：外观、局部参数、表情、动画和镜像互不污染', async () => {
  const { factory, config } = await characterFixture(),
    snapshot = JSON.stringify(config),
    first = await factory.create(),
    second = await factory.create();
  await first.equipSet('moon-traveler');
  await first.setOverride('legacy-body', { rotation: 12 });
  first.setFacing('left');
  first.expression.play('angry');
  first.animation.play('DISPLAY');
  first.update(0.2);
  assert.equal(second.getRenderData().facing, 'right');
  assert.equal(second.expression.current.id, 'neutral');
  assert.equal(second.animation.state, 'IDLE');
  assert.equal(second.getAppearance().overrides['legacy-body'], undefined);
  assert.equal(JSON.stringify(config), snapshot);
  first.dispose();
  second.dispose();
});
