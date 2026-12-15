import { trace } from './trace';
import type { ProjectileStyle } from './projectile';

type Canvas = CanvasRenderingContext2D;
const turn = Math.PI * 2;
const ringColors = ['#ff415c', '#ffdf21', '#55fa75', '#3098ff', '#7834d5'];
const clouds = [
  ['#ff498b', '#ffb0dd'], ['#ff852c', '#ffec57'], ['#ffcc0e', '#ffffbc'],
  ['#11d897', '#b6ff56'], ['#12afff', '#80fffa'], ['#b955ff', '#ff8bea'],
] as const;

export function torchRing(c: Canvas, index: number) {
  c.beginPath();
  c.ellipse(0, 0, 1, .84, 0, 0, turn);
  c.lineWidth = .43;
  c.strokeStyle = '#5623497a';
  c.stroke();
  c.lineWidth = .30;
  c.strokeStyle = ringColors[index % ringColors.length]!;
  c.stroke();
  c.beginPath();
  c.ellipse(0, 0, 1, .84, 0, 3.7, 4.8);
  c.strokeStyle = '#fffde5';
  c.lineWidth = .15;
  c.stroke();
}

// The sprite and its two gusts turn together around the simulated center.
export function spinningTorch(c: Canvas, fx: ProjectileStyle, spin: number, sprite: () => boolean) {
  c.rotate(spin * 2.5);
  c.imageSmoothingQuality = 'high';
  if (sprite()) return;
  // Keep the red baton and silver band legible during a texture cache miss.
  c.rotate(-Math.PI / 4);
  c.scale(fx.radius, fx.radius);
  c.lineCap = 'round';
  c.lineWidth = .17;
  c.strokeStyle = fx.light;
  for (let i=0; i<2; i++) {
    c.beginPath();
    c.arc(0, 0, 1.55, i * Math.PI - 1.55, i * Math.PI + .29);
    c.stroke();
  }
  trace(c, 'M-1.36 -.14L1.3 -.29Q1.58 0 1.3 .29L-1.36 .14Q-1.55 0 -1.36 -.14Z');
  c.fillStyle = fx.tier === 6 ? '#ffbc1e' : '#e5162e';
  c.strokeStyle = '#5c1829';
  c.lineWidth = .10;
  c.fill(); c.stroke();
  c.fillStyle = '#fff7f7';
  c.fillRect(-.78, -.18, .24, .36);
  c.fillRect(-.4, -.12, 1.57, .06);
}

// A swept cloud tail widens into an inward curl, with a second lit edge.
function cloud(c: Canvas, index: number) {
  const [base, tip] = clouds[index]!;
  const grad = c.createLinearGradient(-.75, .48, .16, -.33);
  grad.addColorStop(0, base + '00');
  grad.addColorStop(.54, base);
  grad.addColorStop(1, tip);
  c.fillStyle = grad;
  trace(c, 'M-.92 .38Q-.55 .42 -.36 -.06C-.16 -.52 .43 -.41 .41 .014C.39 .35 -.09 .39 -.13 .1C-.16 -.07 .07 -.15 .14 -.01C.09 -.07 -.03 -.02 .01 .07C.07 .21 .29 .1 .23 -.08C.14 -.32 -.18 -.18 -.21 .06Q-.32 .58 -.92 .38Z');
  c.fill();
  c.fillStyle = '#ffffffac';
  trace(c, 'M-.65 .36Q-.49 .31 -.32 -.08Q-.14 -.46 .2 -.28Q-.08 -.35 -.26 -.05Q-.42 .29 -.65 .36Z');
  c.fill();
}

// This bloom replaces the generic floating item emblem. A fork prop alone
// must never trigger the ultimate's rainbow, even when all three shots land.
export function torchBurst(c: Canvas, radius: number, t: number, ultimate: boolean, gold: boolean) {
  const open = 1 - Math.pow(1 - Math.min(1, t * 2.1), 3);
  const size = radius * (.14 + .80 * open) * (ultimate ? 1.08 : .94);
  c.save();
  c.scale(size, size);
  const flame = c.createRadialGradient(0, 0, .08, 0, 0, 1.09);
  flame.addColorStop(0, '#fffff8');
  flame.addColorStop(.34, '#fff57c');
  flame.addColorStop(.57, gold ? '#ffcf28' : '#ff9222');
  flame.addColorStop(.8, '#ff4d15e0');
  flame.addColorStop(1, '#ff390000');
  c.fillStyle = flame;
  c.beginPath();
  for (let i=0; i<21; i++) {
    const a = i * turn / 21, b = (i+1) * turn / 21;
    const r = .94 + .16 * Math.sin(5*i + 7*t);
    if (!i) c.moveTo(.68, 0);
    c.quadraticCurveTo(r*Math.cos(a+.04), r*Math.sin(a+.04), .68*Math.cos(b), .68*Math.sin(b));
  }
  c.fill();
  c.save();
  c.globalAlpha *= 1 - .85 * t;
  c.fillStyle = '#ffffc0';
  c.beginPath();
  for (let j=0; j<36; j++) {
    const a = j * turn / 36;
    const r = j % 2 ? .23 : .57 + .22 * Math.cos(j*2);
    c.lineTo(r*Math.cos(a), r*Math.sin(a));
  }
  c.fill();
  c.restore();
  if (ultimate) {
    for (let i=0; i<clouds.length; i++) {
      c.save();
      c.rotate(i * turn / clouds.length + .6 * t);
      c.translate(0, -.61 - .32 * t);
      const k = (.69 + .14 * (i%2)) * open;
      c.scale(k, k);
      cloud(c, i);
      c.restore();
    }
  }
  c.restore();
}
