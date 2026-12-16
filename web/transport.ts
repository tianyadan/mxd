import { measured } from './metrics';
import type { Gender } from '../assets/scripts/online/look';
import {
  CONTENT_VERSION,
  type CampTransport,
  type Snapshot,
  type Envelope,
} from '../assets/scripts/online/protocol';

export class ServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export async function request<T>(path: string, data?: unknown): Promise<T> {
  const started = performance.now();
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch('/api/' + path, {
      method: data ? 'POST' : 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: data ? { 'Content-Type': 'application/json' } : {},
      body: data ? JSON.stringify(data) : undefined,
      signal: controller.signal,
    });
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new ServiceError(
        response.status === 404 ? '此地址没有营地接口，请核对开服终端显示的网址和端口' : '返回内容异常，请检查营地服务或代理设置',
        response.ok ? 502 : response.status,
      );
    }
    const json = await response.json();
    if (!response.ok) throw new ServiceError(json.error, response.status);
    if (json.version && json.version !== CONTENT_VERSION) throw new ServiceError('游戏已更新，请刷新页面', 409);
    return json as T;
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    throw new ServiceError('无法连接到营地，正在重连…', 0);
  } finally {
    clearTimeout(deadline);
    measured(path, performance.now() - started);
  }
}

export function requestId() {
  // randomUUID() requires HTTPS, but getRandomValues also works over a local LAN.
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('');
}
export class BrowserCamp implements CampTransport {
  state() {
    return request<Snapshot>('state');
  }
  resume() {
    return request<Snapshot>('resume', {});
  }
  status() {
    return request<{ urls: string[]; authenticated: boolean; remembered?:string }>('status');
  }
  enter(type: 'register' | 'login', name: string, password: string, gender?: Gender, remember=false, useSaved=false, nickname?:string) {
    return request<Snapshot>(type, { name, password, gender, remember, useSaved, nickname });
  }
  forget() {
    return request<{ok:boolean}>('forget',{});
  }
  logout() {
    return request<{ ok: boolean }>('logout', {});
  }
  async command(envelope: Envelope) {
    try {
      return await request<Snapshot>('command', envelope);
    } catch (error) {
      // A lost response may already have committed. Reuse the same receipt number.
      if (!(error instanceof ServiceError) || error.status !== 0) throw error;
      return request<Snapshot>('command', envelope);
    }
  }
  subscribe(changed: () => void) {
    let socket: WebSocket | undefined,
      retry = 0,
      closed = false;
    let pending = 0;
    const invalidate = () => {
      if (closed || pending) return;
      pending = window.setTimeout(() => { pending = 0; if (!closed) changed(); }, 32);
    };
    const connect = () => {
      if (closed || !window.WebSocket) return;
      socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/live');
      socket.onmessage = event => {
        if(event.data==='social') window.dispatchEvent(new Event('moss-social'));
        else if(event.data==='farm') window.dispatchEvent(new Event('moss-farm'));
        else invalidate();
      };
      socket.onopen = invalidate;
      socket.onclose = (event) => {
        if(event.code===4001) invalidate();
        if (!closed) retry = window.setTimeout(connect, 3000);
      };
    };
    connect();
    // A full refresh repairs missed updates and doubles as the room heartbeat.
    // Stay under the server's 10 second online threshold. Keep the faster
    // fallback when the socket is not connected.
    let last = 0;
    const poll = setInterval(() => {
      if (socket && socket.readyState === WebSocket.OPEN && performance.now() - last < 5500) return;
      last = performance.now();
      invalidate();
    }, 3000);
    return () => {
      closed = true;
      clearInterval(poll);
      clearTimeout(retry);
      clearTimeout(pending);
      socket?.close();
    };
  }
}

export function fetchDrops(dungeon:string) {
  return request<import('../assets/scripts/online/protocol').DropPreview[][]>('drops/'+encodeURIComponent(dungeon));
}
