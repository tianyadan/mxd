import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { type Command, type Envelope } from '../assets/scripts/online/protocol';
import { Camp } from '../server/camp';
import { Store } from '../server/store';
import {
  baseParts, starterLook, applyPreset, changePart, missingPieces, ownedPieces, pieces, presetLook, setPrice, type Look,
} from '../assets/scripts/online/look';
import {
  canEnter, clearRecord, editProfile, fighter, grantVictory, newProfile, outfits, stats, upgradeProfile,
  walletSnapshot, type ProfileAction,
} from '../assets/scripts/online/progression';

test('v2 展开旧套装为散件和第一方案，原有进度不变，损坏的旧档不会用初始余额兜底', () => {
  const fresh = newProfile('银杏');
  const { look, looks, wardrobe, activeLook, records, ...old } = fresh;
  const saved = {
    ...old, version: 2, gold: 0, pollen: 123, outfit: '04', outfits: ['01', '04'],
    weapons: { ...old.weapons, '01': { level: 8, tier: 0, active: true } },
    pets: { '01': { level: 2, stars: 3, xp: 12, active: 1 } }, pet: '01',
    cleared: { 'first-seed': { stars: 3, bestRounds: 8 } },
  };
  const p = upgradeProfile(saved);
  assert.equal(p.version, 3);
  assert.deepEqual(p.look, presetLook('04'));
  assert.deepEqual(p.looks, [p.look, null, null]);
  assert.deepEqual(p.wardrobe, ownedPieces(saved.outfits));
  assert.deepEqual(p.records, { normal: {}, hard: {} });
  assert.equal(p.activeLook, 0);
  for (const [key, value] of Object.entries(saved)) {
    if (key !== 'version') assert.deepEqual(Reflect.get(p, key), value);
  }
  assert.deepEqual(upgradeProfile(JSON.parse(JSON.stringify(p))), p);
  assert.deepEqual(upgradeProfile(saved), p);
  assert.equal(canEnter(p, 'first-seed', 'normal'), true);
  assert.equal(canEnter(p, 'first-seed', 'hard'), false);
  assert.throws(() => upgradeProfile({ ...saved, gold: undefined }));
  assert.throws(() => upgradeProfile({ ...saved, outfit: '06' }));
  assert.throws(() => upgradeProfile({ ...saved, weapons: { '01': { level: 5 } } }));
  assert.throws(() => upgradeProfile({ ...p, wardrobe: [] }));
  assert.throws(() => upgradeProfile({ ...p, looks: [p.look, presetLook('06'), null] }));
  assert.throws(() => upgradeProfile({ ...p, activeLook: 1 }));
});

test('前后发、眼型、衣装共 1296 种搭配均通过部位和归属校验，分装、锁定与显隐可逆', () => {
  const owned = ownedPieces(outfits.map(set => set.id));
  let count = 0;
  for (const { id } of outfits) for (const front of outfits) for (const back of outfits) for (const eyes of outfits) {
    const look = { ...presetLook(id), frontHair: front.id, backHair: back.id, eyes: eyes.id };
    assert.deepEqual(missingPieces(look, owned), []);
    count++;
  }
  assert.equal(count, 1296);
  const base = changePart(presetLook('01'), 'top', '03');
  const dress = changePart(base, 'dress', '04');
  assert.deepEqual(changePart(dress, 'dress', ''), base);
  assert.equal(changePart(dress, 'bottom', '02').dress, '');
  assert.equal(changePart(applyPreset(base, '05', new Set()), 'dress', '').top, base.top);
  const locked = applyPreset({ ...dress, hideHat: true }, '05', new Set(['hat', 'eyes', 'top']));
  assert.equal(locked.eyes, base.eyes);
  assert.equal(locked.top, base.top);
  assert.equal(locked.hat, base.hat);
  assert.equal(locked.hideHat, true);
  assert.equal(locked.dress, '05');
  assert.equal(changePart(locked, 'hat', '').hideHat, false);
});

