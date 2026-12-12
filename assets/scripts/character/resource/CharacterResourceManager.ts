import { AssetDefinition, ResourceLease, ResourceLoader } from '../types/CharacterTypes';
interface Entry<T> {
  references: number;
  promise: Promise<T>;
  value?: T;
  ready: boolean;
}

/** 一个管理器服务多个角色。未完成请求也持有引用，快速换装不会释放仍被其他角色使用的纹理。 */
export class CharacterResourceManager<T = unknown> {
  private readonly cache = new Map<string, Entry<T>>();
  readonly registry: ReadonlyMap<string, AssetDefinition>;
  constructor(
    assets: AssetDefinition[],
    private readonly loader: ResourceLoader<T>,
  ) {
    this.registry = new Map(assets.map((asset) => [asset.id, asset]));
  }
  get stats(): { entries: number; references: number } {
    return {
      entries: this.cache.size,
      references: [...this.cache.values()].reduce((sum, entry) => sum + entry.references, 0),
    };
  }
  private retain(id: string): Promise<{ value: T; release: () => void }> {
    const asset = this.registry.get(id);
    if (!asset) return Promise.reject(new Error(`资源未注册：${id}`));
    let entry = this.cache.get(id);
    if (!entry) {
      entry = {
        references: 0,
        ready: false,
        promise: Promise.resolve().then(() => this.loader.load(asset)),
      };
      this.cache.set(id, entry);
      const current = entry;
      current.promise = current.promise.then((value) => {
        current.value = value;
        current.ready = true;
        return value;
      });
    }
    entry.references++;
    const current = entry;
    let released = false;
    const release = (): void => {
      if (released) return;
      released = true;
      current.references--;
      if (current.references === 0) {
        if (this.cache.get(id) === current) this.cache.delete(id);
        if (current.ready) this.loader.release(current.value!, asset);
      }
    };
    return current.promise.then(
      (value) => ({ value, release }),
      (error) => {
        release();
        throw error;
      },
    );
  }
  async acquire(ids: readonly string[]): Promise<ResourceLease<T>> {
    const handles: { release(): void }[] = [],
      values = new Map<string, T>();
    const obtain = async (
      id: string,
      path: string[] = [],
    ): Promise<{ value: T; release: () => void }> => {
      if (path.includes(id)) throw new Error(`资源回退循环：${id}`);
      try {
        return await this.retain(id);
      } catch (error) {
        const fallback = this.registry.get(id)?.fallback;
        if (!fallback) throw error;
        return obtain(fallback, [...path, id]);
      }
    };
    const results = await Promise.allSettled(
      [...new Set(ids)].map(async (id) => {
        const handle = await obtain(id);
        handles.push(handle);
        values.set(id, handle.value);
      }),
    );
    if (results.some((result) => result.status === 'rejected')) {
      handles.forEach((handle) => handle.release());
      throw (results.find((result) => result.status === 'rejected') as PromiseRejectedResult)
        .reason;
    }
    let released = false;
    return {
      values,
      release: () => {
        if (released) return;
        released = true;
        handles.forEach((handle) => handle.release());
      },
    };
  }
}
