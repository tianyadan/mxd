// Each ornament is mirrored across the centre of the badge. Broad silhouettes
// keep the tiers distinct even in the 50 px battle labels.
const sapphire = {
  silk: ['#63efff','#1a8bf1','#153990'],
  ornament: `
    <path d="M54 43Q22 31 4 48L14 65L4 88L47 82L63 98Z" fill="url(#silk)" stroke="#153577" stroke-width="4"/>
    <path d="M8 48Q30 38 42 46L39 52L11 54ZM9 84L20 76L40 75Z" fill="#9ffcff"/>
    <path d="M48 52L30 103L56 96L76 111L91 62Z" fill="url(#silk)" stroke="#14377a" stroke-width="4"/>
    <path d="M40 98L56 90L74 103" fill="none" stroke="#b8f7ff" stroke-width="4"/>`,
  centre: `
    <circle cx="100" cy="58" r="47" fill="url(#metal)" stroke="#123763" stroke-width="4"/>
    <circle cx="100" cy="58" r="38" fill="url(#silk)" stroke="#4379b6" stroke-width="3"/>
    <path d="M100 3L109 18L127 22L114 35L117 52H83L86 35L73 22L91 18Z" fill="url(#metal)" stroke="#204484" stroke-width="3"/>
    <use href="#gem" transform="translate(100 25) scale(.64)"/>
    <use href="#spark" x="58" y="32"/>`,
};
const laurel = {
  silk: ['#67ffd4','#10ba90','#055353'],
  ornament: `
    <path d="M74 48L45 3Q44 27 55 45Q35 24 16 21L39 62L3 53Q5 80 39 91L21 94Q41 115 82 98Z"
      fill="url(#metal)" stroke="#813712" stroke-width="4"/>
    <path d="M50 16L68 44L51 33ZM24 28L51 47L35 46ZM9 60L33 76L16 76ZM31 97L67 97L48 102Z" fill="#fffbb3"/>
    <path d="M60 44L69 12L90 43ZM29 95L58 83L75 96L47 108Z" fill="url(#silk)" stroke="#763815" stroke-width="3"/>
    <path d="M71 19L70 33L81 36ZM40 97L58 95L48 102Z" fill="#93fff1"/>`,
  centre: `
    <path d="M100 4L133 27L152 43L142 92L100 117L58 92L48 43L67 27Z" fill="url(#metal)" stroke="#713210" stroke-width="4"/>
    <path d="M100 11L130 36L100 60L70 36Z" fill="#763d1b"/>
    <use href="#gem" transform="translate(100 28) scale(1.45 1.14)"/>
    <use href="#gem" transform="translate(100 103) scale(.6)"/>
    <use href="#spark" transform="translate(87 20) scale(.88)"/>`,
};
const wings = {
  silk: ['#ffaeff','#a048f4','#4d177f'],
  ornament: `
    <path d="M78 44L41 107L30 93L8 96L41 47Z" fill="url(#silk)" stroke="#65245d" stroke-width="4"/>
    <path d="M88 46C55 15 33 44 3 5Q3 30 18 46L4 39Q6 57 24 66L9 62Q13 82 43 84L84 67Z"
      fill="url(#pearl)" stroke="#613574" stroke-width="4"/>
    <path d="M8 20Q28 41 59 39L53 46L29 40ZM12 49L39 57L24 58ZM18 69L37 70L27 75Z" fill="white"/>
    <path d="M12 34Q25 46 44 48L23 45ZM12 54L32 64L18 62Z" fill="#bb7ceb"/>
    <path d="M70 49L57 14L86 31L96 50Z" fill="url(#metal)" stroke="#713054" stroke-width="4"/>
    <path d="M64 22L81 32L71 33Z" fill="#fff3c2"/>`,
  centre: `
    <path d="M100 3L113 18L131 11L123 35L144 50L117 106L100 117L83 106L56 50L77 35L69 11L87 18Z"
      fill="url(#metal)" stroke="#6d2863" stroke-width="4"/>
    <use href="#gem" transform="translate(100 26) scale(1.22)"/>
    <use href="#gem" transform="translate(100 102) scale(.75)"/>
    <use href="#spark" x="33" y="35"/>
    <use href="#spark" transform="translate(111 17) scale(.77)"/>`,
};
const crown = {
  silk: ['#ff8960','#ed1f44','#930f37'],
  ornament: `
    <path d="M53 45Q24 43 3 20L15 55L3 48Q7 74 27 81L7 96L26 98L33 111L71 87Z"
      fill="url(#metal)" stroke="#752032" stroke-width="4"/>
    <path d="M42 50Q32 48 13 35L23 54L13 57L30 72L19 91L30 93L34 103L55 84Z" fill="url(#silk)"/>
    <path d="M15 31L39 45L27 44ZM13 60L25 64L19 66ZM19 95L41 86L31 94Z" fill="#fffbbd"/>
    <path d="M62 51L66 7L94 37L75 61Z" fill="url(#metal)" stroke="#83251d" stroke-width="4"/>
    <path d="M70 20L79 32L69 34Z" fill="#ffea8b"/>
    <use href="#tip" x="66" y="9"/>`,
  centre: `
    <path d="M42 15Q75 50 100 4Q125 50 158 15L147 51H53ZM50 84L77 106H88L100 117L112 106H123L150 84Z"
      fill="url(#metal)" stroke="#762719" stroke-width="4"/>
    <path fill="#fffacc" d="M49 24Q79 46 100 9Q121 46 151 24L145 34Q117 43 100 16Q83 43 55 34Z"/>
    <path fill="#da6703" d="M60 41L54 31Q70 41 87 31L76 41ZM140 41L146 31Q130 41 113 31L124 41Z"/>
    <use href="#tip" x="42" y="16"/><use href="#tip" x="158" y="16"/>
    <use href="#gem" transform="translate(100 104) scale(.56)"/>
    <use href="#gem" transform="translate(100 25) scale(1.14)"/>
    <use href="#spark" x="51" y="26"/><use href="#spark" transform="translate(111 16) scale(.65)"/>`,
};

