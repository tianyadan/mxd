import { vipInfo } from '../assets/scripts/online/vip';
import { vipMark } from './vip-effects';
import { getDuelMap } from '../assets/scripts/online/duel-maps';
import type { DuelHall, Room, Seat, Snapshot } from '../assets/scripts/online/protocol';
import { weaponForm, weapons, pets } from '../assets/scripts/online/progression';
import { fashionGlow } from '../assets/scripts/online/smith';
import { visibleLook } from '../assets/scripts/online/suits';
import { avatarHtml } from './avatar';
import { fieldKit } from './field-kit';
import { levelBadge } from './level';
import { petArt } from './pet-art';
import { roomCrown } from './room-crown';
import { request } from './transport';
import { playerLabel, art, button, duelModeName, genderIcon, pic, playerName, safe, roomChat } from './views';
import { profileHalo } from './weapon-halo';
import { weaponKey } from './weapon-forms';
import { mapIcon } from './duel-atlas';

const modes=[0,1,2,4] as const;
const lock='<svg viewBox="0 0 48 52" aria-hidden="true"><path d="M11 23V16a13 13 0 0 1 26 0v7" fill="none" stroke="currentColor" stroke-width="6"/><rect y="21" x="3" width="42" height="30" rx="7" fill="currentColor"/><path d="M24 29v13" stroke="#f7deae" stroke-width="6" stroke-linecap="round"/></svg>';
const top=(title:string,action:string,extra:string)=>`<header class="ct-top">
  <button data-go="${action}" aria-label="返回">${pic('ui/back')}</button>
  <h1>${title}</h1>${extra}</header>`;
const nameplate=(m:Pick<Seat,'name'|'gender'|'level'|'vipLevel'>)=>
  `<span class="ct-name">${levelBadge(m.level)}${vipMark(m.vipLevel)}<strong title="${safe(m.name)}">${playerName(m.name,m.vipLevel)}</strong>${m.gender?genderIcon(m.gender):''}</span>`;

type Display = Pick<Seat,'look'|'fashionGlow'|'weapon'|'form'|'weaponLevel'|'pet'|'petClothes'|'petLevel'>;
function figure(m:Display) {
  return `<div class="ct-figure">
    ${profileHalo(m)}${avatarHtml(m.look,'stand','ct-avatar','idle',undefined,m.fashionGlow)}
    ${pic('weapon/'+weaponKey(m.weapon,m.form),'ct-gun')}
    ${m.pet?pic(petArt(m),'ct-companion'):''}
  </div>`;
}

export function contestHall(s:Snapshot) {
  const p=s.profile, gun=p.weapons[p.weapon]!, pet=p.pets[p.pet];
  const novice=s.journey && !s.journey.graduated;
  return `<section class="contest ct-hall" aria-label="竞技大厅">
    ${top('竞技大厅','contest-back','<button class="ct-atlas" data-go="duel-atlas">'+mapIcon+'地图图鉴</button>')}
    <div class="ct-board">
      <article class="ct-paper ct-rooms">
        <div class="ct-heading"><h2>房间列表</h2><button data-go="duel-join">输入房间号</button></div>
        <div class="ct-cols"><span>房间号</span><span>房主</span><span>地图</span><span>模式</span><span>席位</span></div>
        <div class="ct-room-list" aria-live="polite">正在查找房间…</div>
        <div class="ct-controls">${button('duel-create','创建房间','teal')}${novice?button('match','开始教学赛'):button('duel-quick','快速进房')}</div>
      </article>
      <article class="ct-paper ct-mine">
        ${nameplate({...p,vipLevel:vipInfo(p,s.serverTime).level})}
        ${figure({...p,look:visibleLook(p),fashionGlow:fashionGlow(p),form:weaponForm(gun),weaponLevel:gun.level,petClothes:pet?.clothes,petLevel:pet?.level})}
        <div class="ct-equip"><b>${safe(weapons.find(w=>w.id===p.weapon)?.name??'武器')} +${gun.level}</b>
          <b>${safe(pets.find(v=>v.id===p.pet)?.name??'未携带宠物')}${pet?' Lv.'+pet.level:''}</b></div>
      </article>
      <article class="ct-paper ct-people"><h2>大厅玩家</h2><div></div></article>
    </div></section>`;
}

