import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test, type TestContext } from 'node:test';
import { newProfile } from '../assets/scripts/online/progression';
import { patchItem } from '../server/catalog';
import { AuthError, Store } from '../server/store';
import * as relations from '../server/relations';
import { relationSchema } from '../server/relations-schema';

const alice = 'a0000001-fb31-414f-a000-734b73def620';
const bob = 'b0000002-fb31-414f-a000-734b73def620';
const clara = 'c0000003-fb31-414f-a000-734b73def620';

function fixture(t: TestContext) {
  const store = new Store(':memory:');
  t.after(() => store.close());
  const db = store.db;
  for (const [id, name] of [[alice,'小苔'], [bob,'Bob森'], [clara,'晨光']] as const) {
    db.prepare('INSERT INTO users VALUES (?,?,?,?,?)')
      .run(id, name, randomBytes(16), randomBytes(32), JSON.stringify(newProfile(name, 'female')));
    db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(id, randomBytes(32), Date.now() + 100000);
  }
  const act = (id: string, input: unknown = {}, room = '', muted = false) =>
    store.transaction(() => relations.social(store, id, input, room, muted));
  return { store, db, act };
}

test('系统欢迎消息可回看，玩家不能冒充系统', t => {
  const { act } = fixture(t);
  const first = act(alice).chat;
  assert.ok(first.some(m => m.channel === 'system' && !m.from && m.text));
  assert.throws(() => act(alice, {action:'send',channel:'system',text:'伪造'}), AuthError);
  assert.deepEqual(act(alice).chat, first);
});

test('昵称与短 ID 可搜到玩家，通配符不是查全部的捷径，详情只读且不含背包或凭据', t => {
  const { db, act } = fixture(t);
  const read = () => db.prepare('SELECT * FROM users WHERE id=?').get(bob);
  const before = read();
  const find = (query: string) => act(alice, {action:'search',query}).search!;
  assert.deepEqual(find(' ＢＯｂ森 ').map(p => p.id), [bob]);
  assert.deepEqual(find('B0000002').map(p => p.id), [bob]);
  assert.deepEqual(find(bob).map(p => p.id), [bob]);
  assert.deepEqual(find('_'), []);
  assert.deepEqual(find('%'), []);
  assert.deepEqual(find('小苔'), []);
  assert.throws(() => find('   '), AuthError);
  const info = act(alice, {action:'inspect',target:bob}).inspected!;
  assert.equal(info.name, 'Bob森');
  assert.ok(info.power > 0);
  assert.equal(info.fighter.display?.power, info.power);
  assert.equal(info.fighter.weapon, '16');
  assert.doesNotMatch(JSON.stringify([info,...find('森')]), /"(gold|pack|weapons|wardrobe|shards|profile|salt|password_hash|token_hash)":/);
  assert.deepEqual(read(), before);
  assert.throws(() => act(alice, {action:'inspect',target:'unknown'}), AuthError);
});

test('在线状态要求有效会话和最近活动，频繁心跳合并写入', t => {
  const { store, db, act } = fixture(t);
  const present = () => act(alice, {action:'inspect',target:bob}).inspected!.online;
  assert.equal(relations.online(store,bob), false);
  relations.touch(store,bob);
  assert.equal(present(), true);
  const changes = () => db.prepare('SELECT total_changes() AS n').get()!.n;
  const before = changes();
  relations.touch(store,bob);
  assert.equal(changes(), before);
  db.prepare('UPDATE social_presence SET last_seen=last_seen-60000 WHERE user_id=?').run(bob);
  assert.equal(present(), false);
  relations.touch(store,bob);
  assert.equal(relations.online(store,bob), true);
  db.prepare('UPDATE sessions SET expires_at=0 WHERE user_id=?').run(bob);
  assert.equal(present(), false);
  db.prepare('DELETE FROM sessions WHERE user_id=?').run(bob);
  assert.equal(relations.online(store,bob), false);
});

test('重放社交迁移不重复发送欢迎消息', t => {
  const { db, act } = fixture(t);
  const before = act(alice).chat;
  db.exec(relationSchema);
  assert.deepEqual(act(alice).chat, before);
});

test('仅收件人能处理好友申请，不能重复申请或向自己申请', t => {
  const { store, act } = fixture(t);
  const request = { action:'request', target:bob };
  assert.throws(() => act(bob,request),AuthError);
  assert.throws(() => act(alice,{action:'request',target:'missing'}),AuthError);
  assert.deepEqual(act(alice,request).outgoing.map(p=>p.id), [bob]);
  assert.deepEqual(act(bob).requests.map(p=>p.id), [alice]);
  assert.deepEqual(act(clara).requests, []);
  assert.equal(relations.isFriend(store,bob,alice),false);
  assert.throws(() => act(alice,request),AuthError);
  assert.throws(() => act(bob,{action:'request',target:alice}),AuthError);
  assert.throws(() => act(clara,{action:'accept',target:alice}),AuthError);
  for (const action of ['accept','decline','remove']) assert.throws(() => act(alice,{action,target:bob}),AuthError);
  assert.deepEqual(act(bob,{action:'decline',target:alice}).requests,[]);
  assert.deepEqual(act(alice).outgoing,[]);
  assert.equal(relations.isFriend(store,alice,bob),false);
});