test('单件与补齐套装同价，收齐单件自动拥有整套，重复购买或伪造价格不扣款', () => {
  for (const outfit of outfits) {
    const p = newProfile('游侠');
    const all = pieces.filter(piece => piece.id === outfit.id && piece.price);
    assert.equal(setPrice(p.wardrobe, outfit.id), outfit.price);
    assert.equal(all.reduce((sum, piece) => sum + piece.price, 0), outfit.price);
    if (outfit.price === 0) continue;
    const first = all[0]!;
    const start = p.pollen;
    const buy = { type: 'buyPart', part: first.part, id: first.id } as const;
    editProfile(p, buy);
    assert.equal(p.pollen, start - first.price);
    assert.equal(setPrice(p.wardrobe, outfit.id), outfit.price - first.price);
    const single = structuredClone(p);
    const bundle = { type: 'buy', kind: 'outfit', id: outfit.id } as const;
    editProfile(p, bundle);
    for (const piece of all.slice(1)) editProfile(single, { type: 'buyPart', part: piece.part, id: piece.id });
    assert.equal(single.pollen, start - outfit.price);
    assert.equal(single.pollen, p.pollen);
    assert.deepEqual(single.outfits, p.outfits);
    assert.deepEqual(new Set(single.wardrobe), new Set(p.wardrobe));
    assert.deepEqual(upgradeProfile(single), single);
    const before = structuredClone(single);
    for (const duplicate of [buy, bundle]) assert.throws(() => editProfile(single, duplicate));
    assert.deepEqual(single, before);
  }
  const p = newProfile('新芽');
  for (const part of ['frontHair', 'backHair', 'eyes', 'top', 'bottom']) {
    assert(p.wardrobe.includes(part + ':01') && p.wardrobe.includes(part + ':02'));
  }
  const action = { type: 'buyPart', part: 'hat', id: '06' } as const;
  assert.throws(() => editProfile(p, { ...action, price: 0 } as ProfileAction));
  assert.throws(() => editProfile(p, { ...action, part: '__proto__' } as unknown as ProfileAction));
  assert.throws(() => editProfile(p, { ...action, id: '99' }));
  p.pollen = 0;
  const before = structuredClone(p);
  assert.throws(() => editProfile(p, action));
  assert.deepEqual(p, before);
});

test('保存三套个人搭配不改变属性和已生成的出战资料，试穿、隐藏或覆盖均不能绕过持有校验', () => {
  const p = newProfile('樱桃');
  const current = fighter(p, 'id');
  const invalid = [
    { ...p.look, dress: '04' }, { ...p.look, hat: '04', hideHat: true },
    { ...p.look, eyes: '' }, { ...p.look, top: '05' }, { ...p.look, hideBack: true },
    { ...p.look, bad: 1 }, { ...p.look, hideHat: 'true' }, { ...p.look, hairColor: '__proto__' },
  ];
  const original = structuredClone(p);
  for (const look of invalid) {
    assert.throws(() => editProfile(p, { type: 'saveLook', slot: 1, look: look as Look }));
    assert.deepEqual(p, original);
  }
  assert.throws(() => editProfile(p, { type: 'saveLook', slot: 3, look: p.look } as unknown as ProfileAction));
  for (const [part, id] of [['frontHair', '04'], ['backHair', '04'], ['eyes', '05'], ['top', '03'], ['shoes', '05']] as const) {
    editProfile(p, { type: 'buyPart', part, id });
  }
  const custom = { ...p.look, hat: '01', frontHair: '04', backHair: '04', hairColor: '04', eyes: '05', top: '03', shoes: '05' };
  editProfile(p, { type: 'saveLook', slot: 1, look: custom });
  const dressed = fighter(p, 'id');
  editProfile(p, { type: 'saveLook', slot: 2, look: { ...custom, hideHat: true } });
  assert.deepEqual(current.look, original.look);
  assert.deepEqual(dressed.look, custom);
  assert.deepEqual(p.looks, [original.look, custom, { ...custom, hideHat: true }]);
  assert.deepEqual(stats(p), stats(original));
  assert.deepEqual(upgradeProfile(JSON.parse(JSON.stringify(p))), p);
});

test('同副本按难度解锁和记分，首通资源只发简单，困难夜班车票章一次获得并保留', () => {
  const p = newProfile('远行');
  const id = 'mushroom-crossing';
  assert.throws(() => grantVictory(p, id, 3, 3, 'normal'));
  grantVictory(p, 'first-seed', 5, 2);
  grantVictory(p, id, 8, 3);
  assert.equal(canEnter(p, id, 'normal'), true);
  assert.equal(canEnter(p, id, 'hard'), false);
  assert.throws(() => grantVictory(p, id, 4, 2, 'hard'));
  const wallet = walletSnapshot(p);
  const shards = p.shards['01']!;
  assert.match(grantVictory(p, id, 12, 1, 'normal'), /银章/);
  assert.equal(canEnter(p, id, 'hard'), true);
  assert.match(grantVictory(p, id, 16, 2, 'hard'), /金章/);
  assert.match(grantVictory(p, id, 18, 3, 'hard', true), /夜班车票章/);
  assert.doesNotMatch(grantVictory(p, id, 15, 2, 'hard', true), /首通|金章|车票章/);
  grantVictory(p, id, 19, 1, 'hard');
  assert.equal(p.pollen, wallet.pollen);
  assert.equal(p.gold, wallet.gold + 5 * 60);
  assert.equal(p.shards['01'], shards + 5);
  assert.deepEqual(clearRecord(p, id), { stars: 3, bestRounds: 8 });
  assert.deepEqual(clearRecord(p, id, 'normal'), { stars: 1, bestRounds: 12 });
  assert.deepEqual(clearRecord(p, id, 'hard'), { stars: 3, bestRounds: 15, ticket: true });
  assert.deepEqual(upgradeProfile(p), p);
});

