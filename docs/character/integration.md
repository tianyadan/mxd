# Web / Cocos 接入与验证

## 统一调用

```ts
const config = await loadCharacterConfig(readJson, existingGameContent);
const resources = new CharacterResourceManager(config.assets, platformLoader);
const factory = new CharacterFactory({ config, legacyContent: existingGameContent }, resources);
const character = await factory.create({ bodyId: 'male_default' });
await character.equip('moon-twin');
await character.equipSet('moon-traveler');
await character.unequip('HAT');
character.setFacing('left');
character.expression.play('hurt', { duration: 800, priority: 10, restorePrevious: true });
character.animation.play('IDLE');
character.update(deltaTime);
const saved = character.getAppearance();
renderer.render(character.getRenderData());
character.dispose();
```

readJson 的路径从资源根开始，例如 `character/config/manifest.json`。Web 读取 JSON；Cocos 通过 resources.load JsonAsset，去掉 .json 后缀。配置先合并现有 game-data 装扮目录再校验，不能先校验仍未合并的旧 ID。

## Web

CanvasCharacterResourceLoader 只在图层被需要时创建 Image，CharacterResourceManager 合并请求并保留租约。CanvasCharacterRenderer 直接使用 RenderData 的矩阵、透明度、层序和锚点，支持普通图片与矩形图集帧；兼容资源调用现有 ChibiArt。

原游戏 CanvasRenderer 通过 GameCharacterPresenter/CharacterActorBridge 接入。尚未加载好人物时仍调用原 drawCreature；成功后使用新 Character 实例。桥接层把大厅、衣橱与战斗的原 Actor 外观转换成同一新模型，武器仍由原系统管理，不引入新的装备数值逻辑。旧 GameApp 页面没有推倒重写。

GameApp 保存旧 loadout 的同时可保存新增 characterAppearance；新字段不影响旧的花粉、通关、设置、武器数据。基础素体缺失时回默认，旧存档没有新字段仍可运行。Studio 不自动写游戏存档，防止调试导入误覆盖玩家进度。

## Cocos

CocosCharacterResourceLoader 通过 resources.load 加载 SpriteFrame，以 addRef/decRef 管理底层资源；图集帧创建独立矩形 SpriteFrame。CocosCharacterRenderer 按稳定 layer.id 复用外层变换节点、内层旋转节点、Sprite 或 Graphics 附件。隐藏层解除 SpriteFrame 引用，闲置节点池超过 64 时回收，避免千件服装常驻。

ActorView 收到新 Character 时走新渲染器，否则保留旧 Graphics 路径。MossGame 缓存共享 factory，切场景释放视图桥接实例，不重新实现穿戴、表情或动画规则。

已完成官方 3.8.8 类型编译和矩阵分解单测；**未进行 Cocos 编辑器资源导入、SpriteFrame 显示、设备性能或微信构建验证**。目前没有正式 PNG 可用于 Cocos 实际美术验收，后续必须补齐这些检查。

## Character Studio

```bash
cd /Users/tianhaowen/Desktop/code/mosslight-tactics
npm run dev
```

访问 http://127.0.0.1:4173/character-preview ，或静态构建路径 `/character-studio/index.html`。服务端仅做静态路由映射，没有新增游戏后端。HTML 只提供入口，结构、样式、控制与绘制分别在 StudioView、studio.css、StudioController、CanvasCharacterRenderer/StudioCanvas。

支持缩放、镜像、暂停、背景、骨骼、挂点、边界、96/160/320/原尺寸、实际与可见装扮诊断、逐层隐藏、层序查看、局部变换、恢复、JSON 导入/复制和透明 PNG 导出。暂缺素材的眼睛、裤裙、鞋与配饰显示未配置。

## 验证命令与范围

```bash
npm run typecheck
npm test
npm run build
npm run check:assets
npm run preview:character
```

原项目测试继续执行，新人物测试覆盖生命周期、骨骼/镜像、散件/套装/遮挡、表情优先级、动画/局部混合、资源合并/失败回退/原子换装、千件目录按需加载、配置错误、存档和多实例隔离。Canvas 正式图片与图集帧另使用内存测试图验证像素、透明度和矩阵；这些测试图不登记到游戏资源目录。

`preview:character` 执行 Studio 使用的正式 Canvas 渲染器，生成 `previews/studio-render-validation.png`、透明角色 PNG 和大厅接入图，并检查销毁后资源引用归零。**这些是原生 Canvas 渲染验证图，不是浏览器页面截图。** 当前权限禁止 browser-use 和浏览器自动化，因此没有声称已经打开 Studio、检查浏览器控制台或点击页面上的导入/下载/剪贴板。

后续人工浏览器验收：打开 /character-preview → 检查 Network/Console → 换素体/套装/散件 → 连续快速切换 → 调整并导入 JSON → 导出透明 PNG → 检查三种尺寸和镜像 → 暂停与恢复 → 返回游戏确认进度和武器仍正常。
