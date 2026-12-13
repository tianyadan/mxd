import type { Look, LookPart } from '../assets/scripts/online/look';

export type Pose = 'stand' | 'face' | 'prone';
export type Box = [number, number, number, number];
export const windows: Record<Pose, Box> = {
  stand: [-200, -167, 400, 500], face: [-133, -151, 266, 266], prone: [0, -12, 483, 312],
};

// Local coordinates use the face centre, shoulder, hip, wrist, or foot as origin.
// A leaf is a transparent drawing; articulated groups carry no pixels of their own.
export interface Joint {
  x: number;
  y: number;
  role: string;
  children?: Joint[];
  art?: string;
  box?: Box;
}
const leaf = (art: string, box: Box, role = '', x = 0, y = 0): Joint => ({ art, box, role, x, y });
const joint = (x: number, y: number, role: string, ...children: Joint[]): Joint => ({ x, y, role, children });
const brown = '#51273a', wine = '#542536', honey = '#9a460f', ivory = '#fffaf2', clear = 'none';
const paint = (c: string) => c === clear || c.startsWith('#') ? c : 'url(#av-' + c + ')';
const pen = (fill: string, stroke: string, w: number) =>
  `fill="${paint(fill)}" stroke="${paint(stroke)}" stroke-width="${w}"`;
const path = (d: string, fill: string, stroke = brown, w = 3) =>
  `<path d="${d}" ${pen(fill, stroke, w)}/>`;
