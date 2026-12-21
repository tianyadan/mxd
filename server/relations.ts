import { vipInfo } from '../assets/scripts/online/vip';
import { visibleLook } from '../assets/scripts/online/suits';
import type { SQLOutputValue } from 'node:sqlite';
import { fighter, stats, upgradeProfile, type Profile } from '../assets/scripts/online/progression';
import type { ChatMessage, SocialData, SocialInput, SocialPlayer } from '../assets/scripts/online/social';
import { catalogFor } from './catalog';
import { AuthError, type Store } from './store';

type Row = Record<string, SQLOutputValue>;
const presenceMs = 20_000;

export function touch(store: Store, id: string): void {
  store.db.prepare(`
    INSERT INTO social_presence(user_id,last_seen) VALUES(?,?)
    ON CONFLICT(user_id) DO UPDATE SET last_seen=excluded.last_seen
    WHERE excluded.last_seen >= last_seen + 5000
  `).run(id, Date.now());
}

function active(row: Row | undefined): boolean {
  const now = Date.now();
  return !!row && Number(row.last_seen) >= now - presenceMs && Number(row.expires_at) > now;
}

export function online(store: Store, id: string): boolean {
  return active(store.db.prepare(`
    SELECT last_seen,expires_at FROM social_presence JOIN sessions USING(user_id) WHERE user_id=?
  `).get(id));
}

const directory = `
  users u
  LEFT JOIN social_presence p ON p.user_id=u.id
  LEFT JOIN sessions s ON s.user_id=u.id
`;

// Load the public projection without Store.profile(), which can upgrade a save on disk.
export function publicPlayer(row: Row, tuning: Profile['tuning']): SocialPlayer;
export function publicPlayer(row: Row, tuning: Profile['tuning'], inspect: true): NonNullable<SocialData['inspected']>;
export function publicPlayer(row: Row, tuning: Profile['tuning'], inspect = false) {
  const profile = upgradeProfile(JSON.parse(String(row.profile)));
  profile.tuning = tuning;
  const id = String(row.id);
  const { gender, level } = profile;
  const look=visibleLook(profile);
  const equipped = inspect ? fighter(profile, id) : undefined;
  const vipLevel=equipped ? equipped.vipLevel : vipInfo(profile).level;
  const summary: SocialPlayer = {
    ...(vipLevel ? {vipLevel} : {}),
    id, name: String(row.name), level, gender, look, online: active(row),
    power: equipped?.display?.power ?? stats(profile).power,
  };
  return equipped ? { ...summary, fighter: equipped } : summary;
}

function search(store: Store, id: string, value: unknown, tuning: Profile['tuning']) {
  const query = typeof value === 'string' ? value.normalize('NFKC').trim().toLowerCase() : '';
  if (!query || query.length > 36) throw new AuthError('请填写昵称或角色 ID');
  return store.db.prepare(`
    SELECT id,name,profile,last_seen,expires_at FROM ${directory}
    WHERE id<>:id AND (instr(lower(name),:query)>0 OR instr(id,:prefix)=1)
    ORDER BY instr(id,:prefix)=1 DESC,name=:query DESC,name LIMIT 20
  `).all({ id, query, prefix: query.length >= 8 ? query : null }).map(row => publicPlayer(row,tuning));
}

function targetId(target: unknown): string {
  if (typeof target !== 'string' || !target || target.length > 36) throw new AuthError('请选择玩家');
  return target;
}

// Keep the original direction until acceptance. Both accounts then share one link.
function link(store: Store, a: string, b: string) {
  return store.db.prepare(`
    SELECT sender,recipient,accepted FROM social_links
    WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)
  `).get(a,b,b,a);
}

export function isFriend(store: Store, a: string, b: string): boolean {
  return link(store,a,b)?.accepted === 1;
}

function userName(store: Store, id: string): string {
  const row = store.db.prepare('SELECT name FROM users WHERE id=?').get(id);
  if (!row) throw new AuthError('玩家不存在',404);
  return String(row.name);
}

