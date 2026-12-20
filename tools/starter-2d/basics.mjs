import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas';
import { readFile, writeFile } from 'node:fs/promises';
import { require } from 'tsx/cjs/api';
import { buildPortrait } from './salon.mjs';

const { defaultIds }=require('../../assets/scripts/online/look.ts',import.meta.url);
const { mapleId }=require('../../assets/scripts/online/fashion.ts',import.meta.url);
const { cutouts }=require('../../web/basic-art.ts',import.meta.url);

// Source outlines are in the original artist's coordinates. Hair, eyes and
// shirt are independent even when all three came from one illustration.
const patterns={
  [defaultIds.male]:{
    chin:[384,598,.54], eyes:[[273,466,55,48],[450,465,67,49]], shade:'#272036',
    fringe:'M70 0H735V422L627 450Q617 407 570 431Q544 479 530 489L538 453L519 467Q539 428 498 373Q492 404 475 412Q493 384 457 328Q450 381 417 393Q442 364 409 281Q399 353 416 389Q388 378 374 329Q369 385 392 413L359 380L384 428Q357 425 336 397L352 431Q314 410 305 354L318 419Q279 386 277 305Q251 360 274 406Q252 390 239 351Q222 396 236 420L216 396Q212 438 222 454L215 449L219 484L86 476Z',
    face:'M231 425Q278 412 306 439L322 454L390 449Q428 395 498 425L519 462L511 489L544 498L557 521Q494 606 377 600Q237 599 220 520L217 461Z',
    brows:['M230 395Q257 376 303 398Q246 387 226 405Z','M410 395Q448 366 509 398Q461 384 410 395Z'],
    hairBack:'M161 339Q351 93 605 273L623 419Q580 399 550 447L228 437Z',
    chest:[309,591,151,183,'M365 593L408 592L412 604Q459 608 456 649L435 676L453 757Q390 782 316 758L336 659L330 631L358 604Z'],
    hem:[308,744,152,100,'M323 746H446L453 830Q422 842 387 834L382 820L377 836L308 839Z'],
    armL:[224,568,142,152,'M238 569L280 578L294 658L340 612L366 610L349 636L333 696L319 694L298 713H222Z'],
    armR:[410,602,83,224,'M410 607Q463 608 469 646L489 685L491 826H447L451 768L439 712L432 692L429 641Z'],
    legL:[276,819,103,190,'M325 820L374 821L346 959L359 1008L275 1009Z'],
    legR:[385,820,74,189,'M394 820H446L458 1009H386L409 936Z'],
    row:0,
  },
  [defaultIds.female]:{
    chin:[1111,607,.54],eyes:[[1005,478,57,47],[1177,477,65,48]],shade:'#603728',
    fringe:'M810 40H1460V451L1326 514Q1334 436 1294 441Q1308 602 1167 639Q1259 593 1247 447Q1201 432 1163 345L1190 425Q1139 382 1111 306L1139 426Q1101 383 1083 286Q1088 380 1109 428Q1044 427 1032 310L1040 428Q1005 406 1013 305L1003 425Q968 391 982 306Q958 382 959 437L944 415Q940 501 985 559Q916 538 895 444L828 523Z',
    hairBack:'M833 260L1400 200L1440 684L1191 669L1154 617L1093 617L1056 623L1024 665L822 678Z',
    cutBack:'M950 348L1295 382Q1306 563 1176 636Q1228 629 1250 609Q1229 681 1050 661L1003 634L1018 632Q925 530 950 348Z',
    face:'M948 449Q996 420 1052 436L1113 435L1222 426Q1262 491 1232 550Q1202 600 1117 604L1060 598L1034 592L1013 568L990 558L968 528Z',
    brows:['M953 408Q986 371 1040 401Q991 390 953 408Z','M1115 396Q1153 359 1204 402Q1157 380 1115 396Z'],
    chest:[1041,601,142,169,'M1096 604H1129L1138 616L1161 629L1153 684L1178 751Q1111 774 1046 751L1069 690L1065 651L1090 618Z'],
    hem:[1025,735,174,86,'M1053 737H1169L1196 795Q1105 835 1026 793Z'],
    armL:[993,564,104,155,'M1000 564L1046 604L1050 650L1071 624L1093 618L1076 640L1070 689L1059 710L1034 717L1015 640L1004 623L1007 602L1001 580Z'],
    armR:[1135,609,94,218,'M1136 614L1175 627L1196 679L1228 817L1206 827L1188 803L1154 709L1150 682L1148 642Z'],
    legL:[1031,797,81,210,'M1056 797L1108 799L1081 924L1096 1006H1031Z'],
    legR:[1112,797,74,210,'M1121 801L1173 799L1184 1006H1113L1138 926Z'],
    row:271,
  },
  [mapleId]:{
    chin:[158,318,1.04],eyes:[[106,258,23,25],[191,257,29,26]],shade:'#946142',
    fringe:'M13 8H376V276L259 267Q252 292 232 300Q255 322 222 342L208 336Q204 318 224 316Q190 297 227 264L229 228L118 225L79 239L89 270Q79 290 102 308Q111 337 79 334L73 319L84 311Q48 291 65 259L29 240Z',
    hairBack:'M17 12H372V358L263 340L243 278L207 309L87 304L18 239Z',
    face:'M83 244L104 232L174 229L225 233L217 270L204 296L207 306Q162 331 102 311L93 281Z',
    brows:['M88 237Q102 226 120 235Q96 233 88 237Z','M167 232Q192 222 211 237Q192 229 167 232Z'],
    chest:[124,313,77,89,'M148 317H170L172 321L191 326L197 395L128 397L132 328L142 323Z'],
    hem:[114,381,98,82,'M133 381H189L212 455L162 461L114 456Z'],
    armL:[103,322,36,105,'M133 326L139 336L134 384L124 425H103L115 380Z'],
    armR:[184,322,39,105,'M185 326L194 329L220 422H202L189 385Z'],
    legL:[128,450,36,96],legR:[163,450,36,96],
    row:542,
  },
};

