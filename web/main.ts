import { parseContent } from '../assets/scripts/config/Content';
import { GameApp } from '../assets/scripts/core/GameApp';
import { SaveRepository } from '../assets/scripts/save/SaveRepository';
import { MapConfig } from '../assets/scripts/types/GameTypes';
import { CanvasRenderer } from './CanvasRenderer';
import { CharacterFactory, CharacterResourceManager, loadCharacterConfig } from '../assets/scripts/character';
import { CanvasCharacterResourceLoader } from './character-studio/CanvasCharacterRenderer';
import { GameCharacterPresenter } from './character-studio/GameCharacterPresenter';

async function getJson(path: string): Promise<unknown> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}
async function start(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('当前环境不支持 Canvas 2D');
  const raw = await getJson('./game-data.json') as { dungeons: { mapResource: string }[] };
  const entries = await Promise.all([...new Set(raw.dungeons.map(dungeon => dungeon.mapResource))].map(async resource => [resource, await getJson(`./${resource}.json`)] as const));
  const maps = Object.fromEntries(entries) as Record<string, MapConfig>;
  // 属性访问也可能被隐私模式阻止，延迟到存储接口内部，让存档降级提示能够生效。
  const storage = { getItem: (key: string) => localStorage.getItem(key), setItem: (key: string, value: string) => localStorage.setItem(key, value) };
  const app = new GameApp(parseContent(raw, maps), new SaveRepository(storage));
  const renderer = new CanvasRenderer(context);
  try{
    const config=await loadCharacterConfig(path=>getJson(`/${path}`),app.content);
    renderer.characterPresenter=new GameCharacterPresenter(context,new CharacterFactory({config,legacyContent:app.content},new CharacterResourceManager(config.assets,new CanvasCharacterResourceLoader())));
  }catch(error){console.warn('人物系统加载失败，使用原有绘制回退',error);}
  const point = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * 1280 / rect.width, y: (event.clientY - rect.top) * 720 / rect.height };
  };
  canvas.addEventListener('pointerdown', event => { canvas.setPointerCapture(event.pointerId); app.pointerDown(point(event)); });
  canvas.addEventListener('pointermove', event => app.pointerMove(point(event)));
  canvas.addEventListener('pointerup', event => app.pointerUp(point(event)));
  canvas.addEventListener('pointercancel', () => app.cancelPointer());
  window.addEventListener('keydown', event => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    app.keyDown(event.code);
  });
  window.addEventListener('keyup', event => app.keyUp(event.code));
  const pause = () => { app.cancelPointer(); if (app.screen === 'battle') app.paused = true; };
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('pagehide',()=>{renderer.characterPresenter?.dispose();app.dispose();},{once:true});
  const loading = document.querySelector<HTMLElement>('#loading')!;
  loading.hidden = true;
  let previous = performance.now();
  const frame = (now: number) => {
    app.update((now - previous) / 1000); previous = now;
    app.render(renderer); requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
start().catch(error => { document.querySelector<HTMLElement>('#loading')!.textContent = `加载失败：${String(error)}`; console.error(error); });
