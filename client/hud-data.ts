import {dungeonFor,isFinal,type Arena,type Player,type Target} from '../assets/scripts/online/arena';

export function lossConditions(a: Arena) {
  const rules = ['我方全体倒下', '第 '+(a.limit+a.roundOffset)+' 回合结束仍未通关'];
  const rule = dungeonFor(a.dungeonId).rule;
  if(a.stage===1 && dungeonFor(a.dungeonId).route?.trial==='relay') rules.push('星舟耐久归零');
  if (a.stage === 1 && rule === 'sand-workshop') rules.push('积沙达到 4 格');
  if (isFinal(a)) {
    if (rule === 'mushroom-crossing') rules.push('蘑菇车耐久归零');
    if (rule === 'sky-harbor') rules.push('飞船耐久归零');
    if (rule === 'snow-observatory') rules.push('本关第 7 回合结束仍有冰笼未破');
  }
  return rules;
}

export function windLabel(value: number) {
  return { arrow: value > 0 ? '➜' : value < 0 ? '⬅' : '—',
    magnitude: value ? (Math.abs(value)/10).toFixed(1) : '0',
    direction: value > 0 ? '向右' : value < 0 ? '向左' : '无风' };
}

export const hpFraction = (unit: Player|Target) => unit.maxHp > 0 ?
  Math.min(1,Math.max(0,unit.hp/unit.maxHp)) : ('stance' in unit && unit.stance ? 1 : 0);

export const windIcon=`<svg viewBox="0 0 112 76" aria-hidden="true">
      <defs>
        <linearGradient id="mb-cloud" x2="0" y2="1">
          <stop stop-color="white"/><stop offset=".58" stop-color="#e5fffe"/><stop offset="1" stop-color="#79dbff"/>
        </linearGradient>
        <linearGradient id="mb-breeze" x2="0" y2="1">
          <stop stop-color="#ffdd72"/><stop offset=".45" stop-color="#ff862a"/><stop offset="1" stop-color="#ef3616"/>
        </linearGradient>
      </defs>
      <path d="M23 70C0 70-4 42 14 35Q10 15 32 17C40-3 72-3 81 16Q102 13 100 36C119 52 106 70 89 70Z" fill="url(#mb-cloud)" stroke="#439ed1" stroke-width="3"/>
      <path d="M25 66C4 62 10 41 22 42C35 42 30 55 25 50M88 65C108 58 102 39 90 42C80 43 82 55 88 50" fill="none" stroke="#fff" opacity=".76" stroke-width="4" stroke-linecap="round"/>
      <path class="mb-wind-arrow" d="M34 17H59V8L80 24L59 40V31H34Z" fill="url(#mb-breeze)" stroke="#be481b" stroke-width="2" stroke-linejoin="round"/>
    </svg>`;
export const skipIcon=`<svg viewBox="0 0 34 24" aria-hidden="true"><path d="M1 1H11L22 12L11 23H1L12 12ZM15 1H24L34 12L24 23H15L26 12Z" fill="white"/></svg>`;
