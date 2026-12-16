import { isRecipe, orbRecipes, orbTier, type BaseOrbKind, type OrbKind } from '../assets/scripts/online/orbs';

// Cut seals at 40 × 40. Silhouettes remain legible without the colour or tier label.
const seals:Record<BaseOrbKind,string>={
  attack:'M7 25L26 6 36 4 34 14 15 33 8 27M5 19L21 35M12 28 5 35M25 15 16 24',
  defense:'M20 3Q25 8 35 9V19Q33 30 20 37Q7 30 5 19V9Q13 9 20 3ZM20 11V28M12 18H28',
  agility:'M4 31Q9 7 37 5L31 15 22 17 29 20 23 26 14 27 16 30 4 31ZM4 35L20 19',
  luck:'M18 18C-2 23 0 5 10 10C6 0 23 0 18 18ZM22 18C17 0 34 0 30 10C40 5 42 23 22 18ZM18 22C2 14 0 35 10 30C6 40 24 38 18 22ZM22 22C40 16 40 35 30 30C35 40 16 38 22 22Z',
  hp:'M20 35C-12 15 9-3 20 12C31-3 52 15 20 35ZM8 21H14L18 16 22 26 26 21H32',
  damage:'M23 2 6 23H17L14 38 35 15H23Z',
  armor:'M4 12 12 5 17 11H23L28 5 36 12 30 20 32 33 20 36 8 33 10 20ZM11 18L20 23 29 18M11 25L20 30 29 25',
  shred:'M15 33C9 29 5 21 5 11L15 7M25 6 35 11Q35 26 21 35M22 2 14 18H25L18 30',
  combo:'M2 9 10 20 2 31H12L20 20 12 9ZM19 9 27 20 19 31H28L37 20 28 9Z',
  burst:'M20 2 24 13 35 6 29 18 38 23 26 25 26 37 18 28 7 35 12 24 2 18 13 15 10 4Z',
  wound:'M17 5 4 25 13 18ZM28 4 8 36 20 25ZM36 11 18 37 30 28Z',
  breach:'M6 22A14 14 0 1 0 19 7M6 34 33 6M20 8 35 5 32 20M21 26A7 7 0 1 1 14 17',
  siphon:'M20 3C15 12 6 17 7 24A13 13 0 0 0 33 24C33 16 25 13 20 3ZM15 25H25M20 20V30',
  frost:'M20 3V37M5 12 35 28M5 28 35 12M14 6 20 11 26 6M14 34 20 29 26 34M6 19 12 16 12 9M6 21 12 24 12 31M34 19 28 16 28 9M34 21 28 24 28 31',
  sturdy:'M5 27 12 13 18 20 24 6 36 28 20 35ZM5 27H36',
  fury:'M19 37C7 35 3 25 9 14L13 20Q12 9 23 2Q22 14 29 18L32 13C40 29 27 37 19 37ZM20 21Q8 34 20 36Q32 34 20 21Z',
  evade:'M3 20Q20-2 37 20Q20 42 3 20ZM26 20A6 6 0 1 1 14 20 6 6 0 1 1 26 20M7 34 33 6',
  shell:'M5 33Q-1 7 34 5Q38 36 9 32M4 36 27 13M14 25V15M19 20H26',
  renewal:'M15 5H25V15H35V25H25V35H15V25H5V15H15Z',
  cleanse:'M20 2Q21 19 37 20Q21 21 20 38Q19 21 3 20Q19 19 20 2ZM6 6V14M2 10H10M34 28V36M30 32H38',
};
const shades=[
  ['#104c52','#078467','#27dba3','#d6ff9e'],
  ['#113471','#1d66db','#16ccff','#d7ffff'],
  ['#431579','#7733de','#cb7cff','#fff4ff'],
  ['#7c1254','#cb087e','#ff58bf','#fff4b0'],
  ['#6a191b','#dc3c1e','#ff9a20','#fff5b0'],
  ['#07286e','#0456ae','#2effef','#ffffff'],
  ['#390b66','#7238ce','#ef7cd6','#fffab9'],
] as const;
const uri=(body:string)=>'data:image/svg+xml,'+encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" stroke-linejoin="round" stroke-linecap="round">'+body+'</svg>');
const cache=new Map<string,string>();
function cut(kind:OrbKind,t:number) {
  const [ink,shade,lit,pale]=shades[t]!;
  const main:BaseOrbKind=kind==='superArmor'?'armor':isRecipe(kind)?orbRecipes[kind].first:kind;
  const accent=kind==='superArmor'?'damage':isRecipe(kind)?orbRecipes[kind].second:undefined;
  const metal=t>=3?['#fffdbe','#ffcc31','#b44912','#ffd854','#fffb9d']:['#fff','#e5f9ff','#757693','#b0aacb','#fff'];
  const points=[0,4,6,8,10,8,12][t]!;
  const frame=Array.from({length:points},(_,i)=>{
    const y=t>=3&&i%2===1?6:t===2?3:1;
    return `<g transform="rotate(${360*i/points} 50 50)">
      <path d="M38 16 50 ${y} 62 16 50 27Z" fill="url(#metal)" stroke="${t>=3?'#9f5316':'#4a4569'}" stroke-width="2"/>
      <path d="M44 15 50 ${y+5} 56 15 50 22Z" stroke="white" fill="${shade}"/>
      <path d="M44 15 50 ${y+5} 50 16Z" fill="${pale}"/></g>`;
  }).join('');
  const badge=accent&&kind!=='damageArmor'?`<g transform="translate(71 70) scale(.8)">
    <circle r="20" fill="url(#metal)" stroke="#813518" stroke-width="2.5"/>
    <circle r="16" fill="${accent==='damage'?'#b62d34':'#144eb0'}"/>
    <path d="${seals[accent]}" transform="translate(-14 -14) scale(.7)" stroke="#fffcd3" stroke-width="4" fill="none"/>
    </g>`:'';
  const seal=kind==='damageArmor'?`<g stroke-linejoin="round" stroke="#fff8de" stroke-width="4">
    <path d="M28 28A31 31 0 0 0 72 72Z" fill="#144eb0" fill-opacity=".8" stroke="none"/>
    <path d="M28 28A31 31 0 0 1 72 72Z" fill="#b62d34" fill-opacity=".8" stroke="none"/>
    <path d="M27 27 73 73" stroke-width="2"/>
    <path d="${seals.damage}" transform="translate(48 28) scale(.58)" fill="#ffbf50"/>
    <path d="${seals.armor}" transform="translate(28 48) scale(.58)" fill="#4e9cff"/>
    </g>`:`<g transform="${accent?'translate(25 25) scale(.96)':'translate(29 29) scale(1.05)'}" fill="none">
      <use href="#seal" stroke="${ink}" stroke-width="6"/><use href="#seal" stroke="${pale}" stroke-width="3.3"/>
    </g>`;
  return uri(`<defs>
    <linearGradient id="metal" x2=".25" y2="1">${metal.map((c,i)=>`<stop offset="${i/4}" stop-color="${c}"/>`).join('')}</linearGradient>
    <radialGradient id="marble" cx=".45" cy=".24" r=".8">
    <stop stop-color="${pale}"/><stop offset=".33" stop-color="${lit}"/><stop offset=".72" stop-color="${shade}"/><stop offset=".9" stop-color="${ink}"/><stop offset="1" stop-color="${lit}"/></radialGradient>
    <linearGradient id="shine" x2=".1" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="${pale}" stop-opacity="0"/></linearGradient>
    <path id="seal" d="${seals[main]}"/></defs>
    <circle cx="50" cy="50" r="40" fill="url(#metal)" stroke="${t>=3?'#974413':'#4d435b'}" stroke-width="3"/>
    <circle cx="50" cy="50" r="38" fill="none" stroke="white" stroke-width="2"/>
    ${frame}
    <circle cx="50" cy="50" r="33" fill="url(#marble)" stroke="${ink}" stroke-width="3"/>
    <circle cx="50" cy="50" r="31" fill="none" stroke="${pale}" stroke-width="2"/>
    <path d="M27 47Q35 19 68 28Q44 40 27 47" fill="url(#shine)" opacity=".95"/>
    <path d="M30 65Q50 90 71 59Q49 74 30 65" fill="${lit}" opacity=".89"/>
    ${seal}
    <ellipse cx="33" cy="32" rx="7" ry="4" fill="#fff" opacity=".9" transform="rotate(-31 33 32)"/>
    <path d="M73 46 75 54 82 56 75 58 73 66 71 58 64 56 71 54Z" fill="#fff"/>
    ${t>=5?`<circle cx="50" cy="50" r="38" stroke="${t===6?'#76fffb':'#ffed81'}" stroke-width="4" fill="none" stroke-dasharray="6 9"/>`:''}
    ${badge}`);
}
export function orbIcon(kind:OrbKind,level:number) {
  const tier=orbTier(level), key=kind+tier;
  if(!cache.has(key)) cache.set(key,cut(kind,tier));
  return `<img class="ob-gem" alt="" src="${cache.get(key)}">`;
}
export const drillIcon=`<svg viewBox="0 0 64 64" aria-hidden="true" class="ob-bit">
 <g transform="rotate(40 32 32)" stroke="#53321e" stroke-linejoin="round" stroke-width="2">
 <path fill="#e98c23" d="M24 2h16v17H24z"/><path fill="#ffdb5c" d="M19 12h26v11H19z"/>
 <path fill="#657a99" d="M21 23h22L32 61Z"/><path fill="#c8edff" d="m21 23 19 10-2 7-15-8Zm4 16 12 6-3 7-7-4Z"/>
 <path stroke="white" d="m23 15h17m-14 11 10 5"/>
 </g></svg>`;
export const dustIcon=`<svg viewBox="0 0 48 48" class="ob-dust" aria-hidden="true">
  <path d="m20 5 16 15-15 23L4 22Z" fill="#ad5cff" stroke="#752cae" stroke-width="2"/>
  <path d="m20 5 7 15-6 22-9-20Z" fill="#ff98fb"/><path d="m20 5 6 14-22 3Z" fill="#fff3fb"/>
  <path d="M37 2 40 9 47 12 40 15 37 22 34 15 27 12 34 9ZM37 28l4 6-4 5-4-5Z" fill="#ffffb2" stroke="#ed8f16" stroke-width="1.6"/>
</svg>`;
