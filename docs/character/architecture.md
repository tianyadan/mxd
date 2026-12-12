# 人物系统架构

## 原项目扫描与实施范围

原项目为共享 TypeScript 业务、Canvas Web 渲染和 Cocos 3.8.8 表现适配。`GameApp` 协调页面、输入与流程；`BattleEngine` 独立推进战斗；`PlayerFactory` 创建玩家；`Equipment` 解析 hair/hat/clothes/weapon 四槽位；`ChibiArt` 使用程序图形绘制完整人物；`SaveRepository` 存储 `mosslight.progress.v1`。

扫描未发现 Starling XML、角色 atlas、正式人物 PNG、PSD 或骨骼资源。`docs/previews` 的 PNG 是旧界面验证图，不是游戏贴图。此次保留既有美术、四槽位 API、装备数值、六个副本与所有战斗行为。没有修改 `BattleEngine.ts` 或 `game-data.json`。

实施顺序：扫描和基线 → 人物共享核心 → 双端适配与旧页面桥接 → Studio → 回归、资源检查、原生渲染验证与文档。浏览器自动化受到当前权限限制，浏览器页面交互与控制台验收仍待人工执行；Cocos 编辑器运行也未验证。

## 模块

```text
assets/scripts/character/
  types/CharacterTypes.ts                 数据和平台端口
  config/CharacterConfigRegistry.ts        异步配置加载、校验、旧目录映射
  core/Character.ts                       Character + CharacterFactory
  skeleton/Matrix.ts                     仿射矩阵与 Cocos 分解
  skeleton/Skeleton.ts                   层级校验、世界变换、可见性继承
  wardrobe/OutfitResolver.ts              实际穿戴、遮挡、变体、套装
  expression/ExpressionController.ts      临时表情栈与自动眨眼
  animation/AnimationController.ts        关键帧、状态、过渡、事件
  animation/AnimationMixer.ts             动态服装局部轨道叠加
  resource/CharacterResourceManager.ts    请求合并、共享缓存、引用计数
  render/CharacterRenderPipeline.ts       平台无关的最终 RenderData
  render/CocosCharacterRenderer.ts        Node/Sprite 与原图形回退
  integration/CharacterActorBridge.ts     旧 Actor 与新人物生命周期桥接
  integration/CharacterPersistence.ts     外观序列化、旧存档补齐
  index.ts                               共享公共 API
web/character-studio/
  CanvasCharacterRenderer.ts              Canvas 贴图/图集与原图形回退
  GameCharacterPresenter.ts               游戏 Web 表现接入
  StudioController.ts / StudioView.ts     调试业务 / 页面结构
  StudioCanvas.ts / studio.css            调试覆盖层 / 样式
  main.ts / index.html                    独立入口
```

没有机械创建空类。共享入口 `character/index.ts` 不导入 DOM 或 `cc`；Cocos 渲染器单独按文件引入。游戏资源位于 `assets/resources/character`，美术原稿位于构建范围之外的 `art-source/character`。

```mermaid
flowchart LR
  Config[JSON 配置与旧装扮目录] --> Character[Character 实例]
  API[业务调用与外观存档] --> Character
  Character --> Wardrobe[槽位/兼容规则/套装]
  Character --> Animation[统一 update 动画与表情]
  Wardrobe --> Pipeline[骨骼计算与 RenderData]
  Animation --> Pipeline
  Character --> Resources[按需资源租约]
  Pipeline --> Canvas[CanvasCharacterRenderer]
  Pipeline --> Cocos[CocosCharacterRenderer]
  Resources --> Canvas
  Resources --> Cocos
```

## 生命周期与边界

创建只加载当前人物可见图层和已注册表情的小型资源集合，不加载所有时装。多个角色共享管理器，资源只有最后一个引用释放时才卸载。配置、外观、骨骼实例、动画时间和表情栈各自独立。

换装先更新目标外观，再解析槽位并加载整批资源。只有最新请求可以提交；新资源失败、人物销毁或异步结果过期时释放相应租约，旧外观继续可用。新图层提交后再释放旧租约。

外观只保存配置 ID 与参数。渲染数据的矩阵、临时表情、节点、图片和缓存不入档。配置里保留失效/不兼容装扮的可诊断状态，遮挡不会删除实际穿戴记录。

当前完整程序人物作为 `legacy:composite` 注册：不拆图、不裁剪、不虚构资源路径。它可展示既有发型、帽子、衣服，支持呼吸、眨眼、头摆和基础表情。独立眼睛、左右手脚、动态衣摆等能力通过图层/骨骼模型和测试验证；正式素材缺失时不声称已经有这些美术。

## 可扩展点

新增同模板普通装扮只需资源与 JSON；新的动作可添加骨骼轨道；`CharacterContext.createAnimationDriver` 可替换动画驱动。以后接入 Spine 仍需导入合法骨骼/图集、实现资源与渲染后端适配，不是简单切一个布尔开关。当前未引入 Spine、Live2D、服务端、商城或 3D 系统。
