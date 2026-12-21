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
    m => [m[1], Array.from(m[2]!.matchAll(/^  `?(\w+)`? (?:BIGINT|CHAR|VARCHAR|VARBINARY|LONGTEXT|MEDIUMBLOB)\b/gm), c=>c[1])]));
  assert.equal(Object.keys(mysql).length,36);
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

test('管理台 VIP 操作编号全服唯一，普通账本编号仍按玩家隔离',t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const insert=store.db.prepare("INSERT INTO ledger VALUES(?,?,'{}','{}','{}',0)");
  for(const id of ['first','second']) {
    store.db.prepare("INSERT INTO users VALUES(?,?,zeroblob(16),zeroblob(32),'{}')").run(id,id);
    insert.run(id,'battle:42');
  }
  insert.run('first','vip-admin:42');
  assert.throws(()=>insert.run('second','vip-admin:42'),/UNIQUE/);
});

test('旧竞技结算按场次导入胜率，只导入有明确胜负的真人记录',t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const version=migrations.findIndex(sql=>sql.includes('CREATE TABLE IF NOT EXISTS duel_records'));
  assert.ok(version>0);
  for(const sql of migrations.slice(0,version)) db.exec(sql);
  db.exec("INSERT INTO users VALUES('u','小雪',zeroblob(16),zeroblob(32),'{}')");
  const insert=db.prepare("INSERT INTO ledger VALUES('u',?,?,'{}','{}',0)");
  const result=(won:boolean)=>JSON.stringify({kind:'duel-settlement',won,revision:1,xp:120,gold:1000});
  insert.run('duel:round-1',result(true));
  insert.run('duel:round-2',result(false));
  insert.run('duel:round-3','{"kind":"duel-settlement"}');
  insert.run('duel:round-4','broken');
  insert.run('duel:round-5','{"won":true}');
  insert.run('flip:round-1:0:1',result(true));
  const migration=migrations[version]!;
  db.exec(migration);
  db.exec(migration);
  const rows=db.prepare('SELECT * FROM duel_records ORDER BY match_id').all();
  assert.deepEqual(rows.map(r=>[r.user_id,r.match_id,r.won]),[['u','round-1',1],['u','round-2',0]]);
});
