import { xpNeeded } from '../assets/scripts/online/experience';



export function xpBar(level: number, xp: number): string {
  const digits = new Intl.NumberFormat('en-US');
  const need = xpNeeded(level);
  const current = Math.max(0, Math.min(need, xp));
  const fraction = need ? current / need : 1;
  const percent = (need ? Math.floor(current * 1000 / need) / 10 : 100) + '%';
  const count = need ? digits.format(current) + ' / ' + digits.format(need) : 'MAX · 已满级';
  return `<span class="lv-xp" role="progressbar" aria-label="角色经验" aria-valuemin="0"
    aria-valuenow="${need ? current : 100}" aria-valuemax="${need || 100}" aria-valuetext="${count}　${percent}"
    style="--lv-progress:${fraction * 100}%;--lv-chars:${Math.max(18, count.length + percent.length)}">
    <em class="lv-xp-count">${count}</em><em class="lv-xp-percent">${percent}</em>
  </span>`;
}

// 各档分别绘制左翼、翼纹和冠饰，右翼与左翼镜像。
interface Emblem {
  metal: [light: string, middle: string, shadow: string];
  face: [edge: string, center: string, jewel: string];
  wing: string;
  vein: string;
  crown: string;
}

const emblems: Emblem[] = [
  { // 银芽
    metal: ['#fbffff', '#cad8e5', '#68839d'], face: ['#293448', '#6986a8', '#89e4ff'],
    wing: 'M36 34Q15 33 6 23Q6 44 15 51L9 48Q9 67 24 75Z',
    vein: 'M10 33L28 45L16 42ZM12 54L26 61L16 61Z',
    crown: 'M32 15Q45 15 56 10Q67 15 80 15L71 25L56 31L41 25Z',
  },
  { // 青叶
    metal: ['#faffcb', '#bbfb7e', '#46af67'], face: ['#134733', '#2f9e59', '#b2ff4e'],
    wing: 'M34 39Q32 22 6 13Q2 35 16 48L4 42Q3 61 20 67L9 66Q13 81 32 83Z',
    vein: 'M10 20Q23 32 26 46Q15 38 10 20M7 48Q20 56 24 64Q12 60 7 48',
    crown: 'M31 8Q48 8 56 22Q64 8 81 8Q79 25 56 30Q33 25 31 8Z',
  },
  { // 霜羽
    metal: ['#edffff', '#4ee2ff', '#1d7ee9'], face: ['#102c73', '#1764dc', '#69faff'],
    wing: 'M41 28L5 12L9 33L17 42L3 36L9 55L19 60L8 60L18 76L32 79Z',
    vein: 'M9 19L35 34L13 29ZM8 42L30 52L13 50ZM13 64L29 67L20 71Z',
    crown: 'M28 14L46 18L56 3L66 18L84 14L72 26L56 32L40 26Z',
  },
  { // 赤焰
    metal: ['#fff7ad', '#ffb12e', '#ed4314'], face: ['#80161b', '#f64513', '#ffdf3c'],
    wing: 'M37 36Q24 30 28 13L17 24Q11 18 8 7Q-1 30 13 44L3 39Q1 57 16 64L8 65Q15 83 37 84Z',
    vein: 'M10 19Q13 31 29 39Q11 38 10 19M7 45L22 57Q11 55 7 45M14 68L29 72L24 77Z',
    crown: 'M29 13L44 20L42 10L50 14L56 2Q67 12 66 18L82 10Q78 27 56 33Q34 27 29 13Z',
  },
  { // 星银
    metal: ['#fff', '#edffff', '#86afe9'], face: ['#304781', '#879ad0', '#3ff9ff'],
    wing: 'M43 25L25 5L25 23L3 11L9 40L17 46L3 44L8 63L18 68L8 72L35 89Z',
    vein: 'M6 17L28 37L12 33ZM7 48L27 58L12 57ZM14 73L28 76L24 80Z',
    crown: 'M26 11L45 17L56 2L67 17L86 11L73 25L64 25L56 33L48 25L39 25Z',
  },
  { // 金冠
    metal: ['#ffffac', '#ffd634', '#da7300'], face: ['#702308', '#cf6808', '#ff3752'],
    wing: 'M39 28L19 9L20 26Q10 21 6 11Q-1 34 15 44L2 41Q4 60 18 63L7 67Q16 83 33 85L26 95L43 88Z',
    vein: 'M8 22Q15 33 27 35Q15 40 8 22M6 45L24 54Q12 56 6 45M13 68Q24 73 29 81Q18 77 13 68',
    crown: 'M27 10L43 19L42 8L50 14L56 2L62 14L70 8L69 19L85 10L77 28Q56 19 35 28Z',
  },
  { // 紫霄
    metal: ['#fff2fe', '#d577ff', '#7636de'], face: ['#451071', '#9e37f0', '#ffea5b'],
    wing: 'M44 27L26 3L25 21L5 9L8 35L18 43L2 37L6 57L16 64L7 66L15 81L26 84L23 96L43 88Z',
    vein: 'M9 15L34 37L12 31ZM6 43L24 55L10 53ZM11 70L28 73L19 78ZM28 86L39 84L27 91Z',
    crown: 'M27 9L45 17L56 2L67 17L85 9L77 25L65 25L56 34L47 25L35 25Z',
  },
];

