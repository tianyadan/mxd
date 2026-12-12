import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import {
  CharacterFactory,
  CharacterResourceManager,
  loadCharacterConfig,
} from '../assets/scripts/character';
import { fixture, MemoryStorage } from '../tests/helpers';
import {
  CanvasCharacterRenderer,
  CanvasCharacterResourceLoader,
} from '../web/character-studio/CanvasCharacterRenderer';
import { drawStudioBackground, drawStudioDebug } from '../web/character-studio/StudioCanvas';
import { CanvasRenderer } from '../web/CanvasRenderer';
import { GameApp } from '../assets/scripts/core/GameApp';
import { SaveRepository } from '../assets/scripts/save/SaveRepository';
import { GameCharacterPresenter } from '../web/character-studio/GameCharacterPresenter';
async function main(): Promise<void> {
  for (const path of [
    '/System/Library/Fonts/PingFang.ttc',
    '/System/Library/Fonts/STHeiti Medium.ttc',
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
  ]) {
    try {
      GlobalFonts.registerFromPath(path, 'PingFang SC');
    } catch {
      /* 使用已注册的系统字体。 */
    }
  }
  const content = fixture(),
    config = await loadCharacterConfig(
      async (path) =>
        JSON.parse(await readFile(new URL(`../assets/resources/${path}`, import.meta.url), 'utf8')),
      content,
    );
  const factory = new CharacterFactory(
    { config, legacyContent: content },
    new CharacterResourceManager(config.assets, new CanvasCharacterResourceLoader()),
  );
  const characters = await Promise.all([
    factory.create(),
    factory.create({ bodyId: 'female_default' }),
    factory.create(),
  ]);
  await characters[1]!.equipSet('moon-traveler');
  characters[1]!.expression.play('happy');
  characters[2]!.setFacing('left');
  characters.forEach((character) => character.update(0.8));
  const canvas = createCanvas(1440, 1000),
    context = canvas.getContext('2d'),
    ctx = context as unknown as CanvasRenderingContext2D;
  drawStudioBackground(ctx, 1440, 1000, 'grid');
  context.fillStyle = '#f1eadb';
  context.font = '28px "PingFang SC"';
  context.fillText('Character Studio · 原生渲染验证图', 40, 52);
  context.font = '18px "PingFang SC"';
  context.fillStyle = '#b9cce2';
  context.fillText('使用 Studio 的正式 Canvas 渲染器；非浏览器页面截图。', 40, 87);
  for (let index = 0; index < characters.length; index++) {
    const character = characters[index]!,
      renderer = new CanvasCharacterRenderer(ctx, character);
    await renderer.initialize();
    renderer.view = { x: 245 + index * 475, y: 860, height: 640 };
    renderer.render(character.getRenderData());
    if (index === 2)
      drawStudioDebug(ctx, character.getRenderData(), renderer.view, {
        bones: true,
        attachments: true,
        bounds: true,
      });
    context.fillStyle = '#f4d79e';
    context.font = '21px "PingFang SC"';
    context.fillText(
      ['男性配置 · 现有完整角色回退', '女性配置 · 月光散件套装', '镜像 · 骨骼与挂点'][index]!,
      65 + index * 475,
      945,
    );
    renderer.dispose();
  }
  const directory = new URL('../docs/character/previews/', import.meta.url);
  await mkdir(directory, { recursive: true });
  await writeFile(new URL('studio-render-validation.png', directory), canvas.toBuffer('image/png'));
  const transparent = createCanvas(768, 896),
    transparentContext = transparent.getContext('2d'),
    renderer = new CanvasCharacterRenderer(
      transparentContext as unknown as CanvasRenderingContext2D,
      characters[1]!,
    );
  await renderer.initialize();
  renderer.view = { x: 384, y: 860, height: 896 };
  renderer.render(characters[1]!.getRenderData());
  await writeFile(
    new URL('transparent-character.png', directory),
    transparent.toBuffer('image/png'),
  );
  renderer.dispose();
  if (transparentContext.getImageData(0, 0, 1, 1).data[3] !== 0)
    throw new Error('透明 PNG 角点不是透明');
  const gameCanvas = createCanvas(1280, 720),
    gameRenderer = new CanvasRenderer(
      gameCanvas.getContext('2d') as unknown as CanvasRenderingContext2D,
    );
  gameRenderer.characterPresenter = new GameCharacterPresenter(
    gameCanvas.getContext('2d') as unknown as CanvasRenderingContext2D,
    factory,
  );
  const app = new GameApp(content, new SaveRepository(new MemoryStorage()));
  app.render(gameRenderer);
  for (let tick = 0; tick < 20; tick++) await Promise.resolve();
  app.update(0.1);
  app.render(gameRenderer);
  await writeFile(new URL('game-integration.png', directory), gameCanvas.toBuffer('image/png'));
  gameRenderer.characterPresenter.dispose();
  app.dispose();
  characters.forEach((character) => character.dispose());
  if (factory.resources.stats.references !== 0) throw new Error('人物渲染验证后有资源引用泄漏');
  console.log('人物原生渲染、镜像、骨骼挂点、透明 PNG 与大厅接入验证完成，引用已归零。');
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
