// Shared vector tiles for the action rail and the queued-shot strip.
type Tile = 'plus1' | 'plus2' | 'fork' | 'boost' | 'fly' | 'hide' | 'ultimate';
const colors = {
  ultimate:['#fffbbb','#ffb509','#e1280a'],
  plus1:['#fff999','#ffbd19','#fc4807'], plus2:['#ffdf65','#ff6026','#d80b2c'],
  fork:['#deffff','#23dfff','#1259fa'], boost:['#fff469','#ff6716','#da0832'],
  fly:['#fff','#85edff','#2089fc'], hide:['#e9fffc','#67fbef','#0a86cf'],
};
const arrow = 'M0 -29L13 -9H5L4 8H-4L-5 -9H-13Z';
const bolt = 'M14 10H57L36 34H48L6 62L20 38H10L28 21Z';
const art = {
  ultimate:`<path d="M32 3C49 12 41 23 50 24L55 14Q75 51 36 63Q-2 57 11 19L19 32C20 16 35 19 32 3Z"/>
    <path fill="#ffe63a" stroke="none" d="M35 20L41 32L55 34L45 43L48 55L35 50L21 56L24 43L14 34L28 32Z"/>
    <path fill="#fffbd2" stroke="none" d="M35 24L38 36L48 38L38 41L35 50L32 41L22 38L32 35Z"/>`,
  plus1:`<path d="${bolt}"/><path fill="#fffaca" stroke="none" d="M20 12H50L24 33L32 20Z"/>`,
  plus2:`<path transform="translate(10 0)" d="${bolt}"/><path d="${bolt}"/><path fill="#fff4a4" stroke="none" d="M20 12H50L24 33L32 20Z"/>`,
  fork:`<g transform="translate(34 43)"><path d="${arrow}" transform="rotate(-48)"/><path d="${arrow}" transform="rotate(48)"/><path d="${arrow}" transform="scale(1 1.27)"/></g><path d="M23 50L35 29L38 49L21 61Z"/>`,
  boost:'<path d="M6 47Q0 33 19 19L17 31Q36 18 31 4Q55 15 48 35L59 24Q68 41 51 55L18 59Z"/><path fill="#fff858" d="M18 49L33 21L50 49L36 43V55H30V43Z"/>',
  fly:'<path d="M5 35L61 8L45 58L32 45L21 55L22 42Z"/><path fill="#d8ffff" d="M22 42L58 11L32 45L21 55Z"/>',
  hide:'<circle cx="34" cy="21" r="11"/><path d="M17 59V44Q17 33 33 33Q50 33 50 44V59Z"/><path fill="none" stroke="#eaffff" d="M9 16H58M6 26H61M10 37H56M6 47H60M11 56H55"/>',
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
