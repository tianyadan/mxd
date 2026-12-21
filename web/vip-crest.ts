import { vipColors } from './vip-effects';
// Separate SVG images keep the gold, silk and jewel fills local to each crest.
const crestArt = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120" stroke-linejoin="round">
  <defs>
    <linearGradient id="gold" x2=".18" y2="1">
      <stop stop-color="#fffbd5"/><stop offset=".23" stop-color="#ffdf42"/>
      <stop offset=".49" stop-color="#ffab0d"/><stop offset=".66" stop-color="#fff279"/>
      <stop offset="1" stop-color="#e3740b"/>
    </linearGradient>
    <linearGradient id="silk" x2="0" y2="1">
      <stop stop-color="RIM"/><stop offset=".22" stop-color="SILK"/>
      <stop offset=".51" stop-color="SILK"/><stop offset=".54" stop-color="VELVET"/>
      <stop offset=".82" stop-color="VELVET"/><stop offset="1" stop-color="SILK"/>
    </linearGradient>
    <linearGradient id="feather" x2=".32" y2="1">
      <stop stop-color="white"/><stop offset=".38" stop-color="#fffacc"/>
      <stop offset=".68" stop-color="#ffdb4b"/><stop offset="1" stop-color="#fc8507"/>
    </linearGradient>
    <linearGradient id="letters" x2="0" y2="1">
      <stop stop-color="#fff"/><stop offset=".48" stop-color="#fff9b4"/>
      <stop offset=".51" stop-color="#ffce24"/><stop offset="1" stop-color="#fff58d"/>
    </linearGradient>
    <g id="wing">
      <path d="M50 49C36 46 16 39 3 21Q1 42 15 55L5 51Q7 65 20 72L10 72Q15 86 39 90Z"
        fill="url(#feather)" stroke="#7e321c" stroke-width="4"/>
      <path d="M6 30Q15 44 36 49Q24 51 12 43M10 57L32 66Q19 66 13 62M16 76H29L28 80Z" fill="#fff"/>
      <path d="M12 49L31 58L19 57M12 65L28 69L23 73" fill="#d9751f"/>
      <path d="M52 96L17 104L19 91L9 80L36 83Z" fill="url(#silk)" stroke="#752032" stroke-width="3"/>
      <path d="M49 91L20 102L33 95Z" fill="#570f28"/>
      <path d="M84 36L70 11L66 37Z" fill="#f99816" stroke="#8d390e" stroke-width="3"/>
      <path d="M72 17L72 28L79 32Z" fill="#ffe970"/>
    </g>
    <g id="gem">
      <path d="M0 -16L13 0L0 16L-13 0Z" fill="#2582ed" stroke="#893211" stroke-width="3.5"/>
      <path d="M0 -15L0 0L-12 0Z" fill="#b8fff9"/>
      <path d="M0 -15L12 0H0Z" fill="#31e5ff"/>
      <path d="M0 15L12 0H0Z" fill="#4735d6"/>
      <path d="M0 -9L7 0L0 9L-7 0Z" fill="#238df4"/>
      <path d="M-7 0H7L0 9Z" fill="#0b4ccc"/>
      <path d="M-9 -2L-2 -11L-4 -5Z" fill="white"/>
    </g>
    <g id="tip">
      <circle r="6.5" fill="url(#gold)" stroke="#85371a" stroke-width="3"/>
      <circle r="2.6" cx="-1.7" cy="-2.2" fill="#fff"/>
    </g>
    <path id="spark" fill="white" d="M0 -14L3 -3L12 0L3 3L0 14L-3 3L-12 0L-3 -3Z"/>
  </defs>
  <use href="#wing"/><use href="#wing" transform="translate(200 0) scale(-1 1)"/>
  <g fill="url(#gold)" stroke="#762719" stroke-width="4">
    <path d="M52 50L44 15Q79 43 100 4Q121 43 156 15L148 50Z"/>
    <path d="M51 85L78 105L87 105L100 118L113 105L122 105L149 85Z"/>
  </g>
  <path fill="#fffacc" d="M49 22Q79 44 100 9Q121 44 151 22L145 32Q117 41 100 16Q83 41 55 32Z"/>
  <path fill="#da6703" d="M60 40L54 30Q70 40 87 30L76 40ZM140 40L146 30Q130 40 113 30L124 40Z"/>
  <use href="#tip" x="44" y="16"/><use href="#tip" x="156" y="16"/>
  <use href="#gem" transform="translate(100 105) scale(.58)"/>
  <path d="M24 49Q22 44 30 43Q100 30 170 43Q178 44 176 49L172 91Q172 97 164 97Q100 91 36 97Q28 97 28 91Z"
    fill="url(#gold)" stroke="#6b2015" stroke-width="4"/>
  <path d="M30 49Q100 36 170 49L166 91Q100 85 34 91Z" fill="url(#silk)" stroke="#b23411" stroke-width="2.5"/>
  <path d="M29 46Q100 32 171 46" fill="none" stroke="#ffffd3" stroke-width="2"/>
  <path d="M33 94L76 91M167 94L124 91" stroke="#fff59b" stroke-width="2"/>
  <use href="#gem" x="100" y="24"/>
  <use href="#gem" transform="translate(27 68) scale(.57 .81)"/>
  <use href="#gem" transform="translate(173 68) scale(.57 .81)"/>
  <use href="#spark" transform="translate(51 25) scale(.75)"/>
  <use href="#spark" transform="translate(151 95) scale(.65)"/>
  <use href="#spark" transform="translate(108 16) scale(.48)"/>
  LABEL