function context(w,h) {
  const c=createCanvas(w,h).getContext('2d');
  c.imageSmoothingQuality='high';
  return c;
}
function crop(c,img,[x,y,w,h,path],[u,v,a,b]) {
  c.save();
  c.beginPath();c.rect(u,v,a,b);c.clip();
  c.translate(u,v);c.scale(a/w,b/h);c.translate(-x,-y);
  if(path) c.clip(new Path2D(path));
  c.drawImage(img,0,0);
  c.restore();
}

// Feather the colour transition at the forehead, keeping eye highlights sharp.
function facePlate(source,p) {
  const [x,y,k]=p.chin;
  const plate=context(244,252);
  plate.translate(102,249);plate.scale(k,k);plate.translate(-x,-y);
  const mask=new Path2D(p.face);
  plate.save();plate.clip(mask);plate.drawImage(source,0,0);plate.restore();
  // Soften inwards only, without pulling locks or outlines into the skin.
  plate.globalCompositeOperation='destination-out';
  for(let radius=1;radius<=9;radius++) {
    plate.lineWidth=2*radius/k;
    plate.globalAlpha=1/(radius+1);
    plate.stroke(mask);
  }
  return plate.canvas;
}

async function head(file,dyes,id,p,source,stand,faceSource=source) {
  const [x,y,k]=p.chin;
  const atlas=context(644,724);
  const frames={bangs:[0,0,392,360],rear:[0,364,392,360],face:[396,0,244,252],
    eyes:p.eyes.map(([ex,ey,rx,ry],i)=>[102+(ex-x)*k,249+(ey-y)*k,i?1:-1,rx*k,ry*k])};
  for(const [part,ox,oy] of [['rear',178,310],['bangs',178,310],['face',102,249]]) {
    const [u,v,w,h]=frames[part];
    atlas.save();
    atlas.beginPath();atlas.rect(u,v,w,h);atlas.clip();
    atlas.translate(u+ox,v+oy);
    if(part==='face') {
      // Continue both cheeks under the side locks. The removed fringe or a
      // raised hand must not reappear when this eye style is worn separately.
      const wash=atlas.createRadialGradient(0,-85,20,0,-73,99);
      wash.addColorStop(0,'#ffe3ca');wash.addColorStop(.74,'#ffe1d0');wash.addColorStop(1,'#f9aa99');
      atlas.fillStyle=wash;atlas.strokeStyle='#ad5b50';atlas.lineWidth=1.15;
      crop(atlas,stand,[540,417,92,116,'M544 479Q570 395 621 432L632 491L571 535L539 519Z'],[79,-94,50,61]);
      atlas.beginPath();atlas.moveTo(-87,-74);
      atlas.bezierCurveTo(-91,-225,103,-213,96,-78);
      atlas.bezierCurveTo(103,-24,52,0,0,0);
      atlas.bezierCurveTo(-56,0,-88,-18,-87,-74);
      atlas.fill();atlas.stroke();
      atlas.drawImage(facePlate(faceSource,p),-102,-249);
    }
    atlas.scale(k,k);atlas.translate(-x,-y);
    const mask=new Path2D(part==='rear'?p.hairBack:p.fringe);
    if(part!=='face') {
      atlas.save();atlas.clip(mask);atlas.drawImage(source,0,0);atlas.restore();
    }
    if(part==='rear') {
      // Keep the back silhouette and remove all traces of the original face.
      atlas.fillStyle=p.shade;
      if(p.cutBack) atlas.fill(new Path2D(p.cutBack));
      atlas.save();atlas.clip(mask);atlas.translate(x,y);atlas.scale(1/k,1/k);
      atlas.beginPath();atlas.ellipse(8,-76,100,95,0,0,Math.PI*2);atlas.fill();
      if(p.cutBack) {
        atlas.fillStyle='#764431';
        atlas.beginPath();atlas.ellipse(96,-70,25,34,0,0,Math.PI*2);atlas.fill();
      }
      atlas.restore();
    }
    if(part==='face') {
      atlas.fillStyle=p.shade;
      for(const brow of p.brows) atlas.fill(new Path2D(brow));
    }
    atlas.restore();
  }
  await buildPortrait(file,dyes,id,frames,atlas.canvas);
}

