import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test, type TestContext } from 'node:test';
import { gameServer } from '../server/http';
import { adminCall, adminSetup, setupAdmin } from './admin-client';

async function fixture(t: TestContext, database = ':memory:') {
  const { server, stop } = gameServer(database, 'web');
  async function close() {
    if (!server.listening) return;
    const closed = once(server, 'close');
    stop();
    await closed;
  }
  t.after(close);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert(address && typeof address !== 'string');
  const origin = 'http://127.0.0.1:' + address.port;
  const call = (path: string, data?: object, headers?: Record<string,string>) => adminCall(origin, path, data, headers);
  return { origin, call, close };
}

const { account, password, question, answer } = adminSetup;

test('初始化只对本机直连开放，禁止转发、跨站或缺少来源的写操作', async t => {
  const { origin, call } = await fixture(t);
  const status = await call('auth/status');
  assert.equal(status.status, 200);
  assert.deepEqual(await status.json(), { initialized: false, authenticated: false, canSetup: true });
  for (const headers of [{ 'X-Forwarded-For': '127.0.0.1' }, { Forwarded: 'for=192.0.2.1' }, { 'X-Real-IP': '192.0.2.1' }] as Record<string,string>[]) {
    assert.equal((await (await call('auth/status', undefined, headers)).json()).canSetup, false);
    assert.equal((await call('auth/setup', adminSetup, headers)).status, 403);
  }
  assert.equal((await call('auth/setup', adminSetup, { origin: 'https://external.invalid' })).status, 403);
  const missing = await fetch(origin + '/api/admin/auth/setup', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(adminSetup),
  });
  assert.equal(missing.status, 403);
  assert.equal((await call('manage')).status, 401);
  // Even a large upload must be rejected before the server reads the JSON body.
  assert.equal((await call('posters', { image: 'x'.repeat(10000) })).status, 401);
  for (const invalid of [{ account: '' }, { confirmPassword: 'different' }, { question: ' ' }, { answer: '' },
    { password: 'short', confirmPassword: 'short' }]) {
    assert.equal((await call('auth/setup', { ...adminSetup, ...invalid })).status, 400);
  }
  assert.equal((await (await call('auth/status')).json()).initialized, false);
});

test('并发首次设置只创建一个管理员，凭据与会话仅保存摘要，重启后仍能登录', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'moss-admin-'));
  const database = join(dir, 'camp.sqlite');
  const first = await fixture(t, database);
  const results = await Promise.all([first.call('auth/setup', adminSetup), first.call('auth/setup', adminSetup)]);
  assert.deepEqual(results.map(r => r.status).sort(), [200,409]);
  const success = results.find(r => r.ok)!;
  const header = success.headers.get('set-cookie')!;
  assert.match(header, /^moss_admin=[\w-]{43}; Path=\/api\/admin;/);
  assert.match(header, /; HttpOnly/);
  assert.match(header, /; SameSite=Strict/);
  const cookie = header.split(';')[0]!;
  const session = cookie.split('=')[1]!;
  assert.deepEqual(await success.json(), { ok: true });
  assert.equal((await first.call('manage', undefined, { cookie })).status, 200);
  assert.equal((await first.call('manage', {}, { cookie, origin: 'https://external.invalid' })).status, 403);
  assert.equal((await first.call('manage', undefined, { cookie: 'moss=' + session })).status, 401);
  assert.equal((await fetch(first.origin + '/api/state', { headers: { cookie } })).status, 401);
  await first.close();
  const db = new DatabaseSync(database);
  try {
    const row = db.prepare('SELECT * FROM admin_account').get()!;
    assert.equal(row.account, account);
    assert.notDeepEqual(row.password_salt, row.answer_salt);
    assert.equal((row.password_hash as Uint8Array).length, 32);
    assert.equal((row.answer_hash as Uint8Array).length, 32);
    assert.deepEqual(Buffer.from(row.session_hash as Uint8Array), createHash('sha256').update(session).digest());
    for (const secret of [password, answer, session]) assert(!JSON.stringify(row).includes(secret));
    db.exec('UPDATE admin_account SET expires_at = 1');
  } finally {
    db.close();
  }
  const second = await fixture(t, database);
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.equal((await second.call('auth/setup', adminSetup)).status, 409);
  assert.equal((await second.call('manage', undefined, { cookie })).status, 401);
  const logged = await second.call('auth/login', { account, password });
  assert.equal(logged.status, 200);
  const current = { cookie: logged.headers.get('set-cookie')!.split(';')[0]! };
  assert.deepEqual(await (await second.call('auth/status', undefined, current)).json(),
    { initialized: true, authenticated: true, canSetup: false });
  const logout = await second.call('auth/logout', {}, current);
  assert.match(logout.headers.get('set-cookie')!, /Max-Age=0/);
  assert.equal((await second.call('manage', undefined, current)).status, 401);
});

