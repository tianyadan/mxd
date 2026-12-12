import { _decorator, Camera, Canvas, Component, director, EventKeyboard, EventMouse, EventTouch, game, Game, input, Input, JsonAsset, Label, Layers, Node, Prefab, ResolutionPolicy, resources, sys, UITransform, Vec3, view } from 'cc';
import { parseContent } from '../config/Content';
import { SaveRepository } from '../save/SaveRepository';
import { MapConfig, Point, Screen } from '../types/GameTypes';
import { CocosRenderer } from '../ui/CocosRenderer';
import { GameApp } from './GameApp';
import { CharacterFactory, CharacterResourceManager, loadCharacterConfig } from '../character';
import { CocosCharacterResourceLoader } from '../character/render/CocosCharacterRenderer';
const { ccclass, property } = _decorator;
const sceneFor = (screen: Screen): string => screen === 'menu' || screen === 'wardrobe' ? 'MainMenu' : screen === 'dungeons' ? 'DungeonSelect' : 'Battle';
const keyNames: Record<number, string> = { 13: 'Enter', 27: 'Escape', 32: 'Space', 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown', 65: 'KeyA', 68: 'KeyD', 69: 'KeyE', 81: 'KeyQ', 83: 'KeyS', 84: 'KeyT', 87: 'KeyW', 49: 'Digit1', 50: 'Digit2', 51: 'Digit3', 52: 'Digit4' };
function loadJson(path: string): Promise<JsonAsset> {
  return new Promise((resolve, reject) => resources.load(path, JsonAsset, (error, asset) => error ? reject(error) : resolve(asset)));
}

/** 场景只持有适配器，切场景不重置业务会话；不依赖 document/window，微信使用 sys.localStorage。 */
@ccclass('MossGame')
export class MossGame extends Component {
  @property(Prefab) playerPrefab: Prefab | null = null;
  @property(Prefab) monsterPrefab: Prefab | null = null;
  private static session: GameApp | null = null;
  private static characterFactory:CharacterFactory|undefined;
  private renderer: CocosRenderer | null = null;
  private canvasTransform: UITransform | null = null;
  private app: GameApp | null = null;
  private destroyed = false;

  async onLoad(): Promise<void> {
    view.setDesignResolutionSize(1280, 720, ResolutionPolicy.SHOW_ALL);
    const canvasNode = new Node('Canvas');
    canvasNode.layer = Layers.Enum.UI_2D;
    this.node.addChild(canvasNode);
    this.canvasTransform = canvasNode.addComponent(UITransform);
    this.canvasTransform.setContentSize(1280, 720);
    const canvas = canvasNode.addComponent(Canvas);
    const cameraNode = new Node('UICamera');
    canvasNode.addChild(cameraNode);
    cameraNode.setPosition(0, 0, 1000);
    const camera = cameraNode.addComponent(Camera);
    camera.projection = Camera.ProjectionType.ORTHO; camera.orthoHeight = 360;
    camera.near = 1; camera.far = 2000; camera.visibility = Layers.Enum.UI_2D;
    camera.clearFlags = Camera.ClearFlag.SOLID_COLOR;
    canvas.cameraComponent = camera;
    const root = new Node('GamePresentation'); root.layer = Layers.Enum.UI_2D;
    canvasNode.addChild(root); root.addComponent(UITransform).setContentSize(1280, 720);
    try {
      if (!MossGame.session) {
        const raw = await loadJson('game-data');
        const loadedMaps = await new Promise<JsonAsset[]>((resolve, reject) => resources.loadDir('maps', JsonAsset, (error, assets) => error ? reject(error) : resolve(assets)));
        const maps: Record<string, MapConfig> = {};
        for (const asset of loadedMaps) maps[`maps/${asset.name}`] = asset.json as MapConfig;
        MossGame.session = new GameApp(parseContent(raw.json, maps), new SaveRepository(sys.localStorage));
      }
      if (this.destroyed) return;
      if (!this.playerPrefab || !this.monsterPrefab) throw new Error('场景缺少 Player / Monster Prefab 引用');
      this.app = MossGame.session;
      if(!MossGame.characterFactory){
        try{
          const config=await loadCharacterConfig(async path=>(await loadJson(path.replace(/\.json$/,''))).json,this.app.content);
          MossGame.characterFactory=new CharacterFactory({config,legacyContent:this.app.content},new CharacterResourceManager(config.assets,new CocosCharacterResourceLoader()));
        }catch(error){console.warn('人物系统加载失败，使用旧表现回退',error);}
      }
      if(this.destroyed)return;
      this.renderer = new CocosRenderer(root, this.playerPrefab, this.monsterPrefab,MossGame.characterFactory);
      this.app.onSceneChange(screen => {
        const target = sceneFor(screen);
        if (director.getScene()?.name !== target) director.loadScene(target);
      });
      if (director.getScene()?.name !== sceneFor(this.app.screen)) {
        director.loadScene(sceneFor(this.app.screen)); return;
      }
      input.on(Input.EventType.TOUCH_START, this.touchStart, this);
      input.on(Input.EventType.TOUCH_MOVE, this.touchMove, this);
      input.on(Input.EventType.TOUCH_END, this.touchEnd, this);
      input.on(Input.EventType.TOUCH_CANCEL, this.cancel, this);
      input.on(Input.EventType.MOUSE_DOWN, this.mouseDown, this);
      input.on(Input.EventType.MOUSE_MOVE, this.mouseMove, this);
      input.on(Input.EventType.MOUSE_UP, this.mouseUp, this);
      input.on(Input.EventType.KEY_DOWN, this.keyDown, this);
      input.on(Input.EventType.KEY_UP, this.keyUp, this);
      game.on(Game.EVENT_HIDE, this.hide, this);
    } catch (error) {
      const label = root.addComponent(Label);
      label.string = `加载失败，请检查资源配置\n${String(error)}`; label.fontSize = 24;
      console.error(error);
    }
  }
  update(dt: number): void { if (this.app && this.renderer) { this.app.update(dt); this.app.render(this.renderer); } }
  private point(event: EventTouch | EventMouse): Point {
    const location = event.getUILocation();
    const local = this.canvasTransform!.convertToNodeSpaceAR(new Vec3(location.x, location.y));
    return { x: local.x + 640, y: 360 - local.y };
  }
  private touchStart(event: EventTouch): void { this.app?.pointerDown(this.point(event)); }
  private touchMove(event: EventTouch): void { this.app?.pointerMove(this.point(event)); }
  private touchEnd(event: EventTouch): void { this.app?.pointerUp(this.point(event)); }
  private mouseDown(event: EventMouse): void { if (event.getButton() === 0) this.app?.pointerDown(this.point(event)); }
  private mouseMove(event: EventMouse): void { this.app?.pointerMove(this.point(event)); }
  private mouseUp(event: EventMouse): void { if (event.getButton() === 0) this.app?.pointerUp(this.point(event)); }
  private keyDown(event: EventKeyboard): void { this.app?.keyDown(keyNames[event.keyCode] ?? ''); }
  private keyUp(event: EventKeyboard): void { this.app?.keyUp(keyNames[event.keyCode] ?? ''); }
  private cancel(): void { this.app?.cancelPointer(); }
  private hide(): void { this.cancel(); if (this.app?.screen === 'battle') this.app.paused = true; }
  onDestroy(): void {
    this.renderer?.dispose();
    this.destroyed = true; this.cancel();
    input.off(Input.EventType.TOUCH_START, this.touchStart, this);
    input.off(Input.EventType.TOUCH_MOVE, this.touchMove, this);
    input.off(Input.EventType.TOUCH_END, this.touchEnd, this);
    input.off(Input.EventType.TOUCH_CANCEL, this.cancel, this);
    input.off(Input.EventType.MOUSE_DOWN, this.mouseDown, this);
    input.off(Input.EventType.MOUSE_MOVE, this.mouseMove, this);
    input.off(Input.EventType.MOUSE_UP, this.mouseUp, this);
    input.off(Input.EventType.KEY_DOWN, this.keyDown, this);
    input.off(Input.EventType.KEY_UP, this.keyUp, this);
    game.off(Game.EVENT_HIDE, this.hide, this);
  }
}
