import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas';

// Cell extents in the two original transparent paintings. Origins are actual
// anatomical pivots in the same pixel space, not centres of bounding boxes.
// The outline of the wide skirt passes the wrists, so its gutters are curved.
const cuts = {
  male: {
    head:     [0, 76, 0, 568, 426, 344, 397, 'M76 0H568V426H383L380 360Q352 382 318 394L312 426H76Z'],
    outfit:   [0, 193, 433, 469, 817, 334, 640],
    armL:     [0, 15, 465, 177, 767, 134, 511],
    armR:     [0, 478, 465, 629, 767, 514, 511],
    legL:     [0, 176, 820, 309, 1196, 266, 853],
    legR:     [0, 364, 820, 496, 1196, 405, 854],
    prone:    [1, 41, 42, 754, 351, 568, 132,'M41 241H246V42H754V351H41Z'],
    heel:     [1, 41, 42, 250, 260, 211, 243],
    greeting: [1, 316, 450, 603, 638, 371, 495,'M316 450H490L552 480H603V638H316Z'],
    palm:     [1, 481, 375, 603, 495, 520, 464, 'M481 375H603V490L481 461Z'],
  },
  female: {
    head:     [0, 686, 6, 1242, 438, 974, 398, 'M686 6H1242V438H1017L1004 366Q977 385 952 395L949 438H686Z'],
    outfit:   [0, 777, 443, 1171, 827, 966, 587, 'M830 440H1125V595L1171 687V830H777V676L830 581Z'],
    armL:     [0, 652, 465, 817, 768, 765, 516, 'M652 465H817V590L760 690V775H652Z'],
    armR:     [0, 1131, 465, 1303, 760, 1179, 516, 'M1131 465H1303V775H1185L1131 598Z'],
    legL:     [0, 816, 829, 954, 1197, 908, 859],
    legR:     [0, 1002, 829, 1120, 1198, 1049, 860],
    prone:    [1, 767, 38, 1497, 358, 1333, 130,'M767 257H958L974 188L994 150V38H1497V358H767Z'],
    heel:     [1, 767, 38, 996, 280, 943, 250,'M767 38H996V155L984 189L970 278H767Z'],
    greeting: [1, 986, 439, 1261, 635, 1058, 498,'M986 439H1134L1140 479L1211 514H1261V635H986Z'],
    palm:     [1, 1137, 388, 1261, 527, 1174, 497,'M1137 388H1261V527H1207L1137 493Z'],
    curlL:    [1, 264, 655, 593, 1019, 467, 727],
    curlR:    [1, 929, 655, 1230, 1019, 1054, 727],
  },
};

async function readSheets() {
  const sources = ['illustration', 'actions'];
  return Promise.all(sources.map(name => loadImage(new URL('../../art-source/starter-2d/'+name+'.png', import.meta.url))));
}

// Eyelids are painted in the portrait's own UVs. The brow, cheek and mouth
// do not move when the attachment changes. Short strokes at each corner
// remain visible even at party-seat size.
function lids(girl, head, smile) {
  const [ , , , , , cx, cy] = head;
  const x = girl ? 815 : 184, y = 218, w = 235, h = 129;
  const image = createCanvas(w,h), c = image.getContext('2d');
  c.translate(-x,-y);
  function eye(a,b,width,height,rot,flip,mask) {
    c.save();
    c.clip(new Path2D(mask));
    c.translate(a,b);
    c.rotate(rot);
    c.scale(flip*width/80,height/60);
    const skin=c.createLinearGradient(0,-40,0,32);
    skin.addColorStop(0,'#f9c5a9');
    skin.addColorStop(.52,'#ffe7d2');
    skin.addColorStop(.75,'#ffe0c8');
    skin.addColorStop(1,'#fcc9b0');
    c.fillStyle=skin;
    c.fillRect(-90,-80,180,172);
    const shadow=c.createRadialGradient(3,1,0,3,1,39);
    shadow.addColorStop(0,'#f2b296a6');
    shadow.addColorStop(1,'#f3b49300');
    c.fillStyle=shadow;c.fillRect(-56,-60,112,125);
    const path=(d,color)=>{
      c.fillStyle=color;
      c.fill(new Path2D(d));
    };
    path(smile ? 'M-34 13 Q-3 -16 29 2 L44 -2 L34 5 L43 6 Q32 12 22 8 Q-4 -3 -34 13' :
      'M-34 1 Q-8 16 26 3 L44 -5 L36 3 L44 1 L34 8 L37 10 Q-8 25 -34 1', '#6f3023');
    path(smile ? 'M-29 10 Q-5 -10 29 4 Q-4 -4 -29 10' :
      'M-26 6 Q-1 19 32 5 Q-1 24 -26 6', '#46202a');
    path(smile ? 'M-24 -3 Q-3 -18 22 -10 Q-4 -16 -24 -3' :
      'M-22 -8 Q0 -4 26 -11 Q1 -1 -22 -8', '#d58867a4');
    c.restore();
  }
  if (girl) {
    eye(865,304,58,64,-.29,-1,'M829 281Q848 250 884 278L898 308Q898 333 869 335L850 328L836 309L826 307L834 300L824 290L834 292L823 276Z');
    eye(985,272,85,64,-.17,1,'M940 260Q965 222 1000 240L1030 252L1021 255L1037 259L1024 264L1033 272L1019 275Q1003 309 972 305Q945 304 940 260');
  } else {
    eye(235,307,61,59,-.26,-1,'M191 295L202 297L197 282L206 287Q222 265 253 289L265 314Q258 338 238 335Q215 334 206 314L198 311L203 309Z');
    eye(353,274,87,65,-.16,1,'M305 266Q315 235 361 237L384 245L398 246L390 251L404 257L392 261L398 267L385 269Q382 300 357 304Q331 307 318 277L317 267Z');
  }
  return {image, dx:cx-x, dy:cy-y};
}