test('密保按账号显示问题，答错或确认密码不符无法重置，重置后旧登录失效', async t => {
  const { origin, call } = await fixture(t);
  const cookie = await setupAdmin(origin);
  assert.equal((await call('auth/question', { account: '无效' })).status, 401);
  assert.deepEqual(await (await call('auth/question', { account })).json(), { question });
  const reset = { account, answer, password: 'new-password', confirmPassword: 'new-password' };
  assert.equal((await call('auth/reset', { ...reset, confirmPassword: 'incorrect' })).status, 400);
  assert.equal((await call('auth/reset', { ...reset, answer: '不正确的答案' })).status, 401);
  assert.equal((await call('auth/reset', { ...reset, account: '无效' })).status, 401);
  assert.equal((await call('manage', undefined, { cookie })).status, 200);
  assert.equal((await call('auth/reset', reset)).status, 200);
  assert.equal((await call('manage', undefined, { cookie })).status, 401);
  assert.equal((await call('auth/login', { account, password })).status, 401);
  assert.equal((await call('auth/login', { account: '无效', password: reset.password })).status, 401);
  assert.equal((await call('auth/login', { account, password: reset.password })).status, 200);
});

test('登录、问题查询与密码重置分别限速，失败不授予会话', async t => {
  const { origin, call } = await fixture(t);
  await setupAdmin(origin);
  for (const route of ['login', 'question', 'reset']) {
    let response: Response;
    let count = 0;
    do {
      response = await call('auth/' + route, { account: '无效', password: '短' });
      assert.equal(response.headers.get('set-cookie'), null);
      assert(response.status >= 400 && response.status < 500);
    } while (response.status !== 429 && ++count < 20);
    assert.equal(response.status, 429);
    assert(count > 0);
  }
});

test('配置 HTTPS 后代理登录要求安全来源，旧会话无法退出新会话', async t => {
  const { origin, call } = await fixture(t);
  const previous = process.env.MOSS_SECURE_COOKIE;
  t.after(() => {
    if (previous === undefined) delete process.env.MOSS_SECURE_COOKIE;
    else process.env.MOSS_SECURE_COOKIE = previous;
  });
  process.env.MOSS_SECURE_COOKIE = '1';
  const old = await setupAdmin(origin);
  const proxy = { 'X-Forwarded-For': '192.0.2.1' };
  assert.equal((await call('auth/login', { account, password }, proxy)).status, 403);
  const https = { ...proxy, origin: origin.replace('http:', 'https:') };
  const logged = await call('auth/login', { account, password }, https);
  assert.equal(logged.status, 200);
  const header = logged.headers.get('set-cookie')!;
  assert.match(header, /; Secure/);
  assert.equal((await call('manage', undefined, { cookie: old })).status, 401);
  await call('auth/logout', {}, { cookie: old });
  assert.equal((await call('manage', undefined, { ...https, cookie: header.split(';')[0]! })).status, 200);
});
