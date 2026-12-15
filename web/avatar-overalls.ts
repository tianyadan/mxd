import type { Gender } from '../assets/scripts/online/look';
import { skinScale } from './wardrobe-art';
import { farmStride } from './farm-layout';

type Ctx = CanvasRenderingContext2D;
type Fill = string | CanvasGradient;
const outline = '#543339';
const shapes = new Map<string, Path2D>();

// Stand-pose coordinates, 400 × 546. At the farm's displayed height of
// 173 px a half cycle covers 36 px. Keep the supporting boot stationary
// in world space until the other heel lands.
export function farmStep(stride?: number, hatScale = 1) {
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
      x: side * (walking ? 5 : 25) + reach * travel + sway,
      y: (side === 1 ? 536 : 541) - bob - lift,
      lift, travel,
    };
  };
  return { sway, bob, walking, near: foot(-1), far: foot(1) };
}

export function drawOveralls(c: Ctx, gender: Gender, skin: string, step: ReturnType<typeof farmStep>) {
  const skirt = gender === 'female';
  const tint = skinScale[+skin - 1] ?? skinScale[0];
  const skinTone = (r: number, g: number, b: number) =>
    `rgb(${Math.round(r*tint[0])},${Math.round(g*tint[1])},${Math.round(b*tint[2])})`;

  c.save();
  c.translate(196, 0);
  c.scale(-1,1); // The head artwork faces left.
  c.lineJoin = c.lineCap = 'round';
  function satin(y: number, end: number, light: string, mid: string, dark: string) {
    const grad = c.createLinearGradient(0, y, 0, end);
    grad.addColorStop(0, light);
    grad.addColorStop(.5, mid);
    grad.addColorStop(1, dark);
    return grad;
  }
  function paint(d: string, fill: Fill, edge = outline, width = 4) {
    let path = shapes.get(d);
    if (!path) shapes.set(d, path = new Path2D(d));
    if (fill) { c.fillStyle = fill; c.fill(path); }
    if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(path); }
  }
  function stud(x: number, y: number) {
    c.beginPath();
    c.arc(x, y, 6.5, 0, Math.PI*2);
    c.fillStyle = satin(y-6,y+6,'#fffac0','#ffcf4c','#dd661b');
    c.strokeStyle = '#8b4629';
    c.lineWidth = 2.5;
    c.fill(); c.stroke();
  }

  const denim = (top: number, bottom: number) => satin(top,bottom,'#89ebf9','#388cd0','#2c386f');
  function arm(side: number, travel: number) {
    c.save();
    c.translate(side * (step.walking ? 34 : 41), 328);
    c.rotate(-side * .19 + travel * .53);
    // The cuff and hand are on the same forearm, pivoting at the elbow.
    paint('M-14 4 Q-10 -15 7 -12 Q23 -9 20 22 L15 40 Q0 51 -16 37 Z',
      satin(0,42,'#fffdea','#ffe8a0','#ed9941'));
    paint('M-7 0 Q-13 10 -9 19','', '#fff7d1', 5);
    c.translate(0,38);
    c.rotate(-.14 - .18 * Math.abs(travel));
    paint('M-11 -2 L12 0 L13 30 Q21 42 11 51 Q4 57 -6 51 Q-15 45 -11 31 Z',
      satin(5,49,skinTone(238,144,104),skinTone(255,229,199),skinTone(246,164,138)));
    paint('M6 31 Q17 28 17 39 Q15 44 9 43',skinTone(255,202,163),'#9d5745',2.5);
    paint('M-16 -5 Q-4 1 15 -5 L17 8 Q4 15 -16 9 Z', '#fff9dc','#a5693a',3);
    c.restore();
  }
  function leg(side: number, foot: typeof step.near) {
    const hipX = side * (step.walking ? 13 : 22), hipY = 407;
    const dx = foot.x - hipX, dy = foot.y - 40 - hipY;
    const length = Math.hypot(dx,dy);
    // Solve the knee between hip and ankle. Foreshorten the rear leg
    // towards the viewer, bending forward as the toe leaves the soil.
    const bend = Math.sqrt(Math.max(0, 53**2 - length**2/4)) * (.22 + foot.lift/32);
    const kx = dx/2 + bend * dy/length, ky = dy/2 - bend * dx/length;
    c.save();
    c.translate(hipX+kx, hipY+ky);
    c.rotate(-Math.atan2(dx-kx,dy-ky));
    c.scale(1, Math.hypot(dx-kx,dy-ky)/48);
    paint('M-13 -10 Q0 -18 13 -10 L11 58 L-11 58 Z',
      satin(-8,30,skinTone(224,128,98),skinTone(255,209,171),'#fff9db'));
    paint('M-14 18 Q0 23 14 18 L14 27 Q0 31 -14 27 Z','#fffefa','#c68e68',2);
    c.restore();

    c.save();
    c.translate(hipX,hipY);
    c.rotate(-Math.atan2(kx,ky));
    c.scale(1, Math.hypot(kx,ky)/48);
    paint('M-18 -7 H18 L12 48 Q0 59 -12 48 Z',satin(30,53,skinTone(232,129,83),skinTone(255,198,148),skinTone(255,223,185)), '', 0);
    paint('M-18 -7 L-12 48 M18 -7 L12 48','',outline,3);
    if (!skirt) {
      paint('M-23 -13 H22 L21 34 Q0 39 -21 32 Z',denim(0,38));
      paint('M-22 24 Q0 31 22 24 L22 38 Q0 45 -22 38 Z','#93e3f4','#344776',3);
    }
    c.restore();

    c.save();
    c.translate(foot.x,foot.y);
    if (!step.walking) c.scale(side,1);
    c.rotate(-foot.travel * foot.lift / 58);
    paint('M-17 -43 H15 Q12 -25 22 -23 Q37 -19 33 -7 Q32 -1 25 0 L-17 0 Q-23 -9 -17 -43 Z',
      satin(-43,-3,'#91442a','#e09036','#773628'));
    paint('M-20 -49 Q-2 -45 17 -49 L19 -36 Q-1 -30 -21 -36 Z','#ffd97c','#843e21',3);
    paint('M-19 -8 Q8 -5 33 -10 Q35 -1 29 0 H0 L-6 -2 L-8 0 H-17 Z','#673a2f');
    paint('M11 -17 Q18 -22 24 -16 M-11 -28 V-21 M2 -27 L12 -30','', '#ffdfa4', 3.5);
    c.restore();
  }

  arm(1,step.far.travel);
  leg(1,step.far);
  leg(-1,step.near);
  c.save();
  if (step.walking) c.scale(.9,1);
  paint('M-32 314 Q-49 318 -41 359 L-35 401 Q0 417 35 401 L41 357 Q49 314 24 310 L10 288 H-17 Z',
    satin(309,379,'#f09344','#fff9ca','#efaa49'));
  if (skirt) {
    paint('M-34 391 Q-47 405 -66 439 Q-57 454 -44 449 Q-30 462 -16 453 Q0 465 16 453 Q32 462 44 449 Q57 454 66 439 L34 391 Z',
      '#ffefbb');
    paint('M-35 387 Q-47 410 -64 432 Q-30 451 0 442 Q34 452 64 432 L35 387 Z',denim(395,446));
    paint('M-23 408 L-35 433 M18 409 L28 435 M-4 410 L-7 436','','#85e0ed',5);
  } else {
    paint('M-38 386 H38 L43 418 Q0 427 -43 418 Z',denim(390,420));
  }
  paint('M-37 318 L-23 315 L-16 344 H16 L23 315 L37 318 L30 350 L39 395 Q0 410 -39 395 L-30 350 Z',
    denim(330,402),'#273863');
  paint('M-24 363 H24 V382 Q0 402 -24 382 Z', '#246bae','#f2d584',2.5);
  paint('M0 386 Q-17 385 -17 370 Q-4 368 0 379 Q2 365 17 367 Q15 385 0 386 Z', '#c1f342','#386846',2.5);
  stud(-23,348); stud(23,348);
  // Tied kerchief and folded denim collar frame the player's own chin.
  paint('M-34 306 Q-6 320 33 306 Q32 323 12 327 L31 337 L16 345 L4 332 Q-21 336 -34 306 Z',
    satin(310,342, '#ffca69',skirt?'#ff5770':'#ff6736','#af2436'),'#973330',3);
  paint('M-21 316 Q0 324 17 317','','#fff2ab',3);
  c.restore();
  arm(-1,step.near.travel);
  c.restore();
}