const line = (d: string, color = brown, w = 2) => path(d, clear, color, w);
const oval = (x: number, y: number, rx: number, ry: number, fill: string, stroke = clear, w = 2) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${pen(fill, stroke, w)}/>`;
const g = (t: string, body: string) => `<g transform="${t}">${body}</g>`;
const pair = (body: string) => body + g('scale(-1 1)', body);
const at = (x: number, y: number, s: number, body: string, r = 0) => g(`translate(${x} ${y}) rotate(${r}) scale(${s})`, body);
const repeat = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');
const select = (id: string, list: string[]) => list[Number(id) - 1] ?? list[0]!;
const colors = {
  iris: ['2b0d18 68252a d87533 ffc86c', '241230 5d2976 a955dc eeb2ff', '111e4c 233eae 0fabef 83ffff',
    '112c30 075041 4fb632 dffe8d', '182c68 25579e 63e8ef cbffff', '1b123d 272580 7363e5 77f3ff'],
  skin: ['fffcf1 fff5e3 ffe7d7 ffb1a4', 'fffaed ffe9da ffc5b1 e9887c', 'fff3dc ffdfbb ffb991 dd8066',
    'ffe7b4 f7c591 e3986a b4614c', 'ffd69c db9569 b96749 844538', 'e4ac85 af6e5b 8b4c40 582932'],
  cloth: ['f1ff9c 90c238 3a8438 1b4d37', 'ffe0ff bd82ef 7943b4 361968', 'ffbf76 f35a49 c91d30 7a1525',
    'f4ffff 8be3ff 45b4f5 2b6fcd', 'fbffff c0e2ff 87a9fa 5461c5', 'b5a8ff 6165cd 2a307c 181644'],
};
function palette(o: Look): string {
  function gradient(id: string, stops: string, round = false) {
    const name = round ? 'radialGradient' : 'linearGradient';
    const pos = round ? 'cx=".43" cy=".32" r=".71"' : 'x1="0" x2=".12" y1="0" y2="1"';
    return `<${name} id="av-${id}" ${pos}>` + stops.split(' ').map((c, i, a) =>
      `<stop offset="${i / (a.length - 1)}" stop-color="#${c}"/>`).join('') + `</${name}>`;
  }
  return `<defs>` + gradient('skin', select(o.skin, colors.skin), true) +
    gradient('iris', select(o.eyeColor, colors.iris)) + gradient('lace', 'ffffff fff6ef f3ddf4 b392c1') +
    gradient('pink', 'ffffff ffd5dc ff8396 e94672') + gradient('gold', 'fffccb ffdf55 ffad1e cb5c10 ffd367') +
    gradient('blue', '203f81 269aea 94faff') + gradient('leather', 'd89655 924723 49222d') +
    gradient('glass', 'fffce680 9eefff24 499bd030') +
    gradient('cheek', 'ff67758f ff86705c ff686b00', true) +
    colors.cloth.map((c, i) => gradient('c0' + (i + 1), c)).join('') + '</defs>';
}

const starPath = 'M0-14L4-5L14-4L7 3L9 13L0 8L-9 13L-7 3L-14-4L-4-5Z';
const star = path(starPath, 'gold', honey, 1.7) + line('M-7-3L-3-3L0-9', ivory, 2);
const moon = path('M6-16A17 17 0 1 0 16 8Q-11 11 6-16Z', 'gold', honey, 2);
const petal = path('M0 1Q-14-7-7-14Q0-19 6-14Q11-5 0 1', 'pink', '#b45256', 1.3);
const flower = repeat(5, i => g(`rotate(${i * 72})`, petal)) + oval(0, 0, 4, 4, 'gold', honey, 1);
const leafArt = path('M0 0Q-5-23 22-22Q27-5 0 0Z', 'c01', '#35532d', 1.8) + line('M0 0L15-15', '#fcffb0', 2);
const snow = repeat(6, i => g(`rotate(${i * 60})`, line('M0 0V-14M-5-10L0-6L5-10', '#4479ca', 5)
  + line('M0 0V-14M-5-10L0-6L5-10', ivory, 2.3)));
const trim = (id: string) => select(id, [at(-7, 7, .86, leafArt), moon, star, flower, snow, star]);
function bow(color: string) {
  return pair(path('M0 0L18 35L22 24L33 26L8-4Z', color, brown, 2) +
    path('M2-4Q38-34 34-10Q44 16 27 13L1 4Z', color, brown, 2) +
    line('M9 1Q19-6 31-5M9-5Q29-22 31-14', '#fff5', 2) +
    line('M12 13L21 27L23 21L29 22', '#ffe482', 2)) +
    oval(0, 0, 8, 8, 'gold', honey) + oval(-2, -3, 3, 2, ivory);
}

/** The same coordinates feed both the SVG wardrobe and the battle atlas. */
function painted(key: string, x: number, y: number, w: number, h: number) {
  return `<image href="/game-art/doll/${key}.webp" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;
}
function backHair(o: Look, prone: boolean): string {
  const i = Number(o.backHair) - 1;
  const width = [300, 257, 275, 368, 275, 297][i]!;
  const height = [235, 354, 236, 356, 234, 356][i]!;
  const hair = painted('rear-' + o.backHair + '-' + o.hairColor, -width/2, -123, width, height);
  // The ends of long hair fall forward onto the shoulder in the ground pose.
  return prone && height > 240 ? g('translate(-20 14) rotate(15) scale(.92 .60)',hair)
    : prone ? g('scale(.94 .96)',hair) : hair;
}

function fringe(o: Look, low: boolean): string {
  const width = [240,239,249,232,237,242][Number(o.frontHair)-1]!;
  return painted('bangs-'+o.frontHair+'-'+o.hairColor, -width/2 + (low ? 4 : 0), -125, width, 199);
}

function hat(id: string): string {
  if (!id) return '';
  const sizes: Box[] = [[-126,-166,252,139],[-147,-165,294,149],[-133,-156,266,177],
    [-98,-165,196,107],[-138,-165,276,199],[-123,-158,246,138]];
  return painted('hats-'+id,...sizes[Number(id)-1]!);
}