export function vipDesign(level:number) {
  if(!level || level>=13) return crown;
  if(level>=9) return wings;
  return level>=5 ? laurel : sapphire;
}

function lettering(rank:number, compact:boolean) {
  const [left,scale]=compact ? rank>=10 ? [36,1.34] : [45,1.55] : rank>=10 ? [38,.81] : rank ? [40,.96] : [43,1.22];
  const [x,width]=compact ? rank>=10 ? [130,63] : [136,37] : rank>=10 ? [141,44] : [149,25];
  const v='M1 0H16L15 4L22 25L29 4L28 0H40L39 4L26 36H15L4 4H1Z';
  const ip='M43 0H61V4H57V32H61V36H43V32H47V4H43Z M64 0H84C105 0 102 25 84 25H78V32H82V36H64V32H68V4H64Z M78 7V18H82C90 18 91 7 83 7Z';
  return `<path transform="translate(${left} ${compact?45:50}) scale(${scale} ${compact?1.2:1}) skewX(-6)"
    stroke="#521233" stroke-width="5" paint-order="stroke fill" fill="url(#letters)" fill-rule="evenodd" d="${v}${compact?'':ip}"/>
    ${rank?`<text x="${x}" y="${compact?89:86}" text-anchor="middle" font-family="Arial,sans-serif"
      font-weight="900" font-size="${compact?61:50}" textLength="${width}" lengthAdjust="spacingAndGlyphs"
      stroke="#521233" stroke-width="5" fill="#fffdeb" paint-order="stroke fill">${rank}</text>`:''}`;
}

