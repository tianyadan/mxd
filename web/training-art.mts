// SVG paint servers are document-scoped, including in a second copy of the
// same item in the details panel or the purchase prompt.
let sequence = 0;
function svg(name: string, body: string, size = 120) {
  const prefix = 'tr-' + ++sequence + '-';
  const dimensions = name === 'potion' ? ' width="192" height="192"' : '';
  return `<svg class="tr-${name}"${dimensions} aria-hidden="true" viewBox="0 0 ${size} ${size}"
    xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" stroke-linecap="round">
    ${body.replace(/~/g, prefix)}</svg>`;
}

const gleam = 'M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12Z';
const glint = (x: number, y: number, scale = 1) =>
  `<path fill="#fff" d="${gleam}" transform="translate(${x} ${y}) scale(${scale})"/>`;

// The bright silhouettes have a separate shaded relief cut and a pale edge.
// All five signs share the same optical size at inventory scale.
const signs = {
  attack: {
    colors: ['#8b1230', '#da190e', '#ff5120', '#ffb032', '#ffefd1'],
    face: 'M39 68 62 34 84 29 81 51 50 79Z M25 68Q35 65 39 60L58 79Q52 81 51 92L45 84 37 91 28 82 35 74Z',
    cut: 'M43 65 65 39 78 34 48 70Z M48 70 78 34 76 48 51 73Z M32 81 38 76 43 81 37 86Z',
    light: 'M46 71 78 35M30 68Q38 68 39 65L54 80',
    glimmer: glint(80, 73, .83) + glint(42, 42, .45),
  },
  defense: {
    colors: ['#142484', '#1044cc', '#1683ff', '#2cefff', '#c6faff'],
    face: 'M60 26Q72 35 89 36C89 58 81 80 60 94 39 80 31 58 31 36Q48 35 60 26Z',
    cut: 'M60 33Q70 40 82 41Q79 72 60 86 41 72 38 41Q50 40 60 33Z',
    light: 'M60 41Q61 55 74 57Q62 59 60 75Q58 59 46 57Q59 55 60 41Z',
    glimmer: glint(34, 40, .66),
  },
  agility: {
    colors: ['#155127', '#128313', '#29b628', '#b3ff37', '#f6ffd4'],
    face: 'M28 84Q25 72 44 68L50 56Q47 41 67 29L68 46Q77 38 92 34Q90 46 77 54L90 53Q86 64 70 66L79 70Q75 78 63 78L63 85H31Z',
    cut: 'M55 57Q52 46 63 38L62 51Z M47 69 56 59 61 67 56 72Q44 70 37 77Q39 72 47 69Z M60 59Q73 45 85 41Q74 53 60 59 M64 63 81 57Q75 64 64 63 M64 70 72 72 64 74Z',
    light: 'M34 81H59 M57 61Q71 48 84 42',
    glimmer: glint(34, 49, .78),
  },
  luck: {
    colors: ['#864012', '#b05c08', '#e3920a', '#ffdd37', '#ffffce'],
    face: 'M60 25 71 45 94 50 78 67 81 90 60 80 39 90 42 67 26 50 49 45Z',
    cut: 'M60 35 68 50 84 53 72 65 74 81 60 74 46 81 48 65 36 53 52 50Z',
    light: 'M60 46Q61 58 72 60Q62 62 60 73Q58 62 48 60Q59 58 60 46Z',
    glimmer: glint(34, 36, .68) + glint(88, 77, .47),
  },
  hp: {
    colors: ['#054962', '#00776e', '#00b8a0', '#4afade', '#d7fff6'],
    face: 'M60 25C54 40 39 48 39 61Q39 79 60 84 81 79 81 61C81 48 66 40 60 25Z M27 65Q45 70 54 89Q33 89 27 65Z M93 65Q75 70 66 89Q87 89 93 65Z',
    cut: 'M60 37C56 44 44 54 44 62Q44 74 60 78 76 74 76 62C76 54 64 44 60 37Z',
    light: 'M60 56C53 46 41 59 60 70C79 59 67 46 60 56Z',
    glimmer: glint(81, 44, .76),
  },
};

