import { migrations } from '../server/schema';
import { newPack } from '../assets/scripts/online/pack';
import { firstBoard } from '../assets/scripts/online/orbs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test, type TestContext } from 'node:test';
import { editProfile } from '../assets/scripts/online/progression';
import { seedPools, preview } from '../server/loot';
import { snapshot } from '../server/backup';
import { AuthError, Store } from '../server/store';

function fixture(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'moss-store-'));
  const file = join(dir, 'camp.sqlite');
  const stores: Store[] = [];
  t.after(() => {
    for (const store of stores) store.close();
    rmSync(dir, { recursive: true, force: true });
  });
  return {
    dir, file,
    open(path = file) {
      const store = new Store(path);
      stores.push(store);
      return store;
    },
  };
}

const status = (code: number) => (error: unknown) => error instanceof AuthError && error.status === code;

test('账号校验、重名竞态、独立盐、单端登录与令牌过期', async t => {
  const { open } = fixture(t);
  const store = open(':memory:');
  for (const name of [' ', '<script>', '超'.repeat(13)]) {
    await assert.rejects(store.register(name, 'abc123', 'female'), status(400));
  }
  for (const pass of ['12345', '      ', 'a'.repeat(129)]) {
    await assert.rejects(store.register('小苔', pass, 'female'), status(400));
  }
  const pass = '绿叶-123456';
  const registrations = await Promise.allSettled([
    store.register(' 林间Ａ ', pass, 'female'), store.register('林间a', pass, 'female'),
  ]);
  const ok = registrations.find(entry => entry.status === 'fulfilled');
  const duplicate = registrations.find(entry => entry.status === 'rejected');
  assert(ok && duplicate && status(409)(duplicate.reason));
  const first = ok.value, id = store.authenticate(first);
  const second = await store.register('星萤', pass, 'female');
  const other = store.authenticate(second);
  assert.notEqual(id, other);
  const users = store.db.prepare('SELECT salt, password_hash FROM users').all();
  assert.equal(users.length, 2);
  assert.notDeepEqual(users[0]!.salt, users[1]!.salt);
  assert.notDeepEqual(users[0]!.password_hash, users[1]!.password_hash);
  const session = store.db.prepare('SELECT token_hash FROM sessions WHERE user_id = ?').get(id)!;
  assert.deepEqual(Buffer.from(session.token_hash as Uint8Array), createHash('sha256').update(first).digest());
  await assert.rejects(store.login('林间A', '今晚下雨了啊'), status(401));
  await assert.rejects(store.login('未注册', pass), status(401));
  assert.equal(store.authenticate(first), id);
  const next = await store.login('林间A', pass);
  assert.throws(() => store.authenticate(first), status(401));
  store.logout(first);
  assert.equal(store.authenticate(next), id);
  store.logout(next);
  assert.throws(() => store.authenticate(next), status(401));
  assert.equal(store.authenticate(second), other);
  store.db.prepare('UPDATE sessions SET expires_at = ?').run(Date.now());
  assert.throws(() => store.authenticate(second), status(401));
  assert.throws(() => store.authenticate(''), status(401));
});