function base(): string {
  return pair(oval(90,31,15,21,'skin',wine,2.5) + line('M93 22Q105 22 95 38','#d37361',2.4)) +
    path('M-87-10Q-75-85 0-85Q82-90 88-8C107 72 65 97 0 98C-68 97-107 71-87-10Z','skin',wine,3.1) +
    path('M-82-8Q-80-81 4-73Q81-67 86-20L65-2Q33-10 21-2Q-22 11-50-4Q-66-1-82 9Z','#df6a644d',clear) +
    pair(oval(55,58,36,24,'cheek') + line('M45 59L42 65M53 58L50 64M61 57L58 63','#fb718080',2.5) +
      oval(61,51,5,2.2,'#fff8')) + oval(0,48,2.6,1.9,'#b55b4a66');
}
function eye(id: string): string {
  const rotation = select(id, ['0','-5','-12','1','8','-11']);
  const scale = select(id, ['1','0.87','0.83','1.06','0.77','0.72']);
  const eyeWhite = path('M-23 17C-32-17-4-37 20-20Q35-8 24 15Q3 34-23 17Z',ivory,clear);
  const iris = oval(-1,0,21,25,'iris','#36182b',1.6) +
    repeat(13,i => g(`rotate(${i*12-74})`,line('M0 16L0 20','#fffda877',1.3))) +
    oval(-1,-2,12.5,17,'#180e2cf0') + oval(0,-6,9,12,'#110d28') +
    path('M-16 10Q-3 24 14 10Q11 22 0 22Q-14 19-16 10','#fff27091',clear) +
    oval(-9,-12,10,9,'#fff4') + oval(-9,-12,6.6,6.2,'#fff') + oval(-15,-4,1.7,2,'#fff') + oval(1,19,4,1.7,'#fffda6') + oval(9,-6,3.7,3.7,'#fff') + oval(9,13,3,2.4,'#fff') +
    (id === '04' ? at(0,3,.66,star,-8) : oval(-8,9,2,2,'#fff8'));
  const lashes = path('M-25 9Q-30-23-5-28Q10-32 21-25Q29-20 35-24L26-16Q33-12 26 3Q21-24-4-22Q-20-21-25 9Z', '#361424', '#351323', 1.1) +
    line('M15-25Q20-25 22-31M23-21Q29-21 31-27', '#341021', 2.6) +
    line('M14 21Q26 17 26 9M23 16L27 16M19 20L23 21', '#743635', 1.5) +
    line('M-14-26Q2-37 16-30', '#9c586580', 1.8);
  return g(`rotate(${rotation}) scale(1 ${scale})`, eyeWhite + iris + lashes +
    (id === '05' ? path('M-23 15Q0 2 23 15Q-3 41-23 15','skin',clear)+line('M-21 15Q0 4 20 15',brown,2) : ''));
}
function brows(id: string): string {
  return pair(line(select(id,['M24-4Q42-12 58-5','M24-1Q50-21 60-6','M26-2Q40-17 55-7']), '#572432',3));
}
function mouth(id: string): string {
  if (id === '02') return oval(0,1,7.5,9,'pink','#9f3435');
  if (id === '03') return line('M-14-2Q-7 10 0-1Q7 10 14-2','#52142a',3.2);
  return path('M-13-6Q-1-2 13-6Q11 10 0 10Q-10 10-13-6Z','#a73243','#862932',1.8) +
    path('M-8 4Q0-4 9 3Q1 14-8 4','#ff8490',clear) + line('M-6-4L7-4',ivory,1.8);
}
function faceDecor(o: Look): string {
  const mark = o.face ? at(-49,69,.75,select(o.face,[at(-8,10,.93,leafArt),moon,
    path('M-4-16L-14 4L-3 2L-7 16L12-6L3-3L11-16Z','gold',honey,1.6),flower,snow,star])) : '';
  if (!o.glasses) return mark;
  const frame = select(o.glasses, [
    oval(0,0,32,32,'glass',brown,4),
    path('M-32-5Q0-8 31-6Q33 35 0 30Q-30 33-32-5Z','glass',honey,4),
    oval(0,0,34,31,'glass',honey,7) + oval(0,0,34,31,clear,'#ffd568',3),
    path('M0 32Q-49 2-26-20Q-14-32 0-17Q17-36 31-18Q44 2 0 32Z','glass','#e5527e',4),
    path('M-35-18Q5-35 37-18Q46 24 15 26Q-20 37-36 9Z','glass','#4671b9',6),
    at(0,0,2.55,path(starPath,'glass','#bb640d',1.6)),
  ]);
  return mark + g('translate(0 32)',line('M-12-3Q0-12 12-3M-91-16L-72-7M91-16L72-7',brown,4) +
    pair(g('translate(42 0)',frame + line('M15-10L22-16', '#fff9',4))));
}