export function trainingIcon(stat: keyof typeof signs) {
  const { colors, face, cut, light, glimmer } = signs[stat];
  const [ink, dark, mid, bright, pale] = colors;
  const frame = 'M5 60 32.5 12H87.5L115 60 87.5 108H32.5Z';
  const stone = 'M11 60 35.5 17H84.5L109 60 84.5 103H35.5Z';
  return svg('gem', `<defs>
    <linearGradient id="~rim" x2=".17" y2="1">
      <stop stop-color="#fffad2"/><stop offset=".24" stop-color="#ffc42d"/>
      <stop offset=".46" stop-color="#c56810"/><stop offset=".6" stop-color="#ffe775"/>
      <stop offset=".87" stop-color="#e5880c"/><stop offset="1" stop-color="#ffda56"/>
    </linearGradient>
    <radialGradient id="~gem" cy=".58" r=".55">
      <stop stop-color="${bright}"/><stop offset=".52" stop-color="${mid}"/>
      <stop offset=".9" stop-color="${dark}"/><stop offset="1" stop-color="${ink}"/>
    </radialGradient>
    <linearGradient id="~edge" x2=".3" y2="1">
      <stop stop-color="#fff"/><stop offset=".54" stop-color="#fff"/><stop offset="1" stop-color="${pale}"/>
    </linearGradient>
  </defs>
  <path d="${frame}" fill="#873919" stroke="#6e310e" stroke-width="5" opacity=".3" transform="translate(0 4)"/>
  <path d="${frame}" fill="url(#~rim)" stroke="#af6516" stroke-width="3.5"/>
  <path d="${frame}" fill="none" stroke="#fff4bc" stroke-width="2"/>
  <path d="${stone}" fill="url(#~gem)" stroke="${ink}" stroke-width="2"/>
  <path d="M11 60 35.5 17 41 26 22 60Z M84.5 103H35.5L41 93H79Z" fill="${bright}"/>
  <path d="M35.5 17H84.5L79 26H41Z M98 60H109L84.5 103 79 93Z" fill="${mid}"/>
  <path d="M11 60H22L41 93 35.5 103Z M84.5 17 109 60H98L79 26Z" fill="${dark}"/>
  <path d="M11 60 35.5 17H67L41 26Z M35.5 103 59 94 84.5 103Z M79 26 84.5 17 98 42Z" fill="${pale}" opacity=".59"/>
  <path d="M22 60 41 26H79L98 60 79 94H41Z" fill="none" stroke="${bright}" stroke-width="2" opacity=".55"/>
  <path d="M23 58 42 27H77Q50 49 23 58Z" fill="#fff" opacity=".18"/>
  <path d="${face}" fill="${dark}" stroke="${ink}" stroke-width="4.5" transform="translate(0 2)" opacity=".55"/>
  <path d="${face}" fill="url(#~edge)" stroke="white" stroke-width="1.4"/>
  <path d="${cut}" fill="${dark}"/>
  <path d="${light}" fill="${stat==='agility'||stat==='attack'?'none':'white'}" stroke="white" stroke-width="2.3"/>
  ${glimmer}${glint(36, 20, .96)}${glint(85, 100, .6)}
  <path d="M24 27 32 14 66 14" fill="none" stroke="white" stroke-width="2.5"/>
  <path d="M88 106 100 85" fill="none" stroke="#fff5a0" stroke-width="2.2"/>`);
}

