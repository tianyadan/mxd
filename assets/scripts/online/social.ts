import type { Fighter } from './arena';
import type { Gender, Look } from './look';

export type ChatChannel = 'world' | 'room' | 'private' | 'system';
export interface SocialInput {
  action?: 'list' | 'search' | 'inspect' | 'request' | 'accept' | 'decline' | 'remove' | 'send';
  /** 仅搜索支持短 ID，其他操作使用完整角色 ID。 */
  target?: string;
  query?: string;
  channel?: ChatChannel;
  text?: string;
}

export interface SocialPlayer {
  id: string;
  name: string;
  vipLevel?: number;
  level: number;
  power: number;
  online: boolean;
  gender: Gender | null;
  look: Look;
}

export interface ChatMessage {
  id: number;
  channel: ChatChannel;
  from: string;
  name: string;
  vipLevel?: number;
  to?: string;
  toName?: string;
  text: string;
  created: number;
  item?: { key: string; name: string; art: string; count: number };
  dungeon?: string;
}

export interface SocialData {
  friends: SocialPlayer[];
  requests: SocialPlayer[];
  outgoing: SocialPlayer[];
  chat: ChatMessage[];
  search?: SocialPlayer[];
  inspected?: SocialPlayer & { fighter: Fighter };
  muted: boolean;
  room: string;
}