// Adjacent clothing sprites overlap at the sash and the sock. Their shared
// pivot preserves the painted contour when the two pieces are worn together.
function band(part, top, bottom) {
  const {image,dx,dy}=part;
  const output=createCanvas(image.width,bottom-top);
  output.getContext('2d').drawImage(image,0,-top);
  return {image:output,dx,dy:dy-top};
}

export async function artwork() {
  const sheets = await readSheets();
  const suits = {};
  for(const [suit, table] of Object.entries(cuts)) {
    const parts = suits[suit] = {};
    for(const [label, [page,x,y,right,bottom,cx,cy,clip]] of Object.entries(table)) {
      const image=createCanvas(right-x,bottom-y), c=image.getContext('2d');
      c.translate(-x,-y);
      if (clip) c.clip(new Path2D(clip));
      c.drawImage(sheets[page],0,0);
      // Discard nearly invisible atlas bleed while retaining antialiasing.
      const pixels=c.getImageData(0,0,image.width,image.height);
      for (let i=3;i<pixels.data.length;i+=4) {
        const alpha=pixels.data[i];
        if (alpha<16) pixels.data[i]=0;
        else if (alpha>231) pixels.data[i]=255;
      }
      c.putImageData(pixels,0,0);
      parts[label]={image,dx:cx-x,dy:cy-y};
    }
    const waist=suit==='female'?132:218;
    parts.top=band(parts.outfit,0,waist+6);
    parts.bottom=band(parts.outfit,waist,parts.outfit.image.height);
    delete parts.outfit;
    for (const side of ['L','R']) {
      const full=parts['leg'+side];
      const ankle=suit==='female'?170:177;
      parts['boot'+side]=band(full,ankle,full.image.height);
      parts['leg'+side]=band(full,0,ankle+7);
    }
    parts.closed=lids(suit==='female',table.head,false);
    parts.happy=lids(suit==='female',table.head,true);
  }
  return suits;
}

export function pack(parts, suit) {
  const width=1280, padding=4;
  const tiles = Object.entries(parts).sort(([,a],[,b])=>b.image.height-a.image.height);
  let x=padding, y=padding, bottom=0;
  const boxes = [];
  for(const [name, { image }] of tiles) {
    if (x+image.width+padding>width) {
      x=padding;y=bottom+padding;
    }
    boxes.push({name,image,x,y});
    x+=image.width+padding;
    bottom=Math.max(y+image.height,bottom);
  }
  const canvas=createCanvas(width,bottom+padding);
  const ctx=canvas.getContext('2d');
  const lines=[suit+'.png','size: '+width+','+canvas.height,'filter: Linear,Linear','pma: false'];
  for (const {name,image,x,y} of boxes) {
    ctx.drawImage(image,x,y);
    lines.push(name, '  bounds: '+[x,y,image.width,image.height].join(','));
  }
  return {canvas,atlas:lines.join('\n')+'\n'};
}
