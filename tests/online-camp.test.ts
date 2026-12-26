import { regularPrices } from './market-fixture';
import { activateVip } from '../assets/scripts/online/vip';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { act, aim, chargeStepMs, trajectory } from '../assets/scripts/online/arena';
import { CONTENT_VERSION, type Command, type Envelope, type Input } from '../assets/scripts/online/protocol';
import { savePool } from '../server/loot';
import { Camp } from '../server/camp';
import { AuthError, Store } from '../server/store';

const seed = { dungeon: 'first-seed', stage: 1, practice: false } as const;
const forbidden = (error: unknown) => error instanceof AuthError && error.status === 403;

/** 只模拟时间和网络重发，战局、存档、命中和奖励均由实际服务端处理。 */
function fixture(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'moss-camp-'));
  const path = join(dir, 'test.sqlite');
  let time = 100_000;
  const clock = () => time;
  let store = new Store(path), camp = new Camp(store, clock);
  regularPrices(store);
  // Fixed small-stage pool keeps progression assertions deterministic.
  savePool(store,{dungeon:seed.dungeon,stage:1,revision:1,entries:[{key:'sand',count:1,weight:1}]});
  t.after(() => {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const state = (id: string) => camp.state(id);
  const room = (id: string) => state(id).room!;
  const execute = (id: string, packet: Envelope) => camp.execute(id, packet);
  function packet(id: string, command: Command): Envelope {
    const r = room(id);
    return { version: CONTENT_VERSION, room: r?.code ?? '', revision: r?.revision ?? 0, nonce: randomUUID(), command };
  }
  const send = (id: string, command: Command) => execute(id, packet(id, command));
  const play = (id: string, input: Input) => {
    const r = room(id);
    time += r.playbackMs;
    return send(id, { type: 'play', token: r.token, input });
  };
  const load = (id: string) => {
    const board=room(id).board;
    if(board?.picks===1) {
      if(!board.revealed) { time+=room(id).remainingMs+room(id).playbackMs; camp.tick(); }
      time+=3000;
      camp.tick();
      const lobby=room(id);
      assert.equal(lobby.phase,'lobby');
      assert(lobby.seats.every(s=>!s.ready && !s.loaded));
      for(const seat of lobby.seats) if(seat.id!==lobby.owner) send(seat.id,{type:'ready',ready:true});
      send(lobby.owner,{type:'start'});
    }
    return send(id, { type:'loaded', token:room(id).token });
  };
  function prepareShot(id: string) {
    const a = room(id).arena!;
    assert.equal(a.active, id);
    const solution = aim(a);
    assert(solution, a.hint);
    const { angle, direction, power } = solution;
    // A survivor keeps the original party's boss scaling. Spend stamina on focused bursts.
    const combo = a.recommended === 'boss' && (a.players.length < room(id).partySize || a.difficulty==='hard') ?
      { extra: 2 as const, fork:false, boost:50 } : undefined;
    play(id, { type: 'charge', combo });
    time += chargeStepMs * power;
    // 故意提供错误的客户端力度。服务端只应使用自己计时得到的值。
    const release = packet(id, { type: 'play', token: room(id).token,
      input: { type: 'shoot', angle, direction, combo, power: power === 100 ? 0 : 100 } });
    return { release, power };
  }
  // Simulate real aim and server-side hold time, including the new mandatory boss counter.
  function finishStage(id: string, stopBeforeLast = false) {
    for (let step = 0; step < 100; step++) {
      const r = room(id);
      if (r.phase !== 'battle') return r;
      const a = r.arena!;
      if(stopBeforeLast && a.phase===3 && a.recommended==='boss') {
        // A crit may end the stage above base damage. Preview the exact shot
        // on a disposable snapshot before installing the rollback trigger.
        const probe=structuredClone(a);
        act(probe,a.active,{type:'shoot',...aim(a)!});
        if(probe.status==='won') return r;
      }
      if (a.recommended) execute(a.active,prepareShot(a.active).release);
      else play(a.active,{type:'skip'});
    }
    throw new Error('关卡未结束');
  }
  return {
    finishStage, state, room, packet, execute, send, play, load, prepareShot,
    shoot(id: string) { return execute(id, prepareShot(id).release).room!; },
    get db() { return store.db; },
    async player(name: string) { return store.authenticate(await store.register(name, '123456', 'female')); },
    reconnect(id: string) { camp.reconnect(id); },
    tick(ms: number) { time += ms; return camp.tick(); },
    restart() { store.close(); store = new Store(path); camp = new Camp(store, clock); },
    joinTeam(host: string, guest: string, password = '') {
      const { code } = send(host, { type: 'create', ...seed, solo: false, password }).room!;
      send(guest, { type: 'join', code, password });
    },
    start(host: string, guest: string) {
      send(guest, { type: 'ready', ready: true });
      send(host, { type: 'start' });
      load(host);
      load(guest);
    },
  };
}

test('购买重发、过期档案、重复编号改参、账号隔离及重启后查重', async t => {
  const h = fixture(t);
  const a = await h.player('松子'), b = await h.player('栗子');
  const { profile, profileKey } = h.state(a);
  const action = { type: 'buy', id: '04', kind: 'weapon', activate: true } as const;
  const order = h.packet(a, { type: 'edit', profileKey, action });
  assert.throws(() => h.execute(b, order), /资料已变更/);
  const bought = h.execute(a, order).profile;
  assert.equal(bought.gold, profile.gold - 350);
  assert.equal(bought.weapons['04']?.active, true);
  assert.deepEqual(h.execute(a, order).profile, bought);
  assert.throws(() => h.execute(a, { ...order, nonce: randomUUID() }), /资料已变更/);
  assert.throws(() => h.execute(a, { ...order, command: { type: 'leave' } }), /重复的操作编号/);
  assert.throws(() => h.send(a, { type: 'edit', profileKey: h.state(a).profileKey, action }), /已经拥有/);
  h.restart();
  assert.deepEqual(h.execute(a, order).profile, bought);
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM ledger').get()?.n, 1);
  assert.equal(h.state(b).profile.weapons['04'], undefined);
});

test('房间密码不外泄，四人上限、房主管理、准备版本、加载超时与自动移交', async t => {
  const h = fixture(t);
  const a = await h.player('松子'), b = await h.player('栗子'), c = await h.player('桃子');
  const d = await h.player('橘子'), e = await h.player('柚子');
  const password = '树屋碰头';
  const { code } = h.send(a, { type: 'create', ...seed, solo: false, password }).room!;
  const listing = h.state(b);
  assert.equal(listing.rooms[0]?.locked, true);
  assert(!JSON.stringify(listing).includes(password));
  assert(!JSON.stringify(h.room(a)).includes('secret'));
  assert.throws(() => h.send(b, { type: 'join', code, password: '错误' }), forbidden);
  for (const guest of [b, c, d]) h.send(guest, { type: 'join', code, password });
  assert.throws(() => h.send(e, { type: 'join', code, password }), /已满/);
  assert.equal(h.state(e).room, null);
  for (const command of [{ type: 'password', password: '' }, { type: 'kick', id: a },
    { type: 'transfer', id: c }, { type: 'map', ...seed }, { type: 'start' }] as const) {
    assert.throws(() => h.send(b, command), forbidden);
  }
  const oldStart = h.packet(a, { type: 'start' });
  h.send(b, { type: 'ready', ready: true });
  assert.throws(() => h.execute(a, oldStart), /房间已更新/);
  h.send(a, { type: 'map', ...seed });
  assert(h.room(b).seats.every(s => !s.ready));
  h.send(a, { type: 'transfer', id: b });
  assert.throws(() => h.send(a, { type: 'kick', id: b }), forbidden);
  assert.throws(() => h.send(b, { type: 'start' }), /准备/);
  for (const id of [a, c, d]) h.send(id, { type: 'ready', ready: true });
  h.send(b, { type: 'start' });
  h.load(b);
  assert.equal(h.room(a).phase, 'loading');
  h.tick(30_001);
  assert.equal(h.room(a).phase, 'lobby');
  assert(h.room(b).seats.every(s => !s.ready && !s.loaded));
  h.send(b, { type: 'leave' });
  assert.equal(h.room(c).owner, a);
  h.send(a, { type: 'kick', id: c });
  assert.equal(h.state(c).room, null);
});

test('双人实际蓄力完成简单两关，重连与重启换令牌，结算故障恢复后每人只领一次', async t => {
  const h = fixture(t);
  const a = await h.player('松子'), b = await h.player('栗子');
  const member=h.state(a).profile;
  activateVip(member,7,100_000);
  h.db.prepare("UPDATE users SET profile=json_set(profile,'$.vip',json(?)) WHERE id=?").run(JSON.stringify(member.vip),a);
  h.joinTeam(a, b);
  const beforeA = h.state(a).profile, beforeB = h.state(b).profile;
  h.send(b, { type: 'ready', ready: true });
  const loading = h.send(a, { type: 'start' }).room!;
  const loaded = h.packet(a, { type: 'loaded', token: loading.token });
  h.execute(a, loaded);
  assert.equal(h.execute(a, loaded).room?.phase, 'loading');
  h.load(b);
  assert.throws(() => h.play(b, { type: 'skip' }), forbidden);
  assert.throws(() => h.play(a, { type: 'shoot', power: 80, angle: 48 }), /蓄力/);
  assert.throws(() => h.send(a, { type: 'edit', profileKey: h.state(a).profileKey,
    action: { type: 'equip', kind: 'weapon', id: '02' } }), /战局中/);
  const stale = h.prepareShot(a).release;
  const remaining = h.room(a).remainingMs;
  h.reconnect(a);
  assert.equal(h.room(a).remainingMs, remaining);
  assert.equal(h.room(a).chargingId, '');
  assert.throws(() => h.execute(a, stale), /过期/);
  const cancelled = h.prepareShot(a).release;
  h.play(a, { type: 'cancel' });
  const first = h.prepareShot(a);
  assert.throws(() => h.execute(a, cancelled), /过期/);
  const turn = h.execute(a, first.release).room!;
  assert.equal(turn.arena?.lastShot?.power, first.power);
  assert.equal(turn.arena?.progress, 1);
  assert.equal(turn.arena?.active, b);
  assert.deepEqual(h.execute(a, first.release).room, turn);
  assert.throws(() => h.execute(a, { ...first.release, nonce: randomUUID() }), /过期/);
  assert.ok(turn.playbackMs > 0);
  assert.equal(turn.remainingMs,10_000);
  assert.throws(() => h.send(b, { type:'play', token:turn.token, input:{type:'charge'} }), /演出中/);
  h.play(b, { type: 'charge' });
  h.restart();
  assert.notEqual(h.room(b).token, turn.token);
  assert.equal(h.room(b).chargingId, '');
  assert.deepEqual(h.room(a).arena, turn.arena);
  assert.equal(h.finishStage(b).board?.picks, 1);
  assert.deepEqual(h.state(a).profile, beforeA);
  assert.deepEqual(h.state(b).profile, beforeB);
  assert.equal(h.db.prepare('SELECT * FROM results').get(), undefined);
  assert.throws(() => h.send(a, { type: 'loaded', token: loading.token }), /加载/);
  h.load(a);
  h.load(b);
  beforeA.sand++;
  beforeB.sand++;
  assert.equal(h.room(a).arena?.stage, 3);
  assert.equal(h.shoot(a).arena?.active, b);
  const ending = h.finishStage(b,true);
  assert.equal(ending.phase,'battle');
  const lastSeat = ending.arena!.active;
  const last = h.prepareShot(lastSeat).release;
  // 第二人的回执写入失败时，第一人的余额、回执、整个战局必须一起回滚。
  h.db.exec(`CREATE TEMP TRIGGER reject_second BEFORE INSERT ON results
    WHEN EXISTS(SELECT 1 FROM results WHERE match = NEW.match)
    BEGIN SELECT RAISE(ABORT, '模拟结算失败'); END`);
  assert.throws(() => h.execute(lastSeat, last), /模拟结算失败/);
  assert.equal(h.room(b).phase, 'battle');
  assert.deepEqual(h.state(a).profile, beforeA);
  assert.deepEqual(h.state(b).profile, beforeB);
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM ledger').get()?.n, 2);
  h.db.exec('DROP TRIGGER reject_second');
  const final = h.execute(lastSeat, last);
  assert.equal(h.state(a).profile.vip?.xp,3);
  assert.equal(h.state(a).profile.vip?.pve,1);
  assert.equal(h.state(b).profile.vip,undefined);
  assert.equal(final.room?.phase, 'result');
  assert.equal(final.room?.match, loading.match);
  assert.equal(final.room?.result?.won, true);
  const rounds = final.room!.result!.rounds;
  assert.ok(rounds >= 5);
  h.restart();
  assert.deepEqual(h.execute(lastSeat, last).profile, final.profile);
  for (const [id, before] of [[a, beforeA], [b, beforeB]] as const) {
    const { room, profile } = h.state(id);
    assert.ok(room!.result!.stars >= 1);
    assert.match(room!.result!.reward, /首通/);
    assert.equal(profile.gold, before.gold + 120);
    assert.equal(h.state(id).questClaimable,1);
    assert.equal(profile.pollen, before.pollen);
    assert.deepEqual(profile.cleared[seed.dungeon], { stars: room!.result!.stars, bestRounds: rounds });
  }
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM results').get()?.n, 2);
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM ledger').get()?.n, 4);
});

test('四人按席位行动，老玩家与新队员按个人历史结算，拒绝练习房不重复计奖', async t => {
  const h = fixture(t);
  const a = await h.player('松子'), b = await h.player('栗子');
  const c = await h.player('橘子'), d = await h.player('柚子');
  const team = [a, b, c, d];
  h.send(a, { type: 'create', ...seed, solo: true, password: '' });
  assert.equal(h.room(a).phase,'lobby');
  h.send(a,{ type:'start' });
  assert.equal(h.state(b).rooms.length, 0);
  for (const stage of [1,3]) {
    h.load(a);
    assert.equal(h.room(a).stage,stage);
    h.finishStage(a);
  }
  assert.equal(h.room(a).result?.won, true);
  h.send(a, { type: 'leave' });
  const { code } = h.send(a, { type: 'create', ...seed, solo: false, password: '' }).room!;
  for (const guest of [b, c, d]) h.send(guest, { type: 'join', code, password: '' });
  function runTeam() {
    for (const guest of [b, c, d]) h.send(guest, { type: 'ready', ready: true });
    h.send(a, { type: 'start' });
    for (const stage of [1,3]) {
      for (const id of team) h.load(id);
      assert.equal(h.room(a).stage,stage);
      assert.equal(h.play(a, { type: 'skip' }).room?.arena?.active, b);
      assert.equal(h.play(b, { type: 'skip' }).room?.arena?.active, c);
      assert.equal(h.shoot(c).arena?.active, d);
      h.finishStage(d);
    }
    assert.equal(h.room(a).result?.won, true);
  }
  const veteran = h.state(a).profile, novice = h.state(b).profile;
  runTeam();
  assert.match(h.room(a).result!.reward, /再胜/);
  assert.equal(h.state(a).profile.gold, veteran.gold + 60);
  assert.equal(h.state(a).questClaimable,2);
  assert.equal(h.state(a).profile.pollen, veteran.pollen);
  for (const guest of [b, c, d]) {
    assert.match(h.room(guest).result!.reward, /首通/);
    assert.equal(h.state(guest).profile.gold, novice.gold + 120);
    assert.equal(h.state(guest).questClaimable,1);
    assert.equal(h.state(guest).profile.pollen, novice.pollen);
  }
  assert.throws(()=>h.send(a,{ type:'return' }), /自动返回/);
  h.tick(h.room(a).playbackMs + 2999);
  assert.equal(h.room(b).phase,'result');
  h.tick(1);
  assert.equal(h.room(a).board?.cards.length,24);
  h.tick(20_000);
  assert.ok(h.room(a).board?.revealed);
  const before = team.map(id => h.state(id).profile);
  h.tick(3000);
  for(const id of team) {
    assert.equal(h.room(id).phase,'lobby');
    assert.equal(h.room(id).code,code);
    assert.ok(h.room(id).result?.won);
    assert.equal(h.room(id).seats.some(s=>s.ready),false);
  }
  assert.throws(()=>h.send(a, { type: 'map', ...seed, practice: true }),/正式/);
  assert.deepEqual(team.map(id => h.state(id).profile), before);
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM ledger').get()?.n, 2 + 4 * (2 + 2));
});

test('离线取消蓄力、到期跳过、超过宽限期退队且失去奖励资格', async t => {
  const h = fixture(t);
  const a = await h.player('松子'), b = await h.player('栗子');
  h.joinTeam(a, b);
  h.start(a, b);
  const charged = h.play(a, { type: 'charge' }).room!;
  h.tick(10_001);
  assert.equal(h.room(b).chargingId, '');
  assert.notEqual(h.room(b).token, charged.token);
  assert.throws(()=>h.send(a,{type:'play',token:charged.token,input:{type:'skip'}}),/过期/);
  h.tick(5_000);
  assert.equal(h.room(b).arena?.active, b);
  for (let i = 0; i < 7; i++) { h.tick(9_000); h.state(b); }
  assert.equal(h.room(b).owner, b);
  assert.deepEqual(h.room(b).arena?.players.map(p => p.id), [b]);
  assert.equal(h.state(a).room, null);
  h.shoot(b);
  assert.equal(h.finishStage(b).board?.picks, 1);
  h.load(b);
  h.shoot(b);
  assert.equal(h.finishStage(b).result?.won, true);
  assert.equal(h.state(a).profile.cleared[seed.dungeon], undefined);
  assert.equal(h.db.prepare('SELECT * FROM results WHERE user = ?').get(a), undefined);
});

test('直达首领不能跨过前置，倒下后只能在队友蓄力前助战，失败不写进度', async t => {
  const h = fixture(t);
  const a = await h.player('松子'), b = await h.player('栗子');
  h.db.prepare("UPDATE users SET profile=json_set(profile,'$.level',4) WHERE id=?").run(a);
  h.db.prepare("UPDATE users SET profile=json_set(profile,'$.level',12) WHERE id=?").run(b);
  const choice = { type: 'create', dungeon: 'twilight-warden', password: '', solo: false } as const;
  assert.throws(() => h.send(a, { ...choice, practice: false, stage: 1 }), /前置/);
  assert.throws(()=>h.send(a,{...choice,practice:false,stage:1,boss:'pollen'}),/前置/);
  h.db.exec("UPDATE users SET profile=json_set(profile,'$.cleared.mushroom-crossing',json_object('stars',2,'bestRounds',15),'$.pollen',50)");
  const { code } = h.send(a, { ...choice, stage: 1, practice:false,boss:'pollen' }).room!;
  const before=h.state(a).profile;
  h.send(b, { type: 'join', code, password: '' });
  h.start(a, b);
  let arena = h.room(a).arena!;
  while (arena.status === 'playing' && arena.players.every(p => p.hp > 0)) {
    arena = h.play(arena.active, { type: 'skip' }).room!.arena!;
  }
  assert.equal(arena.status, 'playing');
  const ghost = arena.players.find(p => !p.hp)!;
  const ally = arena.active;
  const help = { type: 'assist', skill: 'shield', target: ally } as const;
  h.play(ally, { type: 'charge' });
  assert.throws(() => h.play(ghost.id, help), /蓄力/);
  h.play(ally, { type: 'cancel' });
  const assisted = h.play(ghost.id, help).room!.arena!;
  assert.equal(assisted.active, ally);
  assert.equal(assisted.players.find(p => p.id === ally)?.barrier, 12);
  assert.throws(() => h.play(ghost.id, help), /已助战|能量/);
  while (h.room(a).phase === 'battle') h.play(h.room(a).arena!.active, { type: 'skip' });
  assert.equal(h.room(a).result?.won, false);
  assert.deepEqual(h.state(a).profile, before);
});

test('内容包换版保留上个版本的快照，只释放旧席位，不改变余额和已完成成绩', async t => {
  const h = fixture(t);
  const a = await h.player('叶芽');
  h.send(a, { type: 'create', ...seed, solo: true, password: '' });
  assert.equal(h.room(a).phase,'lobby');
  h.send(a,{ type:'start' });
  h.load(a);
  h.shoot(a);
  const before = h.state(a).profile;
  h.db.exec("UPDATE rooms SET body=json_set(body,'$.version','old-season')");
  h.restart();
  assert.equal(h.state(a).room, null);
  assert.deepEqual(h.state(a).profile, before);
  assert.equal(h.db.prepare("SELECT json_extract(body,'$.arena.progress') AS n FROM retired_rooms").get()?.n, 1);
  h.send(a, { type: 'create', ...seed, solo: true, password: '' });
  assert.equal(h.room(a).phase,'lobby');
  h.send(a,{ type:'start' });
  assert.equal(h.room(a).phase, 'loading');
});

test('困难首领房、单人计时、蓄力锁定与取消、重登后时间和资产不变', async t => {
  const h = fixture(t), id = await h.player('雨点');
  h.db.prepare("UPDATE users SET profile=json_set(profile,'$.level',10,'$.sand',90,'$.weapon','01') WHERE id=?").run(id);
  const base = { type:'create', ...seed, dungeon:'sand-workshop', solo:true, password:'', difficulty:'hard' } as const;
  assert.throws(() => h.send(id, base), /前置/);
  assert.throws(() => h.send(id, { ...base, trial:'01' }), /试装/);
  assert.throws(()=>h.send(id,{ ...base, trial:'03', practice:true, stage:3 }),/试装/);
  h.db.exec("UPDATE users SET profile=json_set(profile,'$.cleared.sand-workshop',json_object('stars',3,'bestRounds',11),'$.records.normal.sand-workshop',json_object('stars',2,'bestRounds',15),'$.diamonds',5)");
  h.send(id,{ ...base, boss:'diamonds' });
  const before=h.state(id).profile;
  h.send(id,{type:'start'});
  h.load(id);
  const snapshot = h.room(id);
  assert.equal(snapshot.remainingMs,10_000);
  assert.equal(snapshot.arena!.players[0]!.weapon,'01');
  assert.equal(snapshot.arena!.players[0]!.trial,undefined);
  assert.equal(snapshot.arena!.targets.find(x=>x.id==='boss')!.hp,1823);
  assert.throws(()=>h.play(id,{type:'rage'}),/练习|无效/);
  assert.throws(()=>h.play(id,{type:'charge',combo:{extra:2,fork:true,boost:50}}),/差 65/);
  const combo = { extra:2, fork:true, boost:0 } as const;
  h.play(id,{type:'charge',combo});
  h.tick(1500);
  assert.throws(()=>h.send(id,{type:'pause',paused:true}),/不能暂停/);
  h.reconnect(id);
  assert.equal(h.room(id).chargingId,'');
  assert.equal(h.room(id).remainingMs,10_000);
  h.play(id,{type:'charge',combo});
  h.tick(1200);
  const release = {type:'shoot', power:100, angle:45} as const;
  assert.throws(()=>h.play(id,release),/变更组合/);
  const result = h.play(id,{...release,combo}).room!;
  assert.equal(result.arena!.lastShot!.bullets.length,9);
  assert.equal(result.arena!.lastShot!.power,50);
  assert.equal(result.remainingMs,10_000);
  h.tick(result.playbackMs+501);
  assert.equal(h.room(id).remainingMs,9_499);
  h.tick(9_500);
  assert.equal(h.room(id).arena!.round,3);
  h.send(id,{type:'leave'});
  assert.deepEqual(h.state(id).profile,before);
});

test('蓄力锁定每张追加和增伤，跨网络传输后相同组合可出手，伪造同发数指令失败', async t => {
  const h = fixture(t), a = await h.player('星星'), b = await h.player('向阳');
  h.joinTeam(a,b);
  h.start(a,b);
  const release = {type:'shoot', power:50, angle:45} as const;
  for (const [id,combo,forged,count,left] of [
    [a,{extra:[1,1],fork:false,boost:0},{extra:2,fork:false,boost:0},3,40],
    [b,{extra:0,fork:false,boost:[50,10]},{extra:0,fork:false,boost:[40,20]},1,125],
  ] as const) {
    h.play(id,{type:'charge',combo});
    assert.deepEqual(h.room(id===a?b:a).chargingCombo,combo);
    h.tick(1200);
    assert.throws(()=>h.play(id,{...release,combo:forged}),/变更组合/);
    const result=h.play(id,{...release,combo:structuredClone(combo)}).room!.arena!;
    assert.equal(result.lastShot!.bullets.length,count);
    assert.deepEqual(result.lastShot!.combo,combo);
    assert.equal(result.events.find(e=>e.source===id && e.kind==='shoot')!.staminaAfter,left);
  }
});

test('切换难度取消准备，非单人房间不能暂停，所有队友收到相同的外观与蓄力组合', async t => {
  const h = fixture(t), a = await h.player('枫叶'), b = await h.player('松果');
  h.db.prepare("UPDATE users SET profile=json_set(profile,'$.level',5)").run();
  h.joinTeam(a,b);
  const look = { ...h.state(b).profile.look, skin:'02' };
  h.send(b,{ type:'edit',profileKey:h.state(b).profileKey,action:{type:'saveLook',slot:0,look} });
  h.send(b,{type:'ready',ready:true});
  h.db.exec("UPDATE users SET profile=json_set(profile,'$.cleared.first-seed',json_object('stars',3,'bestRounds',10),'$.records.normal.first-seed',json_object('stars',1,'bestRounds',25))");
  assert.throws(()=>h.send(a,{type:'map',...seed,difficulty:'hard'}),/仅开放简单和普通/);
  assert.equal(h.room(a).seats[1]!.ready,true);
  h.send(a,{type:'map',...seed,difficulty:'normal'});
  assert.equal(h.room(a).seats[1]!.ready,false);
  h.start(a,b);
  assert.deepEqual(h.room(a).arena!.players[1]!.look,look);
  assert.throws(()=>h.send(a,{type:'pause',paused:true}),/不能暂停/);
  const combo = { extra:1, fork:true, boost:0 } as const;
  h.play(a,{type:'charge',combo});
  assert.deepEqual(h.room(b).chargingCombo,combo);
  h.play(a,{type:'cancel'});
  assert.equal(h.room(b).chargingCombo,undefined);
  assert.equal(h.room(b).arena!.players[0]!.stamina,260);
});

test('强化与概率进阶在重启后保留单件进度，重发、改参或旧快照无法二次扣款或重抽', async t => {
  const h=fixture(t), id=await h.player('铁匠');
  const p=h.state(id).profile, weapon=p.weapon;
  p.weapons[weapon]!.level=11;
  p.weapons[weapon]!.invested=790;
  p.sand=110;
  p.stones=300;
  p.trade.bound['material:sand']=25;
  p.trade.bound['material:stones']=8;
  h.db.prepare('UPDATE users SET profile=? WHERE id=?').run(JSON.stringify(p),id);
  const order=(type:'enhance'|'advance',count:number)=>h.packet(id,{
    type:'edit',profileKey:h.state(id).profileKey,action:{type,id:weapon,count},
  });
  const partial=order('enhance',10);
  const saved=h.execute(id,partial).profile;
  assert.equal(saved.weapons[weapon]!.invested,800);
  assert.deepEqual([saved.sand,saved.trade.bound['material:sand']],[100,15]);
  h.restart();
  assert.deepEqual(h.execute(id,partial).profile,saved);
  assert.throws(()=>h.execute(id,{...partial,nonce:randomUUID()}),/资料已变更/);
  const ready=h.execute(id,order('enhance',100)).profile;
  assert.deepEqual([ready.weapons[weapon]!.level,ready.sand],[12,0]);
  const batch=order('advance',10);
  const result=h.execute(id,batch).profile;
  const spent=ready.stones-result.stones;
  assert.ok(spent>=1&&spent<=10);
  assert.equal(result.trade.bound['material:stones']??0,Math.max(0,8-spent));
  const w=result.weapons[weapon]!;
  if(!w.tier) assert.deepEqual([spent,w.invested],[10,10]);
  else assert.deepEqual([w.tier,w.invested],[1,undefined]);
  h.restart();
  assert.deepEqual(h.state(id).profile,result);
  assert.deepEqual(h.execute(id,batch).profile,result);
  assert.throws(()=>h.execute(id,{...batch,nonce:randomUUID()}),/资料已变更/);
  assert.throws(()=>h.execute(id,{...order('advance',1),nonce:batch.nonce}),/重复的操作编号/);
  assert.deepEqual(h.state(id).profile,result);
});

test('正式挑战逐档解锁，两关和三关分别结算按难度保存且重启后不重复发首通资源', async t => {
  const h = fixture(t), id = await h.player('新芽');
  h.db.prepare("UPDATE users SET profile=json_set(profile,'$.level',5,'$.sand',3536,'$.weapon','01') WHERE id=?").run(id);
  for (let i = 0; i < 12; i++) {
    h.send(id, { type: 'edit', profileKey: h.state(id).profileKey, action: { type: 'enhance', id: '01' } });
  }
  const before = h.state(id).profile;
  const create = { type: 'create', ...seed, solo: true, password: '' } as const;
  assert.throws(() => h.send(id, { ...create, difficulty: 'normal' }), /前置/);
  for (const difficulty of ['easy', 'normal'] as const) {
    h.send(id, { ...create, difficulty });
    h.send(id,{type:'start'});
    for (const stage of difficulty==='easy'?[1,3]:[1,2,3]) {
      h.load(id);
      assert.equal(h.room(id).stage,stage);
      assert.equal(h.room(id).arena?.difficulty, difficulty);
      h.finishStage(id);
    }
    const result = h.room(id).result!;
    assert.equal(result.won, true, difficulty);
    assert.match(result.reward, difficulty === 'normal' ? /银章/ : /首通/);
    h.send(id, { type: 'leave' });
    h.restart();
  }
  const saved = h.state(id).profile;
  assert.equal(saved.gold, before.gold + 120 + 150);
  assert.equal(h.state(id).questClaimable,3);
  assert.equal(saved.pollen, before.pollen);
  assert(saved.cleared[seed.dungeon] && saved.records.normal[seed.dungeon] && !saved.records.hard[seed.dungeon]);
  assert.throws(()=>h.send(id,{...create,difficulty:'hard'}),/仅开放简单和普通/);
  assert.throws(()=>h.send(id,{...create,difficulty:'hard',boss:'diamonds'}),/仅开放简单和普通/);
  assert.deepEqual(h.state(id).profile,saved);
  const runs = h.db.prepare('SELECT difficulty FROM results ORDER BY difficulty').all();
  assert.deepEqual(runs.map(row => row.difficulty), ['easy', 'normal']);
});

test('邀请房必须整备后开局，消息与飞行动作同步，松手力度由服务端确定', async t => {
  const h=fixture(t), a=await h.player('清风'), b=await h.player('云朵');
  const {code,phase}=h.send(a,{type:'create',...seed,solo:true,password:'123'}).room!;
  assert.equal(phase,'lobby');
  assert.throws(()=>h.load(a),/加载/);
  assert.equal(h.state(b).rooms.length,0);
  assert.throws(()=>h.send(b,{type:'join',code,password:''}),/密码/);
  h.send(b,{type:'join',code,password:'123'});
  h.send(b,{type:'signal',index:2});
  assert.match(h.room(a).notice,/云朵.*换装/);
  h.start(a,b);
  const release={type:'fly',angle:45,direction:1,power:100} as const;
  assert.throws(()=>h.play(a,release),/蓄力/);
  h.play(a,{type:'charge',plane:true});
  assert.ok(h.room(b).chargingPlane);
  assert.throws(()=>h.play(a,{type:'shoot',power:100,angle:45}),/锁定飞行/);
  assert.throws(()=>h.play(a,{...release,x:862} as Input),/蓄力/);
  const expected=trajectory(h.room(a).arena!,45,20,1);
  h.tick(20*chargeStepMs);
  const r=h.play(a,release).room!;
  assert.deepEqual(r.arena!.events.find(e=>e.flight)?.flight?.path,expected.path);
  assert.equal(r.arena!.players[0]!.x,Math.round(expected.path.at(-1)!.x));
  assert.equal(r.arena!.players[0]!.stamina,110);
  assert.equal(r.remainingMs,10_000);
  assert.deepEqual(r.arena,h.room(b).arena);
  h.tick(r.playbackMs+9999);
  assert.equal(h.room(b).remainingMs,1);
  h.tick(1);
  assert.notEqual(h.room(a).token,r.token);
});

test('普通三关共享 200 回合，首关耗尽预算时不再加载下一关', async t => {
  const h=fixture(t), id=await h.player('晨钟');
  h.db.exec("UPDATE users SET profile=json_set(profile,'$.level',3,'$.cleared.first-seed',json_object('stars',3,'bestRounds',11))");
  h.send(id,{type:'create',...seed,difficulty:'normal',solo:true,password:''});
  h.send(id,{type:'start'});
  h.load(id);
  h.shoot(id);
  h.db.exec("UPDATE rooms SET body=json_set(body,'$.arena.round',200)");
  assert.equal(h.shoot(id).phase,'result');
  assert.equal(h.room(id).result!.rounds,200);
  assert.equal(h.room(id).result!.won,false);
  h.send(id,{type:'return'});
  h.send(id,{type:'start'});
  h.load(id);
  h.finishStage(id);
  const used=h.room(id).arena!.round;
  h.load(id);
  const stage2=h.room(id).arena!;
  assert.equal(stage2.roundOffset,used);
  assert.equal(stage2.limit,200-used);
  const canal=h.finishStage(id).arena!;
  h.load(id);
  const final=h.room(id).arena!;
  assert.equal(final.stage,3);
  assert.equal(final.roundOffset,used+canal.round);
  assert.equal(final.limit,200-final.roundOffset);
});

test('最后一秒蓄力冻结倒计时，回程可发射，回零不发射则交权', async t=>{
  const h=fixture(t), a=await h.player('流光'), b=await h.player('浮萍');
  h.joinTeam(a,b);
  h.start(a,b);
  h.tick(9600);
  h.play(a,{type:'charge'});
  h.tick(3600);
  assert.equal(h.room(b).remainingMs,400);
  assert.equal(h.room(b).chargeMs,3600);
  const shot=h.play(a,{type:'shoot',angle:45,power:100}).room!;
  assert.equal(shot.arena!.lastShot!.power,50);
  const plane=h.play(b,{type:'charge',plane:true}).room!;
  h.tick(4799);
  assert.equal(h.room(a).remainingMs,10000);
  assert.equal(h.room(a).chargingId,b);
  h.tick(1);
  assert.notEqual(h.room(a).token,plane.token);
  assert.equal(h.room(a).chargingId,'');
  assert.equal(h.room(b).arena!.players[1]!.x,plane.arena!.players[1]!.x);
  assert.throws(()=>h.send(b,{type:'play',token:plane.token,input:{type:'fly',angle:45,direction:1,power:90}}),/过期/);
});

test('翻牌保密、同格互斥、事务回滚、重连、每人一张及首领两张，余额与房间战果一致', async t=>{
  const h=fixture(t), a=await h.player('柳叶'), b=await h.player('半夏');
  h.joinTeam(a,b);
  h.start(a,b);
  const small=h.finishStage(a);
  assert.deepEqual(small.board!.cards,Array(9).fill(null));
  assert.equal(small.result,undefined);
  const flip=(id:string,index:number)=>h.packet(id,{type:'flip',token:h.room(id).token,index});
  const pick=flip(a,3);
  if (small.playbackMs) assert.throws(()=>h.execute(a,pick),/尚未/);
  h.tick(small.board!.introMs);
  const old=h.state(a).profile;
  h.db.exec("CREATE TEMP TRIGGER fault BEFORE INSERT ON ledger BEGIN SELECT RAISE(ABORT,'中断'); END");
  assert.throws(()=>h.execute(a,pick),/中断/);
  assert.deepEqual(h.state(a).profile,old);
  assert.equal(h.room(b).board!.cards[3],null);
  const broadcast=()=>h.db.prepare("SELECT sender,prize FROM social_chat WHERE channel='world' AND prize IS NOT NULL").all();
  assert.deepEqual(broadcast(),[]);
  h.db.exec('DROP TRIGGER fault');
  const rival=flip(b,3);
  h.execute(a,pick);
  assert.throws(()=>h.execute(b,rival),/未翻开/);
  assert.throws(()=>h.execute(a,flip(a,6)),/次数/);
  assert.throws(()=>h.execute(b,flip(b,9)),/未翻开/);
  h.restart();
  assert.equal(h.execute(a,pick).profile.sand,old.sand+1);
  assert.deepEqual(broadcast(),[]); // 强化石不进世界频道
  assert.equal(h.room(b).board!.cards[3]!.owner,a);
  assert.equal(h.room(b).board!.cards.filter(Boolean).length,1);
  h.execute(b,flip(b,0));
  assert.ok(h.room(a).board!.revealed);
  h.load(a);h.load(b);
  const boss=h.finishStage(a);
  assert.deepEqual(boss.board!.cards,Array(24).fill(null));
  const beforeFlip=h.state(a).profile;
  assert.deepEqual(beforeFlip.pack,old.pack);
  assert.deepEqual(beforeFlip.shards,old.shards);
  assert.deepEqual(beforeFlip.weapons,old.weapons);
  assert.equal(beforeFlip.sand,old.sand+1); // 简单只有一场小关。
  assert.equal(beforeFlip.gold,old.gold+120);
  assert.equal(beforeFlip.pollen,old.pollen);
  assert.equal(h.db.prepare('SELECT count(*) n FROM letters WHERE recipient=? AND claimed=0').get(a)?.n,1);
  assert.deepEqual([beforeFlip.level,beforeFlip.xp],[1,70]);
  assert.throws(()=>h.execute(a,flip(a,3)),/尚未/);
  h.tick(boss.board!.introMs);
  assert.throws(()=>h.execute(a,{...pick,nonce:randomUUID()}),/结束/);
  for (const index of [0,23]) h.execute(a,flip(a,index));
  assert.throws(()=>h.execute(a,flip(a,5)),/次数/);
  assert.equal(h.room(a).board!.cards.filter(Boolean).length,2);
  h.tick(20_000);
  const end=h.room(a);
  assert.ok(end.board!.cards.every(Boolean));
  for (const id of [a,b]) {
    const owned=end.board!.cards.filter(c=>c?.owner===id);
    assert.equal(owned.length,2);
    for (const prize of owned) assert.ok(h.room(id).result!.reward.includes(prize!.name));
    assert.equal(h.db.prepare("SELECT count(*) n FROM ledger WHERE user=? AND source LIKE 'flip:%'").get(id)?.n,3);
  }
  h.tick(3000);
  assert.equal(h.room(a).phase,'lobby');
  assert.equal(h.room(a).code,small.code);
  assert.equal(h.room(a).board,undefined);
});

test('正式通关与任务在同一事务内，小关不计整本进度，错误回滚后重试只发一次，武器才触发世界播报',async t=>{
  const h=fixture(t),id=await h.player('果实');
  const stats=()=>h.db.prepare("SELECT * FROM quest_progress WHERE user_id=? AND quest='easy-first-seed'").get(id);
  const initial=h.state(id).profile;
  {
    h.send(id,{type:'create',...seed,solo:false,password:''});
    h.send(id,{type:'start'});
    h.load(id);
    h.finishStage(id);
    assert.equal(stats(),undefined);
    h.load(id);
    h.db.exec("CREATE TRIGGER stop_result BEFORE INSERT ON results BEGIN SELECT RAISE(ABORT,'中断'); END");
    let last:Envelope|undefined;
    assert.throws(()=>{
      for(let i=0;i<100 && h.room(id).phase==='battle';i++) {
        if(!h.room(id).arena!.recommended) {h.play(id,{type:'skip'}); continue;}
        last=h.prepareShot(id).release;
        h.execute(id,last);
      }
    },/中断/);
    assert(last);
    const packet=last;
    assert.equal(stats(),undefined);
    assert.equal(h.state(id).profile.gold,initial.gold);
    h.db.exec('DROP TRIGGER stop_result');
    const state=h.execute(id,packet);
    assert.equal(stats()?.completed,1);
    assert.deepEqual([state.profile.level,state.profile.xp,state.profile.gold],[1,70,10120]);
    assert.equal(state.questClaimable,1);
    assert.match(state.room!.result!.reward,/请到「任务」领取奖励/);
    assert.deepEqual(h.execute(id,packet).profile,state.profile);
    assert.equal(h.db.prepare("SELECT count(*) n FROM social_chat WHERE prize IS NOT NULL").get()!.n,0);
    // Deterministic card for the actual settlement route, leaving reveal, nonce
    // and trigger timing under the same rules as the standard random pool.
    h.db.exec(`UPDATE rooms SET body=json_set(body,'$.deck.cards[0].key','weapon/04','$.deck.cards[0].count',1)`);
    h.tick(state.room!.board!.introMs);
    const flip=h.packet(id,{type:'flip',token:h.room(id).token,index:0});
    h.execute(id,flip);h.execute(id,flip);
    const chat=h.db.prepare('SELECT prize FROM social_chat WHERE prize IS NOT NULL').all();
    assert.equal(chat.length,1);
    assert.equal(JSON.parse(String(chat[0]!.prize)).item.key,'weapon:04');
  }
});

test('翻到时装时保留已有部件，只寄存没有空位的缺件，世界频道只播报一次',async t=>{
  const h=fixture(t), id=await h.player('夏风');
  const p=h.state(id).profile;
  p.wardrobe.push('hat:34');
  p.trade.reserve=Array.from({length:249},()=>({key:'piece:hat:17',bound:false,count:1}));
  h.db.prepare('UPDATE users SET profile=? WHERE id=?').run(JSON.stringify(p),id);
  h.send(id,{type:'create',...seed,solo:true,password:''});
  h.send(id,{type:'start'});
  h.load(id);
  h.finishStage(id);
  h.load(id);
  const final=h.finishStage(id);
  h.db.exec("UPDATE rooms SET body=json_set(body,'$.deck.cards[0].key','outfit/34','$.deck.cards[0].count',1)");
  h.tick(final.board!.introMs);
  const flip=h.packet(id,{type:'flip',token:h.room(id).token,index:0});
  h.execute(id,flip);
  h.execute(id,flip);
  const mail=h.db.prepare('SELECT attachments FROM letters JOIN letter_expiry ON letter=id WHERE recipient=?').all(id);
  assert.equal(mail.length,1);
  assert.deepEqual(JSON.parse(String(mail[0]!.attachments)),[
    {key:'piece:faceType:34',bound:false,count:1}
  ]);
  const chat=h.db.prepare('SELECT prize FROM social_chat WHERE prize IS NOT NULL').all();
  assert.equal(chat.length,1);
  assert.equal(JSON.parse(String(chat[0]!.prize)).item.key,'outfit:34');
});

test('三个携带槽在准备时换位或卸下，开局后拒绝改动和未携带的技能',async t=>{
  const h=fixture(t),id=await h.player('竹雨');
  h.send(id,{type:'create',...seed,solo:true,password:''});
  assert.deepEqual(h.room(id).seats[0]!.skills,['fly','hide','']);
  for(const skills of [['fly','fly'],['fly','hide','',''],['fire'],['pet'],['toString'],[null]]) {
    assert.throws(()=>h.send(id,{type:'skills',skills} as Command),/携带/);
  }
  h.send(id,{type:'skills',skills:['','fly']});
  assert.deepEqual(h.room(id).seats[0]!.skills,['','fly','']);
  h.send(id,{type:'start'});
  h.load(id);
  assert.deepEqual(h.room(id).arena!.players[0]!.skills,['','fly','']);
  assert.throws(()=>h.send(id,{type:'skills',skills:['hide']}),/开战/);
  assert.throws(()=>h.play(id,{type:'hide'}),/携带/);
});

test('正式关卡武器的必杀锁定蓄力组合，演出时间先于下一回合',async t=>{
  const h=fixture(t),id=await h.player('金橡');
  h.send(id,{type:'edit',profileKey:h.state(id).profileKey,action:{type:'buy',kind:'weapon',id:'04',activate:true}});
  h.send(id,{type:'edit',profileKey:h.state(id).profileKey,action:{type:'equip',kind:'weapon',id:'04'}});
  h.send(id,{type:'create',...seed,solo:false,password:''});
  h.send(id,{type:'start'});
  h.load(id);
  h.db.exec("UPDATE rooms SET body=json_set(body,'$.arena.players[0].rage',100)");
  const combo={extra:0,fork:true,boost:0} as const;
  assert.throws(()=>h.play(id,{type:'charge',skill:'ultimate',combo}),/三叉/);
  h.play(id,{type:'charge',skill:'ultimate'});
  h.tick(600);
  const shot={type:'shoot',angle:40,power:50,direction:1,skill:'ultimate'} as const;
  assert.throws(()=>h.play(id,{...shot,combo}),/变更组合/);
  h.play(id,shot);
  const r=h.room(id);
  assert.equal(r.arena!.lastShot!.bullets.length,3);
  assert.ok(r.playbackMs>1550);
  assert.throws(()=>h.send(id,{type:'play',token:r.token,input:{type:'skip'}}),/演出/);
});

test('每关胜利留在原场三秒，翻卡后回原房换装、邀请新队员再继续',async t=>{
  const h=fixture(t), a=await h.player('桔子'), b=await h.player('柚子');
  h.db.prepare("UPDATE users SET profile=json_set(profile,'$.offhand','02','$.offhands.02',json(?)) WHERE id=?")
    .run(JSON.stringify({level:0,active:true,bound:true}),a);
  const {code}=h.send(a,{type:'create',...seed,solo:false,password:''}).room!;
  h.send(a,{type:'start'});h.load(a);
  h.play(a,{type:'hide'});
  h.play(a,{type:'skill',skill:'offhand'});
  const won=h.finishStage(a);
  assert.equal(won.board!.introMs,won.playbackMs+3000);
  const flip=h.packet(a,{type:'flip',index:0,token:won.token});
  h.tick(won.board!.introMs-1);
  assert.throws(()=>h.execute(a,flip),/尚未/);
  h.tick(1);
  h.execute(a,flip); h.tick(3000);
  const room=h.room(a);
  assert.deepEqual([room.phase,room.stage,room.code,room.arena],['lobby',3,code,undefined]);
  assert.equal(h.state(b).rooms[0]!.stage,3);
  const {profile,profileKey}=h.state(a);
  h.send(a,{type:'edit',profileKey,action:{type:'saveLook',slot:0,look:{...profile.look,skin:'04'}}});
  h.send(b,{type:'join',code,password:''});
  assert.throws(()=>h.send(a,{type:'start'}),/准备/);
  h.start(a,b);
  assert.equal(h.room(a).arena!.players[0]!.look!.skin,'04');
  assert.equal(h.room(a).arena!.players[0]!.hideUses,1);
  assert.equal(h.room(a).arena!.players[0]!.uses,0);
  assert.equal(h.room(a).arena!.players[1]!.hideUses,0);
  assert.equal(h.room(a).arena!.players.length,2);
  assert.equal(h.room(a).arena!.roundOffset,won.arena!.round);
  assert.equal(h.room(a).arena!.stage,3);
});

test('直达首领和失败复活仅房主确认付款一次，重试不发跳过的小关奖励',async t=>{
  const h=fixture(t), a=await h.player('桔子'), b=await h.player('柚子');
  const create={type:'create',...seed,solo:false,password:''} as const;
  assert.throws(()=>h.send(a,{...create,stage:3}),/关序/);
  assert.throws(()=>h.send(a,{...create,practice:true}),/正式/);
  assert.throws(()=>h.send(a,{...create,boss:'diamonds'}),/钻石不足/);
  assert.throws(()=>h.send(a,{...create,boss:'gold' as 'diamonds'}),/货币/);
  assert.equal(h.state(a).room,null);
  h.db.prepare("UPDATE users SET profile=json_set(profile,'$.pollen',100,'$.diamonds',5) WHERE id=?").run(a);
  const packet=h.packet(a,{...create,boss:'pollen'});
  const {code}=h.execute(a,packet).room!;
  assert.equal(h.execute(a,packet).profile.pollen,50);
  assert.equal(h.room(a).stage,3);
  assert.throws(()=>h.send(a,{type:'revive',currency:'diamonds',token:''}),/失败/);
  h.send(b,{type:'join',code,password:''});h.start(a,b);
  while(h.room(a).phase==='battle') h.play(h.room(a).arena!.active,{type:'skip'});
  const loss=h.room(a);
  assert(!loss.result!.won);
  h.tick(loss.playbackMs);
  const retry={type:'revive',currency:'diamonds',token:loss.token} as const;
  assert.throws(()=>h.send(b,retry),/房主/);
  assert.throws(()=>h.send(a,{...retry,token:'old'}),/失败/);
  const pay=h.packet(a,retry);
  h.db.exec("CREATE TEMP TRIGGER deny BEFORE INSERT ON ledger BEGIN SELECT RAISE(ABORT,'中断'); END");
  assert.throws(()=>h.execute(a,pay),/中断/);
  assert.equal(h.state(a).profile.diamonds,5);
  h.db.exec('DROP TRIGGER deny');
  h.execute(a,pay);
  assert.equal(h.execute(a,pay).profile.diamonds,3);
  assert.equal(h.state(b).profile.diamonds,0);
  assert.equal(h.room(a).phase,'lobby');
  assert.equal(h.room(a).stage,3);
  assert.equal(h.room(a).code,code);
  h.start(a,b);
  assert.equal(h.room(a).arena!.stage,3);
  assert(h.room(a).arena!.players.every(p=>p.hp>0));
  assert.equal(h.state(a).profile.sand,0);
  const victory=h.finishStage(a);
  assert(victory.result?.won);
  assert.equal(victory.board!.introMs,victory.playbackMs+3000);
  h.tick(victory.remainingMs+victory.playbackMs);h.tick(3000);
  assert.equal(h.room(a).stage,1);
  assert.equal(h.room(a).phase,'lobby');
});

test('整备房直达首领保留队员和密码，拒绝重复换图扣款，失败后可免费重开', async t=>{
  const h=fixture(t), a=await h.player('枫叶'), b=await h.player('橡果');
  h.db.prepare("UPDATE users SET profile=json_set(profile,'$.diamonds',10) WHERE id=?").run(a);
  const {code}=h.send(a,{type:'create',...seed,solo:false,password:'123'}).room!;
  h.send(b,{type:'join',code,password:'123'});
  h.send(b,{type:'ready',ready:true});
  const boss={type:'map',...seed,boss:'diamonds'} as const;
  assert.throws(()=>h.send(b,boss),/房主/);
  assert.throws(()=>h.send(a,{...boss,boss:'pollen'}),/点券不足/);
  assert.equal(h.room(a).stage,1);
  assert(h.room(a).seats[1]!.ready);
  const paid=h.send(a,boss);
  assert.equal(paid.profile.diamonds,5);
  assert.equal(paid.room!.stage,3);
  assert(paid.room!.seats.every(s=>!s.ready));
  assert.throws(()=>h.send(a,boss),/已在首领关/);
  assert.equal(h.state(a).profile.diamonds,5);
  h.start(a,b);
  h.db.exec("UPDATE rooms SET body=json_set(body,'$.arena.round',200)");
  // Extra turns from agility must finish before the shared round ends.
  for(let i=0;i<6 && h.room(a).arena!.status==='playing';i++) h.play(h.room(a).arena!.active,{type:'skip'});
  const lost=h.room(a);
  assert.equal(lost.arena!.status,'lost');
  h.tick(lost.playbackMs);
  assert.throws(()=>h.send(a,{type:'revive',token:lost.token,currency:'pollen'}),/点券不足/);
  const again=h.send(a,{type:'return'});
  assert.equal(again.profile.diamonds,5);
  assert.equal(again.room!.code,code);
  assert.equal(again.room!.phase,'lobby');
  assert.equal(again.room!.stage,1);
  assert(again.room!.locked);
  assert.equal(again.room!.seats.length,2);
  h.start(a,b);
  assert.equal(h.room(a).arena!.limit,200);
});

test('新春版升级接续上一版双人远征，保留装备和角色，旧页面需要刷新',async t=>{
  const h=fixture(t);
  const host=await h.player('雪夜'), guest=await h.player('寒光');
  h.joinTeam(host,guest);
  h.start(host,guest);
  const before=h.state(host);
  const old='grove-6+look-4+pack-4+combat-11+market-3+quests-2';
  h.db.prepare("UPDATE rooms SET body=json_set(body,'$.version',?) WHERE code=?").run(old,before.room!.code);
  h.db.exec('DROP TABLE gift_claims; DROP TABLE gift_codes; DROP TABLE gift_batches; DROP TABLE pvp_bots; PRAGMA user_version=12;');
  h.restart();
  const next=h.state(host);
  assert.equal(next.room?.phase,'battle');
  assert.deepEqual(next.room?.arena?.players,before.room!.arena!.players);
  assert.equal(next.profileKey,before.profileKey);
  assert.equal(next.room?.code,h.room(guest).code);
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM pvp_bots').get()?.n,8);
  assert.throws(()=>h.execute(host,{...h.packet(host,{type:'leave'}),version:old}),/刷新/);
});

for(const version of [6,7,8]) test('竞技场升级后接续远征 grove-'+version+' 战局，旧客户端需要刷新',async t=>{
  const h=fixture(t),id=await h.player('炬光');
  h.send(id,{type:'create',...seed,solo:true,password:''});
  h.send(id,{type:'start'});
  h.load(id);
  h.shoot(id);
  const before=h.room(id);
  const old='grove-'+version+'+look-4+pack-4+combat-11+market-3+quests-2+duel-1';
  h.db.prepare("UPDATE rooms SET body=json_set(body,'$.version',?) WHERE code=?").run(old,before.code);
  h.restart();
  assert.equal(h.room(id).phase,'battle');
  assert.deepEqual(h.room(id).arena,before.arena);
  assert.throws(()=>h.execute(id,{...h.packet(id,{type:'leave'}),version:old}),/刷新/);
});

const groveRoute={...seed,dungeon:'twilight-warden',type:'create',solo:true,password:''} as const;
function unlockGrove(h:ReturnType<typeof fixture>) {
  h.db.exec(`UPDATE users SET profile=json_set(profile,'$.level',45,'$.pollen',200,
    '$.cleared.twilight-warden',json_object('stars',3,'bestRounds',12),
    '$.records.normal.twilight-warden',json_object('stars',2,'bestRounds',16))`);
}
test('困难暮林 · 连打四关，钟楼后先翻一张并回房，棘龙后才写战绩',async t=>{
  const h=fixture(t),id=await h.player('小夜');
  unlockGrove(h);
  h.send(id,{...groveRoute,difficulty:'hard'});
  h.send(id,{type:'start'});
  let rounds=0;
  for(let stage=1;stage<=4;stage++) {
    h.load(id);
    const a=h.room(id).arena!;
    assert.equal(a.stage,stage);
    assert.equal(a.roundOffset,rounds);
    const done=h.finishStage(id);
    assert.equal(done.arena!.status,'won');
    rounds+=done.arena!.round;
    assert.equal(done.board?.picks,stage===4?2:1);
    assert.equal(!!h.state(id).profile.records.hard[groveRoute.dungeon],stage===4);
    assert.equal(!!done.result,stage===4);
    if(stage===3) {
      h.restart();h.reconnect(id);
      assert.equal(h.room(id).board?.picks,1);
    }
  }
  assert.equal(h.room(id).result!.rounds,rounds);
  assert.match(h.room(id).result!.reward,/小关翻卡/);
});

test('暮林 · 直达首领按难度抵达钟楼或王庭，复用同一张付费凭据',async t=>{
  const h=fixture(t),id=await h.player('叶钥');
  unlockGrove(h);
  for(const difficulty of ['normal','hard'] as const) {
    const packet=h.packet(id,{...groveRoute,difficulty,boss:'pollen'});
    h.execute(id,packet);
    assert.equal(h.execute(id,packet).profile.pollen,difficulty==='normal'?150:100);
    assert.equal(h.room(id).stage,difficulty==='normal'?3:4);
    h.send(id,{type:'start'});h.load(id);
    const done=h.finishStage(id);
    assert.equal(done.board?.picks,2);
    assert.doesNotMatch(done.result!.reward,/小关翻卡/);
    h.tick(done.remainingMs+done.playbackMs);h.tick(3000);
    h.send(id,{type:'leave'});
  }
});

test('grove-8 暮林旧首领战续打不换怪，旧直达凭据继续进尾关',async t=>{
  const h=fixture(t),id=await h.player('晚钟'),second=await h.player('弦月');
  unlockGrove(h);
  h.db.exec("UPDATE users SET profile=json_set(profile,'$.cleared.mushroom-crossing',json_object('stars',3,'bestRounds',10))");
  h.send(id,{...groveRoute,difficulty:'easy',boss:'pollen'});
  h.send(id,{type:'start'});h.load(id);
  h.send(second,{...groveRoute,difficulty:'easy',boss:'pollen'});
  h.db.exec(`UPDATE rooms SET body=json_set(body,
    '$.version','grove-8+look-4+pack-6+combat-14+market-4+quests-3+duel-4','$.difficulty','hard')`);
  h.db.exec("UPDATE rooms SET body=json_set(body,'$.arena.difficulty','hard') WHERE json_extract(body,'$.phase')='battle'");
  h.restart();h.reconnect(id);h.reconnect(second);
  assert.equal(h.room(second).stage,4);
  assert.equal(h.state(second).profile.pollen,150);
  assert.equal(h.room(id).arena!.legacyTwilight,true);
  assert.equal(h.room(id).arena!.targets[0]!.name,'暮光守林者');
  assert.equal(h.finishStage(id).board?.picks,2);
  assert.ok(h.state(id).profile.records.hard[groveRoute.dungeon]);
});

test('翻牌碎片因满背包寄存时仍立即结算宠物经验，重试不会再次升级',async t=>{
  const h=fixture(t), id=await h.player('满仓');
  const p=h.state(id).profile;
  p.pets['03']={level:19,stars:3,active:2,xp:220};
  p.trade.reserve=Array.from({length:75},()=>({key:'potion:1',bound:false,count:1}));
  h.db.prepare('UPDATE users SET profile=? WHERE id=?').run(JSON.stringify(p),id);
  h.send(id,{type:'create',...seed,solo:true,password:''});
  h.send(id,{type:'start'});
  h.load(id);
  const result=h.finishStage(id);
  h.db.exec("UPDATE rooms SET body=json_set(body,'$.deck.cards[0].key','shard/03','$.deck.cards[0].count',2)");
  h.tick(result.board!.introMs);
  const flip=h.packet(id,{type:'flip',token:h.room(id).token,index:0});
  h.execute(id,flip);
  h.execute(id,flip);
  const after=h.state(id).profile;
  assert.deepEqual(after.pets['03'],{level:20,stars:3,active:2,xp:40});
  assert.equal(after.shards['03'],undefined);
  const mail=h.db.prepare('SELECT attachments FROM letters JOIN letter_expiry ON letter=id WHERE recipient=?').all(id);
  assert.equal(mail.length,1);
  assert.deepEqual(JSON.parse(String(mail[0]!.attachments)),[{key:'shard:03',bound:false,count:2}]);
});

test('grove-9 旧矿谷去掉真假铃，保留矿车、已付直达费用和战况，重启后可直接击败菇王',async t=>{
  const h=fixture(t),id=await h.player('蘑菇车长');
  const dungeon='mushroom-crossing';
  h.db.exec(`UPDATE users SET profile=json_set(profile,'$.level',45,'$.pollen',100,
    '$.cleared.first-seed',json_object('stars',3,'bestRounds',9))`);
  h.send(id,{...seed,dungeon,type:'create',solo:true,password:'',boss:'pollen'});
  h.send(id,{type:'start'});
  h.load(id);
  const before=h.room(id).arena!;
  const old=structuredClone(before);
  old.recommended='bell';
  old.progress=2;
  old.durability=66;
  old.relicUsed=true;
  old.targets.find(t=>t.id==='boss')!.guarded=true;
  old.intents=old.intents.filter(i=>i.source!=='boss');
  for(const [n,key] of ['bell','decoy'].entries()) old.targets.push({
    id:key,kind:'mechanism',name:'桥铃',x:n?1030:760,y:260,radius:50,hp:0,maxHp:0,lit:!n,burn:0,
  });
  const version='grove-9+look-4+pack-6+combat-16+market-5+quests-3+duel-4';
  h.db.prepare("UPDATE rooms SET body=json_set(body,'$.version',?,'$.arena',json(?))").run(version,JSON.stringify(old));
  h.restart(); h.reconnect(id);
  const resumed=h.room(id).arena!;
  assert.deepEqual(resumed.players,before.players);
  assert.deepEqual(resumed.targets,before.targets);
  assert.equal(resumed.durability,66);
  assert.equal(resumed.relicUsed,true);
  assert.equal(resumed.recommended,'boss');
  assert.ok(!resumed.intents.some(i=>i.source==='boss'));
  assert.equal(h.state(id).profile.pollen,50);
  h.restart(); h.reconnect(id);
  assert.deepEqual(h.room(id).arena,resumed);
  const end=h.finishStage(id);
  assert.equal(end.arena!.status,'won');
  assert.equal(end.board!.picks,2);
  assert.ok(h.state(id).profile.cleared[dungeon]);
});

test('grove-10 旧版房间更新到普通，保留首领直达和历史困难成绩', async t=>{
  const h=fixture(t), id=await h.player('旧花田');
  h.db.exec("UPDATE users SET profile=json_set(profile,'$.level',8,'$.cleared.first-seed',json_object('stars',3,'bestRounds',11),'$.records.normal.first-seed',json_object('stars',2,'bestRounds',15),'$.records.hard.first-seed',json_object('stars',1,'bestRounds',25))");
  h.send(id,{type:'create',...seed,difficulty:'normal',solo:true,password:''});
  const old=CONTENT_VERSION.replace('grove-11+','grove-10+');
  h.db.prepare("UPDATE rooms SET body=json_set(body,'$.version',?,'$.difficulty','hard','$.stage',3)").run(old);
  h.restart();h.reconnect(id);
  const r=h.room(id);
  assert.equal(r.difficulty,'normal');
  assert.equal(r.stage,3);
  assert.equal(h.state(id).profile.records.hard['first-seed']?.bestRounds,25);
  h.send(id,{type:'start'});h.load(id);
  assert.equal(h.room(id).arena!.targets[0]!.maxHp,825);
});
