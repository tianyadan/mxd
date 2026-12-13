# 苔光投手 · Mosslight Tactics 1.5

横屏回合制冒险，支持 1–4 人同队。用 Linux 或 macOS 电脑开服，玩家用手机或电脑浏览器进入。同一服务器内，每个账号的角色、背包、货币、战果与进度独立保存在 SQLite。

[开服、组队、备份与恢复](docs/camp.md) · [联机架构与内容扩展](docs/online.md) · [游戏设计](docs/game-design/README.md) · [美术图册](art-source/ui-review/README.md)

## 1.5 试玩路线

先去「第一颗种子」看芽灵锁定脚下的落区。留在原地会受伤，移出标记可以躲开，直接命中芽灵能让它停手一轮。第二关的鹿王在半血时收紧藤圈，可打断花根或提前走位。队友倒下后仍能支援。

想立即看夜景，可在「冒险大厅」选择「蘑菇岔路 → 自由练习 → 困难 → 第 2 关」。护送矿车时留意啃车的芽灵和菇王的挥锤范围，最后一站按钟舌方向分辨真假铃。

![夜桥护送战斗](docs/previews/ui-refresh/night.jpg)

## 从源码开服

安装 Node.js 24 LTS，在仓库根目录执行以下命令。拿到独立运行包时只需在解压后的 Mosslight 目录运行 `sh start.sh`。

```sh
npm ci
npm run dev
```

在本机打开 **http://127.0.0.1:4173/**。其他玩家打开终端显示的局域网地址。默认使用 HTTP 并监听所有 IPv4 网卡，仅建议在可信局域网使用。只在本机运行可用 `HOST=127.0.0.1 npm run dev`。通过 `PORT` 指定端口，通过 `MOSS_DB` 指定存档路径，默认是开服目录下的 `data/moss.sqlite`。请在升级前备份。

1. 每位玩家创建独立账号。进入「冒险大厅」，单人出发或创建房间，邀请其他玩家输入房间号或扫码加入。
2. 在「第一颗种子」点选土床，**按住蓝色圆键或空格，蓄到青色区域松开**。正式模式连续通过两关才结算。自由练习可直接选全部八个副本的任意一关，练习不发奖。
3. 蓄力前用 Z / X 追加一发或两发，C 开三叉，V 切换增伤档，退格清空。按 X、C 和五次 V 可打出九枚、增伤 50% 的组合，消耗 98 点体力。下一次行动回复 60 点，需考虑如何分配。
4. 简单通关解锁同副本普通，再通关解锁困难。三档分别记成绩。普通和困难默认手动瞄准，可在齿轮菜单切换。正式模式之外，练习还可试穿三款主手外观、试用满怒必杀。
5. 衣橱提供 17 个分件类别和三套搭配存档。先试穿并切换站姿、趴姿和头像，确认后再购买和保存。战斗和房间都显示实际搭配。竞技场与 VIP 仍为预留入口。

## 横屏界面与换装

[主城](docs/previews/ui-refresh/home.jpg) · [背包](docs/previews/ui-refresh/bag.jpg) · [衣橱](docs/previews/ui-refresh/wardrobe.jpg) · [战斗趴姿](docs/previews/ui-refresh/prone.jpg)

打开背包的「全部」页，每页展示 25 格。点装备进入详情，点材料查看来源，点服饰进入衣橱试穿。想搭配不同颜色的长发时，先选「后发」再选「发色」。发色同时作用于前后发，帽饰可隐藏。选择「战斗趴姿」和「蓄力」预览实际出手姿势，再点「保存并穿戴」。

![衣橱试穿](docs/previews/ui-refresh/wardrobe.jpg)

