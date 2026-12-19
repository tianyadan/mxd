import { designs } from '../assets/scripts/online/fashion';
import type { Look } from '../assets/scripts/online/look';
import type { artwork } from './avatar-art';

type Ctx = CanvasRenderingContext2D;
type Layers = ReturnType<typeof artwork>;
type Sprite = (c: Ctx, key: string, x: number, y: number, w: number, h: number) => void;

// All joints are in the 598 × 378 dressing room frame, facing right. The
// lead fist stays planted while the chin, curls and heels move independently.
export const proneAnchor = 370;
export interface ThrowPose { coil:number; extend:number; show:number }
export function pronePose(phase: number, walk: number, pull: number, kick: number, hurt: number, aim: number, guard: number, cast?:ThrowPose) {
  const coil=cast?.coil??0, reach=cast?.extend??0;
  const stride = Math.sin(2 * Math.PI * walk);
  const lift = Math.sin(Math.PI * walk);
  const breath = Math.sin(phase / 390) * (1 - .7 * pull);
  return {
    chinX: proneAnchor - 9 * kick - 6 * hurt + 4 * stride + 4 * pull - 29*coil + 14*reach,
    chinY: 315 - 3 * breath - 5 * lift + 3 * pull - 10 * kick + 3 * hurt - 15*coil - 24*reach,
    tilt: .052 + .014 * breath - .105 * aim + .05 * pull - .12 * kick - .08 * hurt + .032 * stride - .16*coil + .13*reach,
    heel: .04 + .054 * Math.sin(phase / 330) - .32 * stride + .10 * pull - .12 * kick + .20*coil - .33*reach,
    // Fold the trailing leg under the hip on the reach, then push off.
    // These offsets affect only the lower body, never the aiming anchor.
    kneeX: 10 * stride + 10*coil,
    kneeY: 6 * Math.max(0, -stride) + 9*reach,
    hip: -6 * stride - 10*coil + 12*reach,
    shoulder: 3 * breath + 5 * lift - 4 * pull + 6 * kick + 11*coil + 20*reach,
    hand: 13 * stride - 6 * guard,
    raise: 6 * Math.max(0, stride) + 5 * guard,
    tail: .04 * Math.sin(phase / 410) + .09 * stride - .12 * kick + .14*coil - .21*reach,
  };
}
type Pose = ReturnType<typeof pronePose>;

// The sock line, hem and painted floor shadow differ across the seven sheets.
// Use each garment's own seam even when the player mixes two different sets.
// Coordinates refer to the 400 × 150 body art, before applying the joint.
const patterns = [
  { leg:'M0 0H106L116 80L132 125L102 126L75 118L46 109L21 130H0Z', hem:'M126 32H238L239 129L163 135L132 130L107 79Z', floor:132 },
  { leg:'M0 0H105L118 78L134 123L97 127L72 118L47 110L38 135H0Z', hem:'M129 28H236V126L166 138L136 130L112 87Z', floor:135 },
  { leg:'M0 0H99L99 83L110 128L89 125L59 108L39 107L24 130L6 130L3 92Z', hem:'M110 38H235L234 135L148 137L116 132L101 116L96 85Z', floor:136 },
  { leg:'M0 0H102L116 82L131 126L95 129L67 119L42 111L21 130L7 127L5 91Z', hem:'M114 31H238L232 126L172 136L128 125L104 87Z', floor:131 },
  { leg:'M0 0H98L99 85L110 126L94 127L65 116L50 108L23 134H0Z', hem:'M108 29H258V134L167 143L110 135L94 87Z', floor:139 },
  { leg:'M0 0H99L105 89L116 129L93 132L68 120L48 109L26 135H0Z', hem:'M120 32H237V138L135 143L98 104Z', floor:139 },
  { leg:'M0 58H109V117L85 116H0Z', hem:'M123 24H264L262 143L114 149L87 121L105 71Z', floor:145 },
];