</svg>`;

function emblem(rank: number): string {
  const [left, scale] = rank >= 10 ? [38, .81] : rank ? [40, .96] : [43, 1.22];
  const lettering = `<g transform="translate(${left} 50) scale(${scale} 1) skewX(-6)" stroke="#761433"
    stroke-width="5" paint-order="stroke fill" fill="url(#letters)">
    <path d="M1 0H16L15 4L22 25L29 4L28 0H40L39 4L26 36H15L4 4H1Z
      M43 0H61V4H57V32H61V36H43V32H47V4H43Z
      M64 0H84C105 0 102 25 84 25H78V32H82V36H64V32H68V4H64Z
      M78 7V18H82C90 18 91 7 83 7Z" fill-rule="evenodd"/>
  </g>`;
  const number = rank ? `<text x="${rank >= 10 ? 141 : 149}" y="86" text-anchor="middle"
    font-family="Arial,sans-serif" font-weight="900" font-size="50" textLength="${rank >= 10 ? 44 : 25}"
    lengthAdjust="spacingAndGlyphs" stroke="#701127" stroke-width="5" fill="#fffdeb"
    paint-order="stroke fill">${rank}</text>` : '';
  const [,rim,base]=vipColors(rank);
  const silk=rank>=13?'#df1450':rank>=10?'#a73ce2':rank>=7?'#e7540b':rank>=4?'#137dc9':'#e02333';
  const art=crestArt.replace('RIM',rank<4?'#ff8835':rim).replace(/SILK/g,silk)
    .replace(/VELVET/g,rank<4?'#980d34':base).replace('LABEL',lettering+number);
  return 'data:image/svg+xml,' + encodeURIComponent(art);
}

const crests = new Map<number, string>();
export function vipCrest(level: number): string {
  const rank = Number.isInteger(level) && level > 0 && level <= 14 ? level : 0;
  if (!crests.has(rank)) crests.set(rank, emblem(rank));
  return `<svg class="vip-crest" role="img" aria-label="VIP${rank || ''}" viewBox="0 0 200 120" width="90" height="54">
    <image href="${crests.get(rank)}" width="200" height="120"/>
  </svg>`;
}
