import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test, type TestContext } from 'node:test';
import { chargePower } from '../assets/scripts/online/arena';
import { CONTENT_VERSION, type Command, type Envelope } from '../assets/scripts/online/protocol';
import { Camp } from '../server/camp';
import { AuthError, Store } from '../server/store';
import { earlyRelease, prepareChargeCheck } from '../web/charge-check';
import { ServiceError } from '../web/transport';

async function battle(t: TestContext) {
  const store = new Store(':memory:');
  t.after(() => store.close());
  let now = 100000;
  const camp = new Camp(store, () => now);
  const id = store.authenticate(await store.register('星河', '123456', 'female'));
  function envelope(command: Command) {
    const room = camp.state(id).room;
    return { version: CONTENT_VERSION, nonce: randomUUID(),
      room: room?.code ?? '', revision: room?.revision ?? 0, command };
  }
  const send = (command: Command) => camp.execute(id, envelope(command));
  send({ type: 'create', dungeon: 'first-seed', stage: 1, practice: false, solo: true, password: '' });
  const loading = send({ type: 'start' });
  const before = send({ type: 'loaded', token: loading.room!.token });
  const token = before.room!.token;
  const start = now;
  const charge = { type: 'play', token, input: { type: 'charge' } } as const;
  const release = { type: 'play', token, input: { type: 'shoot', power: chargePower(96), angle: 48 } } as const;
  const requests: Envelope[] = [];
  const client = { async command(request: Envelope) {
    requests.push(request);
    try { return camp.execute(id, request); }
    catch (error) {
      if (error instanceof AuthError) throw new ServiceError(error.message, error.status);
      throw error;
    }
  } };
  return { before, send, charge, release, start, at(ms: number) { now = start + ms; },
    client, requests, shot: envelope(release) };
}

test('串行排队时只记录本地差值，服务端继续按收到指令的间隔裁决', async t => {
  const { before, send, charge, release, start, at } = await battle(t);
  assert.equal(prepareChargeCheck(before, charge), undefined);
  // Simulate a 160 ms round trip and a 96 ms tap. The release queues for
  // 64 ms while the client is still waiting for its charge reply.
  at(80);
  send(charge);
  const check = prepareChargeCheck(before, release, start + 96)!;
  at(240);
  const next = send(release);
  const sample = check(next, start + 160, start + 320);
  assert.deepEqual(sample, { localPower: 4, serverPower: 6, delta: 2, queueMs: 64, requestMs: 160 });
  assert.ok(Object.isFrozen(sample));
  assert.equal(release.input.power, 4);
  assert.equal(next.room!.arena!.lastShot!.power, 6);

  const room = next.room!, arena = room.arena!, shot = arena.lastShot!;
  assert.equal(prepareChargeCheck(before, { ...release, token: 'stale' }), undefined);
  assert.equal(check(before, start), undefined);
  assert.equal(check({ ...next, room: null }, start), undefined);
  assert.equal(check({ ...next, self: 'other' }, start), undefined);
  assert.deepEqual(check({ ...next, room: { ...room, phase: 'result' } }, start + 160, start + 320), sample);
  for (const change of [
    { code: 'elsewhere' }, { match: 'next' }, { arena: { ...arena, stage: 2 as const } },
    { arena: { ...arena, lastShot: null } },
    { arena: { ...arena, lastShot: { ...shot, turn: shot.turn + 1 } } },
    { arena: { ...arena, lastShot: { ...shot, playerId: 'other' } } },
  ]) assert.equal(check({ ...next, room: { ...room, ...change } }, start), undefined);
});

test('短按立即发出，等待蓄力回包不会再增加服务端力度', async t => {
  const { before, send, charge, client, requests, shot, at } = await battle(t);
  let state = before;
  at(80);
  const ack = send(charge);
  at(176);
  const consume = earlyRelease(client, shot, before, () => state);
  assert.deepEqual(requests, [shot]);
  at(320);
  state = ack;
  const result = await consume();
  assert.equal(result?.next.room?.arena?.lastShot?.power, chargePower(96));
  assert.equal(requests.length, 1);
});

test('松手请求先到达时在蓄力确认后以相同 nonce 补发，重放不会重复出手', async t => {
  const { before, send, charge, client, requests, shot, at } = await battle(t);
  let state = before;
  const consume = earlyRelease(client, shot, before, () => state);
  at(80);
  state = send(charge);
  at(176);
  const result = await consume();
  assert.deepEqual(requests, [shot, shot]);
  assert.equal(result?.next.room?.arena?.lastShot?.power, chargePower(96));
  assert.equal((await client.command(shot)).room?.arena?.seq, result.next.room?.arena?.seq);
});

test('未确认蓄力、切换回合或用户、其他拒绝均不重发', async t => {
  const { before, send, charge, shot } = await battle(t);
  const ack = send(charge);
  let attempts = 0;
  let error = new ServiceError('请先按住蓄力', 409);
  const client = { async command() { attempts++; throw error; } };
  await assert.rejects(earlyRelease(client, shot, before, () => before), error);
  for (const changed of [
    { ...ack, self: 'other' }, { ...ack, room: null },
    { ...ack, room: { ...ack.room!, token: 'next' } },
    { ...ack, room: { ...ack.room!, match: 'next' } },
  ]) assert.equal(await earlyRelease(client, shot, before, () => changed)(), undefined);
  error = new ServiceError('行动已过期，请等待同步', 409);
  await assert.rejects(earlyRelease(client, shot, before, () => ack), error);
  assert.equal(attempts, 6);
});