const paths = new Map<string, Path2D>();
function shape(d: string) {
  let p = paths.get(d);
  if (!p) paths.set(d, p = new Path2D(d));
  return p;
}

export function drawProneBody(c: Ctx, o: Look, a: Layers, pose: Pose, sprite: Sprite) {
  const shoes = patterns[+o.shoes];
  const bottom = +(o.dress || o.bottom);
  const skirt = patterns[bottom];
  function part(key: string, d?: string) {
    c.save();
    if (d) c.clip(shape(d));
    sprite(c, key, 0, 0, 400, 150);
    c.restore();
  }
  c.save();
  c.translate(199 + pose.hip + pose.kneeX + (bottom < 2 ? 17 : 0) + (o.shoes === '06' ? 7 : 0), 338 - pose.kneeY);
  // The midnight set has straight, overlapping boots, unlike the bent pair.
  c.rotate(pose.heel + (o.shoes === '06' ? .51 : 0));
  c.translate(-119, -101);
  part(a.feet, shoes?.leg);
  c.restore();

  c.save();
  c.translate(185 + pose.hip, 372);
  c.scale(1.04, 1.16);
  c.translate(-120, -(skirt?.floor ?? 140));
  part(a.bottom, skirt?.hem);
  c.restore();

  c.save();
  c.translate(263 + pose.hip * .5, 363 - pose.shoulder);
  c.rotate(-.08);
  c.translate(-205, -129);
  part(a.top, designs[o.dress || o.top] ? undefined : 'M213 38L259 19L293 52L326 118L292 131H215L199 79Z');
  if (a.coat) {
    c.translate(196, 70);
    c.rotate(-.25);
    sprite(c, a.coat, -83, -41, 157, 99);
  }
  c.restore();
}

// Highlight, midtone, reflected light and contour for the six skin washes.
export const skin = [
  ['#fff8e9','#ffdbc6','#e69a83','#723e37'], ['#fff1d9','#ffd0af','#da8970','#733b30'],
  ['#ffe8cb','#f7ba96','#cd765d','#6b372d'], ['#ffdab8','#e8a67d','#ae624f','#5c302a'],
  ['#f3b38d','#c78364','#944b3d','#512824'], ['#d8967b','#9c5f50','#72392f','#401f24'],
] as const;
export const sleeves = [
  ['#ffdf88','#f48129','#9d3721'], ['#b6cb83','#576a3c','#2f3824'],
  ['#ccabfa','#7544b0','#38205a'], ['#ff9364','#a52623','#56152a'],
  ['#ffe5eb','#f48ba4','#963f64'], ['#ffffff','#accaef','#4867a2'],
  ['#9392ce','#383568','#23193c'],
] as const;

