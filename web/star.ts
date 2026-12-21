import { visibleLook } from '../assets/scripts/online/suits';
import { firstDuelExperience } from '../assets/scripts/online/quests';
import { botWaitMs, duelWon, sameTeam } from '../assets/scripts/online/duel';
import { type Snapshot } from '../assets/scripts/online/protocol';
import { avatarHtml } from './avatar';
import { duelModeName, pic, safe } from './views';
import { request } from './transport';

const closeButton = '<button type="button" class="star-close" data-go="dismiss" aria-label="关闭">'+pic('ui/close')+'</button>';
const lantern = `<svg viewBox="0 0 80 140" aria-hidden="true">
  <path d="M40 0v140" stroke="#ffca58" stroke-width="4"/>
  <path d="M34 113h12l4 22H30z" fill="#e82a25" stroke="#ffbf48" stroke-width="2"/>
  <ellipse cx="40" cy="64" rx="37" ry="33" fill="#de231c" stroke="#ffcc54" stroke-width="4"/>
  <ellipse cx="40" cy="64" rx="25" ry="32" fill="#ff5630" stroke="#ffbc43" stroke-width="2"/>
  <ellipse cx="40" cy="64" rx="12" ry="31" fill="#ee3522" stroke="#ffbc43" stroke-width="2"/>
  <path d="M22 30h36m-35 68h34" stroke="#ffcd58" stroke-width="8"/>
  <circle cx="40" cy="108" r="6" fill="#ffdb54"/>
</svg>`;

export function festival(showArena:boolean) {
  const banners=[['礼包兑换码','market/gift'],['星雪竞技场','ui/star']];
  return `<section class="star-festival" role="dialog" aria-label="新春活动">
    <nav><h2>新春活动</h2>${banners.map(([label,icon],i)=>
      `<button data-go="events:${i}" aria-pressed="${i===Number(showArena)}">${pic(icon!)}${label}</button>`).join('')}
      <div class="star-wish">瑞雪迎春</div>
    </nav>
    <article>
      <header class="${showArena?'ice':''}">
        ${lantern}<div><small>✦　星轨序章　✦</small>
        <h1>${showArena?'星雪对决':'新春贺礼'}</h1>
        <b>${showArena?'踏雪赴约，决胜星空':'岁岁常欢愉，年年皆胜意'}</b></div>
        ${showArena?pic('ui/star'):pic('market/gift')}
      </header>
      ${showArena?`<div class="star-details"><h3>星雪竞技场</h3>
        <p>单人匹配，或邀请好友组队参加 2 对 2、4 对 4。<br>优先匹配在线玩家，等待 ${botWaitMs/1000} 秒后可由机器人补位。</p>
        <button data-go="pvp" class="star-cta">前往竞技场</button></div>`:
      `<form id="redeem" class="star-details" autocomplete="off">
        <h3>礼包兑换码</h3>
        <p>每个角色每批限领一次，请在有效期内兑换。</p>
        <div class="star-entry"><input name="code" required maxlength="40" placeholder="请输入 16 位官方兑换码" aria-label="礼包兑换码" spellcheck="false" autocapitalize="characters">
          <button class="star-cta" type="submit">立即兑换</button></div>
        <output aria-live="polite"></output>
      </form>`}
    </article>${closeButton}
  </section>`;
}

type Receipt={name:string;rewards:string[];overflow:boolean;message:string};
export async function redeem(form:HTMLFormElement,refresh:()=>void) {
  const submit=form.querySelector('button')!;
  if(submit.disabled) return;
  const code=form.querySelector('input')!.value;
  const output=form.querySelector('output')!;
  output.textContent='正在核对兑换码…';
  submit.disabled=true;
  try {
    const receipt=await request<Receipt>('redeem',{code});
    refresh();
    if(!form.isConnected) return;
    form.innerHTML=`<h3>${safe(receipt.name)}</h3>
      <p role="status">${safe(receipt.message)}</p>
      <div class="star-prizes">${receipt.rewards.map(text=>`<span>${safe(text)}</span>`).join('')}</div>
      <button type="button" data-go="events:0" class="star-cta">继续兑换</button>`;
  } catch(e) {
    output.textContent=e instanceof Error?e.message:'兑换失败，请重试';
    submit.disabled=false;
  }
}

// Team/lesson results use the battle roster, including players who have left.
export function versus(s:Snapshot) {
  const r=s.room!, arena=r.arena!, me=arena.players.find(p=>p.id===s.self)!;
  const verdict=!arena.duel?.winner?'平局':duelWon(arena,s.self)?'胜利':'惜败';
  const side=(own:boolean)=>{
    const team=arena.players.filter(p=>sameTeam(me,p)===own)
      .sort((a,b)=>Number(b.id===s.self)-Number(a.id===s.self));
    return `<div class="vs-side ${own?'ice':'ruby'}">
      <div class="vs-ribbon">${own?'我方':'对方'}</div>
      ${team.map(p=>{
        const seat=r.seats.find(m=>m.id===p.id), level=seat?.level??p.display?.level;
        return `<div class="vs-seat">
          ${avatarHtml(seat?.look??p.look??visibleLook(s.profile),'stand','',duelWon(arena,p.id)?'victory':'idle',undefined,p.fashionGlow)}
          <strong>${level?'Lv.'+level+'　':''}${safe(p.name)}</strong>
          <small>生命 ${p.hp} / ${p.maxHp}</small></div>`;
      }).join('')}</div>`;
  };
  const hint=!r.duel?.lesson?'自由对战不消耗副本道具。':s.journey?.duelPrize?
    '回大厅后在任务中领取 '+firstDuelExperience+' 经验，开启第一段冒险。':'请在教学赛完成至少一次发射，再来试试。';
  return `<section class="star-versus full${arena.players.length===8?' vs-eight':''}" aria-label="竞技结算" role="dialog">
    <small>战斗结算　·　第 ${arena.turn} 回合　·　${duelModeName(arena.players.length/2)}</small>
    <h1>${verdict}</h1>
    <div class="star-duel">${side(true)}<em>VS</em>${side(false)}</div>
    <footer><b>${safe(arena.message)}</b><p>${hint}</p><div><button type="button" data-go="leave" class="star-cta">返回大厅</button></div></footer>
    <button type="button" class="star-close" data-go="leave" aria-label="离开竞技场">${pic('ui/close')}</button>
  </section>`;
}
