# 苔光投手 · H5 联机版开发说明

[开服、加入与备份](camp.md) · [分期设计目标](game-design/README.md) · [美术来源](../art-source/ui-review/README.md)

## 运行结构

一台 Linux 或 macOS 主机运行一个 Node.js 24 进程和一份本地 SQLite 库。一个进程可管理多间房。浏览器按同源地址加载网页、登录并接收更新。房主只管理队伍，房主离开不会关掉服务。当前只提供可信局域网模式，部署到公网前需要单独评估传输安全、账号保护、审计和容量。

| 边界 | 入口 | 负责内容 |
| --- | --- | --- |
| 页面 | [main.ts](../web/main.ts) · [views.ts](../web/views.ts) | 1280 × 720 横屏缩放、登录、主城、副本、房间、邀请、加载、结算 |
| 交互 | [battle.ts](../web/battle.ts) · [inventory.ts](../web/inventory.ts) | 俯卧角色、角度、按住蓄力、技能、精灵助战、装备、养成和商城 |
| 平台 | [协议](../assets/scripts/online/protocol.ts) · [浏览器适配器](../web/transport.ts) | CampTransport 约定登录、恢复、退出、快照、命令、变更通知。BrowserCamp 实现 HTTP 与 WebSocket |
| 规则 | [战斗](../assets/scripts/online/arena.ts) · [养成](../assets/scripts/online/progression.ts) | TypeScript 规则可在服务端和客户端共用。客户端做提示，服务端按存档独立计算 |
| 服务 | [HTTP](../server/http.ts) · [房间](../server/camp.ts) | 同源检查、身份、席位、回合令牌、操作时限、奖励与重连 |
| 存档 | [SQLite](../server/store.ts) · [快照](../server/snapshot.ts) | scrypt 密码摘要、会话、数据升级、事务与备份 |

## 一次操作怎样保存

1. `GET /api/status` 返回内容版本和登录状态，登录后可取邀请地址。向 `POST /api/register` 或 `POST /api/login` 提交 JSON 中的 name、password。响应携带个人快照和 HttpOnly、SameSite=Strict 会话 Cookie。会话七天有效，每个账号同时保留一个会话，换设备登录会撤销旧会话。退出使用 `POST /api/logout`。
2. 页面恢复时调用 `POST /api/resume` 接管尚存的席位，取消本人未松手的蓄力。`GET /api/state` 获取自己的 Profile、房间及公开信息。已认证的 `/api/live` WebSocket 仅发送更新通知，各端自行取快照。每三秒另取一次，兼作心跳和漏消息修复。
3. `POST /api/command` 携带 version、nonce、room、revision 和 command。登录会话决定操作者。房间管理核验房主及版本，个人操作带 profileKey，回合操作带 token。命令重试沿用原编号和内容。重复成功请求返回最新快照，同编号更改内容会被拒绝。
4. 组队经过整备、加载、战斗、关间转场、结算。房间每人最多行动 15 秒，独自挑战不限时。服务端从按下到松手计时，1.6 秒蓄满。协作玩家掉线不会暂停倒计时，超时跳过，失联超过 60 秒移除席位。关间转场不发奖。主动退出者不参与最终奖励，倒下留队者可助战。
5. 操作回执、房间快照和本次涉及的角色资料、资产流水、战果写在同一事务内，任何一项失败都会回滚。以玩家和请求编号防重复操作，以玩家和战局编号防重复结算。客户端没有设置余额、上传角色或直接提交通关结果的接口。

SQLite 启用外键、WAL、FULL 同步。users 保存凭据摘要和角色 JSON，sessions 保存令牌摘要，rooms/seats 保存房间和席位，requests 保存操作指纹，results 与 ledger 保存个人结果和资产变化。备份须按[开服说明](camp.md)执行。不要将库放进 dist 或客户端。旧版 `/legacy.html` 的浏览器存档仍可独立使用，新账号不会自动继承本地余额或进度。

## 内容更新和兼容性

| 要新增的内容 | 修改位置与检查项 |
| --- | --- |
| PVE 版本 | 在 [arena-data.ts](../assets/scripts/online/arena-data.ts) 的 arenaPacks 登记包 ID 和版本。副本 ID 用于存档，art 选择插画，deck 标两关地面位置，requires 决定前置。启动校验编号、前置与环路。沿用已支持的 rule 可复用规则，新玩法还要补 [关卡逻辑](../assets/scripts/online/arena-rules.ts)、目标提示及测试 |
| 武器、宠物、副手、衣服 | 在 [progression-data.ts](../assets/scripts/online/progression-data.ts) 登记稳定 ID、属性、币种与价格。同步补战斗参数、技能、命中动效及 [素材构建清单](../tools/build-art.mjs)。检查装备、图鉴与结算。主手 +5、+9、+12 换形，进阶一、二共用造型，进阶三再换形 |
| 货币与商城 | currencies 定义初值和显示，catalog 组织商品，rewards 配置额外掉落。购买价格和消耗由服务端重算，walletSnapshot 采集各币种流水。增加币种时补旧档默认值、相关 UI 与余额不足的测试。当前只有游戏货币交易 |
| PVP、VIP | extensions 记录关闭状态，主城有入口。开放 PVP 前需独立定义玩家阵营、匹配、胜负、奖励和断线规则。VIP 需要服务端权益记录、到期和校验流程。当前无充值、竞技结算或付费权益 |

内容随服务和网页一起构建发布。修改战斗、协议或奖励语义时提升相应内容包版本，CONTENT_VERSION 会随包版本变化。客户端版本不匹配时刷新。重启遇旧版本房间将快照转存到 retired_rooms，保留已结算进度，未完局需重开。兼容版本恢复已确认的局面，失效的蓄力和旧令牌不会重放。

角色结构变化使用 profileVersion 和 upgradeProfile 升级，库表变化在 migrations 末尾追加迁移。现有库结构升级前自动做快照。不要重用已发布的物品 ID，删除数据前先定义旧档的迁移。升级前另做一次离机备份，先在副本库试跑。

## 后续微信接入

- 保留 H5 时，可按微信小程序平台要求评估 web-view 与业务域名。需要处理登录态、横屏、安全区以及页面切后台后的恢复。
- 采用小程序原生界面时，替换浏览器 DOM、输入事件、音效、二维码和绘制层。为 CampTransport 实现 wx.request 和 wx.connectSocket，增加微信登录凭证的服务端校验与账号绑定。需为平台认证适配当前同源与 Cookie 策略，配置合法域名、HTTPS 和 WSS。
- Cocos Creator 3.8.8 的 wechatgame 是独立的小游戏发布路径。仓库旧版 Cocos 场景没有接入本版联机界面。当前交付为 H5，尚未做微信或 Cocos 真机发布验证。

## 验证边界

运行 `npm test`、`npm run check:assets`、`npm run package:camp`。其中 [关卡回归](../tests/online-arena.test.ts) 用正常行动组合覆盖 16 关 × 6 把主手 × 4 种队伍人数，同时验证超时失败。[房间测试](../tests/online-camp.test.ts) 与 [接口测试](../tests/online-http.test.ts) 覆盖重连、回合、权限、结算失败回滚和重试。

已在 Linux Chromium 两个隔离的浏览器会话中实测创建密码房、准备、用鼠标、空格及模拟触摸蓄力、完成首个副本两关、个人结算和再次登录。其余副本的通关覆盖来自规则测试。macOS 实机、不同物理设备的 Wi-Fi 和微信环境待验证。当前战场为二维贴图与粒子效果，地形固定，开放简单档与自由练习。