function back(id: string): string {
  if (!id) return '';
  if (id === '02') return at(-8,-6,1,path('M-51-130C-217-78-176 151 11 143Q108 140 145 56C31 162-183 13-51-130Z',
    'gold',honey,3.5) + line('M-74-107Q-137-56-136 28M30 133Q71 120 94 104','#fff9af',6) +
    at(-135,39,.98,star) + at(137,10,1.08,star) + at(164,56,.86,star));
  if (id === '06') return oval(0,20,160,111,clear,'gold',8) + pair(at(156,20,1.3,star) + at(127,-42,.8,star));
  if (id === '04') return at(0,0,5.1,bow('pink'));
  if (id === '01') return pair(at(21,38,5.8,leafArt,7) + at(39,41,3.2,leafArt,42));
  if (id === '05') return pair(repeat(3,i=>at(30,32,1,path('M0 0L38-97L53-119L67-69Z','blue','#426395',3)
    + line('M5-5L56-94','#c2ffff',3), i*33)));
  return pair(path('M43 42Q60-26 161-75Q166-35 139-25L164-35Q168-2 132 3L156 8Q130 41 71 46Z','lace',brown,3) +
    line('M60 9Q113 4 140-27M67 18Q114 17 134 2','#b194be',2.7) + at(78,12,1.1,star));
}
function leg(id: string): string {
  const shoe = ['01','03'].includes(id) ? 'leather' : id === '05' ? 'lace' : 'c' + id;
  return path('M-14 0H14L12 66H-12Z','skin') +
    path('M-15 45Q0 39 16 45L14 70H-13Z','lace',brown,2) +
    path('M-18 53Q-3 58 19 54L19 89Q36 90 35 110Q35 119 8 119Q-19 120-19 111Q-23 95-15 85Z',shoe,brown,3.5) +
    path('M-19 110Q8 117 35 109Q38 119 15 121L-12 120Q-20 119-19 110','gold',brown,2) +
    path('M-19 52Q-1 59 20 52L23 66Q0 76-21 66Z',shoe,brown,2.5) +
    line('M-13 63Q1 68 18 62','gold',2.7) + oval(12,99,11,3.8,'#fff8') +
    (id === '01' ? line('M-1 72L13 81L-2 90M12 72L-1 81L11 90','#ffdc81',3) :
      id === '03' ? path('M-1 58H16V73H-1Z',clear,'gold',5) :
      ['04','05'].includes(id) ? at(6,68,.52,bow(id === '04' ? 'c04' : 'c05')) : at(5,74,.84,star));
}

function arm(id: string, glove: string): string {
  return path('M-4 7L42 49Q60 54 54 37L12-5Z','skin') +
    g('translate(47 41) rotate(16)',path('M-6 5Q-4-15 6-11L16-18Q26-20 22-10Q41-16 40 0Q38 17 18 18Q-4 17-6 5Z',glove,brown,2.3) +
      line('M29 1L38-2M28 9L35 8','#50253b88',2) + line('M8-6Q10-12 15-12','#fff6',3)) +
    path('M-4-16Q17-26 29-6Q47-5 44 20Q51 26 31 43Q14 46 9 34Q-10 33-17 17Q-28-9-4-16Z',id === '01' ? 'lace' : 'c'+id) +
    path('M22 42Q21 24 44 17Q57 15 55 25Q40 32 35 48Q19 57 22 42Z','lace',brown,2.4) +
    line('M14 32Q15 17 36 9','gold',3.2) + line('M6-10Q18-13 25 2','#fff9',5);
}