// Refresh the two scrolling areas in place to keep portraits animated and scroll positions intact.
export function followContest(root:HTMLElement, self:string) {
  let active=true, timer=0, previous:DuelHall|undefined;
  const list=root.querySelector<HTMLElement>('.ct-room-list')!, players=root.querySelector<HTMLElement>('.ct-people div')!;
  async function visit() {
    try {
      const data=await request<DuelHall>('duel-hall',{});
      if(!active) return;
      if(JSON.stringify(data.rooms)!==JSON.stringify(previous?.rooms)) {
        list.innerHTML=data.rooms.map(r=>`<button class="ct-cols" data-go="contest-join:${r.code}" ${r.open?'':'disabled'}>
          <span>${r.code}</span><span>${playerLabel(r.host,r.hostVipLevel)}</span><span>${r.mapId?safe(getDuelMap(r.mapId).name):'随机地图'}</span>
          <span>${duelModeName(r.size)}</span><span>${r.open?'加入':r.count===(r.size||2)?'已满':'关闭'} ${r.count}/${r.size||2}</span></button>`).join('') ||
          '<div class="ct-empty">'+pic('pet/02')+'<span>还没有房间，来当第一位房主吧</span></div>';
      }
      if(JSON.stringify(data.players)!==JSON.stringify(previous?.players))
        players.innerHTML=data.players.map(m=>`<button data-go="contest-profile:${safe(m.id)}" ${self===m.id?'aria-current="true"':''}>${nameplate(m)}</button>`).join('');
      previous=data;
    } catch {
      if(!previous && active) list.textContent='正在重新连接竞技大厅…';
    } finally {
      if(active) timer=window.setTimeout(visit,3000);
    }
  }
  void visit();
  return ()=>{
    active=false;
    clearTimeout(timer);
    void request('duel-hall',{leave:true}).catch(()=>{}); // Presence expires on disconnect too.
  };
}

// Free parties can move one partner seat. A 4v4 party has three distinct
// slots, so bots and friends keep their places when somebody leaves.
function partySlots(r:Room) {
  const d=r.duel!, size=d.lesson?1:d.size??0;
  const teammates=r.seats.filter(m=>m.id!==r.owner);
  return Array.from({length:4},(_,i)=>{
    if(!i) return {member:r.seats.find(m=>m.id===r.owner),open:false};
    if(size===4) return {
      member:teammates.find((m,index)=>(m.slot??index+1)===i),
      open:!d.closedSlots?.includes(i),
    };
    const open=size!==1 && i===(d.partnerSlot??1);
    return {member:open?teammates[0]:undefined,open};
  });
}

export function openDuelSeats(r:Room) {
  return partySlots(r).filter(slot=>slot.open && !slot.member).length;
}