test('多人档案与回执同事务回滚，拒绝无效存档，重开后仍按用户隔离', async t => {
  const { open } = fixture(t);
  const store = open();
  const tokenA = await store.register('甲', '123456', 'female'), tokenB = await store.register('乙', '123456', 'female');
  const a = store.authenticate(tokenA), b = store.authenticate(tokenB);
  const before = store.profile(a), after = { ...before, gold: before.gold + 33 };
  const other = store.profile(b);
  store.db.exec('CREATE TABLE receipts (player TEXT PRIMARY KEY REFERENCES users(id)) STRICT');
  const grant = store.db.prepare('INSERT INTO receipts VALUES (?)');
  assert.throws(() => store.transaction(() => {
    store.save(a, after);
    grant.run(a);
    store.save(b, { ...other, pollen: other.pollen + 100 });
    grant.run('未登记的玩家');
  }), /FOREIGN KEY/);
  assert.deepEqual(store.profile(a), before);
  assert.deepEqual(store.profile(b), other);
  assert.equal(store.db.prepare('SELECT * FROM receipts').get(), undefined);
  assert.throws(() => store.transaction(async () => store.save(a, after)), /同步/);
  assert.throws(() => store.save(a, { ...before, gold: -1 }));
  assert.deepEqual(store.profile(a), before);
  store.transaction(() => {
    grant.run(a);
    store.save(a, after);
    assert.throws(() => store.transaction(() => {
      store.save(b, { ...other, gold: 0 });
      grant.run(a);
    }), /UNIQUE/);
  });
  store.close();
  const restart = open();
  assert.deepEqual(restart.profile(restart.authenticate(tokenA)), after);
  assert.deepEqual(restart.profile(restart.authenticate(tokenB)), other);
  assert.equal(restart.db.prepare('SELECT player FROM receipts').get()?.player, a);
  restart.db.prepare('UPDATE users SET profile = ? WHERE id = ?').run('{"version":999}', b);
  assert.throws(() => restart.profile(b), /版本/);
  assert.equal(restart.db.prepare('SELECT profile FROM users WHERE id = ?').get(b)?.profile, '{"version":999}');
});

test('热备脚本从 WAL 恢复已提交的数据，不读取进行中的事务，也不覆盖备份', async t => {
  const { open, file, dir } = fixture(t);
  const live = open();
  assert.equal(live.db.prepare('PRAGMA journal_mode').get()?.journal_mode, 'wal');
  live.db.exec('PRAGMA wal_autocheckpoint = 0');
  const pass = '1234abcd', account = '暖灯';
  const token = await live.register(account, pass, 'female');
  const id = live.authenticate(token), profile = live.profile(id);
  const backup = join(dir, '快照.sqlite');
  live.transaction(() => {
    live.save(id, { ...profile, gold: 77 });
    const saved = execFileSync(process.execPath, ['--import', 'tsx', 'server/backup.ts', backup], {
      env: { ...process.env, MOSS_DB: file }, encoding: 'utf8',
    });
    assert.equal(saved.trim(), backup);
  });
  assert.equal(live.profile(id).gold, 77);
  if (process.platform !== 'win32') {
    for (const path of [file, file + '-wal', file + '-shm', backup]) {
      assert.equal(statSync(path).mode & 0o777, 0o600);
    }
  }
  assert.throws(() => snapshot(live.db, file, backup), /EEXIST/);
  const recovered = open(backup);
  assert.deepEqual(recovered.profile(recovered.authenticate(token)), profile);
  assert.equal(recovered.authenticate(await recovered.login(account, pass)), id);
  assert.equal(live.authenticate(token), id);
});

test('版本过高拒绝打开，迁移前备份，迁移失败保留原库', t => {
  const { dir, file, open } = fixture(t);
  const original = new DatabaseSync(file);
  original.exec("CREATE TABLE sessions (marker TEXT); INSERT INTO sessions VALUES ('旧数据'); PRAGMA user_version=999");
  original.close();
  assert.throws(() => open(), /不支持的数据库版本/);
  const reset = new DatabaseSync(file);
  reset.exec('PRAGMA user_version = 0');
  reset.close();
  assert.throws(() => open(), /already exists/);
  const folder = join(dir, 'backups');
  const backups = readdirSync(folder);
  assert.equal(backups.length, 1);
  for (const path of [file, join(folder, backups[0]!)]) {
    const db = new DatabaseSync(path, { readOnly: true });
    try {
      assert.equal(db.prepare('PRAGMA user_version').get()?.user_version, 0);
      assert.equal(db.prepare('SELECT marker FROM sessions').get()?.marker, '旧数据');
      assert.equal(db.prepare("SELECT name FROM sqlite_schema WHERE name = 'users'").get(), undefined);
    } finally { db.close(); }
  }
});

