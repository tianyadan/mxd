import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const uuid = relative => {
  const hex = createHash('sha256').update(`mosslight:${relative}`).digest('hex').slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};
function compressed(value) {
  const hex = value.replaceAll('-', '');
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = hex.slice(0, 5);
  for (let index = 5; index < 32; index += 3) {
    const number = Number.parseInt(hex.slice(index, index + 3), 16);
    result += alphabet[number >> 6] + alphabet[number & 63];
  }
  return result;
}
async function assetUuid(relative) {
  try { return JSON.parse(await readFile(path.join(root, relative + '.meta'), 'utf8')).uuid; }
  catch { return uuid(relative); }
}
const json = async (relative, data) => writeFile(path.join(root, relative), JSON.stringify(data, null, 2) + '\n');
const vec = (x = 0, y = 0, z = 0) => ({ __type__: 'cc.Vec3', x, y, z });
const node = (name, parent, components, prefab = null) => ({
  __type__: 'cc.Node', _name: name, _objFlags: 0, __editorExtras__: {}, _parent: parent,
  _children: [], _active: true, _components: components.map(index => ({ __id__: index })), _prefab: prefab,
  _lpos: vec(), _lrot: { __type__: 'cc.Quat', x: 0, y: 0, z: 0, w: 1 }, _lscale: vec(1, 1, 1),
  _mobility: 0, _layer: 33554432, _euler: vec(), _id: uuid(name)
});
const component = (type, parent) => ({ __type__: type, _name: '', _objFlags: 0, __editorExtras__: {}, node: { __id__: parent }, _enabled: true, __prefab: null, _id: '' });
const actorScript = await assetUuid('assets/scripts/ui/ActorView.ts');
const bootScript = await assetUuid('assets/scripts/core/MossGame.ts');
for (const name of ['Player', 'Monster']) {
  const relative = `assets/prefabs/${name}.prefab`;
  try { await access(path.join(root, relative)); }
  catch {
    await json(relative, [
      { __type__: 'cc.Prefab', _name: name, _objFlags: 0, __editorExtras__: {}, _native: '', data: { __id__: 1 }, optimizationPolicy: 0, persistent: false },
      node(name, null, [2, 3], { __id__: 4 }),
      { ...component('cc.UITransform', 1), _contentSize: { __type__: 'cc.Size', width: 240, height: 240 }, _anchorPoint: { __type__: 'cc.Vec2', x: 0.5, y: 0.5 } },
      component(compressed(actorScript), 1),
      { __type__: 'cc.PrefabInfo', root: { __id__: 1 }, asset: { __id__: 0 }, fileId: uuid(name), instance: null, targetOverrides: null, nestedPrefabInstanceRoots: null }
    ]);
  }
}
for (const name of ['MainMenu', 'DungeonSelect', 'Battle']) {
  const relative = `assets/scenes/${name}.scene`;
  try { await access(path.join(root, relative)); }
  catch {
    await json(relative, [
      { __type__: 'cc.SceneAsset', _name: name, _objFlags: 0, __editorExtras__: {}, _native: '', scene: { __id__: 1 } },
      { ...node(name, null, []), __type__: 'cc.Scene', _children: [{ __id__: 2 }], autoReleaseAssets: false, _globals: { __id__: 4 }, _id: uuid(relative) },
      node('GameBootstrap', { __id__: 1 }, [3]),
      { ...component(compressed(bootScript), 2), playerPrefab: { __uuid__: await assetUuid('assets/prefabs/Player.prefab'), __expectedType__: 'cc.Prefab' }, monsterPrefab: { __uuid__: await assetUuid('assets/prefabs/Monster.prefab'), __expectedType__: 'cc.Prefab' } },
      { __type__: 'cc.SceneGlobals' }
    ]);
  }
}
async function walk(directory) {
  for (const entry of await readdir(path.join(root, directory), { withFileTypes: true })) {
    if (entry.name.endsWith('.meta') || entry.name.startsWith('.')) continue;
    const relative = `${directory}/${entry.name}`;
    if (entry.isDirectory()) await walk(relative);
    const extension = path.extname(relative);
    const importer = entry.isDirectory() ? 'directory' : extension === '.ts' ? 'typescript' : extension === '.scene' ? 'scene' : extension === '.prefab' ? 'prefab' : extension === '.json' ? 'json' : 'text';
    try { await access(path.join(root, relative + '.meta')); }
    catch { await json(relative + '.meta', { ver: importer === 'typescript' ? '4.0.24' : importer === 'directory' ? '1.2.0' : importer === 'json' ? '1.0.0' : '1.1.50', importer, imported: true, uuid: uuid(relative), files: ['scene', 'prefab', 'json'].includes(importer) ? ['.json'] : [], subMetas: {}, userData: {} }); }
  }
}
await walk('assets');
console.log('场景、Prefab 与稳定 UUID 已准备（保留已有资产）。');