export function potionIcon() {
  return svg('potion', `<defs>
    <linearGradient id="~gold">
      <stop stop-color="#944109"/><stop offset=".15" stop-color="#ffd034"/>
      <stop offset=".3" stop-color="#ffffa1"/><stop offset=".45" stop-color="#ffc630"/>
      <stop offset=".72" stop-color="#ce6700"/><stop offset=".9" stop-color="#ffb113"/>
      <stop offset="1" stop-color="#783310"/>
    </linearGradient>
    <linearGradient id="~glass" x2="1" y2=".4">
      <stop stop-color="#6166ce"/><stop offset=".16" stop-color="#87e8ff"/><stop offset=".3" stop-color="#fff"/>
      <stop offset=".63" stop-color="#fbd4ff"/><stop offset=".9" stop-color="#a36bcb"/><stop offset="1" stop-color="#5967b1"/>
    </linearGradient>
    <linearGradient id="~elixir" x2=".24" y2="1">
      <stop stop-color="#ffef97"/><stop offset=".27" stop-color="#ff7389"/><stop offset=".54" stop-color="#ff339e"/>
      <stop offset=".77" stop-color="#c329eb"/><stop offset="1" stop-color="#7225bc"/>
    </linearGradient>
  </defs>
  <g transform="rotate(26 60 60)">
    <path d="M43 28H77V38L90 49V95L74 112H46L30 95V49L43 38Z"
      fill="url(#~glass)" stroke="#58335e" stroke-width="4"/>
    <path d="M34 51 49 38H71L86 51V92L71 107H49L34 92Z"
      fill="#fff1ff" stroke="white" stroke-width="3"/>
    <path d="M35 63Q42 66 55 56T83 49L85 53V91L71 106H49L35 92Z"
      fill="url(#~elixir)" stroke="#a22699" stroke-width="1.9"/>
    <path d="M35 64Q42 66 55 56T83 49Q74 54 62 61T35 64Z" fill="#fff2a6"/>
    <path d="M35 86Q60 96 85 62Q76 100 41 97Z" fill="#ffb3f2" opacity=".72"/>
    <path d="M40 96Q58 99 78 85Q60 103 44 100Z" fill="white" opacity=".88"/>
    <path d="M31 50 43 55 49 108 31 95Z" fill="#addfff" opacity=".45"/>
    <path d="M89 50 77 55 70 108 89 95Z" fill="#8b36cc" opacity=".46"/>
    <path d="M31 93 43 90 55 111 M89 93 76 90 65 111" fill="none" stroke="#ffe6ff" stroke-width="2.3"/>
    <path d="M39 83V53L49 44" fill="none" stroke="white" stroke-width="5"/>
    <path d="M81 78V54L75 48" fill="none" stroke="#fff6fc" stroke-width="2.8"/>
    <path d="M43 89 49 98M70 100 82 87" stroke="white" stroke-width="2"/>
    <g fill="white" opacity=".85">
      <circle cx="72" cy="64" r="3.6"/><circle cx="69" cy="72" r="1.6"/>
      <circle cx="52" cy="89" r="2.6"/><circle cx="59" cy="61" r="1.6"/>
    </g>
    <g stroke="#703507" stroke-width="3" fill="url(#~gold)">
      <path d="M46 29 42 12Q43 4 60 4T78 12L74 29Z"/>
      <path d="M39 21 45 17 74 17 81 21V29L74 34H46L39 29Z"/>
      <path d="M38 34Q59 30 82 34V42Q56 40 38 42Z"/>
    </g>
    <path fill="#ffec66" d="M44 11Q54 1 75 9Q70 14 44 11Z"/>
    <path fill="none" stroke="#fffac2" stroke-width="2.8" d="M41 22H69M41 35H62M46 11Q51 6 58 7"/>
    <path d="M41 27H79" stroke="#a65409" stroke-width="2.8"/>
    <path d="M60 26 72 37 60 50 48 37Z" fill="#ffdb34" stroke="#a3540b" stroke-width="2.3"/>
    <path d="M60 30 67 37 60 45 53 37Z" fill="#ec3d7d" stroke="#fff0b7" stroke-width="1.9"/>
    ${glint(58, 35, .45)}${glint(59, 76, 1.16)}
  </g>
  <path d="${gleam}" fill="#ffffac" stroke="#ffb00e" stroke-width="2" transform="translate(23 37) scale(1.09)"/>
  <path d="${gleam}" fill="#ffed88" stroke="#d6780b" stroke-width="2" transform="translate(92 79) scale(.84)"/>
  ${glint(23, 37, .74)}${glint(92, 79, .62)}${glint(70, 12, .82)}${glint(28, 93, .9)}
  `);
}

// Five sockets at r = 160. The central disc stays clear for the selected item.
export function trainingCircle() {
  const petals = Array.from({ length: 5 }, (_, i) => `<g transform="rotate(${i*72})">
    <path d="M0-162Q-8-74-96-29M0-162Q8-74 96-29" stroke-width="1.8"/>
    <path d="M0-141Q-9-105-40-76Q0-67 40-76Q9-105 0-141Z" fill="#fff8cf" fill-opacity=".55"/>
    <path d="M0-122 9-97 0-78-9-97Z" fill="#ffdda6"/>
    <path d="M0-122V-78L-9-97Z" fill="currentColor" stroke="none"/>
    <g transform="rotate(36)">
      <path d="M0-193 9-172 0-146-9-172Z" fill="#ffedba" stroke-width="1.5"/>
      <path d="${gleam}" transform="translate(0 -170) scale(2.05)" fill="#fff7ca"/>
      <path d="M0-141V-123M-15-164 0-138 15-164" stroke-width="2"/>
      <circle cy="-117" r="3" fill="currentColor"/>
    </g>
  </g>`).join('');
  return svg('circle', `<defs>
    <radialGradient id="~sun">
      <stop stop-color="#fffde5"/><stop offset=".52" stop-color="#ffdaa9"/>
      <stop offset=".8" stop-color="#ffd799"/><stop offset="1" stop-color="#ffe5b7" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <g transform="translate(200 200)" fill="none" color="#cb8227" stroke="currentColor">
    <circle r="195" stroke-dasharray="1 6" stroke-width="2" opacity=".4"/>
    <circle r="188" fill="url(#~sun)" opacity=".55"/>
    <circle r="180" stroke-width="7" stroke-dasharray="1 8.42" stroke-linecap="butt" opacity=".32"/>
    <circle r="171" stroke="#fffde5" stroke-width="5" opacity=".8"/>
    <circle r="168" stroke-width="2" opacity=".38"/>
    <circle r="148" stroke-width="2.2" opacity=".28"/>
    <path d="M0-160 94 129-152-49H152L-94 129Z" stroke-width="6" stroke="#fff8d9" opacity=".51"/>
    <path d="M0-160 94 129-152-49H152L-94 129Z" stroke-width="2" opacity=".39"/>
    <circle r="80" fill="#fffbcf" fill-opacity=".76" stroke-width="3" opacity=".46"/>
    <circle r="70" stroke-width="2" stroke-dasharray="1 5.28" opacity=".34"/>
    <g opacity=".53">${petals}</g>
  </g>`, 400);
}