test('1.5 升级前自动备份，v2 套装与成绩迁入简单档，重复登录不重发', async t => {
  const { open, dir, file } = fixture(t);
  const first = open();
  const id = first.authenticate(await first.register('橘猫','abc123', 'female'));
  const old = {
    ...first.profile(id), version:2, gold:1087, outfits:['01','04'], outfit:'04',
    cleared:{ 'first-seed': { stars:2, bestRounds:11 } },
  } as Record<string, unknown>;
  const legacyKeys = ['version','name','level','xp','gold','sand','stones','pollen','weapon','offhand',
    'outfit','pet','weapons','offhands','outfits','pets','shards','cleared'];
  for(const key of Object.keys(old)) if(!legacyKeys.includes(key)) delete old[key];
  first.db.prepare('UPDATE users SET profile=? WHERE id=?').run(JSON.stringify(old),id);
  first.db.exec('ALTER TABLE results DROP COLUMN difficulty; PRAGMA user_version=2');
  first.db.prepare("INSERT INTO results VALUES (?, 'old', 'first-seed', 1,2,11, '旧奖励', 1)").run(id);
  first.close();
  const migrated = open();
  const p = migrated.profile(id);
  assert.equal(p.version,9);
  assert.equal(p.gold,1087);
  assert.equal(p.outfit,'04');
  assert.deepEqual(p.cleared,old.cleared);
  assert.equal(migrated.db.prepare('SELECT difficulty FROM results').get()!.difficulty,'easy');
  assert.equal(migrated.db.prepare("SELECT json_extract(profile,'$.version') AS n FROM users").get()!.n,9);
  const backups = readdirSync(join(dir,'backups'));
  assert.equal(backups.length,1);
  const saved = new DatabaseSync(join(dir,'backups',backups[0]!),{readOnly:true});
  try {
    assert.deepEqual(JSON.parse(saved.prepare('SELECT profile FROM users').get()!.profile as string), old);
  } finally {saved.close();}
  migrated.close();
  const again = open(file);
  assert.deepEqual(again.profile(id),p);
  assert.equal(again.db.prepare('SELECT count(*) AS n FROM ledger').get()!.n,0);
});

test('v3 角色升级前备份原库，新版读取后保留已购脸型和原有属性，重启不重复迁移', async t => {
  const { open, dir } = fixture(t);
  const first = open();
  const id = first.authenticate(await first.register('飞羽', 'abc123', 'female'));
  const { gender, ...p } = first.profile(id);
  const { faceType, ...appearance } = p.look;
  const look = { ...appearance, eyes:'05', brows:'02', mouth:'01', eyeColor:'06' };
  const old = { ...p, version:3, look, looks:[look,null,null], pollen:347,
    wardrobe:[...p.wardrobe.map(k=>k.replace('faceType:', 'eyes:')), 'eyes:05', 'brows:02','mouth:01','eyeColor:06'] };
  first.db.prepare('UPDATE users SET profile=? WHERE id=?').run(JSON.stringify(old), id);
  first.db.exec('PRAGMA user_version=3');
  first.close();
  const current = open();
  const after = current.profile(id);
  assert.equal(after.gender, null);
  assert.equal(after.look.faceType, '05');
  assert.equal(after.pollen, 347);
  assert(after.wardrobe.includes('faceType:05'));
  current.close();
  assert.deepEqual(open().profile(id),after);
  const files = readdirSync(join(dir,'backups'));
  assert.equal(files.length,1);
  const backup = new DatabaseSync(join(dir,'backups',files[0]!),{readOnly:true});
  try {
    assert.equal(backup.prepare('PRAGMA user_version').get()?.user_version,3);
    assert.deepEqual(JSON.parse(backup.prepare('SELECT profile FROM users WHERE id=?').get(id)?.profile as string),old);
  } finally { backup.close(); }
});

test('v4 背包升级保留搭配和强化，重启后不再补礼盒，缺失 v5 背包时拒绝重置', async t => {
  const {open,dir}=fixture(t);
  const store=open();
  const id=store.authenticate(await store.register('紫云','abc123','male'));
  const { pack, trade, diamonds, ...old }=store.profile(id);
  old.version=4;
  old.sand=18;
  old.weapons['01']!.level=8;
  old.looks[1]={...old.look,skin:'02'};
  store.db.prepare('UPDATE users SET profile=? WHERE id=?').run(JSON.stringify(old),id);
  store.db.exec('PRAGMA user_version=4');
  store.close();
  const next=open();
  const migrated=next.profile(id);
  assert.deepEqual(migrated,{...old,version:9,pack:{...newPack(),gift:1},diamonds:0,trade:{...trade,bound:{}}});
  editProfile(migrated,{type:'use',id:'gift'});
  editProfile(migrated,{type:'craft',id:'pendant'});
  editProfile(migrated,{type:'wear',slot:'necklace',id:'pendant'});
  next.save(id,migrated);
  next.close();
  const restart=open();
  assert.deepEqual(restart.profile(id),migrated);
  assert.equal(readdirSync(join(dir,'backups')).length,1);
  restart.db.prepare('UPDATE users SET profile=? WHERE id=?').run(JSON.stringify({...old,version:5}),id);
  assert.throws(()=>restart.profile(id),/不完整/);
});

