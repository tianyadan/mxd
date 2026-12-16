import { duelRules } from '../assets/scripts/online/combat';
import { fighter } from '../assets/scripts/online/progression';
import { botWaitMs, duelLimit, duelStats } from '../assets/scripts/online/duel';
import { turnMs, type Snapshot } from '../assets/scripts/online/protocol';
import { avatarHtml } from './avatar';
import { pic, safe } from './views';
import { request } from './transport';
import { mapIcon } from './duel-atlas';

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
        <p>带上当前装备，来一场 1 对 1 对决。<br>优先匹配在线玩家，等待 ${botWaitMs/1000} 秒后可由机器人补位。</p>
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
      <button type="button" data-go="events" class="star-cta">继续兑换</button>`;
  } catch(e) {
    output.textContent=e instanceof Error?e.message:'兑换失败，请重试';
    submit.disabled=false;
  }
}

export function versus(s:Snapshot) {
  const r=s.room, arena=r?.arena, winner=arena?.duel?.winner;
  const queuing=r?.phase==='lobby';
  const verdict=winner===undefined?'':!winner?'平局':winner===s.self?'胜利':'惜败';
  const me=arena?.players.find(p=>p.id===s.self);
  const rival=arena?.players.find(p=>p.id!==s.self);
  function side(player:typeof me,own:boolean) {
    if(!player && !own) return '<div class="star-rival"><i>?</i><strong>等待对手</strong></div>';
    const look=player?.look??s.profile.look;
    const level=r?.seats.find(p=>p.id===player?.id)?.level??s.profile.level;
    const name=player?.name??s.profile.name;
    return `<div class="star-rival">${avatarHtml(look,'stand','',player && player.id===winner?'victory':'idle')}
      <strong>Lv.${level}　${safe(name)}</strong>
      ${player?`<small>生命　${player.hp} / ${player.maxHp}</small>`:''}</div>`;
  }
  const badge=verdict||'星雪竞技场';
  const action=verdict||queuing?'leave':'match';
  const preview=arena?undefined:duelStats(fighter(s.profile,s.self));
  const stats=preview?`场内生命 ${preview.hp}　体力 ${preview.stamina}　基础伤害 ${preview.damage}`:'';
  const rules=`随机地图 · 每次行动 ${turnMs/1000} 秒，移动和道具共用体力。击倒对手或让其坠落即可获胜。<br>第 ${duelRules.pressureStart} 回合起增伤减疗，${duelLimit} 回合后比较剩余生命比例。`;
  const waiting=`优先匹配玩家，${botWaitMs/1000} 秒后可由空闲机器人补位。<br>匹配期间可以随时取消。`;
  return `<section class="star-versus ${r?'full':''}" aria-label="星雪竞技场" role="dialog">
    <small>${verdict?'战斗结算　·　第 '+arena!.turn+' 回合':'实时对战　·　1 对 1'}</small>
    <h1>${badge}</h1>
    <div class="star-duel">${side(me,true)}<em>VS</em>${side(rival,false)}</div>
    <footer>
      <b>${verdict?safe(arena!.message):queuing?'正在匹配 · <time>00:00</time>':stats}</b>
      <p>${verdict?'本场为自由对战，不消耗副本道具。':queuing?waiting:rules}</p>
      <button class="star-cta" data-go="${action}">${verdict?'返回大厅':queuing?'取消匹配':'开始匹配'}</button>
    </footer>
    ${r?'':`<button type="button" class="duel-atlas-open" data-go="duel-atlas">${mapIcon}地图图鉴</button>`+closeButton}
  </section>`;
}