// SVG images keep the material IDs local, including when several tiers share a page.
function emblem(rank:number, compact:boolean) {
  const {silk:[light,ink,shade],ornament,centre}=vipDesign(rank);
  const metal=rank>=1 && rank<=4 ? ['#ffffff','#caefff','#7ca7ec','#eefeff','#5187bc']
    : ['#fffbd5','#ffdf42','#ffab0d','#fff279','#e3740b'];
  const art=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120" width="200" height="120" stroke-linejoin="round">
  <defs>
    <linearGradient id="metal" x2=".18" y2="1">
      <stop stop-color="${metal[0]}"/><stop offset=".23" stop-color="${metal[1]}"/>
      <stop offset=".49" stop-color="${metal[2]}"/><stop offset=".66" stop-color="${metal[3]}"/>
      <stop offset="1" stop-color="${metal[4]}"/>
    </linearGradient>
    <linearGradient id="silk" x2="0" y2="1">
      <stop stop-color="${light}"/><stop offset=".22" stop-color="${ink}"/>
      <stop offset=".49" stop-color="${ink}"/><stop offset=".51" stop-color="${shade}"/>
      <stop offset=".82" stop-color="${shade}"/><stop offset="1" stop-color="${ink}"/>
    </linearGradient>
    <linearGradient id="pearl" x2=".32" y2="1">
      <stop stop-color="white"/><stop offset=".45" stop-color="#fff7ff"/>
      <stop offset=".7" stop-color="#dccaff"/><stop offset="1" stop-color="#976dfa"/>
    </linearGradient>
    <linearGradient id="letters" x2="0" y2="1">
      <stop stop-color="#fff"/><stop offset=".48" stop-color="#fff9b4"/>
      <stop offset=".51" stop-color="#ffce24"/><stop offset="1" stop-color="#fff58d"/>
    </linearGradient>
    <g id="gem">
      <path d="M0 -16L13 0L0 16L-13 0Z" fill="${ink}" stroke="#682547" stroke-width="3"/>
      <path d="M0 -15L0 0L-12 0Z" fill="white"/>
      <path d="M0 -15L12 0H0Z" fill="${light}"/>
      <path d="M0 15L12 0H0Z" fill="${shade}"/>
      <path d="M0 -9L7 0L0 9L-7 0Z" fill="${ink}"/>
      <path d="M-7 0H7L0 9Z" fill="${shade}"/>
      <path d="M-9 -2L-2 -11L-4 -5Z" fill="white"/>
    </g>
    <g id="tip">
      <circle r="6.5" fill="url(#metal)" stroke="#85371a" stroke-width="3"/>
      <circle r="2.6" cx="-1.7" cy="-2.2" fill="#fff"/>
    </g>
    <path id="spark" fill="white" d="M0 -14L3 -3L12 0L3 3L0 14L-3 3L-12 0L-3 -3Z"/>
    <g id="side">${ornament}</g>
  </defs>
  <use href="#side"/><use href="#side" transform="translate(200 0) scale(-1 1)"/>
  ${centre}
  <path d="M24 49Q22 44 30 43Q100 30 170 43Q178 44 176 49L172 91Q172 97 164 97Q100 91 36 97Q28 97 28 91Z"
    fill="url(#metal)" stroke="${rank && rank<=4?'#10336c':'#6b2015'}" stroke-width="4"/>
  <path d="M30 49Q100 36 170 49L166 91Q100 85 34 91Z" fill="url(#silk)" stroke="${shade}" stroke-width="2.5"/>
  <path d="M29 46Q100 32 171 46" fill="none" stroke="#ffffd3" stroke-width="2"/>
  <path d="M33 94L76 91M167 94L124 91" stroke="#fff9cb" stroke-width="2"/>
  <use href="#gem" transform="translate(27 68) scale(.57 .81)"/>
  <use href="#gem" transform="translate(173 68) scale(.57 .81)"/>
  <use href="#spark" transform="translate(151 95) scale(.65)"/>
  ${lettering(rank,compact)}
</svg>`;
  return 'data:image/svg+xml,'+encodeURIComponent(art);
}

const crests=new Map<number,string>();
const validRank=(level:number)=>Number.isInteger(level) && level>0 && level<=14 ? level : 0;
export function vipCrestUrl(level:number,compact=false) {
  const rank=validRank(level);
  const key=compact ? -rank : rank;
  if(!crests.has(key)) crests.set(key,emblem(rank,compact));
  return crests.get(key)!;
}

export function vipCrest(level:number,compact=false) {
  const rank=validRank(level);
  if(compact && !rank) return '';
  const label=rank ? 'VIP '+rank : 'VIP';
  return `<svg class="vip-crest${compact?' vip-mark':''}" role="img" aria-label="${label}" viewBox="0 0 200 120" width="90" height="54">
    <image href="${vipCrestUrl(rank,compact)}" width="200" height="120"/>
  </svg>`;
}
