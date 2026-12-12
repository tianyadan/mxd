# 骨骼与挂点

配置位于 `assets/resources/character/config/skeletons.json`。所有共享计算使用左上角原点、Y 向下、角度制的局部 Transform。世界矩阵格式为 Canvas 仿射六元组 `[a,b,c,d,tx,ty]`，组合为 `parentWorld × localTransform`；局部关键帧是在绑定姿势上叠加平移/旋转和相乘缩放。

```text
root (384,860)
  pelvis (0,-72)
    torso (0,-80)
      chest (0,-50)
        neck (0,-60)
          head (0,-134)
            face
              eyeLeft / eyeRight / eyebrowLeft / eyebrowRight / mouth
            hairFront / hairBack / hat / glasses / earLeft / earRight
        armLeft → forearmLeft → handLeft
        armRight → forearmRight → handRight
        back
    legLeft → calfLeft → footLeft
    legRight → calfRight → footRight
```

具体父子关系以 JSON 为准；缺失父骨骼、重复 ID、循环引用和错误挂点会在配置加载阶段拒绝。骨骼输入顺序可以不是拓扑序，解析器会先排序。visibility 由父节点向下继承。

统一 RenderData 将脚底平移到 `(0,0)`；左右镜像在脚底原点施加 scaleX=-1，因此不改变地面位置。身体绑定的默认 world 坐标包括 root(384,860)、pelvis(384,788)、torso(384,708)、chest(384,658)、neck(384,598)、head(384,464)。调整素体时修改骨骼与图层配置，不修改 Canvas 或 Cocos 坐标转换代码。

现有挂点：weapon → handRight、hat → hat、back → back、ground → root。挂点可配置局部 x/y，通过同一个父世界矩阵转换。Studio 可显示骨骼名称、父子连线、挂点十字与完整设计画布边界。

骨骼是运动层级，zIndex 是绘制顺序，两者独立。不要把“前发画在脸前面”实现成把脸挂到前发下面。

Cocos Node 没有直接接收此六元仿射矩阵的统一 API，因此适配器将 2×2 线性矩阵分成“旋转 × 缩放 × 旋转”，用嵌套节点还原，包括镜像与非均匀缩放产生的剪切。该分解已做数值测试；实际 Cocos 图像导入与显示尚未经过编辑器验证。

兼容完整程序人物只有一个 root 图层，不能把并不存在的手臂图拆出来。当前兼容器额外把 head 的局部摆动与表情参数传给已有绘制函数；其他骨骼正常计算并在 Studio 显示，等正式分层素材提供后即可逐层绑定。
