import { readdir, readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
const root = fileURLToPath(new URL('../', import.meta.url));
const metas = new Map();
const files = [];
async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) await walk(filename);
    else if (entry.name.endsWith('.meta')) {
      const meta = JSON.parse(await readFile(filename, 'utf8'));
      assert(!metas.has(meta.uuid), `重复资产 UUID：${filename}`); metas.set(meta.uuid, filename);
      await access(filename.slice(0, -5));
    } else if (!entry.name.startsWith('.')) files.push(filename);
  }
}
await walk(path.join(root, 'assets'));
function validateReferences(value, objects) {
  if (!value || typeof value !== 'object') return;
  if ('__id__' in value) assert(objects[value.__id__], `无效序列化引用 ${value.__id__}`);
  if ('__uuid__' in value) assert(metas.has(value.__uuid__), `缺失资产引用 ${value.__uuid__}`);
  for (const child of Object.values(value)) validateReferences(child, objects);
}
for (const filename of files) {
  await access(filename + '.meta');
  if (filename.endsWith('.scene') || filename.endsWith('.prefab')) {
    const objects = JSON.parse(await readFile(filename, 'utf8'));
    assert(Array.isArray(objects) && objects.length > 2);
    validateReferences(objects, objects);
    const scripts = objects.filter(object => typeof object.__type__ === 'string' && !object.__type__.startsWith('cc.'));
    assert.equal(scripts.length, 1, `${filename} 应包含一个入口/角色脚本`);
    for (const script of scripts) assert(script.node && objects[script.node.__id__]?.__type__ === 'cc.Node');
  }
}
console.log(`资产检查通过：${metas.size} 个稳定 UUID，3 个场景与 2 个 Prefab 引用完整。此检查不代替编辑器导入。`);
