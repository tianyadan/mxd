import { buildFlowerStag } from './build-flower-stag.mjs';
import { buildTwilightArt } from './twilight-art.mjs';
import { buildHalos } from './build-halos.mjs';
import { buildFarm } from './build-farm.mjs';
import { buildAtlas } from './build-atlas.mjs';
import { buildBeasts } from './build-beasts.mjs';
import { buildRelics } from './build-relics.mjs';
import { buildDoll } from './build-doll.mjs';
import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas';
import { mkdir, rename, stat, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(import.meta.url);
const source = fileURLToPath(new URL('../art-source/ui-review/', import.meta.url));
const output = fileURLToPath(new URL('../dist/game-art/', import.meta.url));
const id = (index) => String(index + 1).padStart(2, '0');

// The concept sheets are individually painted. Coordinates use the original PNGs,
// including the slightly uneven gutters between adjacent controls and illustrations.
function rows(names, xCuts, top, bottom) {
  return names.map((name, i) => ({
    name, box: [xCuts[i], top, xCuts[i + 1] - xCuts[i], bottom - top],
  }));
}

const menu = [
  ...rows(['orange', 'teal', 'red', 'cream'], [0, 450, 889, 1325, 1774], 0, 200),
  ...rows(['close', 'back', 'tab-active', 'tab', 'counter'], [0, 286, 517, 902, 1296, 1774], 200, 407),
  ...rows(['slot', 'slot-active', 'slot-purple', 'slot-teal', 'slot-empty'], [0, 388, 722, 1054, 1380, 1774], 407, 688),
  ...rows(['energy', 'coin', 'pollen', 'crystal', 'check', 'dot', 'lock', 'star'], [0, 210, 432, 696, 901, 1102, 1264, 1506, 1774], 688, 887),
];

const battle = [
  ...rows(['fire', 'fire-down', 'ultimate', 'dial'], [0, 467, 905, 1280, 1774], 0, 400),
  ...rows(['ruler'], [0, 1774], 400, 566),
  ...rows(['hp', 'move', 'mana'], [0, 595, 1179, 1774], 566, 687),
  ...rows(['wind', 'skill-01', 'skill-02', 'skill-03', 'skill-04', 'pointer', 'settings'], [0, 392, 637, 868, 1101, 1348, 1513, 1774], 687, 887),
];

const costumes = [];
const prone = [];
const proneCuts = [0, 541, 1077, 1672];
for (let i = 0; i < 6; i++) {
  const row = Math.floor(i / 3);
  const col = i % 3;
  costumes.push({ name: id(i), box: [col * 512, row * 512, 512, 512] });
  prone.push({
    name: id(i),
    box: [proneCuts[col], row * 470, proneCuts[col + 1] - proneCuts[col], 470],
    // The pale gloves have similar tones to the ground shadow. Mask below the wrists.
    shadowTop: row === 0 ? 400 : 348,
  });
}

// Mask the outside paper by connectivity. Interior white fur, eyes, and specular
// highlights stay intact. Each sprite gets its own flood, bounded by its crop.
function removePaper(pixels, width, height, ornament, shadowTop = Math.round(height * 0.67)) {
  const total = width * height;
  const queue = new Uint32Array(total);
  let end = 0;
  function visit(index) {
    const p = index * 4;
    if (!pixels[p + 3]) return;
    const r = pixels[p], g = pixels[p + 1], b = pixels[p + 2];
    const paper = r >= 217 && g >= 202 && b >= 180 && r - g < 37;
    // Painted shadows are muted pink or tan and start in the lower third of each cell.
    const shadow = index >= shadowTop * width && r > 120 && b > 90 && r - g < 66 && r >= g && Math.abs(g - b) < 34;
    if (!paper && !shadow) return;
    pixels[p + 3] = 0;
    queue[end++] = index;
  }
  // The outer corners of the weapon sheets carry a small decorative border.
  if (ornament) {
    for (let dy = 0; dy < 100; dy++) {
      for (let dx = 0; dx < 100 - dy; dx++) {
        const x = ornament.right ? width - 1 - dx : dx;
        const y = ornament.bottom ? height - 1 - dy : dy;
        pixels[(y * width + x) * 4 + 3] = 0;
      }
    }
  }
  for (let x = 0; x < width; x++) {
    visit(x);
    visit(total - 1 - x);
  }
  for (let y = 0; y < height; y++) {
    visit(y * width);
    visit((y + 1) * width - 1);
  }
  for (let i = 0; i < end; i++) {
    const index = queue[i];
    if (index >= width) visit(index - width);
    if (index < total - width) visit(index + width);
    if (index % width) visit(index - 1);
    if ((index + 1) % width) visit(index + 1);
  }
}

function sprite(image, { box, ornament, shadowTop, outline }, matte) {
  const [x, y, w, h] = box.map(Math.round);
  const crop = createCanvas(w, h);
  const ctx = crop.getContext('2d');
  if (outline) {
    ctx.beginPath();
    for (const [px, py] of outline) ctx.lineTo(px-x,py-y);
    ctx.closePath();
    ctx.clip();
  }
  ctx.drawImage(image, x, y, w, h, 0, 0, w, h);
  const bitmap = ctx.getImageData(0, 0, w, h);
  if (matte) {
    removePaper(bitmap.data, w, h, ornament, shadowTop);
    ctx.putImageData(bitmap, 0, 0);
  }
  let left = w, top = h, right = -1, bottom = -1;
  for (let p = 3; p < bitmap.data.length; p += 4) {
    if (bitmap.data[p] < 24) continue;
    const column = (p >> 2) % w, row = Math.floor((p >> 2) / w);
    left = Math.min(left, column);
    right = Math.max(right, column);
    top = Math.min(top, row);
    bottom = Math.max(bottom, row);
  }
  if (right < left) throw new Error('Empty art crop at ' + box.join(','));
  const result = createCanvas(right - left + 1, bottom - top + 1);
  result.getContext('2d').drawImage(crop, -left, -top);
  return result;
}

// The braided knots sit on the temples, in front of the fringe. Register
// them once on the fringe sprite so the icon, portrait and resting pose agree.
function cherryKnots(fringe, board) {
  const ctx = fringe.getContext('2d');
  const knots = [
    ['M530 483 H628 C654 491 666 512 653 540 Q658 562 635 573 C624 625 570 648 527 592Z', -527],
    ['M981 482 H880 C857 488 845 509 855 537 Q850 560 873 575 C882 624 936 642 980 596Z', -576],
  ];
  for (const [shape,x] of knots) {
    ctx.save();
    ctx.translate(x,-466);
    ctx.clip(new Path2D(shape));
    ctx.drawImage(board,0,0);
    ctx.restore();
  }
}

async function modified(filename) {
  try {
    return (await stat(filename)).mtimeMs;
  } catch (error) {
    if (error.code === 'ENOENT') return 0;
    throw error;
  }
}

const dyes = [
  ['2c111e','63232a','ac5135','ec9858','ffe6b2'],
  ['331837','6d368b','b466d3','efa2fd','fff4ff'],
  ['652318','af4521','f08a20','ffd563','fffbdc'],
  ['442742','91738d','cebfd3','f7f6ff','ffffff'],
  ['23204c','4a5198','74a1e1','b1e4ff','faffff'],
  ['180e34','341e6b','5c43a0','946dda','eee3ff'],
].map(row => row.map(color => [0,2,4].map(i => parseInt(color.slice(i,i+2),16))));

export async function buildHeadLayers(target) {
  const scriptTime = await modified(script);
  await mkdir(target, { recursive:true });
  async function layers(sheet, entries, tint = false) {
    const filename = path.join(source, 'doll', sheet + '.png');
    const changed = Math.max(scriptTime, await modified(filename));
    const painted = sheet==='curls';
    let board;
    for (const [key,box,outline] of entries) {
      const mid = painted ? {'02':165,'04':200,'06':110}[key.slice(-2)] : 0;
      let cropped;
      for (let variant=0; variant<(tint ? dyes.length : 1); variant++) {
        const name = key+(tint ? '-'+id(variant) : '');
        const destination = path.join(target, name+'.webp');
        if (await modified(destination) >= changed) continue;
        board ??= await loadImage(filename);
        if (!cropped) {
          cropped = sprite(board, {box,outline}, false);
          if (key==='bangs-04') cherryKnots(cropped,board);
        }
        const width = Math.min(painted ? 460 : 360, cropped.width);
        const c = createCanvas(width, Math.round(width*cropped.height/cropped.width));
        const ctx = c.getContext('2d');
        ctx.drawImage(cropped,0,0,width,c.height);
        // Keep the hand-painted two-tone highlights in each cut's native dye.
        if (tint && !(painted && key.endsWith('-'+id(variant)))) {
          const pixels = ctx.getImageData(0,0,width,c.height);
          const palette = dyes[variant];
          const data = pixels.data;
          for (let j=0;j<data.length;j+=4) {
            if (!data[j+3]) continue;
            // The pale pink and dark violet cuts have different midtones.
            // Normalize the same way for the fringe and the swinging back.
            const l = data[j]*.32 + data[j+1]*.48 + data[j+2]*.2;
            const v = painted ? (l<mid ? 2*l/mid : 2+2*(l-mid)/(255-mid))
              : Math.max(0,(data[j+1]-50)/51.25);
            const k = Math.min(3,Math.floor(v));
            for (let ch=0;ch<3;ch++) data[j+ch] = palette[k][ch]*(1-v+k)+palette[k+1][ch]*(v-k);
          }
          ctx.putImageData(pixels,0,0);
        }
        const temp = destination+'.'+process.pid+'.tmp';
        await writeFile(temp,c.encodeSync('webp',91));
        await rename(temp,destination);
      }
    }
  }
  const tiles = Array.from({length:6},(_,i) => [512*(i%3),i<3?0:512,512,512]);
  await layers('hats',tiles.map((box,i)=>['hats-'+id(i),box]));
  await layers('bangs',[
    ['bangs-01',[0,120,416,445]],['bangs-03',[830,120,424,445]],['bangs-05',[410,658,421,464]],
  ],true);
  await layers('rear',[
    ['rear-01',[20,63,393,360]],['rear-03',[821,40,433,392]],['rear-05',[450,620,360,343]],
  ],true);
  // The tips of the waves and twin tails share a staggered gutter.
  await layers('curls',[
    ['bangs-02',[0,0,518,418]],['bangs-04',[518,0,502,418]],['bangs-06',[1020,0,516,418]],
    ['rear-02',[0,418,515,606],[[0,418],[494,418],[494,820],[515,820],[515,1024],[0,1024]]],
    ['rear-04',[494,418,526,470],[[494,418],[1020,418],[1020,888],[515,888],[515,820],[494,820]]],
    ['rear-06',[1020,418,516,606]],
  ],true);
}

export async function buildArt() {
  const scriptTime = await modified(script);
  const doll = path.join(output, 'doll');
  await buildDoll(path.join(source, 'doll'), doll, scriptTime, modified, sprite, dyes);
  await buildHeadLayers(doll);
  // Decode at most one large board at a time and skip unchanged outputs on dev restarts.
  async function exportSheet(sourceName, folder, slices, matte = false, extension = '.png') {
    const input = path.join(source, sourceName + extension);
    const target = path.join(output, folder);
    const changed = Math.max(scriptTime, (await stat(input)).mtimeMs);
    await mkdir(target, { recursive: true });
    let image;
    for (const slice of slices) {
      const destination = path.join(target, slice.name + '.webp');
      if ((await modified(destination)) >= changed) continue;
      image ??= await loadImage(input);
      const canvas = slice.box ? sprite(image, slice, matte) : createCanvas(image.width, image.height);
      if (!slice.box) canvas.getContext('2d').drawImage(image, 0, 0);
      const temp = destination + '.' + process.pid + '.tmp';
      await writeFile(temp, await canvas.encode('webp', slice.box ? 94 : 90));
      await rename(temp, destination);
    }
  }

  await exportSheet('../market/gender-card','market',[{name:'gender-card'}]);
  await exportSheet('../../web/vip-card','market',[{name:'vip-card'}],false,'.svg');
  await exportSheet('../market/rename-card','market',[{name:'rename-card'}],false,'.svg');
  await buildHalos(output);
  await exportSheet('../ultimate/dawn','stage',[{name:'fury-dawn'}]);
  await exportSheet('../meadow/field','stage',[{name:'01-meadow'}]);
  const guards=['acorn','berry','dew','sun'];
  for (const pose of [0,1]) {
    const cuts=[0,440,865,1324,1774];
    await exportSheet('../meadow/guard','mob',guards.map((guard,i)=>({
      name:'meadow-'+guard+(pose?'-act':''),
      box:[cuts[i],pose?443:0,cuts[i+1]-cuts[i],pose?444:443],
    })));
  }
  await exportSheet('../farm/meadow','farm',[{name:'meadow'}]);
  for (const sheet of ['plants','produce','tools']) {
    const names=['hoe','seed','water','fertilizer','basket','shop','barn','pet','friends','log','sprout','young'];
    const ys=sheet==='plants'?[0,358,699,1086]:[0,368,716,1086];
    await exportSheet('../farm/'+sheet,'farm',Array.from({length:12},(_,i)=>{
      const row=Math.floor(i/4),col=i%4;
      const xs=sheet==='tools'?[0,row===2?399:370,702,1069,1448]:[0,362,717,1084,1448];
      return {name:sheet==='tools'?names[i]:sheet+'-'+i,
        box:[xs[col],ys[row],xs[col+1]-xs[col],ys[row+1]-ys[row]]};
    }));
  }
  await buildFarm(output);
  await exportSheet('scenes/bamboo-moon', 'dock', [{ name: 'bamboo-moon' }]);
  await exportSheet('v15/bellbridge-night', 'stage', [{ name: '02-night' }]);
  await exportSheet('v15/gatekeeper', 'boss', [{ name: '02-night', box: [0, 0, 1254, 1254] }]);
  await exportSheet('v15/relics', 'relic', [
    ...rows(['01', '02', '03'], [0, 512, 1024, 1536], 0, 488),
    ...rows(['04', '05', '06'], [0, 512, 1024, 1536], 488, 1024),
  ]);
  await exportSheet('screens/01-winter', '', [{ name: 'town' }]);
  await exportSheet('bloom/meadow', '', [{ name: 'sky-garden' }]);
  await exportSheet('bloom/friends', '', [{ name: 'summer-friends' }]);
  const frames = [
    ['move',0,310,[0,330,630,984,1278,1619]],
    ['attack',314,645,[0,311,645,967,1270,1619]],
    ['hit',647,971,[0,328,636,965,1275,1619]],
  ];
  await exportSheet('bloom/guardians','boss',frames.flatMap(([pose,top,bottom,edges]) =>
    rows(['01','02','03','04','05'].map(key=>key+'-'+pose),edges,top,bottom)));
  await exportSheet('components/star-title', '', [{ name: 'logo' }]);
  await exportSheet('components/06-dock', 'dock', [
    ...rows(['shop', 'bag', 'outfit'], [0, 512, 1024, 1536], 0, 512),
    ...rows(['pet', 'forge', 'team'], [0, 512, 995, 1536], 512, 1024)
  ]);
  const cuts = [0, 312, 624, 939, 1254];
  await exportSheet('components/07-pack', 'pack', [
    ...rows(['ruby','sapphire','violet','jade'], cuts, 0, 312),
    ...rows(['pendant','wedding','rank','phoenix'], cuts, 312, 625),
    ...rows(['gift','egg01','egg02','crystal'], cuts, 625, 942),
    ...rows(['stone','shard','pink','blue'], cuts, 942, 1254),
  ]);
  await exportSheet('components/01-menu', 'ui', menu);
  await exportSheet('components/02-battle', 'ui', battle);
  await exportSheet('components/03-costumes', 'hero', costumes);
  await exportSheet('components/04-gear', 'offhand', rows(['01', '02'], [0, 384, 768], 512, 1024));
  await exportSheet('components/04-gear', 'pet', rows(['01', '02'], [768, 1152, 1536], 512, 1024));
  await exportSheet('growth/pose/01', 'prone', prone, true);
  // Incremental builds may still contain the old wardrobe grid crops.
  for (const i of [0,1,2,3,4,5]) for (const part of [0,1,2,3]) {
    await rm(path.join(output,'costume',id(i)+'-'+id(part)+'.webp'),{force:true});
  }
  await exportSheet('screens/10b-skills', 'skill', [
    { name: '01', box: [1179, 426, 112, 111] },
    { name: '02', box: [1175, 244, 115, 113] },
    { name: '03', box: [1303, 244, 113, 113] },
    { name: '04', box: [1430, 244, 113, 113] },
    { name: '05', box: [981, 414, 114, 110] },
  ]);
  await exportSheet('screens/02-bag', 'ui', [
    { name: 'bell', box: [618, 254, 128, 122] },
    { name: 'hourglass', box: [1199, 547, 127, 108] },
    { name: 'lantern', box: [1199, 311, 127, 111] },
  ]);

  // Front views only. The heights of the bosses vary considerably between boards.
  const modelCuts = [[568, 602], [526, 597], [581, 540], [540, 570], [560, 610], [546, 590], [545, 586], [608, 625]];
  for (const [i, [width, split]] of modelCuts.entries()) {
    const name = id(i);
    if(i) await exportSheet('models/' + name, 'boss', [{ name, box: [0, 0, width, split] }], true);
    await exportSheet('models/' + name, 'mob', [{ name, box: [0, split, width, 1024 - split] }], true);
    for (const stage of [1, 2]) {
      const level = name + '-' + stage;
      await exportSheet('stages/' + level, 'stage', [{ name: level }]);
    }
  }

  const dividers = [492, 489, 478, 478, 474, 468];
  for (const [i, split] of dividers.entries()) {
    const forms = [], effects = [];
    for (let j = 0; j < 6; j++) {
      const name = id(i) + '-' + id(j);
      const col = j % 3;
      const x = [19, 523, 1031][col];
      const right = [503, 1011, 1517][col];
      const top = j < 3 ? 19 : split + 6;
      const bottom = j < 3 ? split - 6 : 1005;
      const ornament = col === 1 ? null : { right: col === 2, bottom: j >= 3 };
      forms.push({ name, box: [x, top, right - x, bottom - top], ornament });
      const boundaries = [0, 502, 992, 1536];
      effects.push({ name, box: [boundaries[col], j < 3 ? 0 : 440, boundaries[col + 1] - boundaries[col], j < 3 ? 440 : 584] });
    }
    await exportSheet('growth/forms/' + id(i), 'weapon', forms, true);
    await exportSheet('growth/vfx/' + id(i), 'vfx', effects);
  }
  await buildTwilightArt(output);
  await buildRelics(output);
  await (await import('./build-market-art.mjs')).buildMarketArt(output);
  await (await import('./build-supplies-art.mjs')).buildSuppliesArt(output);
  await (await import('./build-pets.mjs')).buildPets(output);
  await (await import('./build-fashion.mjs')).buildFashion(output);
  await buildBeasts(output);
  await buildFlowerStag(output);
  await buildAtlas(output);
  const bottle = path.join(output,'pack/xp.webp');
  if(await modified(bottle) < scriptTime) {
    const cv=createCanvas(192,192), c=cv.getContext('2d');
    c.translate(96,100);
    c.rotate(.28);
    const grad=(a,b,...colors)=>{
      const g=c.createLinearGradient(0,a,0,b);
      colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
      return g;
    };
    const shape=(points,fill,stroke='#492056',width=5)=>{
      c.beginPath();
      for(const [x,y] of points) c.lineTo(x,y);
      c.closePath(); c.fillStyle=fill; c.fill();
      c.lineJoin='round'; c.lineWidth=width; c.strokeStyle=stroke; c.stroke();
    };
    shape([[-19,-49],[19,-49],[20,-29],[52,-7],[60,34],[34,69],[0,78],[-34,69],[-60,34],[-52,-7],[-20,-29]],
      grad(-40,79,'#6bcfff','#f6fffd','#37eceb','#6c72ee'));
    shape([[-46,6],[-20,-1],[17,9],[46,1],[51,31],[28,61],[0,69],[-31,60],[-51,29]],
      grad(0,68,'#e9ffff','#a977ff','#6922d8','#ff82fa'),'#fff7eb',3);
    shape([[-25,-83],[25,-83],[17,-58],[-17,-58]],grad(-83,-58,'#ffdb8b','#91401f'));
    shape([[-31,-65],[28,-65],[32,-48],[0,-39],[-32,-48]],grad(-65,-39,'#fffbd2','#ffce33','#fd6e0c'));
    shape([[-3,-17],[6,11],[32,20],[6,31],[-3,54],[-12,31],[-35,20],[-12,11]],
      grad(-17,54,'#fff895','#fff','#ffc946'),'#fee871',3);
    shape([[-50,7],[-42,-7],[-26,-14],[-37,10],[-42,30]],'#fff','white',1);
    await writeFile(bottle,await cv.encode('webp',94));
  }
}

if (process.argv[1] === script) await buildArt();
