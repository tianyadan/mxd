# 本阶段交付与验收记录

## 1. 原架构与增量边界

原架构为 TypeScript 共享游戏逻辑 + Canvas Web + Cocos 表现适配，已有四槽换装、六个副本、程序角色、存档与 24 项测试。本轮扫描未发现 Starling XML、人物 PNG、atlas 或美术原稿；未新建项目。`BattleEngine.ts`、`game-data.json` 的本轮前后 SHA-256 相同，原战斗和副本内容没有改动。

## 2. 修改的已有文件

| 文件 | 实际变更 |
| --- | --- |
| README.md | 新模块、Studio 与文档入口 |
| assets/scripts/core/GameApp.ts | 保留页面，关联独立人物外观存档 |
| assets/scripts/core/MossGame.ts | 初始化 Cocos 人物 factory、切场景释放桥接 |
| assets/scripts/save/SaveRepository.ts | 读取新外观字段，不清空原有进度 |
| assets/scripts/types/GameTypes.ts | Actor 外观/表情兼容数据与存档字段 |
| assets/scripts/ui/ActorView.ts | 新 Cocos 人物绘制与旧绘制回退 |
| assets/scripts/ui/ChibiArt.ts | 保留原美术，接受头摆、眼睛、眉毛、嘴与腮红参数 |
| assets/scripts/ui/CocosRenderer.ts | 统一人物桥接及视图释放 |
| package.json | 增加 preview:character 命令，无新增运行时依赖 |
| tools/build-web.mjs | 同时构建 Studio JS、HTML 和 CSS |
| tools/dev.mjs | /character-preview 路由与 CSS/图片 MIME |
| web/CanvasRenderer.ts | 新人物 presenter，可回退原绘制 |
| web/main.ts | 按配置初始化新人物系统，失败不阻断游戏 |

## 3. 新增文件

完整逐文件清单见 [files.json](files.json)，基于本回合开始时的文件哈希生成。项目原先文件尚未纳入 Git 提交，因此此清单不冒充 Git 已提交版本的差异。本轮没有自动提交或丢弃其他文件。

新增业务模块分布在 `assets/scripts/character/{types,core,config,skeleton,wardrobe,expression,animation,resource,render,integration}`；具体入口和文件职责见 [architecture.md](architecture.md)。另新增 `web/character-studio` 独立工具、四个人物测试文件及测试 fixture、两个人物配置/截图工具、`assets/resources/character` 配置与美术资源占位目录、`art-source/character` 源文件目录、本文及六份设计文档、原生渲染验证图。Cocos 的 `.meta` 均保留或按新路径生成，没有改旧 UUID。

## 4. 最终人物架构与实际能力

CharacterFactory → Character → Wardrobe/Expression/Animation/Skeleton → CharacterRenderData → Canvas/Cocos。资源加载独立于人物业务，通过 ResourceLoader 和引用租约管理。所有运行状态按角色隔离，双端不重复实现穿戴规则。

实际实现：男女素体配置、可配置画布/脚底锚点、轻量骨骼与挂点、矩阵/镜像、完整槽位注册、一件衣服多层、实际与可见装扮分离、同槽冲突、帽发规则、变体回退、按素体换图、套装/散件/恢复、专属动作与效果声明、临时表情优先级与恢复、自动眨眼、呼吸/头摆、关键帧/过渡/局部混合、按需资源/共享/请求合并/失败回退/原子换装、旧存档兼容。

动态衣袖、长发与背饰层序、眼镜与脸饰遮挡、图片和图集等使用隔离的合成元数据/内存图片测试验证，未把虚构图片登记到正式游戏。现有整体角色展示仍是唯一默认美术回退。

## 5. Studio 入口与功能

```bash
cd /Users/tianhaowen/Desktop/code/mosslight-tactics
npm run dev
```

http://127.0.0.1:4173/character-preview

页面提供人物展示、缩放、左右翻转、暂停、背景、骨骼/挂点/边界、四种尺寸、分组装扮、套装、表情/动画、图层检查/隐藏、局部变换、恢复参数、复制/导入 JSON、透明 PNG 导出。HTML、样式、控制器、绘图分离。Studio 不覆盖游戏进度。

## 6. 实际测试结果

- `npm test`：47 项通过，0 失败，包含原 24 项回归与新人物测试。
- `npm run build`：TypeScript 类型检查与两个 esbuild 入口成功。
- `npm run check:assets`：139 个稳定 UUID，三场景与双 Prefab 引用完整；这是结构校验，不是编辑器导入。
- `npm run preview:character`：正式 Canvas 人物渲染、透明 PNG、镜像、骨骼/挂点、大厅兼容接入成功；销毁后引用归零。
- HTTP：游戏首页、Studio 两个路径形式、JS、CSS 及 manifest 全部配置返回 200；CSS MIME 为 text/css。两个构建 JS 通过 Node 语法检查。
- SHA-256 基线：战斗引擎与副本配置未修改。

## 7. 验证边界与未实现内容

**未打开浏览器检查 Studio 页面、控制台或实际点击导入/下载/剪贴板。** 当前权限禁止浏览器操作及自动化，因此这些是明确待人工验收项。HTTP 与原生 Canvas 验证不代替浏览器验证。

**没有运行 Cocos Creator 编辑器。** 本机未检测到编辑器，已完成的是官方 3.8.8 类型编译、共享业务、Sprite/Node 适配和矩阵单测；SpriteFrame 导入、实际显示与设备性能尚未验收。

未接入 Spine/Live2D、真正 3D、商城、购买、数值装备成长、PVP 或服务端。没有重写原游戏页面或战斗引擎。WALK/JUMP/FALL/HURT/VICTORY/DEFEAT/EMOTE 有状态与轨道入口，但当前默认美术/动作只落实呼吸、眨眼、头摆、基础表情和简单 DISPLAY。

## 8. 缺少的正式美术

男女独立素体、皮肤与脸底、独立眼睛/眼睑/眉毛/嘴/腮红、可绑定的前后发和帽用变体、上衣/袖/下装/裙/鞋/手套、眼镜/耳饰/背饰/腰饰、动态衣摆、分层动作、独立特效帧、可选图集和骨骼美术项目。现在没有为了补目录而生成这些素材。

## 9. 下一阶段标准

重点阅读 [asset-specification.md](asset-specification.md)：768×896 可配置设计画布、脚底 (384,860)、统一参考姿态、约两头身、透明 RGBA PNG、确定的锚点与裁剪位移、分层/挂点/zIndex、同光源、男女适配、戴帽变体，以及新衣服/发型/整套时装的导入流程。不要在美术与骨架未对齐时直接批量产出服装。

## 10. 实际图像交付

以下是执行 Studio 正式渲染器生成的**原生 Canvas 验证图**，不是浏览器页面截图：

![人物原生渲染验证](previews/studio-render-validation.png)

[透明角色 PNG](previews/transparent-character.png) · [大厅接入验证图](previews/game-integration.png)

浏览器页面截图受权限限制未取得；没有用模拟页面图片冒充实际浏览器结果。