test('v5 已穿戴饰品升级后原位保留，异纹与独立强化可跨 SQLite 重启', async t=>{
  const {open,dir}=fixture(t);
  const db=open();
  const id=db.authenticate(await db.register('雾海','abc123','female'));
  const old=db.profile(id);
  old.pack=newPack(); // 旧角色没有注册教学发放的军衔
  old.trade.bound={}; // v5 没有分堆记录
  old.pack.gift=1;old.sand=2;
  editProfile(old,{type:'use',id:'gift'});
  editProfile(old,{type:'wear',id:'ruby',slot:'ring1'});
  const {instances,...pack}=old.pack;
  db.db.prepare('UPDATE users SET profile=? WHERE id=?').run(JSON.stringify({...old,version:5,pack}),id);
  db.db.exec('PRAGMA user_version=5');
  db.close();
  const next=open();
  const migrated=next.profile(id);
  assert.deepEqual(migrated,old);
  editProfile(migrated,{type:'craft',id:'ruby'});
  editProfile(migrated,{type:'temper',id:'ruby-2'});
  editProfile(migrated,{type:'wear',id:'ruby-2',slot:'ring2'});
  next.save(id,migrated);
  next.close();
  const restart=open();
  assert.deepEqual(restart.profile(id),migrated);
  assert.equal(readdirSync(join(dir,'backups')).length,1);
});

test('从 v7 旧库升级前保留原始经验、双饰品和卡池，重启不重复折算', async t => {
  const {open,dir}=fixture(t);
  const old=open();
  const id=old.authenticate(await old.register('星湾','abc123','female'));
  const profile=old.profile(id);
  profile.pack.gift=1;profile.sand=2;
  editProfile(profile,{type:'use',id:'gift'});
  editProfile(profile,{type:'craft',id:'ruby'});
  editProfile(profile,{type:'temper',id:'ruby-2'});
  const {xpPotions,...pack}=profile.pack;
  const raw=JSON.stringify({...profile,pack,version:6,level:7,xp:110});
  old.db.prepare('UPDATE users SET profile=? WHERE id=?').run(raw,id);
  const legacy = [
    {key:'gold',count:15,weight:55},{key:'gold',count:30,weight:20},
    {key:'sand',count:2,weight:20},{key:'stones',count:1,weight:5},
  ];
  old.db.prepare('INSERT INTO loot_pools(dungeon,stage,revision,entries,updated) VALUES (?,1,1,?,?)')
    .run('first-seed',JSON.stringify(legacy),0);
  old.db.exec('PRAGMA user_version=7');
  old.close();
  const current=open();
  const migrated=current.profile(id);
  assert.equal(migrated.level,7);
  assert.equal(migrated.xp,300);
  seedPools(current);
  assert(!preview(current,'first-seed')[0]!.some(p=>p.name==='金币'));
  assert.equal(current.db.prepare("SELECT count(*) AS n FROM loot_pools WHERE dungeon='first-seed' AND stage=1").get()?.n,2);
  assert.deepEqual(migrated.pack,profile.pack);
  const folder=join(dir,'backups');
  const [name]=readdirSync(folder);
  const backup=new DatabaseSync(join(folder,name!),{readOnly:true});
  try {
    assert.equal(backup.prepare('PRAGMA user_version').get()?.user_version,7);
    assert.equal(backup.prepare('SELECT entries FROM loot_pools').get()?.entries,JSON.stringify(legacy));
    assert.equal(backup.prepare('SELECT profile FROM users WHERE id=?').get(id)?.profile,raw);
  } finally { backup.close(); }
  current.close();
  assert.deepEqual(open().profile(id),migrated);
  assert.equal(readdirSync(folder).length,1);
});

