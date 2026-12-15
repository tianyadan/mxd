import {vista} from '../web/battle-vista';
import type {Arena,Point} from '../assets/scripts/online/arena';
import {screenWidth as W} from '../assets/scripts/online/arena-aim';

export const viewportX = (width: number, center: number) => Math.max(0, Math.min(width-W, center-W/2));

// Keep a full encounter in view when switching seats. Once outside that
// window leave space for the pet on the left and the skill strip on the right.
export function followX(a: Pick<Arena, 'width' | 'origin'>, x: number, tracking = false) {
  const left = tracking ? 310 : 126, right = tracking ? 310 : 220;
  const start = Math.min(x-left, Math.max(a.origin, x+right-W));
  return viewportX(a.width, start + W/2);
}

// One projection for the terrain, markers, pointer and draggable frame.
export const miniWidth = 206;
export const miniX = (width: number, x: number) => x / width * miniWidth;
export const worldX = (width: number, fraction: number) => width * Math.max(0, Math.min(1, fraction));
export const frameRatio = (width: number) => Math.min(1, W / width);
export const nearHome = (width: number, x: number, home: number) =>
  Math.abs(x - home) <= Math.min((width - W) * .08, width * 2 / miniWidth);

export function atProgress(path: Point[], t: number) {
  const u = Math.min(1,Math.max(0,t)) * (path.length-1);
  const i = Math.floor(u), p = path[i]!, next = path[i+1] ?? p;
  return p.x + (next.x-p.x) * (u-i);
}

// The same edge of the painted plate meets its reflection at each seam. Only
// two adjacent plates exist in memory. The hanging lights and waymarkers are
// separate world-space scenery so their lettering never gets mirrored.
const palette = ['#93eb3b','#ffc95e','#ce86ff','#ff972c','#74dfff','#68edc6','#6faaff','#a28dff'];
export function scenery(region: number, screen: number, boss: boolean) {
  const seed = (screen*137 + region*43 + (boss ? 201 : 0));
  const color = palette[region%palette.length]!;
  const x = 48 + seed*7 % 195;
  const y = 154 + seed % 46;
  const radius = 26 + seed%10;
  const pennant = boss ? '#ad3544' : '#147670';
  const ornaments = Array.from({length: 3 + seed%3},(_,i) => {
    const px = 390 + (i*159+seed*53)%865, py = 72 + (i*41+seed*3)%125;
    const r = 6+(i+seed)%9;
    return `<g transform="translate(${px} ${py})" opacity=".83">
      <path d="M0 -220V0" stroke="#49301b" stroke-width="2"/>
      <circle r="${r*3}" fill="url(#light)"/>
      <path d="M0 ${-r} Q${2*r} 0 0 ${r*1.7} Q${-2*r} 0 0 ${-r}" fill="${color}" stroke="#fff6b0" stroke-width="2"/>
      <path d="M${-r} ${-r} Q0 -2 ${r} ${-r}L0 ${-1.6*r}Z" fill="#ffcf5a" stroke="#945027" stroke-width="2"/>
      <ellipse cx="-3" cy="0" rx="2.6" ry="4" fill="white"/></g>`;
  }).join('');
  return `<svg viewBox="0 0 1280 510" aria-hidden="true">
    <defs><radialGradient id="light"><stop stop-color="#fff5a0"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs>
    ${region<8 ? vista(region,screen,boss) : ''}
    ${ornaments}
    <g transform="translate(${x} ${y})">
      <path d="M-19 -250V0 M19 -250V0" fill="none" stroke="#684324" stroke-width="4"/>
      <path d="M-28 -14H28V54L0 39L-28 54Z" stroke="#73401f" stroke-width="6" fill="${pennant}"/>
      <path d="M-24 0V46L0 34L24 46V0" fill="none" stroke="#ffd775" stroke-width="3"/>
      <circle r="${radius}" fill="#ffce56" stroke="#733d1c" stroke-width="4"/>
      <circle r="${radius-5}" fill="${pennant}" stroke="#fff4ba" stroke-width="3"/>
      <text y="8" font-size="25" text-anchor="middle" fill="#fffbd1">${screen+1}</text>
    </g></svg>`;
}
