import type { Gender } from '../assets/scripts/online/look';
import { skinScale } from './wardrobe-art';
import { farmStride } from './farm-layout';

type Ctx = CanvasRenderingContext2D;
type Fill = string | CanvasGradient;
const outline = '#63343a', denimEdge = '#29365d';
const shapes = new Map<string, Path2D>();

// Stand-pose coordinates, 400 × 546. A half cycle covers 36 world pixels.
// Travel is linear while planted and eases through the airborne half.
export function farmStep(stride?: number, hatScale = 1, breath = 0) {
  const walking = stride !== undefined;
  const phase = (stride ?? 0) * 2 * Math.PI;
  const sway = 3 * Math.sin(phase);
  const bob = -6 * Math.sin(phase) ** 2;
  const reach = farmStride / 4 * 546 / (173 * hatScale);
  const foot = (side: number) => {
    const t = ((stride ?? 0) + (side === 1 ? .5 : 0)) % 1;
    const swing = Math.max(0, 2 * t - 1);
    const travel = !walking ? 0 : t < .5 ? 1 - 4 * t : -Math.cos(swing * Math.PI);
    const lift = 24 * Math.sin(swing * Math.PI) ** 2;
    return {
      // At contact the boot sits on the travel line. Offset only the
      // lifted foot, so facing can reverse without sliding the planted one.
      x: side * (walking ? .8*lift : 32) + reach * travel + sway,
      y: (side === 1 ? 536 : 541) - bob - lift,
      lift, travel,
    };
  };
  return { sway, bob, walking, breath, near: foot(-1), far: foot(1) };
}

type Step = ReturnType<typeof farmStep>;
type Portrait = { rear:()=>void; front:()=>void };

