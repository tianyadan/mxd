import type { Arena } from '../assets/scripts/online/arena';
import { distanceUnit, referencePower, screenWidth } from '../assets/scripts/online/arena-aim';

// 4399's game guides document base angles, not automatic UI cutoffs:
// https://web.4399.com/ddt/yxzl/youxigonglue/a320922.html
const presets = [20,30,50,65] as const;
type ReferenceAngle = typeof presets[number];

export function referenceAngle(angle:number):ReferenceAngle {
  return presets.reduce((best,current)=>Math.abs(angle-current)<Math.abs(angle-best)?current:best);
}

export function referenceRange(a:Arena) {
  return a.duel && a.partySize===8 ? a.width/distanceUnit : 20;
}

export function powerRows(angle:ReferenceAngle,range=20) {
  return Array.from({length:range},(_,i)=>{
    const distance=i+1;
    return {distance,screens:(distance*distanceUnit/screenWidth).toFixed(1),power:referencePower(angle,distance,range>20)};
  });
}

export const powerTableMarkup = `
  <details class="mb-power-table">
    <summary aria-label="力度表" title="力度表">
      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
        <rect x="4" y="4.5" width="16" height="15" rx="2"/>
        <path d="M4 9h16m-16 5h16m-10-5v10.5"/>
      </svg>
    </summary>
    <section class="mb-power-table__panel" aria-label="屏距力度参考">
      <b></b><small>无风、同高度参考 · 1 屏 = 10 距</small>
      <div class="mb-power-table__lists"></div>
      <small>— 为力度 100 仍够不到；实战受风和地形影响。</small>
    </section>
  </details>`;

export function refreshPowerTable(details:HTMLDetailsElement, angle:number, range=20) {
  if(!details.open) return;
  const preset=referenceAngle(angle);
  if(details.dataset.angle===String(preset) && details.dataset.range===String(range)) return;
  details.dataset.range=String(range);
  details.dataset.angle=String(preset);
  details.querySelector('b')!.textContent=preset+'° 打法';
  const rows=powerRows(preset,range), half=Math.ceil(range/2);
  details.querySelector('.mb-power-table__lists')!.innerHTML=[rows.slice(0,half),rows.slice(half)].map(group=>
    '<table aria-label="'+preset+' 度 '+group[0]!.distance+' 至 '+group.at(-1)!.distance+' 距"><thead><tr><th scope="col">屏</th><th scope="col">距</th><th scope="col">力度</th></tr></thead><tbody>'+
    group.map(row=>'<tr><td>'+row.screens+'</td><td>'+row.distance+'</td><td>'+(row.power??'—')+'</td></tr>').join('')+
    '</tbody></table>').join('');
}
