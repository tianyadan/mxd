import { test } from 'node:test';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import {
  CharacterFactory,
  CharacterResourceManager,
  AssetDefinition,
  ResourceLoader,
} from '../assets/scripts/character';
import { characterFixture, part } from './character-helpers';
const asset = (id: string, fallback?: string): AssetDefinition => ({
  id,
  kind: 'legacy',
  width: 32,
  height: 32,
  fallback,
});
const deferred = <T>() => {
  let resolve!: (value: T) => void, reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};
const microtasks = async () => {
  for (let index = 0; index < 12; index++) await Promise.resolve();
};

test('同一未完成请求合并、多角色共享缓存，最后一个引用释放后销毁', async () => {
  const ready = deferred<object>();
  let loads = 0,
    releases = 0;
  const manager = new CharacterResourceManager([asset('shared')], {
    load() {
      loads++;
      return ready.promise;
    },
    release() {
      releases++;
    },
  });
  const one = manager.acquire(['shared', 'shared']),
    two = manager.acquire(['shared']);
  await microtasks();
  assert.equal(loads, 1);
  ready.resolve({});
  const [first, second] = await Promise.all([one, two]);
  assert.equal(manager.stats.references, 2);
  first.release();
  first.release();
  assert.equal(releases, 0);
  second.release();
  assert.equal(releases, 1);
  assert.equal(manager.stats.entries, 0);
});
test('加载失败使用已注册回退；整批失败会回收已经成功的资源', async () => {
  let released = 0;
  const manager = new CharacterResourceManager(
    [asset('bad', 'fallback'), asset('fallback'), asset('hard-fail')],
    {
      async load(value) {
        if (value.id !== 'fallback') throw new Error('failed');
        return {};
      },
      release() {
        released++;
      },
    },
  );
  const lease = await manager.acquire(['bad']);
  assert(lease.values.has('bad'));
  lease.release();
  assert.equal(released, 1);
  await assert.rejects(manager.acquire(['fallback', 'hard-fail']), /failed/);
  assert.equal(manager.stats.references, 0);
  assert.equal(manager.stats.entries, 0);
});
test('快速连续换装原子提交，过期慢请求不能覆盖新装扮', async () => {
  const { config } = await characterFixture();
  config.assets.push(asset('slow'), asset('fast'));
  const slow = part('slow-top', ['TOP']),
    fast = part('fast-top', ['TOP']);
  slow.layers[0]!.resource = 'slow';
  fast.layers[0]!.resource = 'fast';
  config.outfits.push(slow, fast);
  const slowReady = deferred<object>(),
    fastReady = deferred<object>();
  const released: string[] = [];
  const loader: ResourceLoader = {
    async load(value) {
      return value.id === 'slow' ? slowReady.promise : value.id === 'fast' ? fastReady.promise : {};
    },
    release(_value, definition) {
      released.push(definition.id);
    },
  };
  const manager = new CharacterResourceManager(config.assets, loader),
    factory = new CharacterFactory({ config }, manager),
    character = await factory.create();
  const before = character.getAppearance();
  const first = character.equip('slow-top');
  await microtasks();
  assert.deepEqual(character.getAppearance(), before);
  const second = character.equip('fast-top');
  fastReady.resolve({});
  assert.equal(await second, true);
  assert(character.getOutfitResolution().visibleItems.includes('fast-top'));
  slowReady.resolve({});
  assert.equal(await first, false);
  assert(character.getOutfitResolution().visibleItems.includes('fast-top'));
  assert(released.includes('slow'));
  character.dispose();
  assert.equal(manager.stats.references, 0);
});
test('失败换装保留旧外观，销毁期间未完成请求最终不泄漏', async () => {
  const { config } = await characterFixture();
  config.assets.push(asset('pending'));
  const item = part('pending-top', ['TOP']);
  item.layers[0]!.resource = 'pending';
  config.outfits.push(item);
  const pending = deferred<object>();
  let released = 0;
  const manager = new CharacterResourceManager(config.assets, {
      async load(value) {
        if (value.id === 'pending') return pending.promise;
        return {};
      },
      release() {
        released++;
      },
    }),
    character = await new CharacterFactory({ config }, manager).create();
  const before = character.getAppearance(),
    failure = character.equip(item.id);
  pending.reject(new Error('offline'));
  await assert.rejects(failure, /offline/);
  assert.deepEqual(character.getAppearance(), before);
  const next = deferred<object>();
  const secondManager = new CharacterResourceManager(config.assets, {
      async load(value) {
        return value.id === 'pending' ? next.promise : {};
      },
      release() {
        released++;
      },
    }),
    second = await new CharacterFactory({ config }, secondManager).create();
  const changing = second.equip(item.id);
  second.dispose();
  next.resolve({});
  assert.equal(await changing, false);
  assert.equal(secondManager.stats.references, 0);
  character.dispose();
  assert(released >= 3);
});
test('注册大量未穿戴装扮不会在创建角色时预加载全部贴图', async () => {
  const { config } = await characterFixture();
  for (let index = 0; index < 1000; index++) {
    const id = `unused-${index}`;
    config.assets.push(asset(id));
    const item = part(id, ['TOP']);
    item.layers[0]!.resource = id;
    config.outfits.push(item);
  }
  const loaded: string[] = [];
  const manager = new CharacterResourceManager(config.assets, {
    async load(value) {
      loaded.push(value.id);
      return {};
    },
    release() {},
  });
  const character = await new CharacterFactory({ config }, manager).create();
  assert.deepEqual(loaded, ['legacy:composite']);
  character.dispose();
});
test('全部运行时人物配置资源完整，无 Starling 时只使用真实注册的兼容绘制', async () => {
  const { config } = await characterFixture();
  for (const resource of config.assets) {
    if (resource.kind === 'legacy') {
      assert.equal(resource.path, undefined);
      continue;
    }
    await access(new URL(`../assets/resources/${resource.path}`, import.meta.url));
  }
  assert.equal(config.outfits.filter((item) => item.legacy).length, 10);
  assert.equal(config.bodies.length, 2);
});