// Both halves use the same waist seam. The blouse extends underneath
// the belt to keep the torso covered while the skirt swings.
function garment(id: string, lower: boolean): string {
  const w = ['01','03'].includes(id) ? 161 : 190;
  const y = lower ? 0 : -14;
  const h = 91;
  const art = painted('clothing-'+id, -w/2, lower ? -80 : -14, w, 163);
  return `<svg x="-100" y="${y}" width="200" height="${h}" viewBox="-100 ${y} 200 ${h}" overflow="hidden">${art}</svg>`;
}

function mantle(id: string): string {
  if (!id) return '';
  const color = id === '03' ? 'lace' : 'c'+id;
  return pair(path('M0 1Q37-13 56 5L80 33Q52 35 31 55Q20 40 0 10Z',color) +
    line('M6 8L33 45Q48 33 70 29','gold',3.5) + at(39,24,.58,trim(id))) +
    (id==='05' ? repeat(9,i=>oval(-51+i*13, 5+5*Math.sin(i/8*Math.PI),10,10,'lace','#9784bc',1)) : '') +
    at(0,10,1.06,trim(id));
}

function proneBody(o: Look): string {
  const top = o.dress || o.top, b = o.dress || o.bottom;
  return path('M-108-68Q-77-98-29-76Q-3-73 64-80Q96-79 99-31L87-2H-88Z','c'+top) +
    path('M-12-72Q-38-84-57-88L-64-6H-2Z','lace',brown,2) +
    path('M-69-87L-23-74L-38-2H-82Z','c'+b) +
    path('M-49-84L-41-81L-44-8H-57Z','gold',honey,2) +
    (['01','03'].includes(b) ? path('M-49-79Q-128-102-139-58Q-162-9-132-3H-59Z','c'+b) +
      line('M-104-82Q-130-55-120-4M-113-81Q-137-55-127-4','gold',3) + at(-95,-35,.66,trim(b)) :
      g('translate(-67 -4) rotate(90) scale(.43 .98) translate(-94 0)',garment(b,true))) +
    (o.coat ? path('M68-64Q49-110-23-102Q-55-103-82-68Q-42-78-18-31Q5-1 47-4Z','c'+o.coat) +
      line('M-57-77Q-35-73-16-40Q-4-14 36-12','gold',3.5) + at(-19,-65,.9,trim(o.coat)) : '') +
    at(3,-31,.84,trim(top));
}

function head(o: Look, low: boolean): Joint {
  const hatId = o.hideHat ? '' : o.hat;
  const faceShift = low ? 6 : 0;
  const whichEye = eye(o.eyes);
  const eyes = pair(g('translate(41 0)', whichEye));
  return joint(0,0,'head',
    leaf(base(), [-112,-99,224,205]),
    joint(faceShift,0,'',
      leaf(brows(o.brows),[-66,-18,132,24],'brows',0,2),
      leaf(eyes,[-84,-38,168,74],'eyes',0,33),
      leaf(pair(line('M19 0Q36 9 65-2L70-6M57 1L63 4',brown,4)),[-78,-12,156,24],'closed',0,33),
      leaf(pair(line('M19 4Q38-12 65 4L71 0',brown,5)),[-78,-12,156,24],'squint',0,35),
      leaf(mouth(o.mouth),[-20,-12,40,25],'mouth',0,68),
      leaf(oval(0,0,10,7,'pink',wine),[-14,-10,28,20],'gasp',0,68)),
    leaf(fringe(o, low),[-127,-133,255,236]),
    leaf(faceDecor(o),[-105,-10,210,98],'',faceShift,0),
    leaf(hat(hatId),[-150,-167,304,246],'hat'));
}

