export function mountStudio(root: HTMLElement): void {
  root.innerHTML = `<header><div><h1>Character Studio</h1><p>人物配置、骨骼与换装开发工作台</p></div><a href="/">← 返回游戏</a></header>
  <div class="layout"><section><div class="panel"><div class="toolbar">
  <label>缩放 <input id="zoom" type="range" min="0.25" max="1.5" step="0.05" value="1"></label>
  <label><input id="mirror" type="checkbox">向左</label><label><input id="pause" type="checkbox">暂停</label>
  <label>背景<select id="background"><option value="grid">透明棋盘</option><option value="dark">深色</option><option value="light">浅色</option></select></label>
  </div><div class="toolbar"><label>显示高度<select id="size"><option>96</option><option>160</option><option selected>320</option><option value="896">原始设计尺寸</option></select></label>
  <label><input id="bones" type="checkbox">骨骼</label><label><input id="attachments" type="checkbox">挂点</label><label><input id="bounds" type="checkbox" checked>设计边界</label></div>
  <div class="stage"><canvas id="character-canvas" width="1000" height="1000" aria-label="人物实时预览"></canvas></div>
  <div class="samples"><div class="sample"><canvas id="sample-96" width="96" height="112"></canvas>96px</div><div class="sample"><canvas id="sample-160" width="160" height="180"></canvas>160px</div><div class="sample"><canvas class="large" id="sample-320" width="320" height="340"></canvas>320px</div></div>
  <p id="metrics" class="caption"></p><p class="warning caption">当前使用现有完整角色兼容绘制；男女素体、鞋、眼睛等正式分层素材尚未提供。调试骨骼不代表已有对应贴图。</p></div>
  <div class="panel"><h2>骨骼层级与挂点</h2><pre id="bone-tree"></pre></div></section>
  <section><div id="status" class="status" role="status">正在加载人物配置…</div><div class="panel"><h2>素体与装扮</h2>
  <label class="field">素体<select id="body"></select></label><label class="field">发型<select id="hair"></select></label>
  <label class="field">眼睛<select id="eyes"></select></label><label class="field">眉毛 / 嘴巴<select disabled><option>未配置独立美术，可使用下方组合表情</option></select></label>
  <label class="field">衣服<select id="clothes"></select></label><label class="field">帽子<select id="hat"></select></label>
  <label class="field">裤裙 / 鞋子<select disabled><option>未配置独立美术</option></select></label>
  <details><summary>配饰与动态部件</summary><div id="accessories" class="list"></div><p class="caption">可同时穿戴不同槽位；未配置的配饰不会生成虚假图片。</p></details>
  <label class="field">套装<select id="sets"></select></label><div class="row"><button id="equip-set">一键试穿</button><button id="unequip-set">卸下套装</button><button id="set-display">套装展示动作</button></div><p id="set-status" class="caption"></p></div>
  <div class="panel"><h2>表情与动画</h2><label class="field">表情<select id="expression"></select></label><div class="split"><label>持续毫秒<input id="expression-duration" type="number" value="1600" min="1" max="60000"></label><label>优先级<input id="expression-priority" type="number" value="5" min="0" max="100"></label></div><div class="row"><button id="play-expression">播放临时表情</button></div>
  <label class="field">动画<select id="animation"></select></label><label class="field">播放速度<input id="speed" type="number" min="0" max="4" step="0.1" value="1"></label><button id="play-animation">播放动画</button><p class="caption">当前实现呼吸、眨眼、头部轻摆与表情；其他动作状态预留，未配置资源时不可选。</p></div>
  <div class="panel"><h2>最终图层与局部参数</h2><div id="layers" class="list"></div><label class="field">编辑图层<select id="selected-layer"></select></label><div class="numeric">
  <label>偏移 X<input id="offset-x" type="number" value="0"></label><label>偏移 Y<input id="offset-y" type="number" value="0"></label><label>旋转 °<input id="rotation" type="number" value="0"></label>
  <label>缩放 X<input id="scale-x" type="number" value="1" step="0.05"></label><label>缩放 Y<input id="scale-y" type="number" value="1" step="0.05"></label><label>透明度<input id="opacity" type="number" value="1" min="0" max="1" step="0.05"></label></div><button id="reset-layer">恢复此图层默认</button><pre id="equipped"></pre></div>
  <div class="panel"><h2>配置与导出</h2><textarea id="appearance-json" aria-label="人物外观 JSON" spellcheck="false"></textarea><div class="row"><button id="copy-json">复制配置 JSON</button><button id="import-json">导入 JSON</button><button id="export-png" class="primary">导出透明 PNG</button><button id="reset-all">恢复默认人物</button></div><p class="caption">Studio 不写入游戏进度存档。JSON 只包含外观 ID 和参数，不包含图片、节点或临时动画状态。</p></div></section></div><footer id="errors">运行错误：暂无捕获记录。浏览器控制台仍需人工验收。</footer>`;
}
export function options(
  select: HTMLSelectElement,
  items: { id: string; name: string; disabled?: boolean }[],
  blank?: string,
): void {
  select.replaceChildren();
  if (blank) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = blank;
    select.append(option);
  }
  for (const item of items) {
    const option = document.createElement('option');
    option.value = item.id;
    option.textContent = item.name;
    option.disabled = item.disabled ?? false;
    select.append(option);
  }
}
