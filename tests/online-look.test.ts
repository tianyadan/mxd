import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { type Command, type Envelope } from '../assets/scripts/online/protocol';
import { Camp } from '../server/camp';
import { Store } from '../server/store';
import { isMapleSet } from '../assets/scripts/online/fashion';
import { defaultCatalog, giftable, stock } from '../assets/scripts/online/market';
import { isOutfitOnlyPart,
  baseParts, defaultLook, starterLook, applyPreset, canWearLook, changePart, genderForSet, missingPieces, ownedPieces, pieces,
  presetLook, setPrice, type Look,
} from '../assets/scripts/online/look';
import {
  canEnter, clearRecord, editProfile, fighter, grantVictory, newProfile, outfits, stats, upgradeProfile,
  walletSnapshot, type ProfileAction,
} from '../assets/scripts/online/progression';

test('v2 展开旧套装为散件和第一方案，保留钱包和装备进度，损坏的旧档不会用初始余额兜底', () => {
  const fresh = newProfile('银杏');
  const { look, looks, wardrobe, activeLook, records, ...old } = fresh;
  const saved = {
    ...old, version: 2, gold: 0, pollen: 123, outfit: '04', outfits: ['01', '04'],
    weapon: '01', weapons: { '01': { level: 8, tier: 0, active: true } },
    pets: { '01': { level: 2, stars: 3, xp: 12, active: 1 } }, pet: '01',
    cleared: { 'first-seed': { stars: 3, bestRounds: 8 } },
  };
  const p = upgradeProfile(structuredClone(saved));
  assert.equal(p.version, 9);
  assert.deepEqual(p.look, presetLook('04'));
  assert.deepEqual(p.looks, [p.look, null, null]);
  assert.deepEqual(p.wardrobe, ownedPieces(saved.outfits));
  assert.deepEqual(p.records, { normal: {}, hard: {} });
  assert.equal(p.activeLook, 0);
  assert.equal(p.weapons['16'],undefined);
  assert.deepEqual(p.weapons['01'], { level:8, tier:0, active:true, bound:true });
  assert.deepEqual(p.pets,{});
  assert.equal(p.pet,'');
  assert.equal(p.trade.bound['piece:dress:04'],1);
  for (const [key, value] of Object.entries(saved)) {
    if (!['version','weapons','pets','pet','trade'].includes(key)) assert.deepEqual(Reflect.get(p, key), value);
  }
  assert.deepEqual(upgradeProfile(JSON.parse(JSON.stringify(p))), p);
  assert.deepEqual(upgradeProfile(saved), p);
  assert.equal(canEnter(p, 'first-seed', 'normal'), false);
  assert.equal(canEnter({...p,level:3}, 'first-seed', 'normal'), true);
  assert.equal(canEnter(p, 'first-seed', 'hard'), false);
  assert.throws(() => upgradeProfile({ ...saved, gold: undefined }));
  assert.throws(() => upgradeProfile({ ...saved, outfit: '06' }));
  assert.throws(() => upgradeProfile({ ...saved, weapons: { '01': { level: 5 } } }));
  assert.throws(() => upgradeProfile({ ...p, wardrobe: [] }));
  assert.throws(() => upgradeProfile({ ...p, looks: [p.look, presetLook('06'), null] }));
  assert.throws(() => upgradeProfile({ ...p, activeLook: 1 }));
});

