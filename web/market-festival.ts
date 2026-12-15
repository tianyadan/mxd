// Drawn in the shop's fixed stage coordinates so the ornaments require no image requests.
export const canopy = `<svg class="mk-awning" viewBox="0 0 1280 90" aria-hidden="true">
  <defs>
    <linearGradient id="mk-red" x2="0" y2="1">
      <stop stop-color="#ff5544"/><stop offset=".58" stop-color="#cd2636"/><stop offset="1" stop-color="#8c142e"/>
    </linearGradient>
    <linearGradient id="mk-gold" x2="0" y2="1">
      <stop stop-color="#ffea9a"/><stop offset=".38" stop-color="#fff4b4"/>
      <stop offset=".8" stop-color="#eda443"/><stop offset="1" stop-color="#ffdb6a"/>
    </linearGradient>
    <g id="mk-plum">
      ${[0,72,144,216,288].map(a=>`<ellipse transform="rotate(${a})" cy="-7" rx="5.1" ry="6.2"/>`).join('')}
      <circle r="3.7" fill="#ffca55" stroke="#ad4826" stroke-width=".8"/>
      ${[0,72,144,216,288].map(a=>`<circle transform="rotate(${a})" cy="-6" r="1.1" fill="#fff9bb"/>`).join('')}
    </g>
    <pattern id="mk-flounce" patternUnits="userSpaceOnUse" width="160" height="90">
      <path d="M-1 49H161V68Q107 91 79 75Q35 91-1 68Z" fill="#9f1836" stroke="#ffb43d" stroke-width="3"/>
      <path d="M0 52H160V68Q117 88 80 73Q44 88 0 68Z" fill="#ec3237"/>
      <path d="M0 60Q80 92 160 60" fill="none" stroke="#86112e" stroke-width="7"/>
      <path d="M0 59Q80 91 160 59" fill="none" stroke="#ffdc79" stroke-width="3"/>
      <path d="M0 58Q80 83 160 58" fill="none" stroke="#ffa65a" stroke-width="2"/>
      <path d="M0 0H160V58Q80 81 0 58Z" fill="url(#mk-red)"/>
      <use href="#mk-plum" fill="#ffe080" transform="translate(80 73) scale(.67)"/>
    </pattern>
  </defs>
  <path fill="url(#mk-flounce)" d="M0 0H1280V90H0Z"/>
  <path d="M0 1H1280M0 6H1280M0 63H1280" stroke="#ffce64" stroke-width="2"/>
  <path d="M0 66H1280" stroke="#6a1530" stroke-width="2"/>
</svg>`;

const lantern = `<g id="mk-lantern">
  <path d="M0-4V70" stroke="#981a2b" stroke-width="3"/>
  <path d="M0-4V70" stroke="#ffca52" stroke-width="1.5"/>
  <path d="M-3 66Q-3 79-6 89H6Q3 79 3 66Z" fill="#d61c30" stroke="#9a1524" stroke-width="1.4"/>
  <path d="M0 69V88" stroke="#ff8842" stroke-width="2"/>
  <circle cy="66" r="4.4" fill="url(#mk-gold)" stroke="#971e1a" stroke-width="1.4"/>
  <ellipse cy="34" rx="28" ry="23" fill="url(#mk-light)" stroke="#94202b" stroke-width="2"/>
  <g fill="none" stroke="#ffbb48" opacity=".88">
    <ellipse cy="34" rx="20" ry="23"/><ellipse cy="34" rx="9" ry="23"/>
    <path d="M-22 20Q0 27 22 20M-22 48Q0 41 22 48" stroke-width="1.8"/>
  </g>
  <rect x="-12" y="9" width="24" height="7" rx="2" fill="url(#mk-gold)" stroke="#931e1f" stroke-width="1.8"/>
  <rect x="-12" y="52" width="24" height="7" rx="2" fill="url(#mk-gold)" stroke="#931e1f" stroke-width="1.8"/>
  <use href="#mk-plum" fill="#ffeb9e" transform="translate(0 34) scale(.74)"/>
</g>`;

export const decorations = `<div class="mk-festival" aria-hidden="true">
  <div class="mk-couplet">瑞雪迎祥万户欢</div><div class="mk-couplet">春风送暖千家喜</div>
  <svg viewBox="0 0 438 110">
    <defs>
      <radialGradient id="mk-light"><stop stop-color="#ffc84a"/><stop offset=".56" stop-color="#ff5837"/>
        <stop offset="1" stop-color="#c21432"/></radialGradient>
      ${lantern}
      <g id="mk-bough">
        <path d="M-2 31Q53 41 88 14L131 7M27 34L70 51L99 48M72 45L58 27M88 14L97 0"
          fill="none" stroke="#8b3b21" stroke-linecap="round" stroke-width="3"/>
        <path d="M68 42L91 30Q82 46 68 42M70 42L83 60Q70 58 70 42M97 14L113 25Q111 13 97 14" fill="#357768"/>
        <use href="#mk-plum" transform="translate(98 12) rotate(20)" fill="#df233b"/>
        <use href="#mk-plum" transform="translate(59 32) rotate(-20) scale(1.1)" fill="#ff6764"/>
        <use href="#mk-plum" transform="translate(93 49) scale(.73)" fill="#ef3740"/>
        <use href="#mk-plum" transform="translate(123 9) scale(.6)" fill="#fda55c"/>
      </g>
    </defs>
    <use href="#mk-bough"/><use href="#mk-bough" transform="translate(438 0) scale(-1 1)"/>
    <use href="#mk-lantern" x="30"/><use href="#mk-lantern" x="408"/>
  </svg>
</div>`;

export const knot = `<svg class="mk-knot" viewBox="0 0 90 178" aria-hidden="true">
  <path d="M45 18C8 12 57-25 53 32M45 18C82 12 33-25 37 32M19 58Q-13 47 16 39M71 58Q103 47 74 39"
    fill="none" stroke="#ff6230" stroke-width="4"/>
  <path d="M45 70V146" stroke="#ffae4a" stroke-width="4"/>
  <path d="M40 112Q41 138 35 166L45 172L55 166Q49 133 50 112Z" fill="url(#mk-red)" stroke="#f43430" stroke-width="2"/>
  <path d="M43 115L41 166M48 115L50 166" stroke="#ff6b34" stroke-width="1.5"/>
  <circle cx="45" cy="100" r="7" fill="#67e3c6" stroke="#ffd66e" stroke-width="2"/>
  <rect x="38" y="109" width="14" height="8" rx="3" fill="url(#mk-gold)"/>
  <g transform="rotate(45 45 53)">
    <rect x="16" y="24" width="58" height="58" rx="6" fill="url(#mk-red)" stroke="#f9bc57" stroke-width="2"/>
    <rect x="20" y="28" width="50" height="50" rx="4" fill="none" stroke="#ffdc6d"/>
  </g>
  <text x="45" y="65" font-weight="bold" text-anchor="middle" fill="url(#mk-gold)" font-size="34">福</text>
</svg>`;
