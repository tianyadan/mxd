import { defaultSkills, isTactic, tactics, type Tactic } from '../assets/scripts/online/arena-data';
import { tacticInfo, tacticMaxLevel, type TacticId } from '../assets/scripts/online/tactics';
import type { Command, Snapshot } from '../assets/scripts/online/protocol';
import { gameAudio } from './game-audio';
import { tile } from './skill-art';

const entries = (Object.keys(tactics) as TacticId[]).map(id=>({id,icon:tile(id)}));
const keys = ['Z','X','C'];
const coin = '<img class="fk-coin" src="/game-art/ui/coin.webp" alt="金币">';
const number = (n:number) => n.toLocaleString('zh-CN');
const uses = (n:number) => Number.isFinite(n) ? n+' 次/场' : '不限次数';
const levelOf = (p:Snapshot['profile'],id:TacticId) => p.tacticLevels?.[id] ?? 1;

// A click on an occupied slot swaps it with the selected item's former slot.
// Choosing the same item and slot again removes it. Never mutate a snapshot.
export function equipTactic(slots:Tactic[],id:TacticId,slot:number) {
  const next = slots.slice(), from = slots.indexOf(id);
  if(from >= 0) next[from] = slots[slot]!;
  next[slot] = slot === from ? '' : id;
  return next;
}

type Focus = {id:TacticId; slot:number; preview?:boolean};

function contents(p:Snapshot['profile'], slots:Tactic[], locked:boolean, {id,slot,preview}:Focus) {
  const level = levelOf(p,id), max = level >= tacticMaxLevel;
  const current = tacticInfo(id,level);
  const showNext = !!preview && !max && !locked;
  const info = showNext ? tacticInfo(id,level+1) : current;
  const shortage = p.gold < current.upgradeCost;
  const verb = slots[slot]===id ? '卸下' : slots.includes(id) && slots[slot] ? '交换到' : '携带到';
  const title = showNext ? '升级预览' : '战斗道具';
  return `
    <div class="fk-head"><strong>${title}</strong><span>${coin}${number(p.gold)}</span></div>
    <div class="fk-slots" role="group" aria-label="选择要更换的道具槽">
      ${slots.map((item,i)=>`<button type="button" data-kit="slot-${i}" aria-pressed="${slot===i}">
        <b>${keys[i]}</b>${item?tactics[item]:'空位'}</button>`).join('')}
    </div>
    <div class="fk-grid" role="group" aria-label="选择战斗道具">
      ${entries.map(({id:key,icon})=>{
        const rank=levelOf(p,key), equipped=slots.indexOf(key);
        return `<button type="button" data-kit="${key}" class="fk-item" aria-pressed="${key===id}"
          aria-label="${tactics[key]} ${rank} 级${equipped>=0?'，已携带到 '+keys[equipped]:''}">
          ${icon}<span>${tactics[key]}</span><small>Lv.${rank}</small>${equipped>=0?'<b>'+keys[equipped]+'</b>':''}
        </button>`;
      }).join('')}
    </div>
    <div class="fk-detail" aria-live="polite">
      <strong>${tactics[id]} Lv.${level}${showNext?' → '+(level+1):''}</strong>
      <span>${showNext && info.limit!==current.limit?current.limit+' → ':''}${uses(info.limit)}</span>
      <div>${info.description}</div>
      <div><span>${showNext && info.cost!==current.cost?current.cost+' → ':''}${info.cost} 体力</span>
      <span>${id==='fly'?'独立使用':'每回合限 1 件'}</span>
      <span>冷却 ${info.cooldown} 回合</span></div>
    </div>
    <div class="fk-actions">${locked?'<span>匹配中，暂时无法更换或升级</span>':`
      <button type="button" data-kit="${showNext?'back':'equip'}">${showNext?'返回':verb+' '+keys[slot]}</button>
      <button type="button" data-kit="${showNext?'confirm':'preview'}" data-level="${level}" ${max||showNext&&shortage?'disabled':''}>
        ${max?'已满级':(showNext?(shortage?'金币不足':'确认升级'):'升级')+coin+number(current.upgradeCost)}
      </button>`}</div>`;
}

export function fieldKit(profile:Snapshot['profile'], slots=profile.skills??defaultSkills(), locked=false) {
  const slot = Math.max(0,slots.indexOf(''));
  const id = slots[slot] || (!slots.includes('heal') ? 'heal' : entries.find(item=>!slots.includes(item.id))!.id);
  return `<div class="field-kit" role="group" aria-label="战斗道具">${contents(profile,slots,locked,{slot,id})}</div>`;
}

export function bindFieldKit(host:HTMLElement, session:()=>Snapshot|undefined, send:(command:Command)=>Promise<void>,
  toast:(text:string)=>void, failure:(error:unknown)=>void) {
  let pending = false;
  host.addEventListener('click',e=>{
    const button = e.target instanceof Element && e.target.closest<HTMLButtonElement>('[data-kit]');
    if(!button || pending) return;
    const panel = button.closest<HTMLElement>('.field-kit'), s = session();
    if(!panel || !s) return;
    const selected = (group:string)=>panel.querySelector<HTMLButtonElement>('.fk-'+group+' [aria-pressed="true"]')!.dataset.kit!;
    const action=button.dataset.kit!, id=selected('grid');
    if(!isTactic(id)) return;
    const slot=Number(selected('slots').slice(5));
    const skills = (state:Snapshot)=>state.room?.seats.find(m=>m.id===state.self)?.skills ?? state.profile.skills ?? defaultSkills();
    const redraw = (state:Snapshot,focus:Focus,key:string)=>{
      // A successful edit re-renders the entire PvP room, while the expedition dialog stays mounted.
      const target = panel.isConnected ? panel : host.querySelector<HTMLElement>('.ct-room .field-kit');
      if(!target) return;
      target.innerHTML=contents(state.profile,skills(state),!!state.room?.duel?.searching,focus);
      target.querySelector<HTMLButtonElement>('[data-kit="'+key+'"]')?.focus({preventScroll:true});
    };
    if(isTactic(action)) return redraw(s,{slot,id:action},action);
    if(action.startsWith('slot-')) return redraw(s,{slot:Number(action.slice(5)),id},action);
    if(action==='preview' || action==='back') return redraw(s,{slot,id,preview:action==='preview'},action==='preview'?'back':'preview');
    if(s.room?.duel?.searching || (action!=='equip' && action!=='confirm')) return;
    const upgrading=action==='confirm';
    if(upgrading && Number(button.dataset.level)!==levelOf(s.profile,id)) {
      toast('道具等级已变更，请重新确认');
      return redraw(s,{slot,id},id);
    }
    const next=equipTactic(skills(s),id,slot);
    const command:Command = {type:'edit',profileKey:s.profileKey,action:upgrading?
      {type:'upgradeTactic',id}:{type:'equipTactics',skills:next}};
    pending=true;
    panel.setAttribute('aria-busy','true');
    void send(command).then(()=>{
      const updated=session();
      if(!updated || updated.self!==s.self) return;
      if(upgrading) gameAudio.levelUp();
      else gameAudio.item();
      toast(upgrading?tactics[id]+' 已升至 Lv.'+levelOf(updated.profile,id):next[slot]?tactics[id]+' 已携带到 '+keys[slot]:'已卸下'+tactics[id]);
      if(s.room?.code===updated.room?.code) redraw(updated,{id,slot},id);
    }).catch(failure).finally(()=>{
      pending=false;
      panel.removeAttribute('aria-busy');
    });
  });
}
