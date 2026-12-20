import type { Arena, Player } from '../assets/scripts/online/arena';
import { petAttackState } from '../assets/scripts/online/pet-attack';

const shortcuts=['F','G'] as const;
export const petButtons=`<div class="mb-pet-attacks" role="group" aria-label="宠物技能">${shortcuts.map((key,i)=>
  `<button hidden data-pet-slot="${i}" aria-keyshortcuts="${key}"><img alt=""><b>${key}</b><i></i><span></span></button>`
).join('')}</div>`;

export function syncPetButtons(row:HTMLElement,a:Arena,p:Player) {
  row.querySelectorAll<HTMLButtonElement>('button').forEach((button,i)=>{
    const state=petAttackState(a,p,i);
    button.hidden=!state;
    if(!state) return;
    const {skill,reason,cooldown,power}=state;
    const icon=button.querySelector('img')!;
    if(icon.dataset.skill!==skill.skill) {
      icon.dataset.skill=skill.skill;
      icon.src='/game-art/'+skill.art+'.webp';
      button.querySelector('span')!.textContent=skill.name;
      button.setAttribute('aria-label','宠物技能 '+skill.name);
    }
    button.querySelector('i')!.textContent=cooldown?cooldown+' 回合':p.petUsed===p.turns?'已用':'';
    button.classList.toggle('dim',!!reason);
    button.title=skill.name+' ('+shortcuts[i]+') · '+(reason||skill.target+' · 普攻伤害的 '+power+'% · 冷却 '+skill.cooldown+' 回合');
  });
}
