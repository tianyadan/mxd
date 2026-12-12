import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { snapshot } from './snapshot';
export { snapshot };

// npm run backup -- [新文件路径]。备份时不启动游戏服务、不迁移源库。
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const path = resolve(process.env.MOSS_DB ?? 'data/moss.sqlite');
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    db.exec('PRAGMA busy_timeout = 5000; PRAGMA trusted_schema = OFF;');
    console.log(snapshot(db, path, process.argv[2]));
  } finally { db.close(); }
}
