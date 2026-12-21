import type { TacticId } from '../assets/scripts/online/tactics';

// Shared vector tiles for the action rail, preflight kit and queued-shot strip.
type Tile = 'guide' | 'nuke' | 'plus1' | 'plus2' | 'fork' | 'boost' | TacticId | 'ultimate';
const colors = {
  nuke:['#fffce2','#ffbb3c','#ff451e'], guide:['#edffff','#85faff','#127bd7'],
  ultimate:['#fffbbb','#ffb509','#e1280a'],
  plus1:['#fff999','#ffbd19','#fc4807'], plus2:['#ffdf65','#ff6026','#d80b2c'],
  fork:['#deffff','#23dfff','#1259fa'], boost:['#fff469','#ff6716','#da0832'],
  fly:['#fff','#85edff','#2089fc'], hide:['#e9fffc','#67fbef','#0a86cf'],
  heal:['#fff4ef','#ff8198','#dc1042'], teamHeal:['#ecffed','#70ffbb','#12a982'],
  teamHide:['#fff2ff','#e5a1ff','#8651d9'], noPit:['#fcffce','#c1f868','#50a32b'],
  weaken:['#fff1ff','#dd8aff','#7828b9'], enrage:['#fff9a5','#ffb724','#e82b0b'],
  cleanse:['#f7ffff','#88f3ff','#169fde'],
};
const arrow = 'M0 -29L13 -9H5L4 8H-4L-5 -9H-13Z';
const bolt = 'M14 10H57L36 34H48L6 62L20 38H10L28 21Z';
const heart = 'M34 60Q6 42 6 24C6 8 25 4 34 18C43 4 62 8 62 24Q62 42 34 60Z';
const cross = '<path fill="#fffcf1" stroke="#8c253c" stroke-width="2" d="M29 20H39V29H48V39H39V48H29V39H20V29H29Z"/>';
const shroud = `<path d="M12 51Q18 44 17 26A17 17 0 1 1 51 26Q50 45 57 51L45 48L41 57L32 50L23 57L21 48Z"/>
    <path stroke="none" fill="#24315d" d="M21 22Q34 17 47 22Q51 36 34 36Q17 36 21 22Z"/>
    <path stroke="#fffdd5" stroke-width="4.5" stroke-linecap="round" d="M28 25V29M40 25V29"/>`;
