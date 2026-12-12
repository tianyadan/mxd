# 表情与动画

所有时间由 `Character.update(deltaTime)` 推进，单位为秒；没有给眼睛、衣服或骨骼分别创建定时器。表情 play 选项 duration 使用毫秒，与示例 `duration:800` 一致。Studio 暂停会同时冻结动作、局部服装轨道和眨眼。

## 动画驱动

公开动画驱动契约包含 play、update、sample、state、clipId、speed、paused、complete 事件与 dispose。默认 AnimationController 从 JSON 关键帧线性插值，支持循环/单次、速度、暂停、优先级、局部骨骼轨道、过渡与一次性完成事件。主状态包括 IDLE/WALK/JUMP/FALL/HURT/VICTORY/DEFEAT/DISPLAY/EMOTE；没有 clip 的状态不会假装播放成功。

实际默认资源只有 idle_default 与 display_default：idle 让 root.scaleY 从 1 到 1.012 再回 1，head.rotation 从 -1° 到 1° 再回 -1°；display 做简单摆头。自然眨眼属于表情控制，不依赖贴图定时切换。其他动作状态等待后续动画配置和素材。

轨道 property 可为 x/y/rotation/scaleX/scaleY，数值相对骨骼绑定姿势：平移/旋转是增量，缩放是倍率。clip.duration 必须正数，关键帧时间严格递增并落在 clip 范围内，骨骼引用在配置加载时检查。

`OutfitDefinition.animations` 可引用局部动画 clip。可见物品的局部轨道由 AnimationMixer 叠加到主动作：平移/旋转累加，缩放相乘。换装不重置无关的已有局部轨道，卸下或遮挡物品时停止其轨道；这些控制器仍只由同一个角色 update 调用。局部动态衣袖已用合成配置测试，当前没有正式动态服装贴图。

外部驱动可通过 `CharacterContext.createAnimationDriver` 注入，同一个业务 play API 不变。Spine 等后端还需要资源读取和绘制适配；本阶段不引入其运行时或编辑器。

## 表情

ExpressionController 保留 neutral/smile/happy/angry/sad/cry/hurt/surprise/wink/sleepy/victory/defeat 的配置入口。当前是程序兼容参数：eyeOpen、eyebrow、mouth、blush，未来可附加独立图层。未注册表情回退 neutral。

临时表情请求采用优先级栈，低优先级不能打断当前高优先级。restorePrevious=true 在结束后恢复被打断表情，隐藏期间的前一表情不消耗其剩余时间；false 则结束后回默认。自动眨眼在默认约 3.7 秒周期内短暂闭眼，不修改玩家的眼睛装扮 ID。

现有完整人物兼容器实际表现双眼开合、眉形、嘴形和头摆；wink/cry 等名称目前使用已配置的基础组合，不代表已有单眼眨动、泪滴等独立美术。正式资源补齐前这些能力必须标记为占位/回退。