export function drawOveralls(c: Ctx, gender: Gender, skin: string, step: Step, head: Portrait) {
  const skirt = gender === 'female';
  const tint = skinScale[+skin - 1] ?? skinScale[0];
  const skinTone = (r: number, g: number, b: number) =>
    `rgb(${Math.round(r*tint[0])},${Math.round(g*tint[1])},${Math.round(b*tint[2])})`;
  const shade = skinTone(217,122,97), cheek = skinTone(255,201,164), peach = skinTone(255,235,207);
  const skinEdge = skinTone(144,71,61);
  function gradient(x:number,y:number,u:number,v:number,...colours:string[]) {
    const grad=c.createLinearGradient(x,y,u,v);
    colours.forEach((colour,i)=>grad.addColorStop(i/(colours.length-1),colour));
    return grad;
  }
  function paint(d: string, fill: Fill, edge = outline, width = 2.8) {
    let path = shapes.get(d);
    if (!path) shapes.set(d, path = new Path2D(d));
    if (fill) { c.fillStyle = fill; c.fill(path); }
    if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(path); }
  }
  function stud(x:number,y:number,r:number) {
    c.save();
    c.translate(x,y);
    c.scale(r/7,r/7);
    paint('M-7 0 A7 7 0 1 0 7 0 A7 7 0 1 0 -7 0',
      gradient(2,-7,-3,7,'#fffdb1','#ffcd54','#c46319','#fff289'),'#843922',2);
    paint('M-1 -4 Q2 -6 4 -1','','#fffde3',2.4);
    c.restore();
  }

  function arm(side:number,travel:number) {
    const near=side<0;
    c.save();
    c.translate(side*(step.walking?41:48),near?340:337);
    c.rotate(-side*.18 + travel*.46 + .012*step.breath);
    // Puff sleeve with a gathered shoulder and a double rolled cuff.
    paint('M-22 25 C-24 11 -22 -11 -12 -15 Q-2 -22 12 -13 C21 -7 26 9 23 18 L19 33 Q3 42 -19 33 Z',
      gradient(-4,-16,4,34,'#dc8241','#ffe98b','#fff8c7','#ffc24a','#d77220'));
    paint('M-21 12 Q-19 31 -4 23 L-8 30 Q4 26 11 15 L9 29 L22 20 L18 34 H-18 Z','#bd572974','');
    paint('M-13 7 Q-12 -3 -5 -6 M-13 12 L-13 14','','#fffbdc',4);
    paint('M-16 18 Q-14 26 -10 27 M13 12 Q11 19 8 22','','#cd7629',1.6);
    c.translate(0,33);
    c.rotate(-.13 - .22*Math.abs(travel));
    // Forearm, palm and thumb share the elbow pivot.
    paint('M-14 -7 L-12 26 C-21 39 -15 54 1 54 C17 54 20 39 12 29 L13 -5 Z',
      gradient(0,0,0,53,shade,cheek,peach,cheek,shade),skinEdge);
    paint('M-11 31 Q-12 19 -12 8 L6 9 Q-9 13 -11 31Z',skinTone(235,154,121),'');
    paint('M7 28 C16 25 22 37 16 40 Q11 43 9 37',gradient(8,30,15,40,peach,cheek,shade),skinEdge,2);
    paint('M-8 45 Q-8 49 -5 50 M-1 46 Q-1 50 1 51','',skinEdge,1.5);
    paint('M-19 -8 Q-3 -2 18 -8 L21 5 Q5 15 -20 7 Z',
      gradient(-20,1,19,-2,'#efad5d','#fff1ba','#fffef1','#fff0bd'),'#965029',2.3);
    paint('M-17 2 Q3 8 18 1','','#dc8b38',1.7);
    c.restore();
  }

  function boot(foot:Step['near'],near:boolean) {
    c.save();
    c.translate(foot.x,foot.y);
    if (!step.walking && near) c.scale(.83,1);
    c.rotate(-foot.travel * foot.lift / 54);
    // A folded boot top, curved leather vamp and separate heel and sole.
    paint('M-22 -45 L19 -44 Q17 -29 28 -28 Q44 -26 42 -9 L37 -4 H-21 Q-26 -14 -21 -26 Z',
      gradient(-16,-49,0,-6,'#6c322b','#b45021','#d47824','#ffb14a','#7a3423'));
    paint('M-20 -38 L-11 -37 Q-15 -22 -10 -10 L-21 -9 L-21 -24 Z','#84342b','');
    paint('M8 -29 C2 -19 0 -16 -2 -9 Q12 -6 19 -9 L19 -12 Q15 -22 23 -26 Z','#af481d','');
    paint('M19 -12 Q17 -23 26 -25 Q39 -24 39 -14 Q29 -16 19 -12Z',
      gradient(20,-26,23,-11,'#db7227','#ffc264','#bf561b'),'#944022',1.6);
    paint('M26 -21 Q30 -23 34 -20 M-9 -24 L-10 -19','','#fff0aa',3.1);
    paint('M-23 -12 Q15 -7 40 -14 Q46 -11 40 -4 Q37 0 24 0 H2 L-3 -4 L-7 0 H-21 Z',
      gradient(0,-13,0,0,'#d18649','#783e2e','#482332'),outline,2.6);
    paint('M-20 -9 Q10 -5 40 -11','','#ffd593',2);
    paint('M-24 -56 Q0 -50 21 -56 L23 -40 Q2 -31 -24 -40 Z',
      gradient(-26,-48,19,-48,'#ba5e27','#f7a537','#ffdc71','#fff09d','#d87925'),'#8b4020',2.4);
    paint('M-19 -48 Q-7 -44 18 -48','','#fff0a3',2);
    paint('M-4 -35 L21 -39 L22 -31 L-3 -27 Z','#7e3721','#672b28',1.8);
    paint('M-1 -38 L10 -39 L12 -29 L1 -28 Z','#ffd449','#88381a',2);
    paint('M4 -35 L8 -35 L8 -32 L4 -32Z','#8d341d','');
    c.restore();
  }

  function leg(side:number,foot:Step['near']) {
    const hipX=side*(step.walking?17:25),hipY=409;
    const dx=foot.x-hipX,dy=foot.y-39-hipY;
    const length=Math.hypot(dx,dy);
    // Solve the knee between hip and ankle. The knee bends forward on
    // lift, but the shin must still reach the boot on a planted stride.
    const bend=Math.sqrt(Math.max(0,54**2-length**2/4))*(.17+foot.lift/43);
    const kx=dx/2+bend*dy/length,ky=dy/2-bend*dx/length;
    c.save();
    c.translate(hipX+kx,hipY+ky);
    c.rotate(-Math.atan2(dx-kx,dy-ky));
    c.scale(1,Math.hypot(dx-kx,dy-ky)/48);
    paint('M-16 -5 Q-14 -17 0 -17 Q14 -17 16 -5 L14 54 H-13 Z',
      gradient(-16,-4,14,0,shade,cheek,peach,cheek),skinEdge,2.4);
    paint('M-16 14 Q0 20 16 14 L14 53 H-14 Z',gradient(0,13,0,45,'#fffdf3','#ffe3ae','#d58b52'),'#ad573a',2);
    paint('M-16 19 Q0 25 16 19','','#db8637',3);
    c.restore();
    c.save();
    c.translate(hipX,hipY);
    c.rotate(-Math.atan2(kx,ky));
    c.scale(1,Math.hypot(kx,ky)/48);
    paint('M-20 -9 H21 L15 49 Q0 62 -15 49 Z',gradient(0,29,1,57,shade,cheek,peach),'');
    paint('M-20 -9 L-15 47 M21 -9 L15 47','',skinEdge,2.3);
    if(!skirt) {
      paint('M-24 -13 Q0 -18 24 -11 L28 26 Q24 40 2 40 L-26 31 Z',
        gradient(-23,7,26,14,'#254a87','#3373bf','#60b9ed','#3075b8'),denimEdge);
      paint('M-21 15 L-11 18 L-16 23 M5 24 L22 18 L23 24 Z','#17336991','');
      paint('M-26 23 Q1 30 27 23 L28 38 Q4 46 -27 37 Z',
        gradient(-23,29,26,35,'#5081c5','#8cd3f9','#bcf3ff','#558bd2'),denimEdge,2.5);
      paint('M-24 29 Q3 36 25 29','','#deffff',1.7);
    }
    c.restore();
    boot(foot,side<0);
  }

  function skirtHem() {
    c.save();
    c.translate(0,391);
    c.rotate(-.012*step.sway);
    paint('M-43 0 L-74 52 Q-69 66 -53 63 Q-42 78 -22 71 Q0 85 16 73 Q38 80 47 68 Q65 71 74 56 L43 0 Z',
      gradient(0,55,0,76,'#c77435','#fff2c8','#fff9dc'),'#7a412e');
    paint('M-44 -3 Q-55 18 -76 47 Q-57 66 -30 60 Q-12 72 13 65 Q39 72 75 50 L43 -3 Z',
      gradient(0,0,1,63,'#244381','#2878bf','#6cbfee','#2c65ac'),denimEdge);
    paint('M-32 11 Q-57 36 -54 56 L-42 59 L-39 43 Z M-14 17 L-32 59 L-17 63 Z M18 10 L11 63 L26 65 Z M38 9 L45 57 L56 54 Z',
      '#25498ca8','');
    paint('M-30 19 L-39 43 M-8 22 L-14 49 M24 17 L30 45 M43 17 L54 39','','#9ce0fb',3);
    paint('M-70 44 Q-53 57 -30 53 Q-10 65 12 58 Q39 65 68 48','','#ffe59b',2.6);
    c.restore();
  }

  function bib() {
    // Far strap is foreshortened. The curved bib and off-centre pocket
    // follow the three-quarter view of the eyes, chin and boots.
    paint('M-47 330 Q-41 313 -15 314 H17 Q44 318 50 332 L43 400 Q6 412 -44 399 Z',
      gradient(-7,314,1,380,'#cc7133','#ffbc39','#fff2a0','#ea8633'));
    paint('M-39 320 L-18 317 Q-14 338 -11 351 H23 Q26 334 31 319 L44 325 L39 356 Q50 372 49 402 Q18 421 -48 406 L-47 384 Q-25 361 -39 320Z',
      gradient(-28,398,16,334,'#1e448b','#2270b8','#4ba8e5','#7ad6f6'),denimEdge);
    paint('M-42 379 Q-26 367 -31 336 L-25 341 L-19 362 L-22 356 Q-23 379 -7 400 L-45 397Z',
      '#16336c73','');
    paint('M-22 325 L-17 355 Q5 361 29 355 L36 326 M-28 356 L-36 386 M37 357 Q45 375 45 391','','#ffe39e',1.9);
    paint('M-11 364 Q6 369 33 363 L34 384 Q17 400 -11 385 Z',
      gradient(0,362,1,390,'#1f4787','#3a82c9','#20579f'),'#253263',2.1);
    paint('M-9 372 L-7 384 Q14 396 31 383 L31 372 M-9 365 Q11 370 31 365','','#ffe6a9',1.8);
    paint('M12 387 C0 386 -4 377 -2 373 Q7 371 11 379 Q13 369 26 371 Q27 382 12 387 Z',
      gradient(12,372,13,388,'#ffff83','#b9e633','#3eac56'),'#335c40',1.6);
    paint('M12 386 L19 377 M11 385 L5 378','','#faffbc',1.6);
    stud(-20,352,7);
    stud(36,350,6);
    // Two brass rivets hold down the folded waistband.
    paint('M-47 390 Q-14 400 48 391 L50 405 Q15 420 -49 405 Z',
      gradient(-45,397,49,400,'#214981','#427fcb','#6ac4f9','#2d60a6'),denimEdge,2.4);
    paint('M-44 396 Q-4 405 45 396','','#c6e9f7',1.9);
    stud(-25,400,4);
    stud(37,400,3.8);
  }

  function collar() {
    // Skin extends behind the chin. The lower edge remains inside the
    // kerchief even on the most tilted frame of the walk.
    paint('M-19 301 H16 L20 326 Q1 345 -22 326Z',
      gradient(0,315,0,330,skinEdge,shade,cheek),skinEdge,2.1);
    paint('M-28 314 Q0 333 32 314 L43 327 L25 348 L7 338 L-10 347 L-34 327Z',
      gradient(0,318,0,346,'#cc8641','#fff6ca','#fffbeb'),'#9f5231',2.2);
    paint('M-27 313 Q-1 334 31 315 L35 326 Q11 350 -27 327 Z',
      gradient(0,317,0,337,'#8e2535','#f24331','#ff9d38','#c12a28'),'#993326',2.5);
    paint('M-23 323 Q0 335 27 325','','#fff1a3',2);
    paint('M9 334 Q23 334 28 347 L17 345 L13 353 L5 338 Q-1 354 -16 351 L-12 343 L-20 338 Q-8 330 9 334Z',
      gradient(-8,332,4,353,'#ffb34b','#fa5432','#ac2234'),'#a32f27',2);
    paint('M-2 332 Q5 325 13 332 L12 340 Q5 346 -3 340Z',
      gradient(0,332,0,343,'#fff779','#ffa222','#e56728'),'#963526',2);
  }

  c.save();
  c.lineCap=c.lineJoin='round';
  c.translate(200+step.sway,step.bob);
  // Local +X is forward on the garment patterns. The portrait artwork
  // faces left, so undo the reflection once at the shared jaw socket.
  c.scale(-1,1);
  const lean=step.walking ? -.058+.005*step.sway : -.005*step.breath;
  function chest(draw:()=>void) {
    c.save();
    c.translate(0,405-step.breath);
    c.rotate(lean);
    c.translate(0,-405);
    draw();
    c.restore();
  }
  function jaw(draw:()=>void) {
    c.save();
    c.translate(0,314);
    c.rotate(-lean*.8);
    c.scale(-.95,.95);
    draw();
    c.restore();
  }
  chest(()=>{
    jaw(head.rear);
    arm(1,step.far.travel);
  });
  leg(1,step.far);
  leg(-1,step.near);
  if (skirt) skirtHem();
  else paint('M-48 395 H46 L49 417 Q38 426 9 421 Q-15 432 -50 419Z',
    gradient(0,401,0,424,'#213e77','#428cd0','#2a5997'),denimEdge,2.3);
  chest(()=>{
    bib();
    arm(-1,step.near.travel);
    collar();
    jaw(head.front);
  });
  c.restore();
}