**旧版升级**　请先按[备份说明](docs/camp.md#存档和备份)保留旧库。1.5 使用内容包 `grove-2`。旧房间归档后需重开，已得物品与成绩保留，旧通关记录归简单档。

## 开发和维护

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 构建 H5 并启动服务。修改前端或美术后需重启构建 |
| `npm start` | 复用 dist 中的网页，运行 TypeScript 服务端 |
| `npm run backup` | 对相同 MOSS_DB 执行在线备份及完整性检查 |
| `npm run package:camp` | 类型检查、构建网页并生成独立开服目录 build/Mosslight-… |
| `npm test` | 战斗、养成、存档、联机接口及旧版回归 |
| `npm run check:assets` | 检查 Cocos 场景、Prefab、meta UUID 与引用 |
| `npm run preview:render` | 生成旧版 Canvas 回放截图 |

联机版以 `web/main.ts` 启动，采用 1280 × 720 的横屏 H5 界面和共享 TypeScript 规则。当前版本没有发布微信小程序。项目原有 Cocos Creator 3.8.8 工程、[单机六关](http://127.0.0.1:4173/legacy.html) 和 [人物工作台](http://127.0.0.1:4173/character-preview) 保留。浏览器旧档和联机账号独立，旧档不自动上传。

人物模块资料包括[整体架构](docs/character/architecture.md)、[美术制作规范](docs/character/asset-specification.md)、[骨骼](docs/character/skeleton.md)、[换装规则](docs/character/wardrobe.md)、[动画](docs/character/animation.md)和[双端接入](docs/character/integration.md)。

---

以下记录原有 Cocos 工程与单机版的操作、关卡和测试范围。联机版请优先参照上面的开服和开发文档。

## 旧版 · 在 Cocos Creator 中运行

1. 安装 **Cocos Creator 3.8.8**，从 Dashboard 导入本项目根目录。
2. 等待导入完成。编辑器会生成 `temp/tsconfig.cocos.json` 和资源库；不要手动提交这些目录。
3. 打开 `assets/scenes/MainMenu.scene`，运行预览。
4. 构建发布时包含 `MainMenu`、`DungeonSelect`、`Battle` 三个场景，并以 `MainMenu` 为启动场景。

三个场景都已绑定 `MossGame` 入口和 `Player.prefab` / `Monster.prefab`。画布、相机与 UI 由入口创建，角色通过实例化 Prefab 绘制。场景切换保留当前客户端会话，战斗结束界面属于通用战斗场景。

命令行构建入口（将编辑器路径替换为实际安装路径）：

```bash
export COCOS_CREATOR="/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/MacOS/CocosCreator"
npm run build:cocos:web

export WECHAT_APP_ID="你的微信小游戏 AppID"
npm run build:wechat
```

构建脚本在 `build/` 中生成平台配置并调用编辑器，不上传、不代替发布。微信平台需在构建面板确认横屏设置；使用微信开发者工具打开输出目录，实测触摸、切后台、存储、字体及全面屏安全区域后再提交审核。正式输出目录以编辑器构建日志为准。

参考官方文档：[命令行构建](https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/publish-in-command-line.html)、[发布到微信小游戏](https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/publish-wechatgame.html)。

**当前验证边界**：开发机器未检测到 Cocos Creator 编辑器，尚未执行编辑器资源导入、Cocos WebGL 构建、微信打包或真机验收。TypeScript 使用官方 `@cocos/creator-types@3.8.8` 检查；未以自行声明的引擎桩替代编译检查。原生 Canvas 截图验证不等价于编辑器预览或浏览器实测。

## 旧版 · 操作与规则

| 操作 | 触摸 / 鼠标 | 键盘 |
| --- | --- | --- |
| 开始 | 点击「开始森林之旅」 | Enter |
| 辅助瞄准 | 点击一个存活怪物 | T |
| 调整角度 | 拖动角度滑条，或点击战场空白位置 | ↑↓ / W S |
| 调整力度 | 拖动力度滑条 | ←→ / A D |
| 选择技能 | 点击底部技能卡 | 1–4 |
| 发射 / 施放 | 点击右下角按钮 | Space / Enter |
| 暂停 | 点击右上角暂停 | Esc |
| 每轮有限移动 | 点击战场左下角左右按钮 | Q / E |
| 换装与换武器 | 大厅「角色衣橱 · 武器库」，或副本页「换装 / 换武器」 | Esc 返回 |

- 每轮先由玩家行动，然后由存活怪物逐个行动。每个角色只执行一个动作。
- 基础弹无消耗、无冷却；伤害由所选武器决定。星火果保留范围伤害与 2 回合灼烧，伤害按武器基础伤害比例缩放，界面显示实际数值。
- 回春芽：恢复 38 生命。叶片盾：2 回合内减伤 55%。使用技能后冷却从下一次玩家回合递减，界面显示剩余冷却。
- 玩家初始 3 点能量，每次新玩家回合恢复 1 点，上限 3；不能在敌人行动时发射。
- 暮光守林者半血后狂怒，投射伤害增加。全部生命耗尽或超过副本回合上限即失败。
- 每关独立恢复生命和能量。暂停或切到后台时不推进战斗。离开战斗不会发放奖励，当前战斗不支持中途存档恢复。
- 每个玩家回合有 90 像素移动预算，障碍和角色占位会阻止移动。地图 `wind` 配置每轮随机风力上限，风力同时影响预览和真实弹道。

![多怪物战斗](docs/previews/multi-enemy.png)

## 旧版 · 角色衣橱与武器库

大厅、试衣间和战斗共用一套角色分层：3 种发型、4 种头饰（含不戴帽子）、3 套服装，组合为 36 种外观。试穿实时预览，点击「保存搭配」后才写入本地存档；直接返回会取消试穿。外观不改变战斗属性和命中范围，武器只在进入战斗时生成快照，不能中途切换属性。

![试衣间](docs/previews/wardrobe-mage.png)

| 武器 | 基础伤害 | 附加爆炸范围 | 外观与特效 |
| --- | --- | --- | --- |
| 橡果手炮 | 36 | 0 | 林叶弹体、流光轨迹、叶片扩散 |
| 日曜榴弹 | 30 | +80 | 大弹体、火光冲击、爆炸扩散 |
| 月晶发射器 | 45 | 0 | 晶体弹头、晶光轨迹、碎晶散射 |

原生 Canvas 使用渐变光照、描边、分层遮挡、接地阴影和不同远景营造卡通纵深。这是 2D 渲染，不是 3D 模型或骨骼动画。Cocos 保留类型兼容的表现适配器，但新版视觉仍未经过编辑器验收。

## 旧版 · 六个测试副本

| 副本 | 内容 | 通关条件 | 首通花粉 |
| --- | --- | --- | --- |
| 第一颗种子 | 单只芽灵，辅助瞄准教学 | 击败全部怪物 | 60 |
| 蘑菇岔路 | 三只怪物、石块障碍、范围攻击 | 击败全部怪物 | 100 |
| 暮光守林者 | BOSS、障碍、半血狂怒 | 击败 BOSS | 180 |
| 流沙工坊 | 沙漠风车、双怪物、风力挑战 | 击败全部怪物 | 120 |
| 雪夜观星台 | 雪山、BOSS 与护卫、风力 | 击败 BOSS | 180 |
| 云海浮港 | 浮空城、BOSS 与石壳菇、风力 | 击败全部怪物 | 220 |

浅林路线按前三关依次解锁；流沙工坊可直接进入，随后解锁雪夜与云海路线。副本列表每页显示三关。

星级根据结束时的生命比例评定：≥65% 为三星，≥30% 为二星，其余为一星。首通只发放一次花粉；重复挑战可以刷新最佳星级和最少回合。花粉目前是收藏奖励，尚无商城或成长消费。

## 旧版 · 项目架构

```text
assets/
├── scenes/             # MainMenu、DungeonSelect、Battle
├── scripts/
│   ├── core/           # 应用流程 FSM、事件总线、随机源、Cocos 入口
│   ├── battle/         # 纯 TypeScript 战斗状态机与固定步长推进
│   ├── dungeon/        # 解锁与下一关选择
│   ├── player/         # 玩家实体创建、装备解析与外观快照
│   ├── monster/        # 怪物实体创建
│   ├── ai/             # 弹道求解与 AI 瞄准
│   ├── skill/          # 能量 / 冷却可用性与状态合并
│   ├── terrain/        # 抛物线积分、扫掠碰撞、地图障碍
│   ├── reward/         # 首通幂等奖励与评分
│   ├── save/           # 存储接口、本地存档校验与降级
│   ├── config/         # 配置引用、数值与前置循环校验
│   ├── ui/             # Q 版角色分层、武器绘制、主题地图、Cocos 适配器
│   └── types/          # 配置 / 运行时数据与事件类型
├── prefabs/            # Player.prefab、Monster.prefab
├── resources/          # game-data.json、maps/*.json
├── textures/           # 预留正式贴图；当前使用原创代码图形
├── animations/         # 预留正式动画；当前使用代码浮动和粒子反馈
└── audio/              # 预留音频；当前版本无音效
web/                    # 无引擎 Web 预览入口与 Canvas 适配器
tests/                  # 战斗、应用交互、解锁、存档与配置测试
tools/                  # Web 构建、Cocos 构建、资产检查、截图回放
```

`BattleEngine` 不导入 Cocos 或浏览器 API；它拥有战斗状态，通过事件通知 UI，而不是等待动画回调来推进回合。物理固定为 1/120 秒，使用沿路径的扫掠检测取得最早接触点，避免高速投射物穿透。瞄准预览和实际战斗共用积分及碰撞函数。

`GameApp` 管理大厅 / 衣橱 → 副本 → 战斗 → 结算的流程、输入命中区和奖励时机。暂停弹层移除下层命中区，取消手势和失焦会释放按键。`Renderer` 负责表现；Cocos 的 `ActorView` 通过 Prefab 实例呈现角色，`CocosRenderer` 复用节点。Web 的 `CanvasRenderer` 采用同一套绘制指令。`ChibiArt` 绘制头发、头饰、服装与武器；`LandscapeArt` 用同一地图数据生成副本缩略图和战场。

角色碰撞使用头部和躯干的两个圆，爆炸也按这两个受击体计算。帽子、披风和枪管不扩大受击范围，避免换装改变游戏难度。

未来接入服务端时可在应用层增加战斗命令/结果服务，用服务端替换本地奖励授权与存储；当前本地随机种子只用于可重现测试，不提供反作弊保证。装备和成长可通过玩家实体工厂扩展基础属性。未提前引入网络框架、多人房间或分布式抽象。

## 旧版 · 配置新增副本

编辑 `assets/resources/game-data.json`：

- `dungeons`：ID、名称、描述、地图资源路径、前置 ID、BOSS / 教学标志、玩家位置、怪物类型与数量/初始位置、通关规则、回合上限、奖励。
- `monsters`：生命、伤害、碰撞半径、颜色、瞄准误差与 BOSS 标志。
- `skills`：类型、伤害/治疗量、消耗、冷却、爆炸半径和状态。
- `player`：生命、能量上限、可用技能 ID 列表；首个技能必须无消耗、无冷却。
- `weapons`：ID、名称、描述、基础伤害 `damage`、附加爆炸范围 `blastBonus`、弹体半径 `projectileRadius`、颜色、特效 `effect`（`leaf` / `fire` / `crystal`）。新增同类武器只需加配置，使用新特效类型则需要增加绘制逻辑。
- `outfits`：ID、名称、槽位 `slot`、造型模板 `style`、主体色、高光色、装饰色。模板支持短发/双马尾/卷发、贝雷帽/魔法帽/护目镜/不戴帽、游侠/法师/船长。新增配色只改配置，新增轮廓需要新增绘制模板。
- `defaultLoadout`：默认发型、帽子、衣服、武器的配置 ID。旧存档没有这些字段时自动使用默认；单个配置 ID 失效时仅回退对应槽位，不重置副本进度。

地图放在 `assets/resources/maps/<名称>.json`，配置 `sky/far/near/ground/accent` 六位 HEX 颜色、地面高度、矩形障碍和 `theme`（`forest` / `mushroom` / `castle` / `desert` / `snow` / `sky`）。副本可配置 `wind`（0–30 的每轮风力上限）。`mapResource` 例如 `maps/fern-grove`，不带扩展名。怪物位于玩家右侧，坐标使用左上角原点，单位为设计像素。当前位置校验确保角色位于地图内。

新关卡模板：

```json
{
  "id": "new-clearing",
  "name": "新林地",
  "description": "一个全新的林间挑战。",
  "mapResource": "maps/fern-grove",
  "prerequisites": ["twilight-warden"],
  "boss": false,
  "tutorial": false,
  "playerPosition": { "x": 180, "y": 518 },
  "monsters": [{ "type": "stone", "position": { "x": 900, "y": 514 } }],
  "victory": { "type": "defeatAll", "maxRounds": 24 },
  "reward": { "pollen": 100, "stars": 3 }
}
```

副本列表自动每页显示三关，无需修改核心逻辑。地图资源由 Web 根据配置加载、由 Cocos 自动加载 `resources/maps`；新增地图无须维护代码导入列表。新增核心技能类型或新的通关规则属于功能扩展，需要增加对应逻辑，而不是只增加配置。

## 旧版 · 存档

键名：`mosslight.progress.v1`，内容包括版本号、首通记录、最佳星级、最少回合、花粉、减少动态效果设置和 `loadout` 装备配置 ID。兼容先前没有装备字段的存档。Cocos 使用 `sys.localStorage`，Web 预览使用 `localStorage`，通过 `StoragePort` 隔离。存储损坏或写入失败时显示提示；读取损坏存档不会立即覆盖原始数据，存储不可用时进度仍保留在会话内。两个运行环境/域名的本地存档不会自动同步。

## 旧版 · 开发阶段与验证记录

| 阶段 | 交付 | 当前验证 |
| --- | --- | --- |
| 1 项目与战斗核心 | Git 初始化、目录结构、配置、FSM、AI、碰撞、技能 | TypeScript + 战斗回归通过 |
| 2 场景与操作 | 三场景、双 Prefab、菜单、副本列表、战斗面板、触摸/键盘 | 官方引擎类型编译 + 资产结构检查；Cocos 运行待验 |
| 3 PVE 进度 | 三关、BOSS、胜负、幂等奖励、解锁、本地存档 | 真实逻辑的连续通关 / 重载测试通过 |
| 4 Web 预览 | 同核心 Canvas 入口、构建与本地服务、回放截图 | 构建、HTTP 资源检查、原生 Canvas 渲染通过 |
| 5 Q 版视觉与装备 | 分层角色、36 种搭配、三把武器、特效、六关、移动与风力 | 24 项回归测试，原生 Canvas 截图检查 |
| 后续 Cocos / 微信平台验收 | 编辑器构建入口与运行说明 | 不纳入第一版 Web 交付；后续再做编辑器和真机验收 |

已执行 `npm run typecheck`、`npm test`（24 项）、`npm run check:assets`、`npm run build`、`npm run preview:render`。检查了新版大厅、衣橱、武器库、两页副本和战斗截图；Web 入口、脚本、关卡配置及地图资源的本地 HTTP 请求正常。种子 1、42、20261212 的六关战斗模拟均胜利，三把武器分别在六关中的模拟也均胜利。这验证玩法逻辑可通关，不代表任意操作都会获胜。

回归包含：触摸换装并保存 → 重载存档 → 入场外观一致、取消试穿、旧存档回退、不同武器实际伤害与范围、头部命中、风力预览一致、移动预算与障碍、仅触摸完成教学与下一关、额外配置关卡分页。

后续待开发/验收：正式手绘素材、骨骼动画与音效；地形破坏、更多怪物行为、难度调优；中途战斗存档。当前不包含完整商业抛射游戏的商城、强化或多人功能。Cocos 编辑器运行、微信构建及真机适配仍待后续，不阻塞第一版 Web 试玩；服务端与多人合作不在本阶段范围。
