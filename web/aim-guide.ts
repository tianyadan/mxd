import type { Direction, Point } from '../assets/scripts/online/arena';

const rad = Math.PI / 180;
const pivot = { x: 40, y: 125 };
type Range = [number, number];
type Context = CanvasRenderingContext2D;

// Use the canvas's own coordinate system, independent of the battle viewport and facing.
export function dialAngle(point: Point) {
  const dx = Math.max(0, point.x - pivot.x), dy = Math.max(0, pivot.y - point.y);
  return Math.round(Math.atan2(dy, dx) / rad);
}

export function drawDial(c: Context, [min, max]: Range, angle: number, previous?: number, clear=true) {
  if(clear)c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  c.save();
  c.translate(pivot.x, pivot.y);
  c.fillStyle = '#3f291ecd';
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, 104, -90 * rad, 0);
  c.closePath();
  c.fill();
  c.lineWidth = 4;
  c.strokeStyle = '#ffebba';
  c.stroke();
  c.fillStyle = '#85df00a8';
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, 101, -angle * rad, -min * rad);
  c.fill();
  c.save();
  for (let i = 0; i <= 90; i += 5) {
    c.strokeStyle = i >= min && i <= max ? '#fffade' : '#ba8f61';
    c.lineWidth = i % 15 ? 2 : 4;
    c.beginPath();
    c.moveTo(103, 0);
    c.lineTo(i % 15 ? 97 : 89, 0);
    c.stroke();
    c.rotate(-5 * rad);
  }
  c.restore();
  for (const [index, value] of [previous, angle].entries()) {
    if (value == null) continue;
    const x = Math.cos(value * rad) * 94, y = -Math.sin(value * rad) * 94;
    c.strokeStyle = index ? '#fffadd' : '#ffb970';
    c.lineWidth = index ? 5 : 2;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(x, y); c.stroke();
    c.fillStyle = index ? '#b7ff07' : '#593122';
    c.beginPath(); c.arc(x, y, index ? 7 : 5, 0, Math.PI * 2); c.fill(); c.stroke();
  }
  c.restore();
}

// World-space angle only. Power and wind change the flight, never the guide.
export function drawAimFan(c: Context, origin: Point, dir: Direction, [min, max]: Range, angle: number, width = 1280) {
  c.save();
  c.translate(origin.x, origin.y);
  c.scale(dir, 1);
  const radius = 121;
  const sector = (from: number, to: number, color: string) => {
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, radius, -to * rad, -from * rad);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  };
  sector(0, min, '#ec372a5e');
  sector(min, max, '#62bc5742');
  sector(max, 90, '#ec372a5e');
  sector(Math.max(min, angle - 6), Math.min(max, angle + 6), '#e2ff6333');
  c.lineWidth = 1.6;
  c.strokeStyle = '#fb4935bf';
  for (const a of [0, min, max, 90]) {
    c.beginPath(); c.moveTo(0, 0);
    c.lineTo(radius * Math.cos(a * rad), -radius * Math.sin(a * rad));
    c.stroke();
  }
  c.beginPath();
  c.arc(0, 0, radius, -90 * rad, 0);
  c.lineWidth = 3.5; c.strokeStyle = '#8020138c'; c.stroke();
  c.lineWidth = 2; c.strokeStyle = '#ff6042'; c.stroke();

  // Keep the tip visible even when the player turns outwards at either wall.
  const edge = dir === 1 ? width - origin.x : origin.x;
  const tip = Math.min(radius + 12, (edge - 8) / Math.cos(angle * rad));
  c.rotate(-angle * rad);
  c.setLineDash([6, 5]);
  c.lineCap = 'butt';
  c.beginPath(); c.moveTo(36, 0); c.lineTo(tip - 4, 0);
  c.strokeStyle = '#54340bbd'; c.lineWidth = 7; c.stroke();
  c.strokeStyle = '#fff43a'; c.lineWidth = 4.5; c.stroke();
  c.setLineDash([]);
  c.translate(tip, 0);
  c.rotate(Math.PI / 4);
  c.fillStyle = '#ffff6e'; c.fillRect(-4, -4, 8, 8);
  c.lineWidth = 1.5; c.strokeStyle = '#8f521c'; c.strokeRect(-4, -4, 8, 8);
  c.restore();
}
