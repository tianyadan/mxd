import type { CampTransport, Command, Envelope, Snapshot } from '../assets/scripts/online/protocol';
import { ServiceError } from './transport';

// Called only for a release immediately following a dispatched charge. Start
// the HTTP request now, but consume its result in the normal command queue.
export function earlyRelease(client: Pick<CampTransport, 'command'>, envelope: Envelope,
    source: Snapshot, current: () => Snapshot | undefined) {
  const { self, room } = source;
  const request = async () => {
    const sentAt = performance.now();
    const next = await client.command(envelope);
    return { next, sentAt, receivedAt: performance.now() };
  };
  // The release may fail before the charge has even returned.
  const pending = request().catch((error: unknown) => ({ error }));
  return async () => {
    const reply = await pending;
    const state = current(), ack = state?.room;
    // A replayed charge receipt can already contain the next turn.
    if (state?.self !== self || !ack || !room || ack.code !== room.code ||
        ack.match !== room.match || ack.token !== room.token) return;
    if (!('error' in reply)) return reply;
    const { error } = reply;
    // If HTTP overtook the press, retry exactly once with the same receipt,
    // after the server has confirmed this player's charge.
    if (error instanceof ServiceError && error.status === 409 && error.message === '请先按住蓄力' &&
        ack.chargingId === self && !ack.chargingPlane) {
      const retry = await request();
      if (current() === state) return retry;
      return;
    }
    throw error;
  };
}

// Short taps can be queued behind the charge acknowledgement. Measure this
// locally, without changing gameplay input or retaining the player's profile.
export function prepareChargeCheck({ self, room }: Snapshot, command: Command, releasedAt = performance.now()) {
  if (command.type !== 'play' || command.input.type !== 'shoot' ||
      room?.phase !== 'battle' || !room.match || room.token !== command.token ||
      room.arena?.active !== self) return;
  const { code, match } = room;
  const { stage, turn, seq } = room.arena;
  const localPower = command.input.power;
  return (reply: Snapshot, sentAt: number, receivedAt = performance.now()) => {
    // A successful final shot can already be in the result phase. On a
    // transport retry the server may instead return a newer turn or stage.
    const result = reply.room;
    if (reply.self !== self || result?.code !== code || result.match !== match ||
        result.arena?.stage !== stage || result.arena.seq <= seq) return;
    const shot = result.arena.lastShot;
    if (!shot || shot.playerId !== self || shot.turn !== turn) return;
    return Object.freeze({
      localPower, serverPower: shot.power, delta: shot.power - localPower,
      queueMs: Math.round(sentAt - releasedAt), requestMs: Math.round(receivedAt - sentAt),
    });
  };
}