export async function buildBasics(file,dyes) {
  const load=async name=>loadImage(await readFile(new URL('../../art-source/wardrobe/'+name+'.webp',import.meta.url)));
  const [stand,crawl,maple,maleEyes]=await Promise.all(['base/stand','base/crawl','maple-letter/maple-stand','base/male-eyes'].map(load));
  // Overlay the revised eyes only for face generation, never for hair or clothing.
  const maleFace=context(stand.width,stand.height);
  maleFace.drawImage(stand,0,0);
  maleFace.clearRect(216,414,maleEyes.width,maleEyes.height);
  maleFace.drawImage(maleEyes,216,414);
  const save=async (c,key)=>writeFile(file(key),await c.canvas.encode('webp',97));
  for(const [id,p] of Object.entries(patterns)) {
    const src=id===mapleId?maple:stand;
    await head(file,dyes,id,p,src,stand,id===defaultIds.male ? maleFace.canvas : src);
    const body=context(884,680);
    for(const [key,box] of Object.entries(cutouts)) crop(body,src,p[key],box);
    // Separate the supporting arm from the arm that releases the missile.
    const arm=id===mapleId
      ? 'M528 146Q535 128 598 139L605 198L662 207L681 216Q728 199 752 253L748 270H521Z'
      : 'M548 172Q574 166 608 182L606 201L679 213Q737 191 762 246L754 271H541Z';
    body.save();
    body.translate(188-521,258-135);
    body.clip(new Path2D(arm));
    body.drawImage(crawl,-522,-p.row);
    body.restore();
    body.save();body.translate(0,400);
    body.fillStyle=id===mapleId?'#772627':'#f3d2b9';
    body.fill(new Path2D('M523 138L650 165L628 213L585 240L530 248Z'));
    body.clip(new Path2D('M0 0H880V274H0Z'+arm),'evenodd');
    body.drawImage(crawl,0,p.row,crawl.width,274,-522,0,crawl.width,274);
    body.restore();
    await save(body,'silk-'+id);
    if(id!==mapleId) {
      // The smith and shop fitting rails display an equipped-slot icon.
      const icon=context(180,210);
      icon.drawImage(body,...cutouts.hem,24,119,132,76);
      icon.drawImage(body,...cutouts.chest,31,8,118,136);
      icon.drawImage(body,...cutouts.armR,121,14,56,152);
      icon.drawImage(body,...cutouts.armL,0,1,61,99);
      await save(icon,'clothing-'+id);
    } else {
      const pin=context(64,56);
      crop(pin,src,[149,331,27,23,'M150 332H174V353H150Z'],[3,3,58,50]);
      await save(pin,'hats-'+id);
      // Follow the collar and cuffs so that no loose curls, fingers or legs
      // from the standing illustration leak into the clothing thumbnail.
      const icon=context(212,212);
      const jacket='M133 326L147 320L163 330L179 320L194 326L212 397L196 403L213 450Q166 469 113 450L130 403L112 397Z';
      crop(icon,src,[110,319,105,142,jacket],[34,9,144,194]);
      await save(icon,'clothing-'+id);
      for(const [name,rect] of [['bottom',p.hem],['boots',[128,478,71,68]]]){
        const part=context(144,144);
        crop(part,src,rect,[6,10,132,124]);
        await save(part,name+'-'+id);
      }
    }
  }
}
