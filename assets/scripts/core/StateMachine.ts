export class StateMachine<State extends string> {
  constructor(public current: State, private readonly transitions: Record<State, readonly State[]>) {}
  change(next: State): void {
    if (next === this.current) return;
    if (!this.transitions[this.current].includes(next)) {
      throw new Error(`非法状态迁移：${this.current} → ${next}`);
    }
    this.current = next;
  }
}
