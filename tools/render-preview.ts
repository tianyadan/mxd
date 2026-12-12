import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { mkdir, writeFile } from 'node:fs/promises';
import { CanvasRenderer } from '../web/CanvasRenderer';
import { GameApp } from '../assets/scripts/core/GameApp';
import { SaveRepository } from '../assets/scripts/save/SaveRepository';
import { fixture, MemoryStorage, playTurn, tap } from '../tests/helpers';

// 原生 Canvas 直接执行正式渲染器，不启动或自动化任何浏览器。
for (const font of ['/System/Library/Fonts/PingFang.ttc', '/System/Library/Fonts/STHeiti Medium.ttc', '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc']) {
  try { GlobalFonts.registerFromPath(font, 'PingFang SC'); } catch { /* 使用系统字体回退。 */ }
}
async function main(): Promise<void> {
  const canvas = createCanvas(1280, 720);
  const context = canvas.getContext('2d');
  const renderer = new CanvasRenderer(context as unknown as CanvasRenderingContext2D);
  const app = new GameApp(fixture(), new SaveRepository(new MemoryStorage()));
  const directory = new URL('../docs/previews/', import.meta.url);
  await mkdir(directory, { recursive: true });
  async function capture(name: string): Promise<void> {
    app.render(renderer);
    await writeFile(new URL(`${name}.png`, directory), canvas.toBuffer('image/png'));
    const pixels = context.getImageData(0, 0, 1280, 720).data;
    const colors = new Set<number>();
    for (let index = 0; index < pixels.length; index += 128) colors.add((pixels[index]! << 16) | (pixels[index + 1]! << 8) | pixels[index + 2]!);
    if (colors.size < 30) throw new Error(`${name} 渲染疑似空白`);
    console.log(`已渲染 ${name}.png（${colors.size} 种采样颜色）`);
  }
  await capture('menu');
  app.openWardrobe(); await capture('wardrobe');
  app.wardrobeTab = 'hat'; app.chooseEquipment('moon-mage'); app.chooseEquipment('moon-twin'); app.chooseEquipment('star-witch'); app.chooseEquipment('moon-launcher');
  await capture('wardrobe-mage');
  app.wardrobeTab = 'weapon'; await capture('weapons');
  app.keyDown('Escape'); app.keyUp('Escape');
  app.openDungeons(); await capture('dungeons');
  tap(app, 1140, 656); await capture('dungeons-second-page'); tap(app, 130, 656);
  app.startDungeon('first-seed'); await capture('tutorial');
  for (let stage = 0; stage < 3; stage++) {
    if (stage > 0) await capture(stage === 1 ? 'multi-enemy' : 'boss');
    let frames = 0;
    while (app.screen === 'battle' && frames++ < 30000) {
      if (app.battle?.phase === 'aiming') playTurn(app.battle);
      app.update(1 / 60);
      if (frames % 12 === 0) app.render(renderer);
    }
    if (app.battle?.phase !== 'victory') throw new Error('预览回放未能通关');
    if (stage < 2) tap(app, 640, 480);
  }
  await capture('victory');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
