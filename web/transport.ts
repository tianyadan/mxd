import {measured} from './metrics';
import type {Socket} from '../client/platform';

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
export function connect(url:string):Socket{
  const socket=new WebSocket(url);
  return {
    onOpen:fn=>socket.onopen=fn,
    onMessage:fn=>socket.onmessage=fn,
    onClose:fn=>socket.onclose=fn,
    onError:fn=>socket.onerror=fn,
    close:()=>socket.close(),
  };
}

export function fetchDrops(dungeon:string) {
  return request<import('../assets/scripts/online/protocol').DropPreview[][]>('drops/'+encodeURIComponent(dungeon));
}