type LinkAction = 'request' | 'accept' | 'decline' | 'remove';
function changeLink(store: Store, id: string, other: string, action: LinkAction) {
  if (id === other) throw new AuthError('不能对自己操作');
  const db = store.db;
  const current = link(store,id,other);
  if (action === 'request') {
    if (current?.accepted) throw new AuthError('你们已经是好友',409);
    if (current) throw new AuthError(current.sender === id ? '申请已发送' : '请先处理对方的好友申请',409);
    userName(store,other);
    db.prepare('INSERT INTO social_links(sender,recipient,accepted,created) VALUES(?,?,0,?)').run(id,other,Date.now());
    return;
  }
  if (action === 'remove') {
    if (!current?.accepted) throw new AuthError('你们还不是好友',409);
    db.prepare('DELETE FROM social_links WHERE sender=? AND recipient=?').run(current.sender!,current.recipient!);
    return;
  }
  if (!current || current.accepted || current.recipient !== id) throw new AuthError('没有待处理的好友申请',409);
  if (action === 'decline') {
    db.prepare('DELETE FROM social_links WHERE sender=? AND recipient=?').run(other,id);
    return;
  }
  db.prepare('UPDATE social_links SET accepted=1,created=? WHERE sender=? AND recipient=?').run(Date.now(),other,id);
  const notify = db.prepare("INSERT INTO social_chat(channel,recipient,body,created) VALUES('system',?,?,?)");
  notify.run(other,`你和 ${userName(store,id)} 已成为好友，现在可以私聊了。`,Date.now());
  notify.run(id,`你和 ${userName(store,other)} 已成为好友，现在可以私聊了。`,Date.now());
}

function contacts(store: Store, id: string, data: SocialData, tuning: Profile['tuning']) {
  const rows = store.db.prepare(`
    SELECT u.id,u.name,u.profile,last_seen,expires_at,l.accepted,l.sender FROM ${directory}
    JOIN social_links l ON u.id=CASE WHEN l.sender=? THEN l.recipient ELSE l.sender END
    WHERE l.sender=? OR l.recipient=?
    ORDER BY l.created DESC,u.name
  `).all(id,id,id);
  for (const row of rows) {
    const list = row.accepted ? data.friends : row.sender === id ? data.outgoing : data.requests;
    list.push(publicPlayer(row,tuning));
  }
  data.friends.sort((a,b) => Number(b.online) - Number(a.online));
}

// Camp rewrites all seats on each save. Snapshot the audience at send time,
// require a live seat on read, and let room deletion null the old room key.
function audience(store: Store, id: string, room: string): string[] {
  if (!room) return [];
  const ids = store.db.prepare('SELECT user FROM seats WHERE room=?').all(room).map(row => String(row.user));
  return ids.includes(id) ? ids : [];
}

/** Only call after social() accepts a change. Read operations have no listeners. */
export function socialTargets(store: Store, id: string, input: SocialInput, room: string): string[] | 'all' {
  switch (input.action) {
    case 'request': case 'accept': case 'decline': case 'remove': return [id,targetId(input.target)];
    case 'send':
      if (input.channel === 'world') return 'all';
      if (input.channel === 'room') return audience(store,id,room);
      if (input.channel === 'private') return [id,targetId(input.target)];
  }
  return [];
}

export function announce(store: Store, id: string, key: string, count: number, dungeon: string, name: string, art: string): void {
  if(!/^(weapon|outfit|piece):/.test(key)) return;
  const prize = { item: { key, name, art, count }, dungeon };
  store.db.prepare(`
    INSERT INTO social_chat(channel,sender,body,prize,created) VALUES('world',?,?,?,?)
  `).run(id,`在${dungeon}获得了【${name}】×${count}`,JSON.stringify(prize),Date.now());
}

function send(store: Store, id: string, input: SocialInput, room: string, members: string[], muted: boolean) {
  if (muted) throw new AuthError('禁言期间无法发送消息',403);
  const { channel, text } = input;
  if (channel !== 'world' && channel !== 'room' && channel !== 'private') throw new AuthError('聊天频道无效');
  if (typeof text !== 'string' || !/[\p{L}\p{N}\p{S}\p{P}]/u.test(text) ||
      /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(text) || [...text.trim()].length > 120) {
    throw new AuthError('聊天内容须为 1 至 120 个可见字符，不能含换行或控制字符');
  }
  const recipient = channel === 'private' ? targetId(input.target) : null;
  if (recipient && !isFriend(store,id,recipient)) throw new AuthError('只能与好友私聊',403);
  if (channel === 'room' && !members.length) throw new AuthError('请先进入房间',403);
  const now = Date.now();
  const flooded = store.db.prepare(`
    SELECT 1 FROM social_chat WHERE sender=? AND prize IS NULL AND created>? LIMIT 1 OFFSET 4
  `).get(id, now - 10_000);
  if (flooded) throw new AuthError('发送过快，请稍后再试',429);
  store.db.prepare(`
    INSERT INTO social_chat(channel,sender,recipient,room,members,body,created) VALUES(?,?,?,?,?,?,?)
  `).run(channel,id,recipient,channel === 'room' ? room : null,
    channel === 'room' ? JSON.stringify(members) : null,text.trim(),now);
}