function medallion({ metal, face, wing, vein, crown }: Emblem, index: number): string {
  const [light, color, shade] = metal;
  const [ink, core, jewel] = face;
  const trim = index >= 5 ? '#fff28c' : light;
  const star = 'M0 -11L2 -2L10 0L2 2L0 11L-2 2L-10 0L-2 -2Z';
  const royal = index >= 4;
  const art = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 112" stroke-linejoin="round">
    <defs>
      <linearGradient id="metal" x2="0" y2="1">
        <stop stop-color="${light}"/><stop offset=".32" stop-color="${color}"/>
        <stop offset=".54" stop-color="${shade}"/><stop offset=".76" stop-color="${color}"/>
        <stop offset=".92" stop-color="${light}"/><stop offset="1" stop-color="${shade}"/>
      </linearGradient>
      <radialGradient id="gem" cx=".5" cy=".93" r=".86">
        <stop stop-color="${color}"/><stop offset=".4" stop-color="${core}"/>
        <stop offset="1" stop-color="${ink}"/>
      </radialGradient>
      <linearGradient id="glass" x2=".2" y2="1">
        <stop stop-color="white" stop-opacity=".62"/><stop offset="1" stop-color="white" stop-opacity=".05"/>
      </linearGradient>
      <g id="stone">
        <path d="M0 -11L10 0L0 11L-10 0Z" fill="${jewel}" stroke="${ink}" stroke-width="2.5"/>
        <path d="M0 -9L-8 0H0Z" fill="white" opacity=".85"/>
        <path d="M0 9L8 0H0Z" fill="${ink}" opacity=".35"/>
      </g>
    </defs>
    <g fill="url(#metal)" stroke="${ink}" stroke-width="3.2">
      <g id="wing">
        <path d="${wing}"/>
        <path d="${vein}" fill="${trim}" stroke="none"/>
      </g>
      <use href="#wing" transform="translate(112 0) scale(-1 1)"/>
      <path d="M26 77L32 92L45 98L56 109L67 98L80 92L86 77Z"/>
      <circle cx="56" cy="58" r="40"/>
      <circle cx="56" cy="58" r="37" fill="none" stroke="${trim}" stroke-width="2"/>
      <circle cx="56" cy="58" r="32" fill="url(#gem)"/>
    </g>
    <path d="M26 54A31 31 0 0 1 86 54Q56 38 26 54" fill="url(#glass)"/>
    <path d="M34 77Q56 91 78 77Q56 98 34 77" fill="${light}" opacity=".47"/>
    <path d="${crown}" fill="url(#metal)" stroke="${ink}" stroke-width="3"/>
    ${royal ? `<path d="M56 3L62 14L75 20L62 26L56 36L50 26L37 20L50 14Z" stroke="${shade}" stroke-width="2" fill="${trim}"/>
      <g id="clasp">
        <path d="M19 41L27 58L19 74L7 58Z" stroke="${ink}" stroke-width="2" fill="${trim}"/>
        <use href="#stone" transform="translate(18 58) scale(.63 .85)"/>
      </g>
      <use href="#clasp" transform="translate(112 0) scale(-1 1)"/>` : ''}
    <use href="#stone" x="56" y="20"/>
    <path d="M47 94L56 89L65 94L56 103Z" fill="${jewel}" stroke="${ink}" stroke-width="2"/>
    <path d="M50 94L56 91L61 94Z" fill="white"/>
    <path transform="translate(26 31)" fill="white" d="${star}"/>
    ${royal ? `<path transform="translate(88 78)" fill="white" d="${star}"/>
      <path transform="translate(78 19) scale(.68)" fill="white" d="${star}"/>` : ''}
  </svg>`;
  // 每档共用一个独立的 SVG 图像，避免同屏多个徽章的渐变 ID 相互覆盖。
  return 'data:image/svg+xml,' + encodeURIComponent(art);
}

const badges = emblems.map(medallion);

export function levelBadge(level: number): string {
  const rank = Math.floor((level - 1) / 10);
  const emblem = emblems[rank];
  if (!Number.isInteger(level) || !emblem) throw new RangeError('角色等级无效');
  return `<svg class="lv-badge" viewBox="0 0 112 112" role="img" aria-label="等级 ${level}">
    <image width="112" height="112" href="${badges[rank]}"/>
    <text x="56" y="75" text-anchor="middle" font-size="48" font-family="Arial,sans-serif"
      font-weight="900" fill="#fffefa" stroke="${emblem.face[0]}" stroke-width="6"
      stroke-linejoin="round" paint-order="stroke fill">${level}</text>
  </svg>`;
}