test('同意和删除立即双向生效，系统提示和刷新范围限当事人', t => {
  const { store, act } = fixture(t);
  const change = { action:'request', target:bob } as const;
  const other = act(clara);
  act(alice,change);
  assert.deepEqual(relations.socialTargets(store,alice,change,''), [alice,bob]);
  const accepted = act(bob,{action:'accept',target:alice});
  assert.deepEqual(accepted.requests,[]);
  assert.deepEqual(accepted.friends.map(p=>p.id),[alice]);
  assert.deepEqual(act(alice).friends.map(p=>p.id),[bob]);
  assert.ok(act(alice).chat.some(m=>m.channel==='system' && m.text.includes('Bob森')));
  assert.deepEqual(act(clara),other);
  assert.equal(relations.isFriend(store,alice,bob),true);
  assert.equal(relations.isFriend(store,bob,alice),true);
  assert.throws(() => act(alice,change),AuthError);
  assert.deepEqual(act(alice,{action:'remove',target:bob}).friends,[]);
  assert.deepEqual(act(bob).friends,[]);
  assert.equal(relations.isFriend(store,bob,alice),false);
});

const forbidden = (e: unknown) => e instanceof AuthError && e.status === 403;

test('私聊仅对当前好友双方开放，第三人即使加了发送者也看不到', t => {
  const { store, act } = fixture(t);
  const send = {action:'send',channel:'private',target:bob,text:'一起去冒险'} as const;
  assert.throws(() => act(alice,send),forbidden);
  act(alice,{action:'request',target:bob});
  assert.throws(() => act(alice,send),forbidden);
  act(bob,{action:'accept',target:alice});
  act(clara,{action:'request',target:alice});
  act(alice,{action:'accept',target:clara});
  const sent = act(alice,send).chat.find(m=>m.channel==='private')!;
  assert.equal(sent.name,'小苔');
  assert.equal(sent.toName,'Bob森');
  assert.equal(sent.to,bob);
  assert.deepEqual(relations.socialTargets(store,alice,send,''),[alice,bob]);
  assert.deepEqual(act(bob).chat.find(m=>m.channel==='private'),sent);
  assert.equal(act(clara,{action:'list',target:bob}).chat.some(m=>m.channel==='private'),false);
  act(bob,{action:'remove',target:alice});
  assert.equal(act(alice).chat.some(m=>m.channel==='private'),false);
  assert.throws(() => act(alice,send),forbidden);
});

test('房间消息只对发出时在场且当前仍在房内的角色开放，复用房号没有旧消息', t => {
  const { store, db, act } = fixture(t);
  const create = () => db.prepare("INSERT INTO rooms VALUES ('12345','{}')").run();
  const join = (id: string) => db.prepare("INSERT INTO seats VALUES (?,'12345')").run(id);
  const chat = (id: string) => act(id,{},'12345').chat.filter(m => m.channel==='room');
  const send = {action:'send',channel:'room',text:'准备好了吗'} as const;
  create(); join(alice); join(bob);
  act(alice,{...send,room:'00000',members:[clara]},'12345');
  assert.deepEqual(new Set(relations.socialTargets(store,alice,send,'12345')),new Set([alice,bob]));
  assert.equal(chat(bob)[0]?.text,'准备好了吗');
  assert.throws(() => act(clara,{...send,room:'12345'}),forbidden);
  assert.throws(() => act(clara,send,'12345'),forbidden);
  assert.deepEqual(chat(clara),[]);
  join(clara);
  assert.deepEqual(chat(clara),[]);
  db.prepare('DELETE FROM seats WHERE user=?').run(bob);
  assert.deepEqual(chat(bob),[]);
  act(clara,{...send,text:'走吧'},'12345');
  assert.deepEqual(chat(alice).map(m=>m.text),['准备好了吗','走吧']);
  const last = chat(alice)[1]!.id;
  db.prepare("DELETE FROM rooms WHERE code='12345'").run();
  create(); join(alice); join(clara);
  assert.deepEqual(chat(alice),[]);
  act(alice,send,'12345');
  assert.ok(chat(clara)[0]!.id>last);
});

