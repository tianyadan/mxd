import type { Player } from '../assets/scripts/online/arena';
import { petAttackState } from '../assets/scripts/online/pet-attack';
import { petShell, petSkillCost } from '../assets/scripts/online/pets';
import { petArt } from './pet-art';

export const petButtons=`<div class="mb-pet-attacks">
  <button hidden class="mb-pet-shell" aria-keyshortcuts="F" aria-label="宠物炮弹，按住蓄力，松开发射">
    <img alt=""><b>F</b><i></i><span>${petShell.name}</span>
  </button>
</div>`;

export function syncPetButtons(row:HTMLElement,p:Player,holding:boolean,conflict='') {
  const button=row.querySelector('button')!;
  const state=petAttackState(p);
  button.hidden=!state;
  if(!state) return;
  const icon=button.querySelector('img')!;
  const art=petArt(p);
  if(icon.dataset.art!==art) {
    icon.dataset.art=art;
    icon.src='/game-art/'+art+'.webp';
  }
  button.querySelector('span')!.textContent=holding?'松开发射':petShell.name;
  button.querySelector('i')!.textContent=state.reason?p.petEnergy+'/'+petSkillCost:'';
  const reason=conflict || state.reason;
  button.classList.toggle('dim',!!reason);
  button.classList.toggle('chosen',holding);
  button.setAttribute('aria-disabled',String(!!reason));
  button.title=reason||petShell.name+' (F) · 按住蓄力，松开发射 · '+petShell.amount+'% 暴击 · 消耗 '+petSkillCost+' 能量';
}
