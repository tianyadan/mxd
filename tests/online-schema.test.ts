import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/store';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { migrations, mysqlSchema } from '../server/schema';

test('各版 SQLite 升级后与新库及 MySQL 建表参考保持同名同序字段', t => {
  const dir=mkdtempSync(join(tmpdir(),'schema-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const columns = (db: DatabaseSync) => Object.fromEntries(
    db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all().map(({name}) =>
      [name, db.prepare('SELECT name FROM pragma_table_info(?) ORDER BY cid').all(String(name)).map(row=>row.name)]));
  const mysql = Object.fromEntries(Array.from(mysqlSchema.matchAll(/CREATE TABLE (\w+) \(([\s\S]*?)\n\) ENGINE/g),
    m => [m[1], Array.from(m[2]!.matchAll(/^  `?(\w+)`? (?:BIGINT|CHAR|VARCHAR|VARBINARY|LONGTEXT)\b/gm), c=>c[1])]));
  assert.equal(Object.keys(mysql).length,25);
  for (let version=0;version<=migrations.length;version++) {
    const path=join(dir,version+'.sqlite');
    const db=new DatabaseSync(path);
    try {
      for (const sql of migrations.slice(0,version)) db.exec(sql);
      db.exec('PRAGMA user_version='+version);
    } finally { db.close(); }
    const store=new Store(path);
    try {
      assert.deepEqual(columns(store.db),mysql);
      assert.equal(store.db.prepare('PRAGMA user_version').get()!.user_version,migrations.length);
    } finally { store.close(); }
  }
});
