/** Each evolution teaches an attack and its companion passive. */
export const sproutForms = [
  {level:1, form:'幼芽', sprite:'03', skill:'leaf', name:'飞叶刃', art:'pet/03-skill1', cooldown:2, target:'最近的敌人', power:16},
  {level:5, form:'灵枝', sprite:'03-2', skill:'dew', name:'凝露箭', art:'pet/03-skill2', cooldown:3, target:'生命最低的敌人', power:23},
  {level:10, form:'花冠', sprite:'03-3', skill:'bloom', name:'繁花荆棘', art:'pet/03-skill3', cooldown:4, target:'全体敌人', power:19},
] as const;
export type SproutSkill = typeof sproutForms[number]['skill'];

export function sproutForm(level:number) {
  return level>=sproutForms[2].level ? sproutForms[2] : level>=sproutForms[1].level ? sproutForms[1] : sproutForms[0];
}

export function sproutPower(skill:typeof sproutForms[number],level:number,stars:number) {
  return skill.power+Math.floor((level-1)/3)+stars;
}

export function validPetSlots(id:string,level:number,slots:unknown):slots is SproutSkill[] {
  return id==='03' && Array.isArray(slots) && slots.length<=(level>=sproutForms[1].level?2:1)
    && new Set(slots).size===slots.length
    && Array.from(slots).every(key=>sproutForms.some(s=>s.skill===key && s.level<=level));
}

// Automatic recommendations apply only until the player customizes the loadout.
export function petSlots(level:number,slots?:readonly SproutSkill[]):SproutSkill[] {
  if(slots) return [...slots];
  if(level<1) return [];
  return level<sproutForms[1].level ? ['leaf'] : ['leaf',sproutForm(level).skill];
}