const shimmer = '<path fill="none" stroke="#eaffff" stroke-linecap="round" d="M9 39H29M38 39H56M12 47H39M49 47H61M5 55H23"/>';
const art = {
  nuke:'<circle cx="34" cy="34" r="27"/><path stroke="none" fill="#43263a" d="M26 33L11 33A23 23 0 0 1 22 14L30 27ZM38 27L46 14A23 23 0 0 1 57 33L42 33ZM30 41L22 54A23 23 0 0 0 46 54L38 41Z"/><circle cx="34" cy="34" r="5" fill="#43263a"/>',
  guide:'<circle cx="34" cy="34" r="22" fill="none" stroke-width="6"/><path d="M31 4H37V23H31ZM31 45H37V64H31ZM4 31H23V37H4ZM45 31H64V37H45Z"/><circle cx="34" cy="34" r="6" fill="#ff4939"/>',
  ultimate:`<path d="M32 3C49 12 41 23 50 24L55 14Q75 51 36 63Q-2 57 11 19L19 32C20 16 35 19 32 3Z"/>
    <path fill="#ffe63a" stroke="none" d="M35 20L41 32L55 34L45 43L48 55L35 50L21 56L24 43L14 34L28 32Z"/>
    <path fill="#fffbd2" stroke="none" d="M35 24L38 36L48 38L38 41L35 50L32 41L22 38L32 35Z"/>`,
  plus1:`<path d="${bolt}"/><path fill="#fffaca" stroke="none" d="M20 12H50L24 33L32 20Z"/>`,
  plus2:`<path transform="translate(10 0)" d="${bolt}"/><path d="${bolt}"/><path fill="#fff4a4" stroke="none" d="M20 12H50L24 33L32 20Z"/>`,
  fork:`<g transform="translate(34 43)"><path d="${arrow}" transform="rotate(-48)"/><path d="${arrow}" transform="rotate(48)"/><path d="${arrow}" transform="scale(1 1.27)"/></g><path d="M23 50L35 29L38 49L21 61Z"/>`,
  boost:'<path d="M6 47Q0 33 19 19L17 31Q36 18 31 4Q55 15 48 35L59 24Q68 41 51 55L18 59Z"/><path fill="#fff858" d="M18 49L33 21L50 49L36 43V55H30V43Z"/>',
  fly:'<path d="M5 35L61 8L45 58L32 45L21 55L22 42Z"/><path fill="#d8ffff" d="M22 42L58 11L32 45L21 55Z"/>',
  hide:shroud+shimmer,
  teamHide:`<g transform="translate(-7 3) scale(.67)">${shroud}</g><g transform="translate(29 3) scale(.67)">${shroud}</g>
    <g stroke="#693282" stroke-width="2" transform="translate(6 14) scale(.83)">${shroud}</g><g transform="translate(0 6)">${shimmer}</g>`,
  heal:`<path d="${heart}"/>${cross}<path stroke="white" fill="none" stroke-linecap="round" d="M12 24Q13 16 21 16"/>`,
  teamHeal:`<path d="${heart}" transform="translate(0 2) scale(.61)"/><path d="${heart}" transform="translate(26 2) scale(.61)"/>
    <g transform="translate(7 15) scale(.8)"><path d="${heart}" stroke="#086454" stroke-width="4"/>${cross}</g>`,
  noPit:`<path fill="#cb733d" stroke="#ffde83" d="M5 46H63L56 60H12Z"/>
    <path d="M34 4L57 13Q59 39 34 54Q9 39 11 13Z"/>
    <path fill="#fffdb9" stroke="#467529" stroke-width="2" d="M33 13L49 29H40V39H28V29H18Z"/>`,
  weaken:`<path d="M16 43Q3 40 6 23C10-2 48-2 52 23Q55 40 41 43V51H16Z"/>
    <path fill="#502064" stroke="none" d="M13 22L26 28Q13 42 13 22M45 22L32 28Q45 42 45 22M29 33L33 40H25Z"/>
    <path fill="#f977bb" stroke="#fff2db" stroke-width="2" d="M41 32H55V45H64L48 63L31 45H41Z"/>`,
  enrage:`<path d="M18 43L8 50L4 40L13 38L5 24L18 27L22 12L34 24L45 4L51 21L62 17L58 38L64 43L53 52L40 46L26 61Z"/>
    <path fill="#fffdba" stroke="#992b0e" stroke-width="2" d="M30 18L18 39H30L24 55L50 29H38L46 18Z"/>`,
  cleanse:`<path d="M34 5C29 18 12 27 12 42A22 20 0 0 0 56 42C56 29 39 19 34 5Z"/>
    <path fill="none" stroke="white" stroke-width="5" stroke-linecap="round" d="M20 40Q19 50 30 54"/>
    <path fill="#fff8a5" d="M48 7L52 19L64 23L52 27L48 39L44 27L32 23L44 19Z"/> `,
};
export function tile(key:Tile, power=0) {
  const [a,b,c]=colors[key];
  const label=key==='fork'?'×3':key==='plus1'?'+1':key==='plus2'?'+2':key==='boost'?(power?power+'%':'↑'):'';
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 68 68">
    <defs><linearGradient id="shine" x2=".3" y2=".9"><stop stop-color="${a}"/><stop offset=".48" stop-color="${b}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${b}"/></linearGradient>
    <radialGradient id="aura"><stop stop-color="${b}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs>
    <circle cx="34" cy="34" r="34" fill="url(#aura)"/>
    <path fill="${a}" opacity=".65" d="M3 27L24 33L4 12L28 28L12 3L34 26L57 3L46 28L66 17L51 35L66 41L46 43L21 62L20 44Z"/>
    <g fill="url(#shine)" stroke="#492632" stroke-linejoin="round" stroke-width="4" id="art">${art[key]}</g>
    <use href="#art" style="stroke:white" transform="translate(0 -1.5)" />
    <g fill="url(#shine)" stroke="${a}" stroke-linejoin="round" stroke-width="1.6">${art[key]}</g>
    <path fill="white" d="M12 15L14 21L20 23L14 25L12 31L10 25L4 23L10 21Z"/>
    <text x="63" y="59" font-family="Arial,sans-serif" font-style="italic" font-size="${label.length>2?22:29}" font-weight="1000" text-anchor="end" stroke="#241430" stroke-width="5" paint-order="stroke" fill="#fff">${label}</text></svg>`;
  return `<img class="cast-icon" alt="" draggable="false" src="data:image/svg+xml,${encodeURIComponent(svg)}">`;
}
