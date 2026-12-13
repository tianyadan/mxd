import { isGender } from '../assets/scripts/online/look';
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { closeSync, constants, fchmodSync, mkdirSync, openSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isAsyncFunction } from 'node:util/types';
import { newProfile, upgradeProfile, type Profile } from '../assets/scripts/online/progression';
import { snapshot } from './snapshot';

export class AuthError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = 'AuthError';
  }
}

// 迁移仅追加，索引 + 1 即 PRAGMA user_version。旧库先做一致性快照，再原子升级。
const migrations = [`
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL COLLATE NOCASE UNIQUE,
    salt BLOB NOT NULL CHECK(length(salt) = 16),
    password_hash BLOB NOT NULL CHECK(length(password_hash) = 32),
    profile TEXT NOT NULL CHECK(json_valid(profile) AND json_type(profile) = 'object')
  ) STRICT;
  CREATE TABLE sessions (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    token_hash BLOB NOT NULL UNIQUE CHECK(length(token_hash) = 32),
    expires_at INTEGER NOT NULL
  ) STRICT;
`, `
  CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, body TEXT NOT NULL CHECK(json_valid(body))) STRICT;
  CREATE TABLE IF NOT EXISTS seats(
    user TEXT PRIMARY KEY REFERENCES users(id), room TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE
  ) STRICT;
  CREATE TABLE IF NOT EXISTS requests(
    user TEXT REFERENCES users(id), nonce TEXT, fingerprint TEXT NOT NULL, created INTEGER NOT NULL,
    PRIMARY KEY(user, nonce)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS results(
    user TEXT REFERENCES users(id), match TEXT, dungeon TEXT NOT NULL, won INTEGER NOT NULL,
    stars INTEGER NOT NULL, rounds INTEGER NOT NULL, reward TEXT NOT NULL, created INTEGER NOT NULL,
    PRIMARY KEY(user, match)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS ledger(
    user TEXT REFERENCES users(id), source TEXT, item TEXT NOT NULL,
    previous TEXT NOT NULL, balance TEXT NOT NULL, created INTEGER NOT NULL,
    PRIMARY KEY(user, source)
  ) STRICT;

  CREATE TABLE retired_rooms (
    id INTEGER PRIMARY KEY, retired_at INTEGER NOT NULL, body TEXT NOT NULL CHECK(json_valid(body))
  ) STRICT;
`, `
  ALTER TABLE results ADD COLUMN difficulty TEXT NOT NULL DEFAULT 'easy'
    CHECK(difficulty IN ('easy','normal','hard'));
`, `
  -- V4 changes the JSON contract inside users.profile. Advance user_version to
  -- snapshot the v3 database first and prevent older servers from opening v4.
  -- Store.profile upgrades each record only after validating it.
`, `
  -- V5 adds equipment, stacked items, fragments and study progress to profile JSON.
`, `
  -- V6 assigns persistent accessory instances to existing inventories.
`, `
  CREATE TABLE IF NOT EXISTS loot_pools(
    dungeon TEXT NOT NULL, stage INTEGER NOT NULL CHECK(stage IN (1,2)),
    revision INTEGER NOT NULL, entries TEXT NOT NULL CHECK(json_valid(entries)),
    updated INTEGER NOT NULL, seconds INTEGER NOT NULL DEFAULT 20,
    duplicate INTEGER NOT NULL DEFAULT 5, PRIMARY KEY(dungeon,stage,revision)
  ) STRICT;
`];
const sessionLifetime = 7 * 24 * 60 * 60 * 1000;

function credentials(name: string, password: string): string {
  const normalized = typeof name === 'string' ? name.trim().normalize('NFKC') : '';
  if (!/^[\p{Script=Han}A-Za-z0-9_-]{1,12}$/u.test(normalized)) {
    throw new AuthError('账号需为 1–12 个汉字、英文字母、数字、下划线或短横线');
  }
  const size = typeof password === 'string' ? Array.from(password).length : 0;
  if (size < 6 || size > 128 || !password.trim()) throw new AuthError('密码需为 6–128 个字符，不能全为空格');
  return normalized;
}

// scrypt 参数属于第 1 版凭据格式。散列在线程池中完成，不持有 SQLite 写锁。
function derive(password: string, salt: Uint8Array): Promise<Buffer> {
  return new Promise((accept, reject) => {
    scrypt(password, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, result) => error ? reject(error) : accept(result));
  });
}

function digest(token: string): Buffer {
  return createHash('sha256').update(token).digest();
}

// SQLite 会沿用主文件权限创建 WAL 和共享内存，重开旧库时也收紧既有文件权限。
function protectFiles(path: string): void {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  for (const suffix of ['', '-wal', '-shm']) {
    let fd: number;
    try {
      fd = openSync(path + suffix, constants.O_RDWR | constants.O_NOFOLLOW |
        (suffix ? 0 : constants.O_CREAT), 0o600);
    } catch (error) {
      if (suffix && (error as NodeJS.ErrnoException).code === 'ENOENT') continue;
      throw error;
    }
    try { fchmodSync(fd, 0o600); } finally { closeSync(fd); }
  }
}

