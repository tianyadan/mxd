import { visibleLook } from '../assets/scripts/online/suits';
import { firstDuelExperience } from '../assets/scripts/online/quests';
import { presetLook } from "../assets/scripts/online/look";
import { fighter } from '../assets/scripts/online/progression';
import { botWaitMs, duelStats, duelWon, sameTeam } from '../assets/scripts/online/duel';
import { type Snapshot } from '../assets/scripts/online/protocol';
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
        <p>单人直接匹配，或邀请好友一起参加 2 对 2。<br>优先匹配在线玩家，等待 ${botWaitMs/1000} 秒后可由机器人补位。</p>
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

function duelButton(action:string, label:string, style='') {
  return `<button type="button" data-go="${action}" class="star-cta ${style}">${label}</button>`;
}

export function versus(s:Snapshot) {
  const r=s.room, arena=r?.arena;
  const result=r?.phase==='result' && !!arena;
  const queuing=r?.phase==='lobby' && !!r.duel?.searching;
  const host=r?.owner===s.self;
  const lesson=!!r?.duel?.lesson || (!r && s.journey && !s.journey.graduated);
  const editable=!lesson && !result && !queuing && (!r || host);
  const verdict=!result?'':!arena.duel?.winner?'平局':duelWon(arena,s.self)?'胜利':'惜败';
  const me=arena?.players.find(p=>p.id===s.self);
  const preview=arena?undefined:duelStats(fighter(s.profile,s.self));
  const roster=arena?.players ?? r?.seats ?? [{...s.profile,id:s.self}];
  type Member = typeof roster[number];
  const ours = (p:Member) => !me || !arena || sameTeam(me,arena.players.find(o=>o.id===p.id)!);
  const allies=roster.filter(ours).sort((a,b)=>Number(b.id===s.self)-Number(a.id===s.self));
  const others=roster.filter(p=>!ours(p));
  const count=allies.length;
  const mode=count===2?'2 对 2':'1 对 1';
  function member(p:Member) {
    const info=r?.seats.find(seat=>seat.id===p.id);
    const player=arena?.players.find(o=>o.id===p.id);
    const winner=arena && duelWon(arena,p.id);
    const remove=editable && r && p.id!==s.self;
    const status=result ? '生命 '+player!.hp+' / '+player!.maxHp : p.id===s.self ? '我' :
      info?.online===false ? '离线' : p.id===r?.owner ? '房主' : '队友';
    const level=info?.level??player?.display?.level??(!r?s.profile.level:undefined);
    return `<div class="vs-seat">
      ${avatarHtml(info?.look??player?.look??visibleLook(s.profile),'stand','',winner?'victory':'idle')}
      <strong>${level?'Lv.'+level+'　':''}${safe(p.name)}</strong>
      <small>${status}</small>
      ${remove?`<button class="vs-remove" data-go="${p.id.startsWith('bot:')?'duel-bot:off':'duel-kick:'+safe(p.id)}" aria-label="移出队友">×</button>`:''}
    </div>`;
  }
  const invite=`<div class="vs-seat vs-vacant">
    <button data-go="duel-invite"><i>＋</i>邀请好友</button>
    <button data-go="duel-bot:on">添加机器人</button>
  </div>`;
  const empty=(label:string)=>`<div class="vs-seat vs-empty"><i>?</i><strong>${label}</strong></div>`;
  const side=(own:boolean, team:Member[])=>`<div class="vs-side ${own?'ice':'ruby'}">
    <div class="vs-ribbon">${own?'我方':'对方'}</div>
    ${team.map(member).join('')}
    ${lesson && !own && !result ? `<div class="vs-seat">${avatarHtml(presetLook('02'),'stand','','wave')}
      <strong>星铃教练</strong><small>练习对手 · 机器人</small></div>` : team.length===0?empty(queuing?'匹配中…':'等待匹配'):''}
    ${team.length===2?'':own && editable ? invite : !result && (!own && (count===2||editable)) ?
      empty(count===2?(queuing?'匹配中…':'等待匹配'):'双人对战') : ''}
  </div>`;
  const status=result?safe(arena.message):queuing?'正在匹配　<time>00:00</time>':
    r&&!host?'已加入队伍，等待房主匹配':`场内生命 ${preview!.hp}　体力 ${preview!.stamina}　基础伤害 ${preview!.damage}`;
  const hint=lesson ? (result ? (s.journey?.duelPrize?'回大厅后在任务中领取 '+firstDuelExperience+' 经验，开启第一段冒险。':'请在教学赛完成至少一次发射，再来试试。')
    :'先练调角、蓄力和道具。完成首战后可组队匹配，任务奖励 '+firstDuelExperience+' 经验。') : result?'自由对战不消耗副本道具。':queuing?
    (r?.notice==='等待人数相同的对手'?'暂时没有足够的机器人，继续等待同人数的队伍。':
      `优先匹配同人数队伍，${botWaitMs/1000} 秒后可由机器人补位。`):
    count===2?'双方各两人，击倒所有对手或使其坠落即可获胜。':
    '单人匹配 1 对 1，邀请好友或添加机器人后匹配 2 对 2。';
  const action=result?duelButton('leave','返回大厅'):lesson?duelButton('match','开始教学赛'):queuing?
    (host?duelButton('duel-cancel','取消匹配','vs-blue'):duelButton('askleave','退出队伍','vs-blue')):
    r?(host?duelButton('match','开始匹配'):duelButton('askleave','退出队伍','vs-blue')):
    duelButton('duel-join','加入房间','vs-blue')+duelButton('duel-create','创建房间','vs-teal')+duelButton('match','直接匹配');
  return `<section class="star-versus ${r?'full':''}" aria-label="星雪竞技场" role="dialog">
    <small>${result?'战斗结算　·　第 '+arena.turn+' 回合':r?'房间号　'+safe(r.code):'实时对战'}　·　${mode}</small>
    <h1>${verdict||(lesson?'初试锋芒':'星雪竞技场')}</h1>
    <div class="star-duel">${side(true,allies)}<em>VS</em>${side(false,others)}</div>
    <footer><b>${status}</b><p>${hint}</p><div>${action}</div></footer>
    ${!queuing&&!result?`<button type="button" class="duel-atlas-open" data-go="duel-atlas">${mapIcon}地图图鉴</button>`:''}
    ${r?`<button type="button" class="star-close" data-go="${result?'leave':'askleave'}" aria-label="离开竞技场">${pic('ui/close')}</button>`:closeButton}
  </section>`;
}