test('世界消息只信任服务端身份，只有服务端战利品公告带物品详情', t => {
  const { store, act } = fixture(t);
  const message = {action:'send',channel:'world',text:'  大家好 👋  '} as const;
  act(alice,{...message,from:bob,name:'系统',item:{key:'gold'},created:1});
  assert.equal(relations.socialTargets(store,alice,message,''),'all');
  const post = () => act(clara).chat.filter(m=>m.channel==='world');
  const m = post()[0]!;
  assert.equal(m.from,alice);
  assert.equal(m.name,'小苔');
  assert.equal(m.item,undefined);
  assert.equal(m.text,'大家好 👋');
  assert.ok(m.created>1);
  store.transaction(()=>relations.announce(store,bob,'egg:01',2,'森林','星光蛋','market/egg01'));
  assert.equal(post().length,1);
  store.transaction(()=>relations.announce(store,bob,'weapon:04',1,'森林','新星','weapon/04-01'));
  const drop = post()[1]!;
  assert.equal(drop.from,bob);
  assert.equal(drop.dungeon,'森林');
  assert.match(drop.text,/森林.*新星/);
  assert.deepEqual(drop.item,{key:'weapon:04',name:'新星',art:'weapon/04-01',count:1});
});

test('禁言、空白、超长、控制字符和未知频道都无法写入，个人限流不影响其他玩家', t => {
  const { act } = fixture(t);
  const send = {action:'send',channel:'world',text:'你好'};
  const before = act(bob).chat;
  assert.equal(act(alice,{},'',true).muted,true);
  for (const channel of ['private','room','world']) assert.throws(()=>act(alice,{...send,channel},'',true),forbidden);
  for (const text of [null,5,{},'  ','\u200b','a\nb','\u202e伪造','\u0000字','字'.repeat(121)]) {
    assert.throws(()=>act(alice,{...send,text}), AuthError);
  }
  assert.throws(()=>act(alice,{...send,channel:'other'}), AuthError);
  assert.deepEqual(act(bob).chat,before);
  const text = '🌿'.repeat(120);
  act(alice,{...send,text});
  for (let i=0;i<4;i++) act(alice,{...send,text:'你好'+i});
  assert.throws(()=>act(alice,send), e=>e instanceof AuthError && e.status===429);
  assert.ok(act(bob,send).chat.some(m=>m.text===text));
});

test('世界刷屏不会挤掉私聊或系统提示，按发送先后返回，回滚的掉落不会广播', t => {
  const { store, act } = fixture(t);
  act(alice,{action:'request',target:bob});
  act(bob,{action:'accept',target:alice});
  act(alice,{action:'send',channel:'private',target:bob,text:'等我'});
  const drop = (n: number) => relations.announce(store,clara,'outfit:17',n,'苔林','雨塘小蛙','costume/17');
  store.transaction(() => { for (let n=1; n<=55; n++) drop(n); });
  assert.throws(()=>store.transaction(()=>{ drop(56); throw new Error('rollback'); }), /rollback/);
  const history = act(bob).chat;
  assert.ok(history.some(m=>m.channel==='system'));
  assert.ok(history.some(m=>m.channel==='private' && m.text==='等我'));
  const world = history.filter(m=>m.channel==='world');
  assert.equal(world.length,50);
  assert.equal(world[0]!.item?.count,6);
  assert.equal(world[49]!.item?.count,55);
  assert.ok(history.every((m,i)=>!i || m.id > history[i-1]!.id));
});

test('查看旧角色不会回写其存档，公开战力使用当前商品配置', t => {
  const { store, db, act } = fixture(t);
  const { trade, ...prior } = newProfile('Bob森','female');
  prior.weapon='01'; delete prior.weapons['16'];
  const bytes = JSON.stringify({...prior,version:7});
  db.prepare('UPDATE users SET profile=? WHERE id=?').run(bytes,bob);
  const inspect = () => act(alice,{action:'inspect',target:bob}).inspected!;
  const before = inspect();
  patchItem(store,'weapon:01',0,{weapon:{base:[15,12,8,9],damage:300,effect:'02'}});
  const after = inspect();
  assert.notEqual(after.power,before.power);
  assert.equal(after.fighter.effect,'02');
  assert.equal(act(alice,{action:'search',query:'Bob'}).search![0]?.power,after.power);
  assert.doesNotMatch(JSON.stringify(after),/"(tuning|trade|custom)":/);
  assert.equal(db.prepare('SELECT profile FROM users WHERE id=?').get(bob)!.profile,bytes);
});

test('输入短 ID 时优先显示角色本人，防止同名玩家排到前面', t => {
  const { db, act } = fixture(t);
  db.prepare('UPDATE users SET name=? WHERE id=?').run('b0000002',clara);
  const matches = act(alice,{action:'search',query:'b0000002'}).search!;
  assert.deepEqual(matches.map(p=>p.id),[bob,clara]);
});