test('前后发、脸型和衣装组合分别校验归属与性别，分装、锁定与显隐可逆', () => {
  const owned = ownedPieces(outfits.map(set => set.id));
  const styles = (part: string) => pieces.filter(piece => piece.part === part);
  assert.deepEqual(['frontHair','backHair','faceType'].map(part => styles(part).length), [15,15,15]);
  let count = 0;
  for (const { id } of outfits) for (const front of styles('frontHair'))
    for (const back of styles('backHair')) for (const faceType of styles('faceType')) {
    const look = { ...presetLook(id), frontHair: front.id, backHair: back.id, faceType: faceType.id };
    assert.deepEqual(missingPieces(look, owned), []);
    const gender = genderForSet(id)!;
    const hair = gender==='male' ? ['01','03','29','30','33'] : ['02','04','05','06','27','28','31','32','34','37'];
    const faces = gender==='male' ? ['02','03','29','30','33'] : ['01','04','05','06','27','28','31','32','34','37'];
    assert.equal(canWearLook(look,gender),hair.includes(front.id) && hair.includes(back.id) && faces.includes(faceType.id));
    count++;
  }
  assert.equal(count, 15 ** 3 * outfits.length);
  const base = changePart(presetLook('18'), 'top', '23');
  const dress = changePart(base, 'dress', '04');
  assert.deepEqual(changePart(dress, 'dress', ''), base);
  assert.equal(changePart(dress, 'bottom', '02').dress, '');
  assert.equal(changePart(applyPreset(base, '05', new Set()), 'dress', '').top, base.top);
  const locked = applyPreset({ ...dress, hideHat: true }, '05', new Set(['hat', 'faceType', 'top']));
  assert.equal(locked.faceType, base.faceType);
  assert.equal(locked.top, base.top);
  assert.equal(locked.hat, base.hat);
  assert.equal(locked.hideHat, true);
  assert.equal(locked.dress, '05');
  assert.equal(changePart(locked, 'hat', '').hideHat, false);
});