export function contestRoom(s:Snapshot) {
  const r=s.room!, d=r.duel!, me=r.seats.find(m=>m.id===s.self)!;
  const leader=r.owner===s.self, lesson=!!d.lesson, waiting=!!d.searching;
  const editable=leader && !lesson && !waiting, size=lesson?1:d.size??0;
  const slots=partySlots(r);
  const invite=editable && slots.some(slot=>slot.open && !slot.member);
  const map=d.chosenMap?getDuelMap(d.chosenMap):undefined;
  const seats=slots.map(({member:m,open},i)=>{
    if(m) {
      const kick=editable && i!==0;
      const remove=(m.id.startsWith('bot:')?'duel-bot:':'duel-kick:')+safe(m.id);
      return `<div class="ct-seat">${nameplate(m)}
        ${i===0?roomCrown:kick?`<button class="ct-remove" data-go="${remove}" aria-label="移出队友 ${safe(m.name)}">×</button>`:''}
        ${figure(m)}<div class="room-speech" data-room-speaker="${safe(m.id)}" data-skin="${m.bubble??''}" role="status" hidden><span></span></div>${!m.online?'<small>离线</small>':''}</div>`;
    }
    const canToggle=editable && i!==0 && (size===4 || r.seats.length===1 && (!size || size===2 && i===1));
    const action=open?'关闭':'开放';
    return `<button class="ct-seat ct-vacant" data-go="duel-seat:${i}" ${canToggle?'':'disabled'}
      aria-label="${action}第${i+1}席">${open?'<i>＋</i>空闲席位':lock+'已关闭'}
      ${canToggle?'<span>点击'+action+'</span>':''}</button>`;
  }).join('');
  const blocked=size>1 && slots.some((slot,i)=>i>0 && i<size && !slot.open);
  const status=waiting?'匹配中　<time>00:00</time>':lesson?'星铃教练 · 单人教学':!leader?'等待房主开始匹配':
    blocked?'请先开放所有队友席位':size>r.seats.length?'开局时机器人补位':map?'机器人对战':'优先匹配在线玩家';
  const match=`<button type="button" class="wood" data-go="match" ${blocked?'disabled':''}>${lesson?'开始教学赛':'开始匹配'}</button>`;
  return `<section class="contest ct-room" aria-label="竞技房间">
    ${top('竞技房间','askleave','<strong>房间号　'+safe(r.code)+'</strong>')}
    <div class="ct-board">
      <article class="ct-paper ct-party">${seats}</article>
      <article class="ct-paper ct-map">
        <h2>竞技地图</h2>
        <button class="ct-cover" data-go="duel-atlas" ${editable?'':'disabled'}>
          ${pic(map?.sky??'stage/05-1')}
          <strong>${lesson?'教学场':map?safe(map.name):size===4?'随机八人地图':'随机地图'}</strong>
          ${editable?'<span>'+mapIcon+'切换地图</span>':''}
        </button>
        <nav aria-label="对战模式">${modes.map(mode=>`<button data-go="duel-mode:${mode}" aria-pressed="${size===mode}" ${editable?'':'disabled'}>${duelModeName(mode)}</button>`).join('')}</nav>
        <b>${status}</b>
        ${invite?button('duel-bot:on','添加机器人','cream'):''}
      </article>
      <aside class="ct-paper">${fieldKit(s.profile,me.skills,waiting)}</aside>
    </div>
    <footer>${roomChat}
      <button class="wood teal" data-go="duel-invite" ${invite?'':'disabled'}>邀请好友</button>
      ${leader?waiting?button('duel-cancel','取消匹配','red'):match:button('askleave','离开房间','red')}</footer>
  </section>`;
}

export function contestLoading(r:Room,self:string) {
  const mine=r.seats.find(m=>m.id===self)!.team;
  const team=(ally:boolean)=>`<article class="ct-side ${ally?'ct-ally':'ct-enemy'}">
    <h2>${ally?'我方':'对方'}</h2>${r.seats.filter(m=>(m.team===mine)===ally).map(m=>
    `<div class="ct-fighter">${figure(m)}${nameplate(m)}
      <div class="ct-percent" data-entrant="${safe(m.id)}" role="progressbar" aria-label="${safe(m.name)}加载进度"></div>
    </div>`).join('')}</article>`;
  const map=getDuelMap(r.duel!.mapId!);
  const large=r.seats.length===8;
  return `<section class="ct-loading${large?' ct-eight':''}" style="--cover:url('${art(map.sky)}')" aria-label="竞技对战加载">
    <h1>${safe(map.name)} · ${r.duel!.indestructible?'地形固定':'地形可破坏'}</h1>${team(true)}
    <div class="ct-count">${large?'<strong>4 对 4</strong>':''}<em>VS</em><time></time><b>等待就绪</b></div>${team(false)}
    </section>`;
}

export function paintProgress(root:HTMLElement,r:Room,self:string,local:number) {
  for(const el of Array.from(root.querySelectorAll<HTMLElement>('[data-entrant]'))) {
    const seat=r.seats.find(m=>m.id===el.dataset.entrant);
    if(!seat) continue;
    const value=seat.id===self?local:seat.loaded?100:seat.loadPercent??0;
    el.style.setProperty('--value',value+'%');
    el.setAttribute('aria-valuenow',String(value));
    el.textContent=value+'%';
  }
}