export function artwork(o: Look, pose: Pose) {
  const low = pose === 'prone';
  const top = o.dress || o.top;
  const glove = ['01','03'].includes(top) ? 'leather' : 'lace';
  const legs = (flip: boolean) => flip ? g('scale(-1 1)', leg(o.shoes)) : leg(o.shoes);
  const hairBox: Box = low ? [-265,-132,444,285] : [-188,-133,376,367];
  const backArt = o.hideBack ? '' : back(o.back);
  const rear = leaf(backHair(o, low),hairBox,'hair');
  const face = head(o,low);
  let parts: Joint;
  if (pose === 'face') {
    parts = joint(0,0,'',rear,face);
  } else if (low) {
    const limb = arm(top,glove);
    parts = joint(0,0,'',
      leaf(g('rotate(104) scale(.84 .92)',legs(true)),[-122,-68,148,107],'legRear',129,231),
      leaf(g('rotate(90) scale(.9 1)',legs(false)),[-129,-29,140,66],'leg',139,260),
      leaf(g('scale(.69 .69)',backArt),[-155,-116,310,246],'wing',172,171),
      leaf(proneBody(o),[-159,-111,271,121],'breath',226,291),
      joint(327,159,'lean',rear,face),
      leaf(g('rotate(-57) scale(.91 .78)',limb),[-39,-72,153,121],'elbow',351,268),
      leaf(g('rotate(-38) scale(1.14 .90)',limb),[-36,-62,167,101],'hand',310,273));
  } else {
    parts = joint(0,0,'',rear,
      leaf(backArt,[-200,-164,400,352],'wing',0,114),
      leaf(legs(true),[-44,-5,78,136],'',-29,206),
      leaf(legs(false),[-34,-5,78,136],'',29,206),
      joint(0,0,'breath',
        leaf(g('scale(-1 1) rotate(26) scale(.87)',arm(top,glove)),[-90,-30,125,126],'wave',-43,121),
        leaf(g('rotate(32) scale(.87)',arm(top,glove)),[-35,-30,125,126],'arm',43,121),
        leaf(garment(top,false),[-100,-15,200,95],'',0,101),
        leaf(garment(o.dress || o.bottom,true),[-103,-1,206,94],'skirt',0,167),
        leaf(g('scale(1 .63)',mantle(o.coat)),[-89,-23,178,92],'',0,98),
        face));
  }
  return { defs: palette(o), parts };
}

// Item tiles isolate the selected feature. The full doll stays in the fitting mirror.
export function pieceIcon(part: LookPart, look: Look, context: 'rail' | 'tile' = 'tile'): string {
  const id = look[part];
  const icon = (view: string, art: string) => {
    const prefix = context + '-' + part + '-' + id + '-' + look.eyeColor + '-' + look.skin + '-';
    return (`<svg viewBox="${view}" width="100%" height="100%" stroke-linejoin="round" stroke-linecap="round">` +
      palette(look) + art + '</svg>').replace(/(id="|url\(#)av-/g, '$1' + prefix);
  };
  switch (part) {
    case 'eyeColor': return icon('-44 -42 88 84', eye('01'));
    case 'eyes':
      return icon('-83 -65 166 130', pair(at(39,0,1,eye(look.eyes))));
    case 'brows': return icon('-67 -47 134 94', brows(id) + pair(at(42,13,.52,eye('01'))));
    case 'mouth': return icon('-31 -24 62 48', mouth(id));
    case 'skin': return icon('-50 -49 100 98', oval(0,0,33,33,'skin','#b67955',1.5) + oval(-12,-16,10,5,'#fff9'));
    case 'glasses': return icon('-100 -44 200 152', faceDecor({ ...look, face: '' }));
    case 'face': return icon('-75 46 52 52', faceDecor({ ...look, glasses: '' }));
    case 'coat': return icon('-98 -54 196 152', mantle(id));
    case 'back': return icon('-199 -148 398 312', back(id));
    case 'shoes': return icon('-75 33 150 100', pair(at(29,0,1,leg(id))));
    case 'hat': return icon('-115 -90 230 180', painted('hats-' + id, -106,-79,212,158));
    case 'frontHair': return icon('-130 -125 260 200', fringe(look,false));
    case 'backHair': return icon('-192 -128 384 362', backHair(look,false));
    case 'hairColor': return icon('-130 -125 260 200', fringe({ ...look, frontHair: '02' },false));
    case 'top': return icon('-105 -24 210 116', garment(id,false));
    case 'bottom': return icon('-105 -14 210 116', garment(id,true));
    case 'dress': return icon('-106 -20 212 186', painted('clothing-'+id,-95,-14,190,163));
  }
}