test('仍在售的散件可抵扣整套，退役散件与重复购买均不扣款', () => {
  for (const outfit of outfits) {
    const p = newProfile('游侠',genderForSet(outfit.id));
    p.pollen = 360;
    const all = pieces.filter(piece => piece.id === outfit.id && piece.price);
    assert.equal(setPrice(p.wardrobe, outfit.id), outfit.price);
    assert.equal(all.reduce((sum, piece) => sum + piece.price, 0), outfit.price);
    if (outfit.price === 0) continue;
    if (['38','39'].includes(outfit.id)) {
      for(const piece of all) assert.throws(()=>editProfile(p,{type:'buyPart',part:piece.part,id:piece.id}),/下架/);
      assert.throws(()=>editProfile(p,{type:'buy',kind:'outfit',id:outfit.id}),/副本限定/);
      continue;
    }
    if (isMapleSet(outfit.id)) {
      const before=p.pollen;
      for(const piece of all) assert.throws(()=>editProfile(p,{type:'buyPart',part:piece.part,id:piece.id}),/下架/);
      assert.equal(p.pollen,before);
      editProfile(p,{type:'buy',kind:'outfit',id:outfit.id});
      assert.equal(p.pollen,before-outfit.price);
      assert.deepEqual(missingPieces(presetLook(outfit.id),p.wardrobe),[]);
      continue;
    }
    const first = all.find(piece=>!isOutfitOnlyPart(piece.part))!;
    const start = p.pollen;
    const buy = { type: 'buyPart', part: first.part, id: first.id } as const;
    editProfile(p, buy);
    assert.equal(p.pollen, start - first.price);
    assert.equal(setPrice(p.wardrobe, outfit.id), outfit.price - first.price);
    const single = structuredClone(p);
    const bundle = { type: 'buy', kind: 'outfit', id: outfit.id } as const;
    editProfile(p, bundle);
    for (const piece of all.filter(x=>isOutfitOnlyPart(x.part))) {
      assert.throws(()=>editProfile(single,{type:'buyPart',part:piece.part,id:piece.id}),/下架/);
    }
    assert.equal(single.pollen,start-first.price);
    assert(all.filter(x=>isOutfitOnlyPart(x.part)).every(x=>!single.wardrobe.includes(x.key)));
    editProfile(single, bundle);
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
  assert.equal(pieces.some(piece=>piece.price && p.wardrobe.includes(piece.key)),false);
  p.pollen = 100;
  const action = { type: 'buyPart', part: 'hat', id: '06' } as const;
  assert.throws(() => editProfile(p, { ...action, price: 0 } as ProfileAction));
  assert.throws(() => editProfile(p, { ...action, part: '__proto__' } as unknown as ProfileAction));
  assert.throws(() => editProfile(p, { ...action, id: '99' }));
  p.pollen = 0;
  const before = structuredClone(p);
  assert.throws(() => editProfile(p, action));
  assert.deepEqual(p, before);
});

test('保存三套个人搭配只计当前方案，保留已生成的出战资料，试穿、隐藏或覆盖均不能绕过持有校验', () => {
  const p = newProfile('樱桃','female');
  p.pollen = 360;
  const current = fighter(p, 'id');
  const invalid = [
    { ...p.look, dress: '04' }, { ...p.look, hat: '04', hideHat: true },
    { ...p.look, faceType: '' }, { ...p.look, top: '05' }, { ...p.look, hideBack: true },
    { ...p.look, bad: 1 }, { ...p.look, hideHat: 'true' }, { ...p.look, hairColor: '__proto__' },
  ];
  const original = structuredClone(p);
  for (const look of invalid) {
    assert.throws(() => editProfile(p, { type: 'saveLook', slot: 1, look: look as Look }));
    assert.deepEqual(p, original);
  }
  assert.throws(() => editProfile(p, { type: 'saveLook', slot: 3, look: p.look } as unknown as ProfileAction));
  for (const [part, id] of [['hat','17'], ['frontHair', '04'], ['backHair', '04'], ['faceType', '05'], ['top', '23'], ['shoes', '05']] as const) {
    if(isOutfitOnlyPart(part)) p.wardrobe.push(part+':'+id); // Previously acquired cosmetic.
    else editProfile(p, { type: 'buyPart', part, id });
  }
  const custom = { ...p.look, hat: '17', frontHair: '04', backHair: '04', hairColor: '04', faceType: '05', top: '23', shoes: '05' };
  editProfile(p, { type: 'saveLook', slot: 1, look: custom });
  const dressed = fighter(p, 'id');
  editProfile(p, { type: 'saveLook', slot: 2, look: { ...custom, hideHat: true } });
  assert.deepEqual(current.look, original.look);
  assert.deepEqual(dressed.look, custom);
  assert.deepEqual(p.looks, [original.look, custom, { ...custom, hideHat: true }]);
  assert.equal(stats(p).attack,stats(original).attack+20);
  assert.equal(stats(p).armor,100);
  assert.equal(stats(p).attack,dressed.attack);
  assert.deepEqual(upgradeProfile(JSON.parse(JSON.stringify(p))), p);
});

test('允许购买并赠送异性时装，持有整套也不能直接穿戴、隐藏穿戴或藏在裙下', () => {
  const p = newProfile('青橙','female');
  p.pollen = 300;
  for (const id of ['03','04']) editProfile(p,{type:'buy',kind:'outfit',id});
  assert.ok(giftable(p,defaultCatalog().items).some(row=>row.key==='outfit:03'));
  const before = structuredClone(p);
  assert.throws(()=>editProfile(p,{type:'equip',kind:'outfit',id:'03'}), /性别/);
  const dress = presetLook('04');
  for (const look of [presetLook('03'), {...dress,top:'03'}, {...dress,bottom:'03'},
    {...dress,hat:'03',hideHat:true}, {...dress,back:'03',hideBack:true}, {...dress,glasses:'03'}]) {
    assert.deepEqual(missingPieces(look,p.wardrobe),[]);
    assert.throws(()=>editProfile(p,{type:'saveLook',slot:1,look}), /性别/);
    assert.deepEqual(p,before);
  }
  editProfile(p,{type:'equip',kind:'outfit',id:'04'});
  assert.ok(canWearLook(p.look,'female'));
  assert.equal(p.trade.bound['piece:dress:04'],1);
  assert.equal(p.trade.bound['piece:hat:03'],undefined);
});

test('同副本按难度解锁和记分，首通只给经验和金币，困难夜班车票章一次获得并保留', () => {
  const p = newProfile('远行');
  const id = 'mushroom-crossing';
  assert.throws(() => grantVictory(p, id, 3, 3, 'normal'));
  grantVictory(p, 'first-seed', 5, 2);
  assert.equal(canEnter(p,id),false);
  grantVictory(p, 'first-seed', 5, 2);
  grantVictory(p, id, 8, 3);
  assert.equal(canEnter(p, id, 'normal'), false);
  p.level=6; p.xp=0;
  assert.equal(canEnter(p, id, 'normal'), true);
  assert.equal(canEnter(p, id, 'hard'), false);
  assert.throws(() => grantVictory(p, id, 4, 2, 'hard'));
  const wallet = walletSnapshot(p);
  const shards = structuredClone(p.shards);
  assert.match(grantVictory(p, id, 12, 1, 'normal'), /银章/);
  assert.equal(canEnter(p, id, 'hard'), true);
  assert.match(grantVictory(p, id, 16, 2, 'hard'), /金章/);
  assert.match(grantVictory(p, id, 18, 3, 'hard', true), /夜班车票章/);
  assert.doesNotMatch(grantVictory(p, id, 15, 2, 'hard', true), /首通|金章|车票章/);
  grantVictory(p, id, 19, 1, 'hard');
  assert.equal(p.pollen, wallet.pollen);
  assert.equal(p.gold, wallet.gold + 2 * 81 + 5 * 98);
  assert.deepEqual(p.shards, shards);
  assert.deepEqual(clearRecord(p, id), { stars: 3, bestRounds: 8 });
  assert.deepEqual(clearRecord(p, id, 'normal'), { stars: 1, bestRounds: 12 });
  assert.deepEqual(clearRecord(p, id, 'hard'), { stars: 3, bestRounds: 15, ticket: true });
  assert.deepEqual(upgradeProfile(p), p);
});

test('房间只同步已保存的外观，重发不重复扣费，换装取消准备，加载开始后冻结搭配', async t => {
  const store = new Store(':memory:');
  t.after(() => store.close());
  const camp = new Camp(store);
  const host = store.authenticate(await store.register('月', 'moonlight', 'female'));
  const guest = store.authenticate(await store.register('星', 'starlight', 'female'));
  store.save(guest,{...store.profile(guest),pollen:500});
  function packet(id: string, command: Command): Envelope {
    const s = camp.state(id);
    return { command, version: s.version, nonce: randomUUID(), revision: s.room?.revision ?? 0, room: s.room?.code ?? '' };
  }
  const send = (id: string, command: Command) => camp.execute(id, packet(id, command));
  const room = send(host, { type: 'create', dungeon: 'first-seed', stage: 1, solo: false, password: '', practice: false }).room!;
  const joined = send(guest, { type: 'join', code: room.code, password: '' });
  const purchase = packet(guest, { type: 'edit', profileKey: joined.profileKey,
    action: { type: 'buy', kind: 'outfit', id: '05' } });
  const paid = camp.execute(guest, purchase);
  assert.equal(paid.profile.pollen, camp.execute(guest, purchase).profile.pollen);
  assert(paid.profile.pollen < joined.profile.pollen);
  send(guest, { type: 'ready', ready: true });
  assert.equal(camp.state(host).room!.seats[1]?.look.faceType, defaultLook('female').faceType);
  const look = changePart(paid.profile.look, 'faceType', '05');
  const save = { type: 'saveLook', slot: 1, look } as const;
  assert.throws(() => send(guest, { type: 'edit', profileKey: joined.profileKey, action: save }), /资料已变更/);
  const dressed = send(guest, { type: 'edit', profileKey: paid.profileKey, action: save });
  assert.deepEqual(store.profile(guest).look, look);
  const seat = camp.state(host).room!.seats[1]!;
  assert.equal(seat.ready, false);
  assert.deepEqual(seat.look, look);
  assert(!('looks' in seat) && !('wardrobe' in seat) && !('pollen' in seat));
  assert.notEqual(camp.state(host).profile.look.faceType, look.faceType);
  send(guest, { type: 'ready', ready: true });
  const loading = send(host, { type: 'start' }).room!;
  assert.throws(() => send(guest, { type: 'edit', profileKey: dressed.profileKey, action: save }), /战局中/);
  send(guest, { type: 'loaded', token: loading.token });
  const arena = send(host, { type: 'loaded', token: loading.token }).room!.arena!;
  assert.deepEqual(arena.players.find(p => p.id === guest)?.look, look);
});

test('初始款仅开放五个基础部位，老角色可免费另存同性别的初始形象并保留原搭配', () => {
  const p = newProfile('橘花','female');
  // Load the free starter outfit explicitly, just like an existing save.
  editProfile(p,{type:'saveLook', slot:0, look:starterLook()});
  assert.deepEqual(p.look, starterLook());
  assert.equal(p.look.hat + p.look.coat + p.look.back, '');
  assert.deepEqual(missingPieces(p.look, p.wardrobe), []);
  assert.equal(p.wardrobe.some(key => key.endsWith(':00')), false);
  for (const part of baseParts) assert.equal(p.look[part], '00');
  for (const part of ['faceType','skin','hat','dress','coat','back'] as const) {
    assert.throws(() => missingPieces({ ...p.look, [part]:'00' }, p.wardrobe));
  }
  p.pollen = 120;
  editProfile(p,{type:'buy',kind:'outfit',id:'04'});
  editProfile(p,{type:'equip',kind:'outfit',id:'04'});
  const old = presetLook('04');
  const restored = upgradeProfile(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(restored.look, old);
  editProfile(restored, { type:'saveLook', slot:1, look:starterLook() });
  assert.deepEqual(restored.looks, [old, starterLook(), null]);
  assert.deepEqual(walletSnapshot(restored), walletSnapshot(p));
  assert.deepEqual(upgradeProfile(JSON.parse(JSON.stringify(restored))), restored);
});

test('v3 已购眼型按编号迁移，三套搭配及补齐价格保留，退役五官不能单独购买或存入', () => {
  const p = newProfile('初夏','female');
  p.pollen = 100;
  p.wardrobe.push('faceType:05'); // Old wardrobe with a separately purchased face type.
  editProfile(p, { type: 'buyPart', part: 'face', id: '02' });
  editProfile(p, { type: 'saveLook', slot: 1, look: { ...p.look, hairColor:'02' } });
  editProfile(p, { type: 'saveLook', slot: 2, look: { ...p.look, faceType: '05', skin:'04', face:'02' } });
  function oldFace(look: Look) {
    const { faceType, ...rest } = look;
    return { ...rest, eyes: faceType, eyeColor:'03', mouth:'02', brows:'01' };
  }
  const { gender, ...base } = p;
  const v3 = {
    ...base, version:3, look:oldFace(p.look), looks:p.looks.map(l => oldFace(l!)),
    wardrobe: p.wardrobe.map(k => k.replace('faceType:', 'eyes:')).concat('eyeColor:03', 'mouth:02', 'brows:01'),
  };
  const upgraded = upgradeProfile(v3);
  assert.deepEqual(upgraded, { ...p,gender:null });
  assert.deepEqual(upgradeProfile(upgraded), upgraded);
  assert.throws(() => upgradeProfile({ ...v3, wardrobe: v3.wardrobe.filter(k=>k!=='eyes:05') }));
  assert.throws(() => upgradeProfile({ ...v3, look: { ...v3.look, eyes: '09' } }));
  assert.throws(() => upgradeProfile({ ...upgraded, gender: 'other' }));
  editProfile(upgraded,{type:'chooseGender',gender:'female'});
  for (const part of ['eyes','eyeColor','mouth','brows']) {
    assert.throws(() => editProfile(upgraded, { type:'buyPart', part, id:'01' } as ProfileAction));
    assert.throws(() => editProfile(upgraded, { type:'saveLook', slot:1, look:{ ...p.look, [part]:'01' } }));
  }
});

test('v8 仅修复各方案中性别不符的散件，保留所有权和有效的显隐，当前版本拒绝混穿的存档', () => {
  const outfits = ['01','03','04','19'];
  const mixed = {...presetLook('04'),top:'03',bottom:'19',back:'03',hideBack:true,hat:'19',hideHat:true};
  const old = {...newProfile('晚樱','female'),version:8,outfits,wardrobe:ownedPieces(outfits),
    activeLook:2,look:mixed,looks:[starterLook('female'),presetLook('03'),mixed]};
  const profile = upgradeProfile(structuredClone(old));
  assert.deepEqual(profile.wardrobe,old.wardrobe);
  assert.deepEqual(profile.outfits,outfits);
  assert.equal(profile.activeLook,2);
  assert.deepEqual(profile.look,{...mixed,top:'00',back:'',hideBack:false});
  assert.deepEqual(profile.looks,[old.looks[0],{...starterLook('female'),hairColor:'03'},profile.look]);
  assert.deepEqual(upgradeProfile(structuredClone(profile)),profile);
  assert.throws(()=>upgradeProfile({...profile,look:mixed,looks:[profile.looks[0],null,mixed]}));
  assert.throws(()=>upgradeProfile({...profile,looks:[profile.looks[0],mixed,profile.look]}));
});

test('新角色穿戴神风和默认衣服，保留原初始武器和一万金币，重登不补发', () => {
  const a = newProfile('甲','male'), b = newProfile('乙','female');
  assert.deepEqual(stats(a),stats(b));
  for (const p of [a,b]) {
    assert.deepEqual(p.look, defaultLook(p.gender!));
    assert.deepEqual(p.looks, [p.look,null,null]);
    assert.deepEqual(walletSnapshot(p),{gold:10000,pollen:0,diamonds:0,sand:0,stones:0});
    assert.deepEqual(Object.keys(p.weapons).sort(),['01','16']);
    assert.deepEqual(stock(p,defaultCatalog().items).map(row=>row.key),['weapon:01','weapon:16']);
    assert.equal(p.weapon,'16');
    assert.equal(fighter(p,'a').weapon,'16');
    assert.equal(p.weapons['16']?.bound,true);
    assert.equal(p.weapons['01']?.bound,true);
    assert.deepEqual(p.offhands,{});
    assert.deepEqual(p.pets,{});
    assert.deepEqual(p.shards,{});
    assert.equal(p.pack.gift,0);
    assert.deepEqual(p.pack.owned,[]);
    assert.ok(Object.values(p.pack.fragments).every(n=>n===0));
    assert.ok(p.look.top && p.look.bottom && p.look.shoes && p.weapons[p.weapon]);
    assert.deepEqual(missingPieces(p.look, p.wardrobe), []);
    const other = starterLook(p.gender === 'male' ? 'female' : 'male');
    assert.ok(canWearLook(p.look,p.gender));
    assert.throws(()=>editProfile(p, {type:'saveLook', slot:1, look:other}),/性别/);
    assert.throws(()=>editProfile(p, {type:'enhance', id:p.weapon}),/强化石/);
    p.gold = 0;
    editProfile(p,{type:'equip',kind:'weapon',id:'01'});
    assert.deepEqual(upgradeProfile(JSON.parse(JSON.stringify(p))),p);
    delete p.weapons['16'];
    assert.deepEqual(upgradeProfile(JSON.parse(JSON.stringify(p))),p);
  }
});

test('旧角色补选性别只替换不兼容部件，重复选择和额外字段均拒绝', () => {
  const p = newProfile('橘花');
  p.look = p.looks[0] = {...p.look,skin:'05',hairColor:'06'};
  const before = structuredClone(p);
  assert.throws(() => editProfile(p,{type:'saveLook',slot:1,look:p.look}),/性别/);
  assert.throws(() => editProfile(p,{type:'equip',kind:'outfit',id:'01'}),/性别/);
  assert.throws(() => editProfile(p,{type:'chooseGender',gender:'other'} as unknown as ProfileAction));
  assert.throws(() => editProfile(p,{type:'chooseGender',gender:'male',gold:9000} as ProfileAction));
  editProfile(p,{type:'chooseGender',gender:'male'});
  assert.throws(() => editProfile(p,{type:'chooseGender',gender:'female'}));
  const look={...starterLook('male'),skin:'05',hairColor:'06'};
  assert.deepEqual(upgradeProfile(p), {...before,gender:'male',look,looks:[look,null,null]});
});
