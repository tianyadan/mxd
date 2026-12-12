import { randomUUID } from 'node:crypto';
import { closeSync, mkdirSync, openSync, unlinkSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// VACUUM INTO 读取已提交的一致快照，包含尚未合并回主文件的 WAL 数据。
export function snapshot(db: DatabaseSync, source: string, destination?: string): string {
  const target = resolve(destination ?? join(dirname(source), 'backups',
    `${basename(source)}.${Date.now()}.${randomUUID()}.sqlite`));
  mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
  closeSync(openSync(target, 'wx', 0o600));
  try {
    db.prepare('VACUUM INTO ?').run(target);
    const copy = new DatabaseSync(target, { readOnly: true });
    try {
      if (copy.prepare('PRAGMA quick_check').get()?.quick_check !== 'ok' ||
          copy.prepare('PRAGMA foreign_key_check').get()) throw new Error('备份完整性校验失败');
    } finally { copy.close(); }
    return target;
  } catch (error) {
    unlinkSync(target);
    throw error;
  }
}
