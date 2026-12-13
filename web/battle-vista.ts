// Layered vector scenery for the stretches between encounters. The seed is a
// function of the authored map and sector, never the session or frame rate.
const paints = [
  ['#29b6ef','#ffe19d','#539ccc','#287977','#72c852','#28b8ae'],
  ['#ee845c','#ffedac','#a96889','#774c73','#ffac46','#c64f45'],
  ['#844fc7','#ffb58e','#845daa','#473472','#ed88a1','#9741aa'],
  ['#56c7dc','#ffeda9','#d89469','#975245','#f4af4e','#c45c39'],
  ['#3680d7','#ffebce','#78a1d1','#295495','#d2fbff','#479cd9'],
  ['#26a9e8','#fff0ac','#6797cc','#3567a1','#89d6dc','#238ab7'],
  ['#208ea7','#f8e5be','#7d9abd','#264571','#7ac2af','#439d98'],
  ['#30267a','#fe9478','#8054a3','#432b74','#ff8bb2','#864ad7'],
] as const;

export function vista(region:number, screen:number, boss:boolean) {
  if (!screen || (screen+region)%4 === 2) return '';
  const [sky,haze,far,deep,leaf,roof] = paints[region] ?? paints[0]!;
  const seed = screen*173+region*53+(boss?19:0);
  const id = 'v'+screen+'-';
  const ref = (name:string) => 'url(#'+id+name+')';
  const use = (name:string,x:number,y:number,k:number,rotate=0) =>
    `<use href="#${id}${name}" transform="translate(${x} ${y}) scale(${k.toFixed(2)}) rotate(${rotate})"/>`;
  const repeat = (n:number,draw:(i:number)=>string)=>Array.from({length:n},(_,i)=>draw(i)).join('');
  const towerX = 400 + seed*7%480;
  const horizon = 326 + seed%43;
  const windmill = (screen+region)%3 === 0;
  const sunX = towerX<660 ? 822:440;
  const hills = (offset:number) => repeat(14,i=>{
    const x = 95*i;
    const y = (seed*(i+1)+offset*193)%98 + horizon - 87 + offset*61;
    return `<path d="M${x-110} 465 Q${x} ${y-137} ${x+117} 465Z"/>`;
  });
  return `<defs>
    <linearGradient id="${id}sky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".85" stop-color="${haze}"/></linearGradient>
    <linearGradient id="${id}shingles"><stop stop-color="${deep}"/><stop offset=".47" stop-color="${roof}"/><stop offset=".72" stop-color="${leaf}"/><stop offset="1" stop-color="${roof}"/></linearGradient>
    <linearGradient id="${id}pine" x2=".3" y2="1"><stop stop-color="${leaf}"/><stop offset=".4" stop-color="${roof}"/><stop offset="1" stop-color="${deep}"/></linearGradient>
    <linearGradient id="${id}walls"><stop stop-color="#e4a97e"/><stop offset=".4" stop-color="#ffedaf"/><stop offset="1" stop-color="#fffae1"/></linearGradient>
    <linearGradient id="${id}edges"><stop stop-color="white" stop-opacity="0"/><stop offset=".26" stop-color="white"/><stop offset=".74" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>
    <linearGradient id="${id}mist" x2="0" y2="1"><stop stop-color="white" stop-opacity="0"/><stop offset=".23" stop-color="white"/><stop offset=".8" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>
    <mask id="${id}window"><rect width="1280" height="485" fill="${ref('edges')}"/></mask>
    <mask id="${id}base"><rect width="1280" height="485" fill="${ref('mist')}"/></mask>
    <g id="${id}cloud" fill="#fff9dc"><path d="M-95 0 Q-81 -22 -44 -16 C-41 -64 18 -61 26 -31 Q63 -39 67 -11 Q95 -9 101 0Z"/><ellipse cy="4" rx="65" ry="2"/></g>
    <g id="${id}spire" stroke-linejoin="round" stroke="${deep}" stroke-width="3">
      <path d="M-25 10L-19 -99H19L25 10" fill="${ref('walls')}"/><path d="M0 -91H20L24 7H0" stroke="none" fill="#dab8a2"/>
      <path d="M-35 -93Q-12 -124 0 -173 Q10 -127 35 -93Q0 -82 -35 -93Z" fill="${ref('shingles')}"/>
      <path d="M-30 -95Q0 -87 30 -95 M-17 -116L-5 -144" fill="none" stroke="#ffe696" stroke-width="4"/>
      <path d="M0 -171V-201L36 -195L0 -182" fill="#ff8560"/>
      <circle cy="-168" r="6" fill="#ffdc6a"/>
      <path d="M-7 -47V-67Q0 -81 7 -67V-47Z" fill="#ffe470"/>
      <path d="M-15 -116Q0 -110 15 -116M-25 -104Q0 -96 25 -104" stroke="#ffffc0" stroke-width="1.6" fill="none"/>
      <path d="M-18 -52h6 M-13 -57h5 M3 -41h8 M8 -46h8 M-20 -20h10 M-13 -25h7" stroke="#cb8d61"/>
      <path d="M-22 -33H22"  stroke-width="6"/><path d="M-19 -33H19" stroke="#ffd891"/>
    </g>
    <g id="${id}fir">
      <path d="M0 -130L-28 -73L-16 -76L-39 -41L-24 -43L-52 -8Q-11 8 47 -10L23 -45L34 -43L15 -75L24 -73Z" fill="${ref('pine')}"/>
      <path d="M0 -130L-28 -73L0 -85L-6 -109L12 -101ZM-15 -70L-37 -42L3 -59ZM-18 -38L-49 -8L15 -34Z" fill="${leaf}"/>
    </g>
    <g id="${id}blade" stroke="#854623" stroke-width="3"><path d="M0 -15L-6 -93L18 -98L13 -32Z" fill="#fff4bd"/><path d="M-4 -86L17 -90M-2 -76L16 -80" stroke="#ef7a40"/></g>
  </defs>
  <g mask="${ref('window')}"><g mask="${ref('base')}" opacity=".88">
    <rect width="1280" height="485" fill="${ref('sky')}"/>
    <g fill="#fffad3" opacity="${screen%2 ? 1 : 0}"><circle cx="${sunX}" cy="213" r="90" opacity=".16"/><circle cx="${sunX}" cy="213" r="63" opacity=".34"/><circle cx="${sunX}" cy="213" r="50"/></g>
    <g opacity=".68">${repeat(7,i=>use('cloud',100+i*159+seed%90,100+(seed*7+i*57)%147,.42+(seed*i%12)*.06))}</g>
    <g fill="${far}" opacity=".59">${hills(0)}</g>
    <g fill="${deep}" opacity=".56">${hills(1)}</g>
    <g transform="translate(${towerX} ${horizon+10}) scale(${boss ? .9 : .74})">
      ${use('spire',-89,37,.73)}${use('spire',80,25,.86)}${use('spire',0,36,boss?1.26:1.05)}
      ${windmill ? '<g transform="translate(0 -60)">'+repeat(4,i=>use('blade',0,0,1,seed%90+i*90))+'<circle r="14" fill="#ffcd61" stroke="#874719" stroke-width="4"/></g>':''}
      <path d="M-216 95Q-38 -49 206 91" fill="${deep}" stroke="${leaf}" stroke-width="12"/>
    </g>
    <g opacity=".66">${repeat(23,i=>use('fir',80+i*52,410+seed*i%21,(i%6)*.07+.17+Math.abs(i-11)*.03))}</g>
    <g opacity=".78">${repeat(18,i=>use('fir',65+i*65,437+seed*i%17,(i%4)*.12+.42+Math.abs(i-9)*.02))}</g>
    <path d="M0 475Q638 347 1280 455" stroke="${haze}" fill="none" stroke-width="16" opacity=".33"/>
    <path d="M0 470Q256 376 628 444T1280 405V510H0" fill="${leaf}"/>
  </g></g>`;
}