test('v8 营地迁移按累计经验只换算一次等级，保留货币、旧药剂与管理员自定义卡池', async t=>{
  const {open,dir}=fixture(t);
  const old=open();
  const id=old.authenticate(await old.register('木梨','abc123','male'));
  const {trade,diamonds,...v7}=old.profile(id);
  for(const w of Object.values(v7.weapons)) delete w.bound;
  v7.version=7;
  v7.weapon='01'; delete v7.weapons['16'];
  v7.level=23;
  v7.xp=104303;
  v7.pollen=704;
  v7.pack.xpPotions=3;
  const raw=JSON.stringify(v7);
  old.db.prepare('UPDATE users SET profile=? WHERE id=?').run(raw,id);
  const pool=JSON.stringify([{key:'potion',count:3,weight:1}]);
  old.db.prepare('INSERT INTO loot_pools(dungeon,stage,revision,entries,updated) VALUES (?,1,4,?,?)')
    .run('first-seed',pool,0);
  old.db.exec('PRAGMA user_version=8');
  old.close();
  const current=open();
  seedPools(current);
  const p=current.profile(id);
  v7.weapons['01']!.bound=true;
  assert.deepEqual(p,{...v7,orbs:firstBoard(),version:9,level:37,xp:78313,trade:{...trade,bound:{}},diamonds:0});
  assert.equal(current.db.prepare("SELECT entries FROM loot_pools WHERE dungeon='first-seed' AND stage=1 ORDER BY revision DESC").get()?.entries,pool);
  assert.equal(current.db.prepare('PRAGMA user_version').get()?.user_version,migrations.length);
  current.close();
  const folder=join(dir,'backups');
  const files=readdirSync(folder);
  assert.equal(files.length,1);
  const backup=new DatabaseSync(join(folder,files[0]!),{readOnly:true});
  try { assert.equal(backup.prepare('SELECT profile FROM users WHERE id=?').get(id)?.profile,raw); }
  finally { backup.close(); }
  assert.deepEqual(open().profile(id),p);
});

test('v9 库内离线角色批量重算等级，回收宠物，绑定身上装备，超量备用武器进寄存信',async t=>{
  const {open,dir}=fixture(t);
  const old=open(), ids:string[]=[];
  for(const [i,xp] of [120,1200].entries()) {
    const id=old.authenticate(await old.register('旧旅人'+i,'abc123','male'));
    ids.push(id);
    const v8=old.profile(id);
    v8.pack=newPack();
    v8.version=8;v8.xp=xp;
    v8.weapon='01'; delete v8.weapons['16'];
    v8.pet='01';v8.pets['01']={level:6,xp:70,active:1,stars:2};
    v8.weapons['01']!.bound=false;
    v8.trade.reserve=Array.from({length:76},()=>({key:'weapon:01',bound:false,count:1,level:5}));
    old.db.prepare('UPDATE users SET profile=? WHERE id=?').run(JSON.stringify(v8),id);
  }
  old.db.exec('PRAGMA user_version=9');
  old.close();
  const current=open();
  const raw=current.db.prepare('SELECT profile FROM users ORDER BY name').all().map(r=>JSON.parse(String(r.profile)));
  assert.deepEqual(raw.map(p=>[p.level,p.xp]),[[2,20],[6,160]]);
  assert(raw.every(p=>p.version===9 && p.pet==='' && !Object.keys(p.pets).length && p.weapons['01'].bound &&
    p.trade.reserve.length===74));
  const mail=current.db.prepare('SELECT * FROM letters JOIN letter_expiry ON id=letter').all();
  assert.equal(mail.length,2);
  assert(mail.every(m=>JSON.parse(String(m.attachments)).length===2));
  assert.equal(readdirSync(join(dir,'backups')).length,1);
  current.close();
  const again=open();
  assert.deepEqual(ids.map(id=>again.profile(id)),raw);
  assert.equal(again.db.prepare('SELECT count(*) n FROM letters').get()?.n,2);
});
