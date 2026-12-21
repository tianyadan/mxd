import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { WebSocket } from 'ws';
import { CONTENT_VERSION, type Command, type Envelope, type Snapshot } from '../assets/scripts/online/protocol';
import type { QuestBoard } from '../assets/scripts/online/quests';
import { gameServer } from '../server/http';
import { Store } from '../server/store';
import { onVictory } from '../server/quests';

async function fixture(t: TestContext, onDisk = false) {
  const dir = mkdtempSync(join(tmpdir(), 'moss-http-'));
  const root = join(dir, 'public');
  mkdirSync(root);
  writeFileSync(join(root, 'index.html'), '<h1>星轨序章</h1>');
  const database = onDisk ? join(dir, 'test.sqlite') : ':memory:';
  const { server, stop } = gameServer(database, root);
  t.after(async () => {
    const closed = once(server, 'close');
    stop();
    await closed;
    rmSync(dir, { recursive: true, force: true });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert(address && typeof address !== 'string');
  const { port } = address;
  const origin = 'http://127.0.0.1:' + port;

  function client(initial?: Map<string,string>) {
    // Node fetch does not maintain a cookie jar. Each client keeps its own session.
    const cookies = new Map(initial);
    const header = () => [...cookies].map(([key, value]) => key + '=' + value).join('; ');
    async function request(route: string, data?: object, status = 200) {
      const response = await fetch(origin + '/api/' + route, {
        method: data ? 'POST' : 'GET',
        headers: { origin, cookie: header(), 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(data),
      });
      const body = await response.json();
      assert.equal(response.status, status, route + ' ' + JSON.stringify(body));
      assert.equal(response.headers.get('cache-control'), 'no-store');
      if (status >= 400) assert.equal(typeof body.error, 'string');
      for (const set of response.headers.getSetCookie()) {
        assert.match(set, /^moss(?:_remember)?=/);
        assert.match(set, /; HttpOnly/);
        assert.match(set, /; SameSite=Strict/);
        if (route === 'logout') assert.match(set, /^moss=; .*Max-Age=0;/);
        const [key, value] = set.split(';')[0]!.split('=');
        if (key === 'moss_remember') {
          assert.match(set, /; Path=\/api;/);
          assert.match(set, value ? /; Max-Age=2592000;/ : /; Max-Age=0;/);
        }
        if (value) cookies.set(key!, value);
        else cookies.delete(key!);
      }
      return body;
    }
    async function snapshot(route = 'state', data?: object): Promise<Snapshot> {
      const state = await request(route, data);
      assert.equal(state.version, CONTENT_VERSION);
      assert(state.self && state.profileKey);
      return state;
    }
    async function live() {
      const socket = new WebSocket('ws://127.0.0.1:' + port + '/api/live', { origin, headers: { cookie: header() } });
      await once(socket, 'open', { signal: AbortSignal.timeout(5000) });
      return socket;
    }
    return { request, snapshot, live, cookies };
  }
  return { dir, root, origin, client, database };
}

function envelope(state: Snapshot, command: Command): Envelope {
  return {
    version: state.version, room: state.room?.code ?? '', revision: state.room?.revision ?? 0,
    nonce: randomUUID(), command,
  };
}

test('任务接口按账号和周期手动领取，重复查看无副作用，并发请求只提交一笔',async t=>{
  const {client,database}=await fixture(t,true);
  const first=client(),other=client(),claim={id:'easy-first-seed',period:0};
  await first.request('quests',claim,401);
  const initial=await first.snapshot('register',{name:'手动领奖',password:'forest-123',gender:'female'});
  await other.snapshot('register',{name:'另一名玩家',password:'forest-123',gender:'male'});
  await first.request('quests',claim,400);
  const store=new Store(database);
  try {
    store.transaction(()=>onVictory(store,initial.self,initial.profile,'first-seed','easy',Date.now()));
  } finally {store.close();}
  await other.request('quests',claim,400);
  await first.request('quests',{...claim,items:[]},400);
  await first.request('quests',{...claim,period:1},400);
  for(let i=0;i<2;i++) {
    const board:QuestBoard=await first.request('quests');
    assert.equal(board.quests.find(q=>q.id===claim.id)?.status,'claimable');
    assert.equal(board.quests.find(q=>q.id==='first-duel')?.status,'active');
    const state=await first.snapshot();
    assert.deepEqual(state.profile,initial.profile);
    assert.equal(state.questClaimable,1);
  }
  const race=await Promise.all([first.request('quests',claim),first.request('quests',claim)]);
  assert.equal(race.filter(r=>r.claimed).length,1);
  for(const r of race) {
    assert.equal(r.state.questClaimable,0);
    assert.equal(r.state.profile.gold,initial.profile.gold+1060);
    assert.equal(r.state.profile.xp,30);
    assert.equal(r.state.profile.sand,initial.profile.sand+5);
    assert.equal((r.board as QuestBoard).quests.find(q=>q.id===claim.id)?.status,'done');
  }
  assert.equal((await other.snapshot()).questClaimable,0);
});

test('重登保留进度，接管与注销均使旧会话失效并关闭实时连接', async t => {
  const { client } = await fixture(t);
  const original = client(), replacement = client();
  const credentials = { name: '青苔', password: '新芽-123456' };
  await original.request('state', undefined, 401);
  await original.request('drops/first-seed', undefined, 401);
  for (const gender of [undefined, 'x', 0, null, true, ['female']]) {
    await original.request('register', { ...credentials, gender }, 400);
  }
  const start = await original.snapshot('register', { ...credentials, gender:'male' });
  assert.equal(start.profile.gender, 'male');
  await original.request('drops/missing',undefined,404);
  const drops=await original.request('drops/sand-workshop');
  assert.equal(drops.length,2);
  assert.equal(drops[1][0].chance,.00001);
  assert.equal(drops[1][0].name,'星翎回环');
  assert.equal(drops[1][0].owner,undefined);
  const edit = envelope(start, {
    type: 'edit', profileKey: start.profileKey, action: { type:'checkout',revision:0,lines:[{key:'material:sand',count:1}] },
  });
  const edited = await original.snapshot('command', edit);
  assert(edited.profile.gold < start.profile.gold);
  assert.deepEqual((await original.snapshot('command', edit)).profile, edited.profile);
  await replacement.request('login', { ...credentials, password: '错误-123456' }, 401);
  const first = await original.live();
  const [[code], restored] = await Promise.all([
    once(first, 'close', { signal: AbortSignal.timeout(5000) }),
    replacement.snapshot('login', credentials),
  ]);
  assert.equal(code, 4001);
  assert.equal(restored.self, start.self);
  assert.deepEqual(restored.profile, edited.profile);
  await original.request('state', undefined, 401);
  await original.request('drops/first-seed', undefined, 401);
  await original.request('command', edit, 401);
  const second = await replacement.live();
  const [[logoutCode], receipt] = await Promise.all([
    once(second, 'close', { signal: AbortSignal.timeout(5000) }),
    replacement.request('logout', {}),
  ]);
  assert.equal(logoutCode, 4001);
  assert.deepEqual(receipt, { ok: true });
  await replacement.request('state', undefined, 401);
});

test('双客户端持有独立档案，密码房通过实时通知同步，再分别加载进入同一战局', async t => {
  const { client } = await fixture(t);
  const host = client(), guest = client();
  const a = await host.snapshot('register', { name: '秋叶', gender:'male', password: 'forest-123' });
  const b = await guest.snapshot('register', { name: '飞萤', gender:'female', password: 'light-456' });
  assert.notEqual(a.self, b.self);
  assert.equal(a.profile.gender, 'male');
  assert.equal(b.profile.gender, 'female');
  assert.notEqual(a.profile.look.faceType, b.profile.look.faceType);
  assert.notEqual(a.profile.look.top, b.profile.look.top);
  const changed = await host.snapshot('command', envelope(a, {
    type: 'edit', profileKey: a.profileKey, action: { type:'checkout',revision:0,lines:[{key:'material:sand',count:1}] },
  }));
  assert.notEqual(changed.profile.gold, b.profile.gold);
  assert.deepEqual((await guest.snapshot()).profile, b.profile);

  const socket = await host.live();
  const password = '萤火相伴';
  const created = await host.snapshot('command', envelope(changed, {
    type: 'create', dungeon: 'first-seed', practice: false, stage: 1, solo: false, password,
  }));
  assert(created.room);
  const { code } = created.room;
  assert.match(code, /^\d{5}$/);
  assert.equal(created.room.owner, a.self);
  assert(!('secret' in created.room));
  const lobby = await guest.snapshot();
  assert.equal(lobby.room, null);
  assert.equal(lobby.rooms[0]?.code, code);
  assert.equal(lobby.rooms[0]?.locked, true);
  assert(!JSON.stringify(lobby.rooms).includes(password));
  await guest.request('command', envelope(lobby, { type: 'join', code, password: '错误' }), 403);
  assert.equal((await guest.snapshot()).room, null);

  const [[message], joined] = await Promise.all([
    once(socket, 'message', { signal: AbortSignal.timeout(5000) }),
    guest.snapshot('command', envelope(lobby, { type: 'join', code, password })),
  ]);
  assert.equal(message.toString(), 'sync');
  assert.deepEqual(joined.profile, b.profile);
  assert(joined.room);
  assert.deepEqual(joined.room.seats.map(seat => seat.id), [a.self, b.self]);
  assert.deepEqual(joined.room.seats.map(seat => seat.gender), ['male', 'female']);
  assert(joined.room.seats.every(seat => !('profile' in seat) && !('gold' in seat)));
  const synced = await host.snapshot();
  assert.deepEqual(synced.room, joined.room);
  assert.deepEqual(synced.profile, changed.profile);
  await guest.request('command', envelope(joined, { type: 'start' }), 403);
  await guest.snapshot('command', envelope(joined, { type: 'ready', ready: true }));
  await host.request('command', envelope(synced, { type: 'start' }), 409);
  const ready = await host.snapshot();
  assert.equal(ready.room?.seats[1]?.ready, true);
  const loading = await host.snapshot('command', envelope(ready, { type: 'start' }));
  assert.equal(loading.room?.phase, 'loading');
  const load = { type: 'loaded', token: loading.room.token } as const;
  const waiting = await host.snapshot('command', envelope(loading, load));
  assert.equal(waiting.room?.phase, 'loading');
  const battle = await guest.snapshot('command', envelope(await guest.snapshot(), load));
  assert.equal(battle.room?.phase, 'battle');
  assert.equal(battle.room.arena?.players.length, 2);
  assert.deepEqual(battle.room.arena?.players.map(p => p.look), [a.profile.look, b.profile.look]);
  const resumed = await host.snapshot('resume', {});
  assert.equal(resumed.room?.match, battle.room.match);
  assert.deepEqual(resumed.room?.arena, battle.room.arena);

  const observer = client();
  await observer.snapshot('register',{name:'云朵',gender:'female',password:'cloud-789'});
  const outside = await observer.live(), inside = await guest.live();
  let notifications = 0;
  outside.on('message',()=>notifications++);
  const [[sync], moved] = await Promise.all([
    once(inside, 'message', {signal:AbortSignal.timeout(3000)}),
    host.snapshot('command',envelope(resumed,{type:'play',token:resumed.room!.token,input:{type:'move',dx:32}})),
  ]);
  assert.equal(sync.toString(),'sync');
  assert.equal(moved.room!.arena!.players[0]!.x,158);
  assert.deepEqual((await guest.snapshot()).room?.arena,moved.room?.arena);
  // A ping/pong on the same socket is ordered after any earlier invalidation.
  const pong = once(outside,'pong',{signal:AbortSignal.timeout(3000)});
  outside.ping();
  await pong;
  assert.equal(notifications,0);
});

test('API 校验同源与请求类型，静态文件支持缓存并限制在站点目录', async t => {
  const { origin, dir, root } = await fixture(t);
  const ping = await fetch(origin + '/api/ping');
  assert.equal(ping.status,204);
  assert.equal(ping.headers.get('cache-control'),'no-store');
  assert.equal(ping.headers.get('set-cookie'),null);
  const status = await fetch(origin + '/api/status');
  assert.equal((await status.json()).version, CONTENT_VERSION);
  const denied = await fetch(origin + '/api/logout', {
    method: 'POST', headers: { Origin: 'https://other.invalid', 'Content-Type': 'application/json' }, body: '{}',
  });
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.get('set-cookie'), null);
  const text = await fetch(origin + '/api/logout', { method: 'POST', body: '{}' });
  assert.equal(text.status, 415);
  const index = await fetch(origin + '/');
  assert.equal(await index.text(), '<h1>星轨序章</h1>');
  assert.equal(index.headers.get('x-content-type-options'), 'nosniff');
  const etag = index.headers.get('etag');
  assert(etag);
  assert.equal((await fetch(origin + '/', { headers: { 'If-None-Match': etag } })).status, 304);
  writeFileSync(join(root, 'private.sqlite'), 'private');
  assert.equal((await fetch(origin + '/private.sqlite')).status, 404);
  if (process.platform !== 'win32') {
    writeFileSync(join(dir, 'outside.html'), 'outside');
    symlinkSync(join(dir, 'outside.html'), join(root, 'link.html'));
    assert.equal((await fetch(origin + '/link.html')).status, 404);
  }
});

test('管理接口独立授权，禁止跨站、无效物品、零权重与冲突版本',async t=>{
  const {origin}=await fixture(t);
  const key=randomUUID();
  const old=process.env.MOSS_ADMIN_KEY;
  t.after(()=>{if(old===undefined) delete process.env.MOSS_ADMIN_KEY; else process.env.MOSS_ADMIN_KEY=old;});
  const request=(secret:string,body?:object,site=origin)=>fetch(origin+'/api/admin/pools',{
    method:body?'POST':'GET',headers:{origin:site,'Content-Type':'application/json',authorization:'Bearer '+secret},
    body:body?JSON.stringify(body):undefined,
  });
  delete process.env.MOSS_ADMIN_KEY;
  assert.equal((await request(key)).status,503);
  process.env.MOSS_ADMIN_KEY=key;
  assert.equal((await request('')).status,403);
  assert.equal((await request(key,{},'https://other.example')).status,403);
  const data=await (await request(key)).json();
  assert.equal(data.pools.length,data.maps.length*2-1);
  for(const map of data.maps) {
    const stages=data.pools.filter((pool:{dungeon:string})=>pool.dungeon===map.id).map((pool:{stage:number})=>pool.stage).sort();
    assert.deepEqual(stages,map.pvp?[1]:[1,2],map.id);
  }
  const competitive=data.pools.find((pool:{dungeon:string})=>pool.dungeon==='pvp-arena');
  assert.ok(competitive);
  assert.equal(competitive.seconds,5);
  assert.deepEqual(competitive.baseRewards,{winXpPercent:25,lossXpPercent:15,gold:2000});
  const pool=data.pools.find((pool:{dungeon:string})=>pool.dungeon!=='pvp-arena');
  for (const entries of [[],[{key:'gold',weight:0,count:1}],[{key:'weapon/04',count:2,weight:5}],[{key:'injected',count:1,weight:2}]]) {
    assert.equal((await request(key,{...pool,entries})).status,400);
  }
  const update={...pool,entries:[{key:'gold',count:88,weight:100}]};
  assert.equal((await request(key,update)).status,200);
  assert.equal((await request(key,update)).status,409);
  const tasks=(secret:string,body?:object)=>fetch(origin+'/api/admin/quests',{
    method:body?'POST':'GET',headers:{origin,'Content-Type':'application/json',authorization:'Bearer '+secret},
    body:body?JSON.stringify(body):undefined,
  });
  assert.equal((await fetch(origin+'/api/quests')).status,401);
  assert.equal((await tasks('')).status,403);
  const {revision,quests}=await (await tasks(key)).json();
  assert.equal(quests.length,88);
  const save={revision,quest:{...quests[0],id:'',title:'星树下的约定'}};
  assert.equal((await tasks(key,save)).status,200);
  assert.equal((await tasks(key,save)).status,400);
  const current=await (await tasks(key)).json();
  assert.equal(current.revision,revision+1);
  assert(current.quests.some((q:{title:string})=>q.title==='星树下的约定'));
});

test('记住密码须主动登录，绑定账号，登录时轮换，取消勾选和到期后失效', async t => {
  const { client, database } = await fixture(t, true);
  const browser = client();
  const password = { name: '橙花', password: '小镇123456' };
  const saved = { name: password.name, password: '', remember: true, useSaved: true };
  const original = await browser.snapshot('register', { ...password, gender: 'female' });
  assert.equal(browser.cookies.has('moss_remember'), false);
  await browser.request('logout', {});
  await browser.request('login', saved, 401);
  await browser.snapshot('login', { ...password, remember: true });
  await browser.request('logout', {});
  const status = await browser.request('status');
  assert.equal(status.authenticated, false);
  assert.equal(status.remembered, password.name);
  assert.equal(browser.cookies.get('moss_remember')?.length, 43);
  await browser.request('state', undefined, 401);
  await browser.request('login', { ...saved, name: '其他人' }, 401);
  await browser.request('login', { ...saved, password: '错误123456' }, 401);
  const old = client(browser.cookies);
  assert.equal((await browser.snapshot('login', saved)).self, original.self);
  await old.request('login', saved, 401);
  await browser.request('logout', {});
  const forgotten = client(browser.cookies);
  await browser.request('forget', {});
  assert.equal((await browser.request('status')).remembered, undefined);
  assert.equal(browser.cookies.size, 0);
  await forgotten.request('login', saved, 401);
  await browser.snapshot('login', { ...password, remember: true });
  await browser.request('logout', {});
  const db = new DatabaseSync(database);
  try {
    db.prepare('UPDATE remembered_logins SET expires_at=?').run(Date.now() - 1);
  } finally {
    db.close();
  }
  assert.equal((await browser.request('status')).remembered, undefined);
  await browser.request('login', saved, 401);
  await browser.snapshot('login', password);
  assert.equal(browser.cookies.has('moss_remember'), false);
});

test('使用变性卡后清除两个 Cookie、断开实时连接并要求重新输入密码', async t => {
  const { client, database } = await fixture(t, true);
  const browser = client();
  const password = { name: '晨露', password: '田园-789012' };
  const original = await browser.snapshot('register', { ...password, gender: 'male' });
  const db = new DatabaseSync(database);
  try {
    db.prepare("UPDATE users SET profile=json_set(profile,'$.diamonds',198) WHERE id=?").run(original.self);
  } finally {
    db.close();
  }
  const start = await browser.snapshot('login', { ...password, remember: true });
  const buy = envelope(start, { type: 'edit', profileKey: start.profileKey,
    action: { type: 'checkout', revision: 0, lines: [{ key: 'genderCard', count: 1 }] } });
  const bought = await browser.snapshot('command', buy);
  const apply = envelope(bought, { type: 'edit', profileKey: bought.profileKey,
    action: { type: 'changeGender', target: 'female', bound: false } });
  const previous = client(browser.cookies);
  const socket = await browser.live();
  const closed = once(socket, 'close', { signal: AbortSignal.timeout(5000) });
  await browser.snapshot('command', apply);
  assert.equal((await closed)[0], 4001);
  assert.equal(browser.cookies.size, 0);
  await previous.request('command', apply, 401);
  await previous.request('login', { name: password.name, password: '', remember: true, useSaved: true }, 401);
  const reentered = await browser.snapshot('login', password);
  assert.equal(reentered.self, original.self);
  assert.equal(reentered.profile.gender, 'female');
  assert.equal(reentered.profile.trade.genderCards, 0);
  assert.equal(reentered.profile.diamonds, 0);
  await browser.snapshot('command', apply);
  assert.equal((await browser.snapshot()).profile.gender, 'female');
});

test('注册独立昵称，账号与昵称分别查重，记住密码仍返回登录账号',async t=>{
  const {client}=await fixture(t);
  const browser=client(), credentials={name:'Sky_1',password:'star-123'};
  const input={...credentials,gender:'female',nickname:' 星月Ａ '};
  await browser.request('register',{...input,nickname:' '},400);
  const created=await browser.snapshot('register',input);
  assert.equal(created.profile.name,'星月A');
  assert.equal(created.profile.trade.renameCards,0);
  assert.ok(!JSON.stringify(created).includes('Sky_1'));
  await client().request('register',{...input,name:'sky_1',nickname:'明月'},409);
  await client().request('register',{...input,name:'Sky_2',nickname:'星月a'},409);
  await browser.request('logout',{});
  await browser.request('login',{...credentials,name:'星月A'},401);
  assert.equal((await browser.snapshot('login',{...credentials,remember:true})).self,created.self);
  await browser.request('logout',{});
  assert.equal((await browser.request('status')).remembered,'Sky_1');
  const again=await browser.snapshot('login',{name:'sky_1',password:'',remember:true,useSaved:true});
  assert.equal(again.profile.name,'星月A');
});

test('VIP 上线全服可见，重连和轮询不会重复生成，公告只使用公开昵称',async t=>{
  const {client,database}=await fixture(t,true);
  const star=client(), observer=client(), credentials={name:'gueststar',password:'forest-123'};
  const initial=await star.snapshot('register',{...credentials,nickname:'星河旅人',gender:'male'});
  await observer.snapshot('register',{name:'沿途观星',password:'forest-123',gender:'female'});
  assert.equal((await observer.snapshot()).horns,undefined);
  const store=new Store(database);
  try {
    const p=store.profile(initial.self);
    p.vip={until:Date.now()+86400000,day:Math.floor((Date.now()+28800000)/86400000),xp:6020,
      pve:0,pvp:0,draws:0,bossPasses:0};
    store.save(initial.self,p);
  } finally {store.close();}
  await star.request('logout',{});
  const logged=await star.snapshot('login',credentials);
  const notice=logged.horns?.[0];
  assert.ok(notice);
  assert.equal(notice.name,'星河旅人');
  assert.equal(notice.level,14);
  assert.ok(!JSON.stringify(notice).includes(initial.self));
  assert.ok(!JSON.stringify(notice).includes(credentials.name));
  assert.deepEqual((await observer.snapshot()).horns,[notice]);
  assert.equal((await star.snapshot('resume',{})).horns,undefined);
  assert.equal((await star.snapshot('login',credentials)).horns,undefined);
  assert.deepEqual((await observer.snapshot()).horns,[notice]);
});
