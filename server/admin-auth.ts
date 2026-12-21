import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { AuthError, type Store } from './store';

const sessionSeconds = 8 * 60 * 60;
const sessionDigest = (session: string) => createHash('sha256').update(session).digest();
function readSession(req: IncomingMessage) {
  return /(?:^|;\s*)moss_admin=([\w-]{43})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
}
function setSession(res: ServerResponse, session = '') {
  res.setHeader('Set-Cookie', `moss_admin=${session}; Path=/api/admin; Max-Age=${session ? sessionSeconds : 0}; HttpOnly; SameSite=Strict` +
    (process.env.MOSS_SECURE_COOKIE === '1' ? '; Secure' : ''));
}

// A reverse proxy may connect from localhost. Never use forwarded addresses to authorize setup.
function directLocal(req: IncomingMessage) {
  return ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '') &&
    /^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i.test(req.headers.host ?? '') &&
    !Object.keys(req.headers).some(key => /^(?:forwarded$|x-forwarded-|x-real-ip$|via$)/.test(key));
}

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}
function passwordOf(input: Record<string, unknown>, confirm: boolean) {
  const password = input.password;
  if (typeof password !== 'string' || !password.trim() || Array.from(password).length < 8 || Array.from(password).length > 128)
    throw new AuthError('密码需为 8–128 个字符，不能全为空格');
  if (confirm && password !== input.confirmPassword) throw new AuthError('两次输入的密码不一致');
  return password;
}
function derive(value: string, salt: Uint8Array): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(value, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, result) => error ? reject(error) : resolve(result));
  });
}

export class AdminAuth {
  private attempts = new Map<string, number[]>();

  constructor(private readonly store: Store) {}

  checkOrigin(req: IncomingMessage) {
    const { origin, host } = req.headers;
    const secure = process.env.MOSS_SECURE_COOKIE === '1' && !directLocal(req);
    if ((req.method === 'POST' && !origin) || (origin && origin !== (secure ? 'https://' : 'http://') + host) ||
        req.headers['sec-fetch-site'] === 'cross-site') {
      throw new AuthError('仅接受同源管理请求，请检查网站协议和代理设置', 403);
    }
  }

  private authenticated(req: IncomingMessage) {
    const session = readSession(req);
    return !!session && !!this.store.db.prepare('SELECT 1 FROM admin_account WHERE id=1 AND session_hash=? AND expires_at>?')
      .get(sessionDigest(session), Date.now());
  }

  requireSession(req: IncomingMessage) {
    if (!this.authenticated(req)) throw new AuthError('管理登录已失效，请重新登录', 401);
  }

  // One administrator per database. Keep a separate budget for local recovery even if a proxy is flooded.
  private limit(action: string, local: boolean) {
    const key = action + (local ? '-local' : '-remote');
    const now = Date.now();
    const window = action === 'reset' ? 600_000 : 60_000;
    const tries = (this.attempts.get(key) ?? []).filter(time => time > now - window);
    if (tries.length >= (action === 'reset' ? 5 : 10)) {
      const seconds = Math.ceil((tries[0]! + window - now) / 1000);
      throw new AuthError(`尝试过于频繁，请在 ${seconds} 秒后重试`, 429);
    }
    tries.push(now);
    this.attempts.set(key, tries);
  }

  async handle(req: IncomingMessage, res: ServerResponse, action: string, input: Record<string, unknown> | null) {
    const db = this.store.db;
    const local = directLocal(req);
    if (action === 'status' && !input) {
      const initialized = !!db.prepare('SELECT 1 FROM admin_account WHERE id=1').get();
      return { initialized, authenticated: this.authenticated(req), canSetup: local && !initialized };
    }
    if (!input) throw new AuthError('请使用 POST 请求', 405);
    if (action === 'logout') {
      const session = readSession(req);
      if (session) db.prepare('UPDATE admin_account SET session_hash=NULL, expires_at=0 WHERE session_hash=?')
        .run(sessionDigest(session));
      setSession(res);
      return { ok: true };
    }
    if (!['setup', 'login', 'question', 'reset'].includes(action)) throw new AuthError('接口不存在', 404);
    if (action === 'setup' && !local) throw new AuthError('请在开服电脑上直连本机管理页完成首次设置', 403);
    this.limit(action, local);
    const account = text(input.account).normalize('NFKC');
    const row = db.prepare('SELECT * FROM admin_account WHERE id=1').get();
    if (action === 'setup') {
      if (row) throw new AuthError('管理员已设置，请登录', 409);
      if (!/^[\p{Script=Han}A-Za-z0-9_-]{1,32}$/u.test(account))
        throw new AuthError('账号需为 1–32 个汉字、英文字母、数字、下划线或短横线');
      const password = passwordOf(input, true);
      const question = text(input.question), answer = text(input.answer);
      if (!question || Array.from(question).length > 120) throw new AuthError('密保问题需为 1–120 个字符');
      if (!answer || Array.from(answer).length > 128) throw new AuthError('密保答案需为 1–128 个字符');
      const passwordSalt = randomBytes(16), answerSalt = randomBytes(16);
      const passwordHash = await derive(password, passwordSalt);
      const answerHash = await derive(answer, answerSalt);
      const session = randomBytes(32).toString('base64url');
      const result = db.prepare(`INSERT INTO admin_account
        (id,account,question,password_salt,password_hash,answer_salt,answer_hash,session_hash,expires_at)
        VALUES(1,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`)
        .run(account, question, passwordSalt, passwordHash, answerSalt, answerHash,
          sessionDigest(session), Date.now() + sessionSeconds * 1000);
      if (!result.changes) throw new AuthError('管理员已设置，请登录', 409);
      setSession(res, session);
      return { ok: true };
    }
    if (!row) throw new AuthError('尚未设置管理员', 409);
    if (action === 'question') {
      if (account !== row.account) throw new AuthError('管理员账号错误', 401);
      return { question: row.question };
    }
    // Avoid accepting a stale password if a reset completes while scrypt is running.
    const password = passwordOf(input, action === 'reset');
    if (action === 'login') {
      const hash = await derive(password, row.password_salt as Uint8Array);
      if (!timingSafeEqual(hash, row.password_hash as Uint8Array) || account !== row.account)
        throw new AuthError('管理员账号或密码错误', 401);
      const session = randomBytes(32).toString('base64url');
      const result = db.prepare('UPDATE admin_account SET session_hash=?, expires_at=? WHERE id=1 AND password_hash=?')
        .run(sessionDigest(session), Date.now() + sessionSeconds * 1000, hash);
      if (!result.changes) throw new AuthError('密码已更新，请重新登录', 401);
      setSession(res, session);
      return { ok: true };
    }
    const answer = text(input.answer);
    if (!answer || Array.from(answer).length > 128) throw new AuthError('密保答案需为 1–128 个字符');
    const hash = await derive(answer, row.answer_salt as Uint8Array);
    if (!timingSafeEqual(hash, row.answer_hash as Uint8Array) || account !== row.account)
      throw new AuthError('管理员账号或密保答案错误', 401);
    const salt = randomBytes(16);
    const result = db.prepare(`UPDATE admin_account SET password_salt=?, password_hash=?, session_hash=NULL, expires_at=0
      WHERE id=1 AND password_hash=?`).run(salt, await derive(password, salt), row.password_hash!);
    if (!result.changes) throw new AuthError('密码已更新，请重新登录', 409);
    setSession(res);
    return { ok: true };
  }
}