test('房间只同步已保存的外观，重发不重复扣费，换装取消准备，加载开始后冻结搭配', async t => {
  const store = new Store(':memory:');
  t.after(() => store.close());
  const camp = new Camp(store);
  const host = store.authenticate(await store.register('月', 'moonlight'));
  const guest = store.authenticate(await store.register('星', 'starlight'));
  function packet(id: string, command: Command): Envelope {
    const s = camp.state(id);
    return { command, version: s.version, nonce: randomUUID(), revision: s.room?.revision ?? 0, room: s.room?.code ?? '' };
  }
  const send = (id: string, command: Command) => camp.execute(id, packet(id, command));
  const room = send(host, { type: 'create', dungeon: 'first-seed', stage: 1, solo: false, password: '', practice: false }).room!;
  const joined = send(guest, { type: 'join', code: room.code, password: '' });
  const purchase = packet(guest, { type: 'edit', profileKey: joined.profileKey,
    action: { type: 'buyPart', part: 'eyes', id: '05' } });
  const paid = camp.execute(guest, purchase);
  assert.equal(paid.profile.pollen, camp.execute(guest, purchase).profile.pollen);
  assert(paid.profile.pollen < joined.profile.pollen);
  send(guest, { type: 'ready', ready: true });
  assert.equal(camp.state(host).room!.seats[1]?.look.eyes, '01');
  const look = changePart(paid.profile.look, 'eyes', '05');
  const save = { type: 'saveLook', slot: 1, look } as const;
  assert.throws(() => send(guest, { type: 'edit', profileKey: joined.profileKey, action: save }), /资料已变更/);
  const dressed = send(guest, { type: 'edit', profileKey: paid.profileKey, action: save });
  assert.deepEqual(store.profile(guest).look, look);
  const seat = camp.state(host).room!.seats[1]!;
  assert.equal(seat.ready, false);
  assert.deepEqual(seat.look, look);
  assert(!('looks' in seat) && !('wardrobe' in seat) && !('pollen' in seat));
  assert.notEqual(camp.state(host).profile.look.eyes, look.eyes);
  send(guest, { type: 'ready', ready: true });
  const loading = send(host, { type: 'start' }).room!;
  assert.throws(() => send(guest, { type: 'edit', profileKey: dressed.profileKey, action: save }), /战局中/);
  send(guest, { type: 'loaded', token: loading.token });
  const arena = send(host, { type: 'loaded', token: loading.token }).room!.arena!;
  assert.deepEqual(arena.players.find(p => p.id === guest)?.look, look);
});

test('初始款仅开放五个基础部位，老角色可免费另存初始形象并保留原搭配', () => {
  const p = newProfile('橘花');
  assert.deepEqual(p.look, starterLook());
  assert.equal(p.look.hat + p.look.coat + p.look.back, '');
  assert.deepEqual(missingPieces(p.look, p.wardrobe), []);
  assert.equal(p.wardrobe.some(key => key.endsWith(':00')), false);
  for (const part of baseParts) assert.equal(p.look[part], '00');
  for (const part of ['eyes','skin','hat','dress','coat','back'] as const) {
    assert.throws(() => missingPieces({ ...p.look, [part]:'00' }, p.wardrobe));
  }
  const old = presetLook('01');
  p.look = old;
  p.looks[0] = old;
  const restored = upgradeProfile(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(restored.look, old);
  editProfile(restored, { type:'saveLook', slot:1, look:starterLook() });
  assert.deepEqual(restored.looks, [old, starterLook(), null]);
  assert.deepEqual(walletSnapshot(restored), walletSnapshot(p));
  assert.deepEqual(upgradeProfile(JSON.parse(JSON.stringify(restored))), restored);
});
