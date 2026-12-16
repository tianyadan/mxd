import type { ChatMessage, SocialData } from '../assets/scripts/online/social';
import { request } from './transport';
import { button, safe } from './views';

export const invitationText = (code:string) => `邀请你参加星雪竞技场双人对战，房间号 ${code}`;

// An invite is a private message, never an automatic join. The server also
// verifies that the sender still belongs to this particular waiting room.
export function invitationCode(m:ChatMessage, self:string) {
  if (m.channel!=='private' || m.to!==self || m.from===self) return '';
  const code=m.text.slice(-5);
  return /^\d{5}$/.test(code) && m.text===invitationText(code) ? code : '';
}

export async function inviteFriends(list:HTMLElement, code:string, toast:(message:string)=>void) {
  const {friends}=await request<SocialData>('social',{action:'list'});
  if(!list.isConnected) return;
  list.innerHTML=friends.sort((a,b)=>Number(b.online)-Number(a.online)).map(p=>
    `<div><b>${safe(p.name)}</b><span>Lv.${p.level}　${p.online?'在线':'离线'}</span>
      <button type="button" data-friend="${safe(p.id)}" class="wood teal">邀请</button></div>`
  ).join('') || '还没有好友，可以用房间号或链接邀请。';
  list.onclick=async e=>{
    const send=(e.target as Element).closest<HTMLButtonElement>('[data-friend]');
    if(!send || send.disabled) return;
    send.disabled=true;
    try {
      await request('social',{action:'send',channel:'private',target:send.dataset.friend,text:invitationText(code)});
      send.textContent='已邀请';
      toast('已发送私聊邀请');
    } catch(err) {
      send.disabled=false;
      toast(err instanceof Error ? err.message : '邀请失败，请稍后重试');
    }
  };
}

export const invitationPanel = (code:string) =>
  `<p>房间号　<b>${safe(code)}</b>　·　还可加入 1 人</p>
  <div class="vs-friends">读取好友列表…</div>${button('invite','分享链接或二维码','cream')}`;