function history(store: Store, id: string, room: string): ChatMessage[] {
  const now=Date.now(), ranks=new Map<string,number>();
  // Separate indexed streams so we never walk other users' private messages.
  // Apply the limit after checking membership, independently per channel.
  return store.db.prepare(`
    WITH friends AS (
      SELECT CASE WHEN sender=:id THEN recipient ELSE sender END FROM social_links
      WHERE (sender=:id OR recipient=:id) AND accepted=1
    ), world AS (
      SELECT id FROM social_chat WHERE channel='world' AND recipient IS NULL
        AND (prize IS NULL OR json_extract(prize,'$.item.key') GLOB 'weapon:*'
          OR json_extract(prize,'$.item.key') GLOB 'outfit:*' OR json_extract(prize,'$.item.key') GLOB 'piece:*')
      ORDER BY id DESC LIMIT 50
    ), notices AS (
      SELECT id FROM social_chat WHERE channel='system' AND recipient IS NULL
      UNION ALL
      SELECT id FROM social_chat WHERE channel='system' AND recipient=:id
      ORDER BY id DESC LIMIT 50
    ), direct AS (
      SELECT id FROM social_chat WHERE channel='private' AND sender=:id AND recipient IN friends
      UNION ALL
      SELECT id FROM social_chat WHERE channel='private' AND recipient=:id AND sender IN friends
      ORDER BY id DESC LIMIT 50
    ), party AS (
      SELECT id FROM social_chat WHERE channel='room' AND room=:room
      AND EXISTS(SELECT 1 FROM json_each(members) WHERE value=:id)
      ORDER BY id DESC LIMIT 50
    ), recent AS MATERIALIZED (
      SELECT id FROM world UNION ALL SELECT id FROM notices
      UNION ALL SELECT id FROM direct UNION ALL SELECT id FROM party
    ), authors AS MATERIALIZED (
      SELECT id,name,json_extract(profile,'$.vip') AS vip FROM users
      WHERE id IN (SELECT sender FROM recent JOIN social_chat USING(id))
    )
    SELECT m.id,m.channel,m.sender,m.recipient,m.body,m.created,m.prize,
           author.name AS author,author.vip,peer.name AS peer
    FROM recent JOIN social_chat m USING(id)
    LEFT JOIN authors author ON author.id=m.sender
    LEFT JOIN users peer ON peer.id=m.recipient
    ORDER BY m.id
  `).all({ id, room: room || null }).map(row => {
    const message: ChatMessage = {
      id: Number(row.id), channel: row.channel as ChatMessage['channel'],
      from: String(row.sender ?? ''), name: String(row.author ?? '系统'),
      text: String(row.body), created: Number(row.created),
    };
    // Resolve the sender at read time. Neither an old message nor client input can retain an expired badge.
    if (row.vip && message.from) {
      if (!ranks.has(message.from)) ranks.set(message.from,vipInfo({vip:JSON.parse(String(row.vip))},now).level);
      const vipLevel=ranks.get(message.from);
      if (vipLevel) message.vipLevel=vipLevel;
    }
    if (message.channel === 'private') {
      message.to = String(row.recipient);
      message.toName = String(row.peer);
    }
    if (row.prize) {
      const { item, dungeon } = JSON.parse(String(row.prize));
      message.item = item;
      message.dungeon = dungeon;
    }
    return message;
  });
}

export function social(store: Store, id: string, input: unknown, room: string, muted: boolean): SocialData {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new AuthError('社交请求无效');
  const request = input as SocialInput;
  const { action = 'list', target, query } = request;
  const { tuning } = catalogFor(store);
  const members = audience(store,id,room);
  const data: SocialData = {
    friends: [], requests: [], outgoing: [], chat: [], muted, room: members.length ? room : '',
  };
  switch (action) {
    case 'list': break;
    case 'search': data.search = search(store,id,query,tuning); break;
    case 'inspect': {
      const row = store.db.prepare(`SELECT id,name,profile,last_seen,expires_at FROM ${directory} WHERE id=?`).get(targetId(target));
      if (!row) throw new AuthError('玩家不存在',404);
      data.inspected = publicPlayer(row,tuning,true);
      break;
    }
    case 'request': case 'accept': case 'decline': case 'remove':
      changeLink(store,id,targetId(target),action);
      break;
    case 'send': send(store,id,request,room,members,muted); break;
    default: throw new AuthError('社交操作无效');
  }
  contacts(store,id,data,tuning);
  data.chat = history(store,id,data.room);
  return data;
}
