import type { Arena, Player } from '../assets/scripts/online/arena';
import { previewWalk } from '../assets/scripts/online/arena-aim';

export const stride = 32;
export const strideMs = 160;

// Keep one request on the wire. Coalesce adjacent strides in the same direction
// only. Reversals have to reach the server in order for distance billing.
export class WalkBuffer {
  private queue: { dx:number; after:Player }[] = [];
  private count = 0;
  constructor(readonly turn:number, public projected:Player) {}

  get full() { return this.count >= 3; }

  enqueue(a:Arena, delta:number, reserved:number) {
    if (this.full || this.turn !== a.turn) return false;
    const p = this.projected;
    const {x, y, cost, distance, direction} = previewWalk(a,p,delta,reserved);
    if (!distance && direction === p.facing) return false;
    const after = {...p, x, ...(y!==undefined ? {y} : {}), facing:direction, moved:p.moved+distance, stamina:p.stamina-cost};
    const dx = direction * (distance || 1);
    const last = this.queue[this.queue.length-1];
    if (last && last.dx*dx > 0) {
      last.dx += dx;
      last.after = after;
    } else this.queue.push({dx,after});
    this.count++;
    this.projected = after;
    return true;
  }

  take() {
    const batch = this.queue.shift();
    if (batch) this.count = this.queue.length;
    return batch;
  }
}
