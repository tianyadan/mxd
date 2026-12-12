import type { Look } from '../assets/scripts/online/look';

export type Pose = 'stand' | 'face' | 'prone';
export type Box = [number, number, number, number];
export const windows: Record<Pose, Box> = {
  stand: [-200, -167, 400, 500], face: [-125, -131, 250, 250], prone: [0, 0, 480, 300],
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
  hair: ['ffcb82 c47547 86432e 4b2130', 'fff5ff f6afff b772d7 60327d', 'fff6b7 ffca59 ea8235 a94924',
    'ffffff fff7f7 e8d9ec 9d7f9d', 'f4ffff c3ecff 81a9f6 4a56a2', 'bca5ff 7355be 412d83 28174f'],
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
    gradient('hair', select(o.hairColor, colors.hair), true) + gradient('lock', select(o.hairColor, colors.hair)) +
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

function backHair(id: string, prone: boolean): string {
  const cap = path('M-95 56C-142-52-81-120-5-119C74-130 140-39 102 48Q130 85 85 97Q-6 128-95 56', 'hair');
  const wave = path('M60-6C115-26 94 41 130 59Q165 74 141 104Q181 159 130 182Q98 193 121 216C61 225 85 159 100 159Q68 167 54 132L35 63Z', 'hair') +
    path('M94 16C94 71 165 49 120 110Q179 137 125 176Q86 192 115 204C49 164 167 145 104 107Q132 72 94 16', 'lock', '#52243888', 2) +
    line('M115 62Q155 78 129 98M129 130Q142 146 120 159', '#ffffff9f', 4);
  const twin = path('M70-35Q132-43 136 16Q135 50 164 82Q187 118 146 151Q173 199 113 212Q100 216 114 225Q79 235 90 201Q103 185 120 182Q77 163 103 121Q61 93 90 49L69 18Z', 'hair') +
    path('M109-22C154 54 60 49 121 122C101 126 70 97 91 59Q117 22 109-22', 'lock', '#572c3c', 2) +
    path('M135 25C189 108 75 124 141 161C60 140 145 97 135 25', 'lock', '#572c3c', 2) +
    line('M130-12Q172 34 115 88M168 98Q165 119 134 142M121 188Q97 200 103 213', '#572c3ca0', 2.2) +
    line('M98 72Q97 82 106 91M151 121L139 135M126 22L125 35', '#ffffffae', 6);
  const short = path('M58-35Q111-37 114 19Q116 56 139 43Q136 71 112 68Q145 94 97 114Q113 103 107 89Q83 128 50 92L42 54Z', 'hair') +
    line('M102 14Q100 82 131 51M84 121Q112 100 95 64', '#60243f90', 2.5) +
    line('M104 51L112 60M101 87L98 95', '#fff9', 4);
  const puff = path('M65-56Q88-50 96-19C133-14 101 34 125 39Q150 55 129 73Q150 110 96 100Q63 129 48 94L51 5Z', 'hair') +
    line('M120 39Q93 63 133 68M105 98Q74 84 108 70', '#502a4266', 2.5) +
    line('M124 71Q122 78 113 78M119 44L111 50', '#fff8', 5);
  const curl = path('M65-51Q122-48 115 17Q139 44 117 72Q137 123 81 121Q46 133 35 82Z', 'hair') +
    line('M103 5Q132 49 91 72M106 76Q123 107 91 115', '#501b3977', 3) + line('M113 39L107 49', '#fff9', 5);
  const tail = select(id, [short, wave, puff, twin, curl, wave +
    path('M92 5Q119 38 142 43Q191 62 151 97Q189 130 149 156Q177 111 125 103Q182 71 130 60Z', 'lock', brown, 2)]);
  if (!prone) return cap + pair(tail);
  const long = ['02', '04', '06'].includes(id);
  return cap + (long ? g('scale(-1 1) rotate(-38 87 4) scale(1 .78)', tail) + g('scale(.84 .8)', short)
    : pair(g('scale(1 .84)', tail)));
}

function fringe(id: string, hat: string, low: boolean): string {
  const bang = path('M-98 6Q-138-97-9-119Q125-122 105 5Q99-9 82-18Q35-53-12-55Q-47-58-98 6', 'hair', brown, 2.7);
  const slice = (d: string) => path(d, 'lock', '#4a192eaa', 2);
  const locks = [
    slice('M-55-81Q-90-71-77 12Q-48 0-42-39Q-39-6-12-6Q-19-13-12-27Q1-1 35-9Q15-18 17-43Q61 3 83-11Q62-31 62-70') +
      line('M-24-58Q-35-36-25-19M4-56Q7-20 26-13M40-57L48-36', '#fff7', 4),
    slice('M-32-93Q-86-78-83 2Q-44 1-42-34Q-10-3 22-5Q-1-18 1-36Q65 4 105-12Q77-19 61-62') +
      line('M-36-63Q-25-24 5-17M0-69Q38-30 74-27', '#fff8', 5),
    slice('M-61-82Q-92-73-76 0Q-53 3-45-26Q-46 5-19 10Q-32-20 11-19Q66-13 83-62Q48-97-11-103') +
      line('M56-63Q37-28-12-32Q-28-30-31-24', '#fff7', 7),
    slice('M-58-91Q-92-88-78-10Q-45 5-38-14Q-24 2-12-10Q-2 5 10-9Q23 4 35-12Q65 2 80-14L62-73') +
      line('M-34-76Q-49-36-38-14M-9-76Q-18-42-12-10M21-70Q24-30 35-12', '#71344f63'),
    slice('M-59-86Q-83-61-76 2Q-40 5-35-38Q-39-8-6-5Q-24-19-16-42Q-1-2 28-3Q14-19 17-37Q49 7 83-9L61-65') +
      line('M-11-70Q-2-22 15-15M18-64Q45-22 64-19', '#fff8', 5),
    slice('M-47-84Q-73-50-76-5Q-70 8-47-8Q-14 20 5-3Q47-14 64-78Q6-109-47-84Z') +
      slice('M64-78Q31-43 43-16L83 1L79-38') + line('M38-52Q7 0-30-11', '#fff8', 5),
  ];
  const side = path('M65-63Q90-55 88 1Q70 12 83 43Q94 73 66 91Q77 70 74 59Q49 60 61 74Q43 63 64 44Q81 20 72 4Q62-7 52-19', 'lock', '#532239', 2.4) +
    line('M76-30Q88-6 76 4M73 34Q74 43 65 48', '#fff7', 4);
  const crown = path('M-77-57Q-69-107-6-112Q62-114 85-56Q-26-83-77-57', 'hair', clear) +
    line('M-7-105Q-49-98-61-74M-7-106Q35-104 60-78M-7-102Q15-98 19-90', '#fff5', 3.7);
  const sparkle = path('M-73-45Q-32-69 38-58L23-49L29-44Q-7-51-32-36L-30-44L-43-36L-46-41Z', '#ffffff68', clear) +
    pair(oval(64, -38, 6, 3, '#fffb') + oval(53, -42, 2.4, 2.4, '#fffd'));
  const band = ['01','03','05'].includes(hat);
  const sides = low ? g('translate(10 -1)',side) + g('scale(-1 1)',side) : pair(g('translate(3 0)',side));
  return bang + g(band ? 'translate(0 -4) scale(1 .84)' : '', select(id, locks) + crown + sparkle) + sides;
}
function hat(id: string): string {
  switch (id) {
    case '01':
      return path('M-91-27Q-142-34-111-79Q-69-149 26-136Q129-121 115-63Q113-37 93-47Q20-105-91-27', 'c01', '#44321e', 3.4) +
        path('M-104-30Q-60-92 18-89Q88-83 105-49L97-38Q7-116-88-23Z', '#345325', '#30331e', 2) +
        line('M-103-64Q-75-103-34-111M-83-91L-61-103', '#eefe87', 5) +
        path('M59-90Q54-130 118-156Q125-132 106-119L113-120Q106-97 59-90Z','lace',honey,2.4) +
        line('M42-70L110-143M74-106L96-109M92-125L96-139', '#d58329', 2.4) +
        at(60,-76,1.2,leafArt,37) + at(58,-76,1.15,leafArt,-97) +
        oval(57,-65,11,14,'gold',honey) + oval(57,-74,14,8,'leather',brown) + oval(54,-61,3,4,ivory);
    case '02':
      return path('M-85-63Q-59-147 23-158Q69-172 97-142L129-121Q91-107 64-123L76-58Z','c02','#432554',3.4) +
        line('M19-135Q55-133 73-121M125-122L130-101','#facf54',3) + at(132,-95,.7,star) +
        path('M-133-34Q-154-85-88-89Q-40-91 34-74Q151-68 136-8Q124 8 98-12Q19-93-70-50Q-119-16-133-34Z','c02','#5e2938',3.4) +
        path('M-125-32Q-53-100 53-48Q119-28 132-3Q114 5 83-17Q-22-82-94-34Q-114-24-125-32Z','#542269',honey,2) +
        line('M-126-38Q-61-98 42-57Q105-37 132-12', '#ffdc69', 4) +
        at(-78,-110,.52,star) + at(-40,-128,.42,star) + at(63,-86,1.08,bow('c02'),14) +
        at(47,-101,1.83,moon,20) + at(93,-48,.72,star);
    case '03': {
      const lens = oval(52,-84,49,39,'gold',honey,3.2) +
        oval(52,-88,39,30,'blue',brown,3) +
        path('M16-90Q29-118 56-116L29-75L21-74ZM42-61L77-109L83-103L56-59Z','#ffffff98',clear) +
        line('M22-62Q47-41 79-62', '#ffe995', 3);
      return pair(path('M0-134Q113-151 115-19L123 25Q111 55 89 30L85-61L0-58Z', 'c03', brown, 3)) +
        line('M-95 28L-86-62L87-62L97 28','lace',9) + pair(g('rotate(-8 51 -83)',lens)) +
        path('M-9-92Q0-99 9-92L9-75H-9Z','gold',honey) + pair(at(108,-20,.8,star));
    }
    case '04':
      return pair(path('M10-88Q96-114 99-11L79-42Q57-82 10-72Z', 'lace',honey,2)) +
        at(0,-109,1.92,bow('c04'),-6) + at(0,-110,1.02,flower) +
        pair(at(83,-53,1.04,flower) + at(98,-33,.79,flower) + at(105,-5,.48,flower));
    case '05':
      return path('M-109-23Q-116-143 8-144Q115-150 113-19Q26-117-109-23Z','c05',brown,3) +
        pair(repeat(7,i=>at(95-i*15, -39-43*Math.sin((i+1)/8*Math.PI/2), 1, oval(0,0,21,21,'lace','#796486',1)))) +
        pair(oval(105,0,31,36,'lace','#584d85',3) + at(105,1,1.27,snow) + at(114,32,.6,bow('c05'))) +
        at(47,-105,1.43,snow);
    case '06':
      return pair(path('M0-102Q53-109 105-46L103-35Q74-90 0-85Z','gold',honey) +
        line('M0-87Q37-33 91-73','gold',4) + at(86,-67,.7,star) +
        at(66,-88,.65,star) + oval(35,-104,7,7,'gold',honey) + line('M93-38Q120-29 119 6','#ffc234',3) +
        at(119,15,.69,star)) + at(0,-119,2.15,star) +
        g('translate(66 -42) rotate(13)',line('M1 28V-22L20-30V13','gold',6) +
          oval(-6,26,10,7,'gold',honey) + oval(13,14,10,7,'gold',honey));
    default: return '';
  }
}

function base(): string {
  return pair(oval(90,31,15,21,'skin',wine,2.5) + line('M93 22Q105 22 95 38','#d37361',2.4)) +
    path('M-87-10Q-75-85 0-85Q82-90 88-8C107 72 65 97 0 98C-68 97-107 71-87-10Z','skin',wine,3.1) +
    path('M-82-8Q-80-81 4-73Q81-67 86-20L65-2Q33-10 21-2Q-22 11-50-4Q-66-1-82 9Z','#df6a644d',clear) +
    pair(oval(55,58,31,20,'cheek') + line('M45 59L42 65M53 58L50 64M61 57L58 63','#fb718080',2.5) +
      oval(61,51,5,2.2,'#fff8')) + oval(0,48,2.6,1.9,'#b55b4a66');
}
function eye(id: string): string {
  const rotation = select(id, ['0','-5','-12','1','8','-11']);
  const scale = select(id, ['1','0.87','0.83','1.06','0.77','0.72']);
  const eyeWhite = path('M-23 17C-32-17-4-37 20-20Q35-8 24 15Q3 34-23 17Z',ivory,clear);
  const iris = oval(-1,0,20,24,'iris',wine,1.8) + oval(0,-3,11,16,'#220e2edb') +
    path('M-16 10Q-3 24 14 10Q11 22 0 22Q-14 19-16 10','#fff27091',clear) +
    oval(-8,-12,7,7,'#fff') + oval(9,-6,3.7,3.7,'#fff') + oval(9,13,3,2.4,'#fff') +
    (id === '04' ? at(0,3,.66,star,-8) : oval(-8,9,2,2,'#fff8'));
  const lashes = path('M-25 9Q-30-23-5-28Q10-32 21-25Q29-20 35-24L26-16Q33-12 26 3Q21-24-4-22Q-20-21-25 9Z', '#361424', '#351323', 1.1) +
    line('M15-25Q20-25 22-31M23-21Q29-21 31-27', '#341021', 2.6) +
    line('M17 20L22 17', '#743635', 1.9);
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

function skirt(id: string): string {
  const cloth = 'c' + id;
  const short = ['01','03'].includes(id);
  if (short) {
    return pair(path('M0 0H45Q69 20 56 47L53 57Q30 64 9 57L0 34', id === '03' ? 'lace' : cloth, brown,3) +
      path('M7 49Q25 53 55 47L53 58Q25 63 10 57Z',id === '01' ? '#295135' : 'lace',brown,2) +
      line('M46 20L29 46M7 25L18 43','#50233655',3));
  }
  const edge = 'M-91 41Q-91 58-76 55Q-70 66-56 59Q-47 71-33 62Q-19 73-9 65Q5 74 16 64Q32 72 39 61Q50 71 63 57Q87 67 93 42';
  return path(edge + 'L44-2H-44Z','lace',brown,2.5) + line(edge,'#f6b550',1.7) +
    path('M-43-10Q-96 14-98 39Q-85 51-66 42Q-44 57-27 48Q-4 61 17 49Q38 58 62 45Q88 53 100 36L43-10Z',cloth) +
    repeat(5,i=>at(-78+i*39,4,1,path('M10-5Q-12 24-12 33Q0 40 15 36Q6 35 10-5','#fff4',clear), (i-2)*-6)) +
    line('M-88 32Q-52 41-26 38Q-6 43 20 38Q61 40 91 30','gold',3.5) +
    repeat(5,i=>at(-73+i*36, 29-Math.abs(i-2)*3, .44,trim(id))) +
    (id==='04' ? at(-55,26,.93,flower)+at(-77,20,.74,flower)+at(-36,32,.68,flower) :
      id==='05' ? repeat(13,i=>oval(-90+i*15, 38+13*Math.sin(i/12*Math.PI), 11,10,'lace','#a395aa',1.2)) :
      id==='02' ? path('M-41-9L8-6Q29 23 102 40Q-46 55-92 23Z','c02',brown,2.4) +
        line('M-81 20Q-32 36 64 37','gold',3) + at(-57,16,.6,star) + at(-36,24,.36,star) :
        pair(path('M39-5Q94 5 103 50Q49 56 16-4Z','c06',brown,2.5) +
          line('M27 0Q55 40 96 44','gold',3) + at(69,22,.74,star)));
}

function torso(o: Look): string {
  const id = o.dress || o.top;
  const c = 'c' + id;
  return path('M-27-8L26-8Q35 7 51 18L39 55L45 77Q0 88-44 77L-39 55L-51 18Z',c) +
    path('M-23-6L0 7L23-6L14 64H-14Z','lace',brown,2) +
    repeat(3,i=>oval(1,25+14*i,4.5,4.5,'gold',honey,1)) +
    pair(line('M34 24L19 62','gold',3)) +
    (id === '01' || id === '03' ?
      path('M-44 54Q0 64 44 54L45 70Q0 79-45 70Z','leather',brown,2.4) +
      path('M-10 58H12V75H-10Z',clear,'gold',4) +
      path('M-36 4L36 65L30 72L-45 12Z','leather',brown,2) +
      g('translate(45 66) rotate(12)',path('M-18-13L18-14Q27-12 21 16Q0 23-24 16L-24-9Z','leather')+
        line('M-19-6Q0 10 21-5','gold',2)+at(0,1,.44,star)) :
      at(0,67,1.04,bow(id === '04' || id === '06' ? 'gold' : c)) +
      at(0,67,.72,trim(id)));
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
    (['01','03'].includes(b) ? path('M-49-79Q-128-102-139-58Q-162-9-132-3H-59Z','c'+b) :
      g('translate(-67 -4) rotate(90) scale(.43 .98) translate(-94 0)',skirt(b))) +
    (o.coat ? path('M68-64Q49-110-23-102Q-55-103-82-68Q-42-78-18-31Q5-1 47-4Z','c'+o.coat) +
      line('M-57-77Q-35-73-16-40Q-4-14 36-12','gold',3.5) + at(-19,-65,.9,trim(o.coat)) : '') +
    at(3,-31,.84,trim(top));
}

function head(o: Look, low: boolean): Joint {
  const hatId = o.hideHat ? '' : o.hat;
  const faceShift = low ? 10 : 0;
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
    leaf(fringe(o.frontHair, hatId, low),[-127,-133,255,236]),
    leaf(faceDecor(o),[-105,-10,210,98],'',faceShift,0),
    leaf(hat(hatId),[-150,-167,304,246],'hat'));
}

export function artwork(o: Look, pose: Pose) {
  const low = pose === 'prone';
  const top = o.dress || o.top;
  const glove = ['01','03'].includes(top) ? 'leather' : 'lace';
  const legs = (flip: boolean) => flip ? g('scale(-1 1)', leg(o.shoes)) : leg(o.shoes);
  const hairBox: Box = low ? [-265,-132,436,291] : [-188,-133,376,367];
  const backArt = o.hideBack ? '' : back(o.back);
  const rear = leaf(backHair(o.backHair, low),hairBox,'hair');
  const face = head(o,low);
  let parts: Joint;
  if (pose === 'face') {
    parts = joint(0,0,'',rear,face);
  } else if (low) {
    const limb = arm(top,glove);
    parts = joint(0,0,'',
      leaf(g('rotate(90) scale(.84 .92)',legs(true)),[-119,-36,130,78],'legRear',127,247),
      leaf(g('rotate(90) scale(.9 1)',legs(false)),[-129,-29,140,66],'leg',139,260),
      leaf(g('scale(.69 .69)',backArt),[-155,-116,310,246],'wing',172,171),
      leaf(proneBody(o),[-159,-111,271,121],'breath',226,291),
      joint(327,159,'lean',rear,face),
      leaf(g('rotate(-33) scale(1.1 .86)',limb),[-34,-42,147,80],'elbow',327,273),
      leaf(g('rotate(-29) scale(1.22 .89)',limb),[-36,-42,167,85],'hand',349,267));
  } else {
    parts = joint(0,0,'',rear,
      leaf(backArt,[-200,-164,400,352],'wing',0,114),
      leaf(legs(true),[-44,-5,78,136],'',-29,206),
      leaf(legs(false),[-34,-5,78,136],'',29,206),
      joint(0,0,'breath',
        leaf(g('scale(-1 1)',arm(top,glove)),[-102,-30,137,104],'wave',-43,121),
        leaf(arm(top,glove),[-35,-30,137,104],'arm',43,121),
        leaf(skirt(o.dress || o.bottom),[-108,-19,216,102],'skirt',0,167),
        leaf(torso(o),[-63,-19,150,119],'',0,101),
        leaf(mantle(o.coat),[-89,-23,178,92],'',0,99),
        face));
  }
  return { defs: palette(o), parts };
}
