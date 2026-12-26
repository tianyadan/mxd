import { dungeons } from '../assets/scripts/online/arena-data';
import { createServer, type IncomingMessage } from 'node:http';
import { createReadStream, realpathSync } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { networkInterfaces } from 'node:os';
import { WebSocketServer, WebSocket } from 'ws';
import { Store, AuthError, rememberedSeconds } from './store';
import { AdminAuth } from './admin-auth';
import { adminData, savePool, preview } from './loot';
import { adminQuests, claimQuest, questBoard, saveQuest } from './quests';
import { hallPage } from './hall';
import { farmRequest } from './farm';
import { gachaConfig, saveGacha } from './farm-gacha';
import { expireLetters } from './overflow';
import { adminGifts, redeemGift } from './gifts';
import { adminBots, saveBot } from './bots';
import { dashboard, manage, socialRequest, validate } from './post';
import { adminEvents, claimEvent, eventBoard, getPoster, saveEventProgram, setEventPreference, uploadPoster } from './events';
import { discountConfig, playerCatalog, saveDiscount } from './discounts';
import { online, touch } from './relations';
import { HornFeed } from './horns';
import { Camp } from './camp';
import { CONTENT_VERSION } from '../assets/scripts/online/protocol';

const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.map': 'application/json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};
const token = (r: IncomingMessage) => /(?:^|;\s*)moss=([\w-]+)/.exec(r.headers.cookie ?? '')?.[1] ?? '';
const rememberedToken = (r: IncomingMessage) => /(?:^|;\s*)moss_remember=([\w-]+)/.exec(r.headers.cookie ?? '')?.[1] ?? '';
const cookie = (name:'moss'|'moss_remember',value='') => {
  const path=name==='moss' ? '/' : '/api';
  const lifetime=name==='moss' ? 604800 : rememberedSeconds;
  return `${name}=${value}; Path=${path}; Max-Age=${value?lifetime:0}; HttpOnly; SameSite=Strict`+
    (process.env.MOSS_SECURE_COOKIE==='1'?'; Secure':'');
};
function allowed(r: IncomingMessage) {
  const origin = r.headers.origin;
  return !origin || origin === 'http://' + r.headers.host || origin === 'https://' + r.headers.host;
}
async function body(request: IncomingMessage) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json')
    throw new AuthError('需要 JSON 请求', 415);
  const maxBytes=request.url==='/api/admin/posters'?1400000:
    ['/api/command','/api/admin/events','/api/admin/discounts'].includes(request.url??'')?32768:8192;
  let length = 0;
  const chunks: Buffer[] = [];
  for await (const data of request) {
    if ((length += data.length) > maxBytes) throw new AuthError('请求过长', 413);
    chunks.push(data);
  }
  try {
    const input = JSON.parse(Buffer.concat(chunks).toString());
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error();
    return input;
  } catch {
    throw new AuthError('请求不是有效的 JSON');
  }
}
export function lanUrls(port: number) {
  return Object.values(networkInterfaces())
    .flat()
    .filter((ip) => ip?.family === 'IPv4' && !ip.internal)
    .map((ip) => 'http://' + ip!.address + ':' + port);
}

