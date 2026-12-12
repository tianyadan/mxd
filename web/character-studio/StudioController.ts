import {
  Character,
  CharacterFactory,
  CharacterResourceManager,
  CharacterAppearance,
  loadCharacterConfig,
} from '../../assets/scripts/character';
import { parseContent } from '../../assets/scripts/config/Content';
import { GameContent } from '../../assets/scripts/types/GameTypes';
import { CanvasCharacterRenderer, CanvasCharacterResourceLoader } from './CanvasCharacterRenderer';
import { drawStudioBackground, drawStudioDebug } from './StudioCanvas';
import { mountStudio, options } from './StudioView';
const getJson = async (path: string): Promise<unknown> => {
  const response = await fetch(`/${path}`);
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${path}`);
  return response.json();
};
export class StudioController {
  private character!: Character;
  private factory!: CharacterFactory;
  private renderer!: CanvasCharacterRenderer;
  private samples: {
    canvas: HTMLCanvasElement;
    renderer: CanvasCharacterRenderer;
    height: number;
  }[] = [];
  private frameId = 0;
  private dead = false;
  private previous = 0;
  private lastMetrics = 0;
  private readonly abort = new AbortController();
  private readonly downloadUrls = new Set<string>();
  constructor(private readonly root: HTMLElement) {}
  private element<T extends HTMLElement = HTMLElement>(id: string): T {
    return this.root.querySelector<T>(`#${id}`)!;
  }
  private select(id: string): HTMLSelectElement {
    return this.element<HTMLSelectElement>(id);
  }
  private input(id: string): HTMLInputElement {
    return this.element<HTMLInputElement>(id);
  }
  private listen(id: string, event: string, action: () => void | Promise<void>): void {
    this.element(id).addEventListener(
      event,
      () => {
        try {
          Promise.resolve(action()).catch((error) => this.status(String(error), true));
        } catch (error) {
          this.status(String(error), true);
        }
      },
      { signal: this.abort.signal },
    );
  }
  private status(text: string, error = false): void {
    this.element('status').textContent = text;
    this.element('status').classList.toggle('error', error);
  }
  async start(): Promise<void> {
    mountStudio(this.root);
    window.addEventListener(
      'error',
      (event) => {
        this.element('errors').textContent = `运行错误：${event.message}`;
      },
      { signal: this.abort.signal },
    );
    window.addEventListener(
      'unhandledrejection',
      (event) => {
        this.element('errors').textContent = `未处理异常：${String(event.reason)}`;
      },
      { signal: this.abort.signal },
    );
    const raw = (await getJson('game-data.json')) as GameContent;
    const entries = await Promise.all(
      [...new Set(raw.dungeons.map((dungeon) => dungeon.mapResource))].map(
        async (path) => [path, await getJson(`${path}.json`)] as const,
      ),
    );
    const content = parseContent(raw, Object.fromEntries(entries) as GameContent['maps']);
    await this.initialize(content);
  }
  async initialize(content: GameContent): Promise<void> {
    const config = await loadCharacterConfig(getJson, content);
    this.factory = new CharacterFactory(
      { config, legacyContent: content },
      new CharacterResourceManager(config.assets, new CanvasCharacterResourceLoader()),
    );
    this.character = await this.factory.create();
    const canvas = this.element<HTMLCanvasElement>('character-canvas');
    this.renderer = new CanvasCharacterRenderer(canvas.getContext('2d')!, this.character);
    await this.renderer.initialize();
    for (const height of [96, 160, 320]) {
      const canvas = this.element<HTMLCanvasElement>(`sample-${height}`);
      const renderer = new CanvasCharacterRenderer(canvas.getContext('2d')!, this.character);
      await renderer.initialize();
      renderer.view = { x: height / 2, y: height, height };
      this.samples.push({ canvas, renderer, height });
    }
    options(this.select('body'), config.bodies);
    for (const [id, category] of [
      ['hair', 'hair'],
      ['clothes', 'clothes'],
      ['hat', 'hat'],
      ['eyes', 'eyes'],
    ]) {
      const items = config.outfits.filter((item) => item.category === category);
      options(this.select(id!), items, items.length ? '不穿戴此类' : '未配置独立素材');
      this.select(id!).disabled = !items.length;
      this.listen(id!, 'change', async () => {
        const selected = this.select(id!).value;
        // 直接原子替换，不能先卸下旧部件、再等待新部件加载。
        if (selected) await this.character.equip(selected);
        else await this.character.unequipCategory(category!);
        this.refresh();
      });
    }
    options(this.select('sets'), config.sets, '选择套装');
    options(
      this.select('expression'),
      config.expressions.map((item) => ({ id: item.id, name: item.id })),
    );
    options(
      this.select('animation'),
      ['IDLE', 'WALK', 'JUMP', 'FALL', 'HURT', 'VICTORY', 'DEFEAT', 'DISPLAY', 'EMOTE'].map(
        (state) => ({
          id: state,
          name: config.animations.some((clip) => clip.state === state)
            ? state
            : `${state} · 未配置`,
          disabled: !config.animations.some((clip) => clip.state === state),
        }),
      ),
    );
    const accessories = config.outfits.filter(
      (item) => !['hair', 'hat', 'clothes', 'eyes'].includes(item.category),
    );
    if (!accessories.length)
      this.element('accessories').textContent = '眼镜、耳饰、背饰、光环及动态服装暂无独立资源。';
    for (const item of accessories) {
      const label = document.createElement('label');
      label.className = 'item';
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.addEventListener(
        'change',
        () => {
          void (check.checked ? this.character.equip(item.id) : this.character.unequip(item.id))
            .then(() => this.refresh())
            .catch((error) => this.status(String(error), true));
        },
        { signal: this.abort.signal },
      );
      label.append(check, document.createTextNode(item.name));
      this.element('accessories').append(label);
    }
    this.listen('body', 'change', async () => {
      await this.character.setBody(this.select('body').value);
      this.refresh();
    });
    this.listen('mirror', 'change', () =>
      this.character.setFacing(this.input('mirror').checked ? 'left' : 'right'),
    );
    this.listen('pause', 'change', () => {
      this.character.animation.paused = this.input('pause').checked;
    });
    this.listen('speed', 'input', () => {
      this.character.animation.speed = Math.max(0, Math.min(4, Number(this.input('speed').value)));
    });
    this.listen('equip-set', 'click', async () => {
      if (this.select('sets').value) {
        await this.character.equipSet(this.select('sets').value);
        this.refresh();
      }
    });
    this.listen('unequip-set', 'click', async () => {
      await this.character.unequipSet();
      this.refresh();
    });
    this.listen('set-display', 'click', () => {
      if (!this.character.playSetDisplay()) this.status('未配置套装展示动作');
    });
    this.listen('play-expression', 'click', () => {
      const accepted = this.character.expression.play(this.select('expression').value, {
        duration: Number(this.input('expression-duration').value),
        priority: Number(this.input('expression-priority').value),
        restorePrevious: true,
      });
      this.status(accepted ? '临时表情已播放，结束后恢复。' : '当前高优先级表情阻止了此次播放。');
    });
    this.listen('play-animation', 'click', () => {
      this.character.animation.play(this.select('animation').value, { restart: true });
    });
    this.listen('selected-layer', 'change', () => this.refreshInspector());
    for (const id of ['offset-x', 'offset-y', 'rotation', 'scale-x', 'scale-y', 'opacity'])
      this.listen(id, 'input', async () => {
        const layer = this.select('selected-layer').value;
        if (!layer) return;
        const value = {
          ...this.character.getAppearance().overrides[layer],
          x: Number(this.input('offset-x').value),
          y: Number(this.input('offset-y').value),
          rotation: Number(this.input('rotation').value),
          scaleX: Number(this.input('scale-x').value),
          scaleY: Number(this.input('scale-y').value),
          opacity: Number(this.input('opacity').value),
        };
        await this.character.setOverride(layer, value);
        this.syncJson();
      });
    this.listen('reset-layer', 'click', async () => {
      const appearance = this.character.getAppearance();
      delete appearance.overrides[this.select('selected-layer').value];
      await this.character.setAppearance(appearance);
      this.refresh();
    });
    this.listen('reset-all', 'click', async () => {
      await this.character.setAppearance({
        version: 1,
        bodyId: config.bodies[0]!.id,
        equipped: [...config.bodies[0]!.defaultAppearance],
        overrides: {},
      });
      this.refresh();
    });
    this.listen('copy-json', 'click', async () => {
      this.syncJson();
      const text = this.element<HTMLTextAreaElement>('appearance-json');
      try {
        await navigator.clipboard.writeText(text.value);
        this.status('人物配置已复制。');
      } catch {
        text.focus();
        text.select();
        this.status('剪贴板不可用，已选中配置，请按 Ctrl/Cmd+C 复制。');
      }
    });
    this.listen('import-json', 'click', async () => {
      await this.character.setAppearance(
        JSON.parse(
          this.element<HTMLTextAreaElement>('appearance-json').value,
        ) as CharacterAppearance,
      );
      this.refresh();
      this.status('外观 JSON 已导入。');
    });
    this.listen('export-png', 'click', () => this.exportPng());
    this.refresh();
    this.status('人物系统就绪 · 使用既有完整角色兼容展示，未加载任何虚构贴图。');
    this.previous = performance.now();
    this.frameId = requestAnimationFrame((time) => this.frame(time));
    window.addEventListener('pagehide', () => this.dispose(), {
      once: true,
      signal: this.abort.signal,
    });
  }
  private syncJson(): void {
    this.element<HTMLTextAreaElement>('appearance-json').value = JSON.stringify(
      this.character.getAppearance(),
      null,
      2,
    );
  }
  private refresh(): void {
    const data = this.character.getRenderData(),
      appearance = this.character.getAppearance(),
      resolved = this.character.getOutfitResolution();
    this.select('body').value = appearance.bodyId;
    for (const category of ['hair', 'clothes', 'hat', 'eyes'])
      this.select(category).value =
        this.factory.context.config.outfits.find(
          (item) => item.category === category && resolved.visibleItems.includes(item.id),
        )?.id ?? '';
    this.select('sets').value = appearance.activeSetId ?? '';
    this.element('set-status').textContent = appearance.activeSetId
      ? `套装完整性：${this.character.wardrobe.setStatus(appearance, appearance.activeSetId).complete ? '完整' : '已替换部分散件，专属效果停止'}`
      : '未启用套装。';
    const oldSelected = this.select('selected-layer').value;
    options(
      this.select('selected-layer'),
      data.layers.map((layer) => ({ id: layer.id, name: `${layer.zIndex} · ${layer.id}` })),
    );
    if (data.layers.some((layer) => layer.id === oldSelected))
      this.select('selected-layer').value = oldSelected;
    this.element('layers').replaceChildren();
    for (const layer of data.layers) {
      const label = document.createElement('label');
      label.className = 'item';
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = layer.visible;
      check.addEventListener(
        'change',
        () => {
          void this.character
            .setOverride(layer.id, {
              ...this.character.getAppearance().overrides[layer.id],
              hidden: !check.checked,
            })
            .then(() => this.refresh());
        },
        { signal: this.abort.signal },
      );
      const text = document.createElement('span');
      text.textContent = `${layer.zIndex} · ${layer.id} → ${layer.bone} / ${layer.resource}${layer.reason ? ` · ${layer.reason}` : ''}`;
      label.append(check, text);
      this.element('layers').append(label);
    }
    const byId = new Map(data.bones.map((bone) => [bone.id, bone]));
    const depth = (id: string): number => {
      const parent = byId.get(id)?.parentId;
      return parent ? depth(parent) + 1 : 0;
    };
    this.element('bone-tree').textContent =
      data.bones
        .map(
          (bone) =>
            `${'  '.repeat(depth(bone.id))}${bone.id}${bone.parentId ? ` ← ${bone.parentId}` : ''}`,
        )
        .join('\n') +
      '\n\n挂点：\n' +
      data.attachments.map((item) => `${item.id} → ${item.bone}`).join('\n');
    this.element('equipped').textContent = JSON.stringify(
      {
        实际穿戴: appearance.equipped,
        可见装扮: resolved.visibleItems,
        遮挡说明: resolved.hiddenItems,
      },
      null,
      2,
    );
    this.refreshInspector();
    this.syncJson();
  }
  private refreshInspector(): void {
    const value =
      this.character.getAppearance().overrides[this.select('selected-layer').value] ?? {};
    for (const [id, key, fallback] of [
      ['offset-x', 'x', 0],
      ['offset-y', 'y', 0],
      ['rotation', 'rotation', 0],
      ['scale-x', 'scaleX', 1],
      ['scale-y', 'scaleY', 1],
      ['opacity', 'opacity', 1],
    ] as const)
      this.input(id).value = String(value[key] ?? fallback);
  }
  private frame(time: number): void {
    if (this.dead) return;
    this.character.update(Math.min(0.1, Math.max(0, (time - this.previous) / 1000)));
    this.previous = time;
    const canvas = this.element<HTMLCanvasElement>('character-canvas'),
      context = canvas.getContext('2d')!;
    drawStudioBackground(context, canvas.width, canvas.height, this.select('background').value);
    const data = this.character.getRenderData(),
      height = Number(this.select('size').value) * Number(this.input('zoom').value);
    this.renderer.view = { x: 500, y: Math.min(960, 540 + height * 0.45), height };
    this.renderer.render(data);
    drawStudioDebug(context, data, this.renderer.view, {
      bones: this.input('bones').checked,
      attachments: this.input('attachments').checked,
      bounds: this.input('bounds').checked,
    });
    for (const sample of this.samples) {
      const context = sample.canvas.getContext('2d')!;
      drawStudioBackground(context, sample.canvas.width, sample.canvas.height, 'dark');
      sample.renderer.render(data);
    }
    if (time - this.lastMetrics > 500) {
      this.lastMetrics = time;
      this.element('metrics').textContent =
        `${data.body.designWidth} × ${data.body.designHeight} · 锚点 (${data.body.groundX}, ${data.body.groundY}) · ${data.layers.length} 图层 · ${data.bones.length} 骨骼 · 缓存 ${this.factory.resources.stats.entries} / 引用 ${this.factory.resources.stats.references} · ${data.animation}`;
    }
    this.frameId = requestAnimationFrame((next) => this.frame(next));
  }
  private async exportPng(): Promise<void> {
    const data = this.character.getRenderData(),
      canvas = document.createElement('canvas');
    canvas.width = data.body.designWidth;
    canvas.height = data.body.designHeight;
    const renderer = new CanvasCharacterRenderer(canvas.getContext('2d')!, this.character);
    await renderer.initialize();
    renderer.view = { x: data.body.groundX, y: data.body.groundY, height: data.body.designHeight };
    renderer.render(data);
    renderer.dispose();
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (value) => (value ? resolve(value) : reject(new Error('PNG 导出失败'))),
        'image/png',
      ),
    );
    const url = URL.createObjectURL(blob),
      link = document.createElement('a');
    link.href = url;
    link.download = `${data.body.id}.png`;
    link.click();
    // 下载导航可能异步读取 URL；不要在当前微任务立即撤销。此延迟只负责一次下载清理，不驱动人物动画。
    this.downloadUrls.add(url);
    setTimeout(() => {
      URL.revokeObjectURL(url);
      this.downloadUrls.delete(url);
    }, 1000);
    this.status('已导出透明 PNG（不含背景和调试骨骼）。');
  }
  dispose(): void {
    if (this.dead) return;
    this.dead = true;
    cancelAnimationFrame(this.frameId);
    this.abort.abort();
    for (const url of this.downloadUrls) URL.revokeObjectURL(url);
    this.downloadUrls.clear();
    this.character?.dispose();
    this.renderer?.dispose();
    this.samples.forEach((sample) => sample.renderer.dispose());
  }
}
