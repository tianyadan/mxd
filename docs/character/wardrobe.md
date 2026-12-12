# 装扮、散件、套装与遮挡

`CharacterAppearance.equipped` 保存玩家实际穿戴的有序唯一 ID；`resolveOutfit` 返回 visibleItems、hiddenItems 和最终图层。两者不能混用。被帽子、裙子、套装或同槽物品盖住的物品仍在实际列表里。

## 槽位与冲突

`slots.json` 注册 BODY、SKIN、FACE、前/后/侧/顶部头发、左右眼睛与眉毛、嘴、腮红、帽子、眼镜、左右耳饰、脸饰、上衣、下装、裙子、套装、左右袖/手套/鞋、背饰、腰饰及头/身体/脚/光环特效。HAIR_TOP 是本项目额外注册的独立槽位，不存在未注册槽位引用。

一件装扮可占多个槽，并包含多个资源图层。排序规则先比较 item.priority，再比较实际穿戴顺序，同优先级后穿戴的获胜；层序另按 zIndex 与稳定图层 ID 排序。没有为了具体服装 ID 写分支。

`hideSlots` 隐藏其他物品在目标槽上的图层，物品自身的层不被自己的 hideSlots 隐藏。例如连衣裙占 SUIT、隐藏 TOP/BOTTOM，脱下 SUIT 后原上衣与下装恢复。不同槽位的左右耳饰、背饰与眼镜可以共存。

`bodyLayers` 允许同一装扮针对 male_default/female_default 使用不同图层；不兼容的素体无法新装备该物品，切换素体时已穿物品保留但不可见。

## 配置规则

规则 `when.equippedTags` 为全部标签满足后执行 actions。当前正式配置的 full-hat-hair 会在 full_hat 标签生效时隐藏 HAIR_TOP，并给 HAIR_FRONT 选择 with_hat 变体。变体缺失时保留基础图层并提供诊断，不加载虚假路径。

眼镜遮挡脸饰可用 hideSlot 或 useVariant；长发遇到背饰可用变体更改 zIndex / offset，头顶隐藏和刘海保留可以分别控制。规则中的 slot 必须在 slots.json 注册。规则的全局 hideSlot 会隐藏目标槽所有来源；套装自身需要在目标槽保留图层时，优先使用物品 hideSlots 以保留来源豁免。

## 套装

OutfitSet 引用普通 items，可声明 animations.idle/display 和 effects（已注册特效装扮 ID）。穿套装时追加散件，不删除原有衣服；setRestore 记录这次新追加的 ID。卸下套装移除这些 ID，原先物品和后来另外换上的散件保留。

同一套装只有全部散件都在最终可见列表时才算完整。换上其他头发会使完整性失效，专属效果停止；可随时查询 equipped/missing/complete。专属 idle 在人物空闲状态切换，display 通过公开 API 播放，完成后回到 IDLE。现有两套组合套装只引用现有三类装扮，没有生成新美术。

## 原子换装

`equip/equipSet/setAppearance` 返回 Promise。资源加载期间显示旧外观；目标状态支持快速连续变更，只有最新 generation 可以提交。过期结果释放资源，失败保留原显示状态。卸下同槽位时可以传槽位名；仅卸一个物品时传其 ID。

旧 `game-data.json` 继续作为既有配色与武器的唯一来源。新注册表仅转换旧装扮 ID、槽位、标签和兼容展示引用，不复制另一份旧美术数据。旧衣橱仍保留原有交互；独立部件、套装和调试参数可在 Studio 验证。
