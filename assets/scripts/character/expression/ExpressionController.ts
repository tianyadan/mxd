import { ExpressionDefinition } from '../types/CharacterTypes';
interface Request {
  expression: ExpressionDefinition;
  remaining: number;
  priority: number;
  restorePrevious: boolean;
}
export class ExpressionController {
  private stack: Request[] = [];
  private blinkClock = 0;
  constructor(private readonly definitions: readonly ExpressionDefinition[]) {}
  play(
    id: string,
    options: { duration?: number; priority?: number; restorePrevious?: boolean } = {},
  ): boolean {
    const expression =
      this.definitions.find((item) => item.id === id) ??
      this.definitions.find((item) => item.id === 'neutral')!;
    const priority = options.priority ?? 0;
    if (
      !Number.isFinite(priority) ||
      priority < (this.stack[this.stack.length - 1]?.priority ?? -Infinity)
    )
      return false;
    const duration = options.duration ?? Infinity;
    if (!(duration > 0)) return false;
    if (options.restorePrevious === false) this.stack = [];
    this.stack.push({
      expression,
      priority,
      remaining: duration / 1000,
      restorePrevious: options.restorePrevious !== false,
    });
    return true;
  }
  update(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.blinkClock = (this.blinkClock + dt) % 3.7;
    const current = this.stack[this.stack.length - 1];
    if (current) {
      current.remaining -= dt;
      if (current.remaining <= 0) {
        this.stack.pop();
        if (!current.restorePrevious) this.stack = [];
      }
    }
  }
  get current(): ExpressionDefinition {
    const base =
      this.stack[this.stack.length - 1]?.expression ??
      this.definitions.find((item) => item.id === 'neutral')!;
    const phase = this.blinkClock;
    const blink = phase < 3.45 ? 1 : Math.max(0.04, Math.abs(phase - 3.575) / 0.125);
    return { ...base, eyeOpen: base.eyeOpen * blink };
  }
}
