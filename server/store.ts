import { catalogFor, until } from './catalog';
import { migrateOverflow } from './overflow';
import { migrations } from './schema';
import { isGender } from '../assets/scripts/online/look';
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { closeSync, constants, fchmodSync, mkdirSync, openSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isAsyncFunction } from 'node:util/types';
import type { Attachment } from '../assets/scripts/online/market';
import { addOrnament } from '../assets/scripts/online/pack';
import { bindStarter, receive } from './trade';
import { newProfile, nicknameOf, upgradeProfile, type Profile } from '../assets/scripts/online/progression';
import { snapshot } from './snapshot';

export const recordHash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export class AuthError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = 'AuthError';
  }
}

export const rememberedSeconds = 30 * 24 * 60 * 60;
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
          // Apply the new cumulative XP curve and retire active pets for all
          // existing online accounts, including users who never log back in.
          if(version<10) {
            const old=this.db.prepare("SELECT id,profile FROM users WHERE json_extract(profile,'$.version') BETWEEN 1 AND 8");
            const save=this.db.prepare('UPDATE users SET profile=? WHERE id=?');
            for(const row of old.all()) {
              const next=upgradeProfile(JSON.parse(String(row.profile)));
              migrateOverflow(this,String(row.id),next,catalogFor(this).data.items);
              save.run(JSON.stringify(next),row.id!);
            }
          }
          if(version<17) this.migrateAccounts();
          this.db.exec(`PRAGMA user_version = ${migrations.length}`);
        });
      }
      this.db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;');
      this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
      this.db.prepare('DELETE FROM remembered_logins WHERE expires_at <= ?').run(Date.now());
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

  // Only pre-registration-split users lack this row. Creating it and granting
  // the card in the schema transaction makes retries and restarts idempotent.
  private migrateAccounts() {
    const users=this.db.prepare(`SELECT id,name,profile FROM users
      WHERE NOT EXISTS (SELECT 1 FROM login_accounts WHERE user_id=users.id)`);
    const link=this.db.prepare('INSERT INTO login_accounts(user_id,account) VALUES (?,?)');
    const items=catalogFor(this).data.items;
    for(const row of users.all()) {
      const id=String(row.id), account=String(row.name);
      link.run(id,account);
      const profile=upgradeProfile({...JSON.parse(String(row.profile)),name:account});
      const excess:Attachment[]=[];
      receive(profile,items,{key:'renameCard',count:1,bound:true},excess);
      this.save(id,profile);
      // No expiry on this once-per-account gift if the old bag was full.
      if(excess.length) {
        const letter=randomUUID();
        this.db.prepare(`INSERT INTO letters(id,recipient,sender,nonce,fingerprint,subject,body,attachments,created)
          VALUES(?,?,?,?,?,?,?,?,?)`).run(letter,id,'system',letter.replace(/-/g,''),recordHash(excess),'改名卡赠礼',
          '你的背包已满。请腾出道具格后领取，可在背包点击昵称旁的笔修改昵称，原登录账号保持不变。',JSON.stringify(excess),Date.now());
      }
    }
  }

  private issue(id: string): string {
    if(until(this,id,'login')) throw new AuthError('账号暂时被限制登录',403);
    const token = randomBytes(32).toString('base64url');
    this.db.prepare(`
      INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET token_hash = excluded.token_hash, expires_at = excluded.expires_at
    `).run(id, digest(token), Date.now() + sessionLifetime);
    return token;
  }

  async register(name: string, password: string, gender: unknown, nickname?:unknown): Promise<string> {
    if (!isGender(gender)) throw new AuthError('请选择男角色或女角色');
    const account = credentials(name, password);
    // Old clients omitted nickname. An explicitly blank nickname is invalid.
    let display:string;
    try { display=nicknameOf(nickname===undefined?account:nickname); }
    catch(error) { throw new AuthError((error as Error).message); }
    const id = randomUUID(), salt = randomBytes(16);
    const hash = await derive(password, salt);
    return this.transaction(() => {
      if(this.db.prepare('SELECT 1 FROM login_accounts WHERE account=?').get(account))
        throw new AuthError('账号已存在，请登录或更换账号',409);
      const profile=bindStarter(newProfile(display,gender));
      addOrnament(profile.pack,'rank');
      profile.pack.instances.rank!.bound=true;
      const result = this.db.prepare(`
        INSERT INTO users (id, name, salt, password_hash, profile) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(name) DO NOTHING
      `).run(id, display, salt, hash, JSON.stringify(profile));
      if (!result.changes) throw new AuthError('昵称已被使用，请换一个',409);
      this.db.prepare('INSERT INTO login_accounts(user_id,account) VALUES (?,?)').run(id,account);
      this.db.prepare('INSERT INTO journeys(user_id) VALUES (?)').run(id);
      return this.issue(id);
    });
  }

  async login(name: string, password: string): Promise<string> {
    const account = credentials(name, password);
    const row = this.db.prepare('SELECT id,salt,password_hash FROM users JOIN login_accounts ON user_id=id WHERE account=?').get(account);
    // 未登记的账号也执行同一次散列，登录错误不区分账号与密码。
    const hash = await derive(password, row ? row.salt as Uint8Array : randomBytes(16));
    if (!row || !timingSafeEqual(hash, row.password_hash as Uint8Array)) {
      throw new AuthError('账号或密码错误', 401);
    }
    return this.issue(row.id as string);
  }

  // A device credential never authorizes a game API. Only an explicit login
  // for this same account can exchange it for the usual single session.
  remembered(token:string) {
    if (!token || token.length!==43) return undefined;
    return this.db.prepare(`SELECT r.user_id AS id,a.account AS name FROM remembered_logins r JOIN login_accounts a USING(user_id)
      WHERE r.token_hash=? AND r.expires_at>?`).get(digest(token),Date.now()) as {id:string;name:string}|undefined;
  }

  loginRemembered(token:string,name:unknown) {
    const saved=this.remembered(token);
    if (!saved || typeof name!=='string' || saved.name.toLowerCase()!==name.trim().normalize('NFKC').toLowerCase())
      throw new AuthError('记住的密码已失效，请重新输入密码',401);
    return this.issue(saved.id);
  }

  remember(id:string) {
    const token=randomBytes(32).toString('base64url');
    this.db.prepare('INSERT INTO remembered_logins(token_hash,user_id,expires_at) VALUES (?,?,?)')
      .run(digest(token),id,Date.now()+rememberedSeconds*1000);
    return token;
  }

  forget(token:string) {
    if (token) this.db.prepare('DELETE FROM remembered_logins WHERE token_hash=?').run(digest(token));
  }

  revokeLogins(id:string) {
    this.db.prepare('DELETE FROM sessions WHERE user_id=?').run(id);
    this.db.prepare('DELETE FROM remembered_logins WHERE user_id=?').run(id);
  }

  sessionOwner(token: string): string | undefined {
    const row = typeof token === 'string' && /^[\w-]{43}$/.test(token)
      ? this.db.prepare('SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?')
        .get(digest(token), Date.now()) : undefined;
    return row?.user_id as string | undefined;
  }

  authenticate(token: string): string {
    const id = this.sessionOwner(token);
    if (!id) throw new AuthError('登录已失效，请重新登录', 401);
    return id;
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
    if (current.version !== saved.version || saved.vipLevel !== undefined) this.save(id, current);
    const tunes=catalogFor(this).tuning;
    if(Object.keys(tunes).length) current.tuning=tunes;
    return current;
  }

  save(id: string, profile: Profile): void {
    const {tuning,...saved}=upgradeProfile(profile);
    const result = this.db.prepare('UPDATE users SET profile = ? WHERE id = ?')
      .run(JSON.stringify(saved), id);
    if (!result.changes) throw new AuthError('账号不存在', 404);
  }

  close(): void {
    if (this.db.isOpen) this.db.close();
  }
}