export class Store {
  readonly db: DatabaseSync;
  private inTransaction = false;

  constructor(filename: string) {
    const path = filename === ':memory:' ? filename : resolve(filename);
    if (path !== ':memory:') protectFiles(path);
    this.db = new DatabaseSync(path);
    try {
      this.db.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON; PRAGMA trusted_schema = OFF;');
      const version = Number(this.db.prepare('PRAGMA user_version').get()!.user_version);
      if (version < 0 || version > migrations.length) throw new Error(`不支持的数据库版本 ${version}`);
      if (version < migrations.length) {
        if (path !== ':memory:' && this.db.prepare('SELECT 1 FROM sqlite_schema LIMIT 1').get()) {
          snapshot(this.db, path);
        }
        this.transaction(() => {
          for (const migration of migrations.slice(version)) this.db.exec(migration);
          this.db.exec(`PRAGMA user_version = ${migrations.length}`);
        });
      }
      this.db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;');
      this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
    } catch (error) {
      this.db.close();
      throw error;
    }
  }

  /** 不可跨 await。外层持有写锁，内层以保存点隔离可恢复的失败。 */
  transaction<T>(fn: () => T): T {
    if (isAsyncFunction(fn)) throw new TypeError('数据库事务必须同步执行');
    const nested = this.inTransaction;
    this.db.exec(nested ? 'SAVEPOINT nested' : 'BEGIN IMMEDIATE');
    this.inTransaction = true;
    try {
      const value = fn();
      if (value instanceof Promise) throw new TypeError('数据库事务必须同步执行');
      this.db.exec(nested ? 'RELEASE nested' : 'COMMIT');
      return value;
    } catch (error) {
      this.db.exec(nested ? 'ROLLBACK TO nested; RELEASE nested' : 'ROLLBACK');
      throw error;
    } finally {
      this.inTransaction = nested;
    }
  }

  private issue(id: string): string {
    const token = randomBytes(32).toString('base64url');
    this.db.prepare(`
      INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET token_hash = excluded.token_hash, expires_at = excluded.expires_at
    `).run(id, digest(token), Date.now() + sessionLifetime);
    return token;
  }

  async register(name: string, password: string, gender: unknown): Promise<string> {
    if (!isGender(gender)) throw new AuthError('请选择男角色或女角色');
    const account = credentials(name, password);
    const id = randomUUID(), salt = randomBytes(16);
    const hash = await derive(password, salt);
    return this.transaction(() => {
      const result = this.db.prepare(`
        INSERT INTO users (id, name, salt, password_hash, profile) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(name) DO NOTHING
      `).run(id, account, salt, hash, JSON.stringify(newProfile(account, gender)));
      if (!result.changes) throw new AuthError('账号已存在，请登录或更换账号', 409);
      return this.issue(id);
    });
  }

  async login(name: string, password: string): Promise<string> {
    const account = credentials(name, password);
    const row = this.db.prepare('SELECT id, salt, password_hash FROM users WHERE name = ?').get(account);
    // 未登记的账号也执行同一次散列，登录错误不区分账号与密码。
    const hash = await derive(password, row ? row.salt as Uint8Array : randomBytes(16));
    if (!row || !timingSafeEqual(hash, row.password_hash as Uint8Array)) {
      throw new AuthError('账号或密码错误', 401);
    }
    return this.issue(row.id as string);
  }

  authenticate(token: string): string {
    const row = typeof token === 'string' && /^[\w-]{43}$/.test(token)
      ? this.db.prepare('SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?')
        .get(digest(token), Date.now()) : undefined;
    if (!row) throw new AuthError('登录已失效，请重新登录', 401);
    return row.user_id as string;
  }

  logout(token: string): void {
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(digest(token));
  }

  profile(id: string): Profile {
    const row = this.db.prepare('SELECT profile FROM users WHERE id = ?').get(id);
    if (!row) throw new AuthError('账号不存在', 404);
    const saved = JSON.parse(row.profile as string);
    const current = upgradeProfile(saved);
    // Persist a valid upgrade once. Invalid saves fail before the original bytes are touched.
    if (current.version !== saved.version) this.save(id, current);
    return current;
  }

  save(id: string, profile: Profile): void {
    const result = this.db.prepare('UPDATE users SET profile = ? WHERE id = ?')
      .run(JSON.stringify(upgradeProfile(profile)), id);
    if (!result.changes) throw new AuthError('账号不存在', 404);
  }

  close(): void {
    if (this.db.isOpen) this.db.close();
  }
}
