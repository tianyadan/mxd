/** 事件仅负责通知表现层；战斗推进不依赖 UI 订阅者，卸载场景时可明确释放订阅。 */
export class EventBus<T> {
  private readonly listeners = new Set<(event: T) => void>();
  subscribe(listener: (event: T) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  emit(event: T): void {
    for (const listener of [...this.listeners]) listener(event);
  }
  clear(): void { this.listeners.clear(); }
}