export function gameServer(database: string, dist = 'dist') {
  const root = realpathSync(dist);
  if (database !== ':memory:' && path.resolve(database).startsWith(root + path.sep))
    throw Error('存档必须放在网站目录之外');
  const store = new Store(database);
  const admin = new AdminAuth(store);
  const camp = new Camp(store);
  const live = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false });
  const peers = new Map<WebSocket, string>();
  // Only send invalidations. Each client fetches its own authorized, complete snapshot.
  const push = (except?: string, recipients?: Set<string>, event='sync') => {
    for (const [socket, session] of peers) {
      if (socket.readyState !== WebSocket.OPEN || socket.bufferedAmount > 2048) continue;
      try {
        const user = store.authenticate(session);
        if (user !== except && (!recipients || recipients.has(user))) socket.send(event);
      } catch {
        socket.close(4001);
      }
    }
  };
  const horns=new HornFeed();
  function enter(id:string,resume=false) {
    const reconnecting=resume && online(store,id);
    touch(store,id);
    camp.reconnect(id);
    const state=camp.state(id);
    const notice=!reconnecting && horns.login(id,state.profile,state.serverTime??Date.now());
    if(notice) state.horns=[notice];
    push(id);
    return state;
  }
  const attempts = new Map<string, { until: number; count: number }>();
  const server = createServer(async (req, res) => {
    const url = (req.url ?? '/').split('?')[0]!;
    const json = (value: unknown, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(value));
    };
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    try {
      if (url.startsWith('/api/')) {
        if (!allowed(req)) throw new AuthError('仅接受同源请求', 403);
        if(req.method==='GET' && url.startsWith('/api/posters/')) {
          const jpeg=getPoster(store,url);
          if(!jpeg) throw new AuthError('海报不存在',404);
          res.writeHead(200,{'Content-Type':'image/jpeg','Content-Length':jpeg.length,
            'Cache-Control':'public, max-age=31536000, immutable','Content-Security-Policy':"default-src 'none'"});
          res.end(jpeg);
          return;
        }
        if (req.method === 'GET' && url === '/api/ping') {
          res.writeHead(204, { 'Cache-Control': 'no-store' });
          res.end();
          return;
        }
        if (req.method === 'GET' && url === '/api/status') {
          let authenticated = false;
          try {
            authenticated = !!store.authenticate(token(req));
          } catch (error) {
            if (!(error instanceof AuthError)) throw error;
          }
          json({
            version: CONTENT_VERSION,
            authenticated,
            remembered:store.remembered(rememberedToken(req))?.name,
            urls: authenticated ? lanUrls(req.socket.localPort!) : [],
          });
          return;
        }
        if (!['POST', 'GET'].includes(req.method ?? '')) throw new AuthError('不支持的请求方式', 405);
        const posted = req.method === 'POST';
        if (url.startsWith('/api/admin/')) {
          admin.checkOrigin(req);
          if (url.startsWith('/api/admin/auth/')) {
            json(await admin.handle(req, res, url.slice('/api/admin/auth/'.length), posted ? await body(req) : null));
            return;
          }
          admin.requireSession(req);
          const input = posted ? await body(req) : null;
          // A logout or password reset may have revoked the session during an upload.
          if (posted) admin.requireSession(req);
          if(url==='/api/admin/discounts') {
            json(posted?validate(()=>saveDiscount(store,input)):discountConfig(store));
            if(posted) push();
            return;
          }
          if(url==='/api/admin/events') {
            if(posted) validate(()=>saveEventProgram(store,input));
            json(adminEvents(store));
            return;
          }
          if(posted && url==='/api/admin/posters') {
            json(validate(()=>uploadPoster(store,input)));
            return;
          }
          if(url==='/api/admin/gifts') {
            json(validate(()=>adminGifts(store,posted?input:undefined)));
            return;
          }
          if(url==='/api/admin/bots') {
            if(posted) validate(()=>saveBot(store,input));
            json(adminBots(store));
            return;
          }
          if(url==='/api/admin/gacha') {
            json(posted?validate(()=>saveGacha(store,input)):gachaConfig(store));
            if(posted) push(undefined,undefined,'farm');
            return;
          }
          if(url==='/api/admin/quests') {
            if(posted) {validate(()=>saveQuest(store,input));push();}
            json(adminQuests(store));
            return;
          }
          if(url==='/api/admin/manage') {
            if(posted) {
              validate(()=>manage(store,camp,input));
              if(input.type==='vipGrant'||input.type==='vipLevel') push(undefined,undefined,'social');
              if(input.type==='mail'||input.type==='restrict') push(undefined,new Set([input.id]),'social');
              if(input.type!=='mail') push();
            }
            json(dashboard(store));
            return;
          }
          if (url !== '/api/admin/pools') throw new AuthError('接口不存在',404);
          if (posted) savePool(store,input);
          json(adminData(store));
          return;
        }
        const input = posted ? await body(req) : null;
        const session = token(req);
        const saved = rememberedToken(req);
        if (posted && url==='/api/forget') {
          store.forget(saved);
          res.setHeader('Set-Cookie', cookie('moss_remember'));
          json({ok:true});
          return;
        }
        if (posted && (url === '/api/register' || url === '/api/login')) {
          const ip = req.socket.remoteAddress ?? '';
          let bucket = attempts.get(ip);
          if (!bucket || bucket.until < Date.now()) {
            bucket = { until: Date.now() + 60_000, count: 0 };
            attempts.set(ip, bucket);
          }
          if (++bucket.count > 30) throw new AuthError('尝试过于频繁，请稍后重试', 429);
          const remember=url==='/api/login' && input.remember===true;
          const key = url==='/api/register' ? await store.register(input.name,input.password,input.gender,input.nickname)
            : remember && input.useSaved===true && input.password==='' ? store.loginRemembered(saved,input.name)
            : await store.login(input.name,input.password);
          const id = store.authenticate(key);
          const cookies = [cookie('moss', key)];
          if (saved || remember) {
            const value=store.transaction(()=>{
              store.forget(saved);
              return remember ? store.remember(id) : '';
            });
            cookies.push(cookie('moss_remember',value));
          }
          res.setHeader('Set-Cookie',cookies);
          json(enter(id));
          return;
        }
        if (posted && url === '/api/logout') {
          const uid=store.sessionOwner(session);
          if(uid) camp.duelHall(uid,true);
          store.logout(session);
          push();
          res.setHeader('Set-Cookie', cookie('moss'));
          json({ ok: true });
          return;
        }
        const id = store.authenticate(session);
        if (posted && url === '/api/resume') {
          json(enter(id,true));
          return;
        }
        touch(store,id);
        if(posted && url==='/api/redeem') {
          const result=validate(()=>redeemGift(store,id,input));
          json(result);
          push(undefined,new Set([id]));
          if(result.overflow) push(undefined,new Set([id]),'social');
          return;
        }
        if(posted && url==='/api/duel-hall') {
          json(camp.duelHall(id,input.leave===true));
          return;
        }
        if(posted && url==='/api/hall') {
          json(validate(()=>hallPage(store,id,input)));
          return;
        }
        if(posted && url==='/api/farm') {
          const board=validate(()=>farmRequest(store,id,input));
          json(board);
          if(input.action && board.owner!==id) push(id,new Set([board.owner]),'farm');
          if(board.draw?.mailed) push(undefined,new Set([id]),'social');
          return;
        }
        if(url==='/api/events') {
          if(!posted) return json(eventBoard(store,id));
          const result=validate(()=>claimEvent(store,id,input));
          const state=camp.state(id);
          json({...result,state,board:eventBoard(store,id)});
          if(result.claimed) push(undefined,new Set(state.room?.seats.map(s=>s.id)??[id]));
          if(result.overflow) push(undefined,new Set([id]),'social');
          return;
        }
        if(posted && url==='/api/events/reminder') {
          validate(()=>setEventPreference(store,id,input));
          return json({muted:input.muted});
        }
        if(url==='/api/quests') {
          if(!posted) return json(questBoard(store,id));
          const result=validate(()=>claimQuest(store,id,input));
          const state=camp.state(id);
          json({...result,state,board:questBoard(store,id)});
          if(result.claimed) push(undefined,new Set(state.room?.seats.map(s=>s.id)??[id]));
          if(result.overflow) push(undefined,new Set([id]),'social');
          return;
        }
        if(!posted && url==='/api/market') {
          json(playerCatalog(store).data);
          return;
        }
        if(posted && url==='/api/social') {
          const {response,targets}=validate(()=>socialRequest(store,id,input));
          json(response);
          if(targets==='all'||targets.length) push(id,targets==='all'?undefined:new Set(targets),'social');
          return;
        }
        if (req.method==='GET' && url.startsWith('/api/drops/')) {
          const dungeon = url.slice('/api/drops/'.length);
          if (!dungeons.some(d=>d.id===dungeon)) throw new AuthError('副本不存在',404);
          json(preview(store,dungeon,dungeon==='first-seed'?store.profile(id):undefined));
          return;
        }
        if (!posted && url === '/api/state') {
          const state=camp.state(id);
          state.horns=horns.read(state.serverTime??Date.now());
          json(state);
          return;
        }
        if (posted && url === '/api/command') {
          const state = camp.execute(id, input);
          // A replay of a completed command after a fresh login must keep the new cookies.
          if (input.command.type==='edit' && input.command.action.type==='changeGender' && !store.sessionOwner(session)) {
            res.setHeader('Set-Cookie', [cookie('moss'), cookie('moss_remember')]);
          }
          json(state);
          if(input.command.type==='flip') pushAnnouncements();
          if(input.command.type==='edit' && input.command.action.type==='rename') push(undefined,undefined,'social');
          // Walking and charge updates do not change the public room listing.
          const local = input.command.type==='duelProgress' || (input.command.type === 'play' && state.room?.phase === 'battle');
          if (!local || state.room!.seats.length > 1)
            push(id, local ? new Set(state.room!.seats.map(s => s.id)) : undefined);
          return;
        }
        throw new AuthError('接口不存在', 404);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new AuthError('不支持的请求方式', 405);
      const key =
        url === '/'
          ? 'index.html'
          : /^\/admin\/?$/.test(url) ? 'admin/index.html'
          : /^\/character-preview\/?$/.test(url)
            ? 'character-studio/index.html'
            : url.slice(1);
      const target = path.resolve(root, key);
      if (target === path.join(root, 'admin/index.html')) res.setHeader('X-Frame-Options', 'DENY');
      const type = mime[path.extname(target)];
      const file = type && target.startsWith(root + path.sep) ? await realpath(target).catch(() => null) : null;
      if (!file || !file.startsWith(root + path.sep) || file !== target || !(await stat(file)).isFile()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const info = await stat(file);
      const etag = '"' + info.size + '-' + Math.floor(info.mtimeMs) + '"';
      if (req.headers['if-none-match'] === etag) {
        res.writeHead(304);
        res.end();
        return;
      }
      res.writeHead(200, {
        'Content-Type': type!,
        'Cache-Control': 'no-cache',
        ETag: etag,
        'Content-Length': info.size,
      });
      if (req.method === 'HEAD') res.end();
      else
        createReadStream(file)
          .on('error', () => res.destroy())
          .pipe(res);
    } catch (err) {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (err instanceof AuthError) json({ error: err.message }, err.status);
      else {
        console.error(err);
        json({ error: '存档服务暂不可用，请稍后重试' }, 500);
      }
    }
  });
  server.on('upgrade', (req, socket, head) => {
    try {
      if (req.url !== '/api/live' || !allowed(req)) {
        socket.destroy();
        return;
      }
      const session = token(req);
      store.authenticate(session);
      live.handleUpgrade(req, socket, head, (ws) => {
        peers.set(ws, session);
        ws.on('error', () => ws.terminate());
        ws.on('close', () => peers.delete(ws));
        ws.on('message', () => ws.close(1008));
      });
    } catch {
      socket.destroy();
    }
  });
  const newest=store.db.prepare("SELECT max(id) AS n FROM social_chat WHERE channel='world' AND recipient IS NULL AND prize IS NOT NULL");
  let lastAnnouncement=Number(newest.get()?.n??0);
  function pushAnnouncements() {
    const latest=Number(newest.get()?.n??0);
    if(latest!==lastAnnouncement) {
      lastAnnouncement=latest;
      push(undefined,undefined,'social');
    }
  }
  let nextExpiry=0, nextPriceCheck=0, marketVersion=playerCatalog(store).data.revision;
  const ticker = setInterval(() => {
    try {
      if(Date.now()>=nextPriceCheck) {
        nextPriceCheck=(Math.floor(Date.now()/60000)+1)*60000;
        const revision=playerCatalog(store).data.revision;
        if(revision!==marketVersion) { marketVersion=revision; push(); }
      }
      if(Date.now()>=nextExpiry) {
        nextExpiry=Date.now()+60000;
        if(expireLetters(store)) push(undefined,undefined,'social');
      }
      if (camp.tick()) {
        push();
        pushAnnouncements();
      }
    } catch (error) {
      console.error('更新房间失败', error);
    }
    for (const [ip, value] of attempts) if (value.until < Date.now()) attempts.delete(ip);
  }, 100);
  ticker.unref();
  function stop() {
    clearInterval(ticker);
    for (const socket of peers.keys()) socket.terminate();
    live.close();
    server.close(() => store.close());
  }
  return { server, stop };
}