// Hands are separate from the flat, extended fingers on the original torso.
// The rear palm goes under the face, the near cuff and curled fist overlap it.
export function drawProneArm(c: Ctx, o: Look, pose: Pose, front: boolean, cuff?: () => void) {
  const [light, mid, shade, ink] = skin[+o.skin - 1]!;
  const top = o.dress || o.top;
  const [rim, cloth, seam] = designs[top]?.dyes ?? sleeves[+top]!;
  function fill(d: string, color: string | CanvasGradient, stroke?: string, width = 3) {
    const path = shape(d);
    c.fillStyle = color;
    c.fill(path);
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke(path);
    }
  }
  function wash(y: number, h: number, a: string, b: string, d: string) {
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, a);
    g.addColorStop(.55, b);
    g.addColorStop(1, d);
    return g;
  }
  c.save();
  c.lineJoin = 'round';
  if (!front) {
    c.translate(410 - pose.hand * .45, 368 - Math.max(0, -pose.hand) * .5);
    fill('M-65 -61L5 -61C24 -58 39 -49 43 -32Q49 -28 44 -18Q46 -7 33 -6Q30 1 11 0L-64 -4Z',
      wash(-53, 54, shade, mid, shade), ink, 4);
    fill('M22 -34Q34 -38 43 -32L43 -29Q36 -34 22 -34M23 -19Q32 -23 45 -19L44 -16Q34 -20 23 -19M16 -9Q24 -11 35 -7L31 -4Z', shade);
    c.restore();
    return;
  }
  c.translate(363 + pose.hand, 374 - pose.raise);
  c.scale(.91,.90);
  // Bent elbow, puff sleeve and a rounded, gold-bound cuff.
  fill('M-113 -67Q-98 -56 -77 -52L-17 -48L-21 -5Q-98 2 -115 -8Q-129 -18 -113 -67Z',
    wash(-58, 56, light, mid, shade), ink, 4);
  fill('M-104 -91Q-142 -93 -147 -61Q-159 -38 -137 -23Q-136 -6 -112 -8Q-105 -1 -88 -7L-66 -57Q-73 -82 -104 -91Z',
    wash(-92, 88, rim, cloth, seam), seam, 4);
  fill('M-141 -56Q-134 -86 -108 -85Q-131 -80 -141 -56M-141 -44Q-134 -32 -107 -25Q-135 -24 -141 -44', rim);
  fill('M-91 -75Q-125 -49 -112 -12Q-129 -52 -91 -75M-128 -16Q-108 -34 -85 -28Q-110 -31 -128 -16', seam);
  fill('M-129 -11Q-145 -13 -141 -26Q-153 -34 -142 -46Q-149 -59 -131 -64Q-134 -79 -117 -79Q-113 -97 -93 -85L-87 -75Q-106 -72 -113 -59Q-131 -42 -120 -14Z',
    wash(-78, 56, '#fffee8','#fff6e9',rim), seam, 2.4);
  fill('M-145 -39Q-135 -42 -128 -38Q-139 -39 -142 -34M-132 -62L-119 -55L-126 -64M-118 -77L-111 -67L-112 -78', rim);
  fill('M-67 -61Q-50 -57 -39 -49L-45 -1Q-64 3 -81 -3Q-93 -36 -67 -61Z',
    wash(-57, 58, rim, cloth, seam), seam, 4);
  fill('M-64 -61Q-89 -37 -77 -3L-66 -2Q-75 -30 -54 -56Z',
    wash(-62, 64, '#fffde5','#ffca58','#bd642a'), '#753b21', 2);
  fill('M-56 -48Q-39 -52 -34 -38L-38 -18Q-31 -3 -47 -2L-57 -4Q-66 -15 -58 -23Q-68 -36 -56 -48Z',
    wash(-47, 48, '#fffeed','#fff2db',rim), seam, 2);
  if (cuff) cuff();
  else {
    fill('M-99 -59L-93 -45L-79 -40L-92 -34L-96 -20L-104 -34L-115 -37L-104 -44Z',
      wash(-59, 39, '#fffde9','#ffe783','#e58a30'), '#843e26', 2);
    fill('M-102 -39L-98 -47L-94 -39L-97 -33Z', rim);
  }
  c.scale(.95,.91);
  const palm = c.createRadialGradient(6, -54, 4, 0, -37, 46);
  palm.addColorStop(0, light);
  palm.addColorStop(.62, mid);
  palm.addColorStop(1, shade);
  fill('M-50 -46Q-46 -65 -23 -68C-4 -79 26 -71 32 -53Q47 -44 39 -29Q44 -14 28 -10Q19 3 -3 1L-34 -2Q-55 -5 -50 -46Z',
    palm, ink, 4.5);
  fill('M-31 -55Q-15 -72 7 -65Q-12 -66 -31 -55M28 -46Q37 -42 35 -34Q31 -42 28 -46', light);
  fill('M8 -48Q14 -55 31 -54Q18 -51 8 -48M18 -31Q30 -34 39 -30L37 -27Q30 -30 18 -31M13 -15Q22 -17 30 -11L26 -8Q22 -13 13 -15', shade);
  fill('M-34 -26Q-24 -38 -17 -31Q-26 -34 -34 -26', shade);
  c.restore();
}
