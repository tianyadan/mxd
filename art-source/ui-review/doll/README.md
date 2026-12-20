# 横屏角色分层原画

本目录保留图像生成工具制作的透明原画。浏览器使用同一个 Canvas 绘制器显示主城、头像、衣橱、队伍和战斗。站姿和趴姿使用各自的身体原画，头部、表情和配色共用。部件围绕颈、肩、腰和脚踝组合，编辑时保留透明边距和关节位置。

| 原画 | 用途 |
| --- | --- |
| hair.png | 初始款 00 的前发、后发、橙裙和鞋子图标 |
| bangs.png、rear.png、hats.png | 01 至 06 的前后发及独立帽饰。两层头发共用发色 |
| portraits.png、portraits-aim.png、portraits-blink.png | 眼睛分类使用的六种基础表情，有睁眼、半闭和闭眼原画。构建时保留旧方案需要的六种肤色 |
| faces.png、blink.png | 历史拆分素材，保留供美术对照 |
| body.png、ground.png | 00 至 05 的站姿、趴姿。上下装和鞋子按各自姿势裁切 |
| star.png | 第六套的两种姿势 |
| arms.png | 挥手和伸手动作 |
| extras.png、marks.png | 披肩、鞋子图标、背饰、眼镜和脸饰 |
| [衣服原画](../../wardrobe/) | 衣服图标、角色站姿和战斗姿势共用的图集 |

运行 `npm run build:web`，由 `tools/build-art.mjs` 和 `tools/build-doll.mjs` 生成透明 WebP。裁切框使用原始 PNG 的像素坐标。只修改源文件，构建会按时间戳更新产物。新款式还要同步检查 `web/avatar-art.ts` 的图层映射、`web/avatar.ts` 中各姿势的定位，以及 `assets/scripts/online/look.ts` 的可用部件和权限。

验收时先检查初始款，再分别试穿六套时装，交叉检查短发与长后发、帽饰隐藏、眼镜和脸饰、深浅肤色、上下装和鞋子。切换趴姿观察发尾、袖口和手腕，进入副本检查左右转向和蓄力。用空方案保存混搭，重新登录并核对队伍中的显示。
