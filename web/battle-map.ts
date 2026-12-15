import { isMeadow, isFinal } from '../assets/scripts/online/arena-data';
import { vista } from './battle-vista';
import type { Arena, Point } from '../assets/scripts/online/arena';
import { distanceUnit, screenWidth as W } from '../assets/scripts/online/arena-aim';

export const viewportX = (width: number, center: number) => Math.max(0, Math.min(width-W, center-W/2));

// Keep a full encounter in view when switching seats. Once outside that
// window leave space for the pet on the left and the skill strip on the right.
export function followX(a: Pick<Arena, 'width' | 'origin'>, x: number, tracking = false) {
  const left = tracking ? 310 : 126, right = tracking ? 310 : 220;
  const start = Math.min(x-left, Math.max(a.origin, x+right-W));
  return viewportX(a.width, start + W/2);
}

// One projection for the terrain, markers, pointer and draggable frame.
const miniWidth = 206;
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
function scenery(region: number, screen: number, boss: boolean) {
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

export class BattleMap {
  private plates = [document.createElement('div'),document.createElement('div')];
  private previous = '';
  private tileId = '';
  private previousArena?: Arena;
  private areaX = -1;
  private lastTile = -1;
  private location = '';
  private x = -1;
  private mini: HTMLCanvasElement;
  private track: HTMLElement;
  private readout: HTMLElement;
  constructor(host: HTMLElement, pan: (x: number | null, released?: boolean) => void, signal: AbortSignal) {
    this.track = host.querySelector('.mb-track')!;
    this.readout = host.querySelector('.mb-location')!;
    this.track.append(...this.plates);
    this.mini = host.querySelector('.mb-map canvas')!;
    const opts = {signal};
    let grab = 0, turn = -1;
    const pointer = (e: PointerEvent) => {
      const b = this.mini.getBoundingClientRect();
      return worldX(this.previousArena!.width, (e.clientX-b.left)/b.width);
    };
    const move = (e: PointerEvent) => {
      if (!this.mini.hasPointerCapture(e.pointerId)) return;
      if (this.previousArena!.turn !== turn) {
        this.mini.releasePointerCapture(e.pointerId);
        return;
      }
      pan(viewportX(this.previousArena!.width, pointer(e) - grab), e.type === 'pointerup');
    };
    this.mini.addEventListener('pointerdown', e => {
      if (!this.previousArena || !e.isPrimary || e.button !== 0) return;
      e.preventDefault();
      turn = this.previousArena.turn;
      // Drag the window from the point that was grabbed. Taps elsewhere center it.
      const offset = pointer(e) - this.x - W/2;
      grab = Math.abs(offset) <= W/2 ? offset : 0;
      this.mini.setPointerCapture(e.pointerId);
      move(e);
    },opts);
    this.mini.addEventListener('pointermove', move, opts);
    this.mini.addEventListener('pointerup', move, opts);
    this.mini.addEventListener('pointercancel', () => pan(null), opts);
    // Some mobile browsers suppress the synthetic click just after a drag.
    this.readout.addEventListener('pointerup', e => { if (e.isPrimary && e.button === 0) pan(null); }, opts);
    this.readout.addEventListener('click', () => pan(null),opts);
  }

  invalidateMarkers() { this.previous = ''; }

  prepare(scene: string, y: number, height: number, panoramicWidth?:number) {
    this.x = this.lastTile = -1;
    this.previous = '';
    this.areaX = -1;
    this.tileId = scene;
    // One continuous panorama, rather than the mirrored 10-distance tiles.
    this.track.classList.toggle('mb-panorama',!!panoramicWidth);
    this.track.style.width=panoramicWidth?panoramicWidth+'px':'';
    this.track.style.setProperty('--plate', 'url("' + scene + '")');
    this.track.style.setProperty('--placement', 'center ' + y + 'px / '+(panoramicWidth??W)+'px ' + height + 'px');
  }

  paint(a: Arena, region: number, x: number, bg: HTMLImageElement, target: string, free: boolean, self: string) {
    const tile = Math.floor(x/W), screens = a.width / W;
    if (!isMeadow(a) && this.lastTile !== tile) {
      this.lastTile = tile;
      for (const n of [tile,tile+1]) {
        const cell = this.plates[n%2]!;
        if (cell.dataset.key === this.tileId + n) continue;
        cell.dataset.key = this.tileId + n;
        cell.hidden = n >= screens;
        if (cell.hidden) continue;
        cell.style.left = n*W+'px';
        cell.style.setProperty('--sun', (n+region+a.stage)%2 ? '#ff995416' : '#5c62ff14');
        cell.innerHTML = scenery(region,n,isFinal(a)).replace(/light/g,'light'+n);
      }
    }
    if (this.x !== x) {
      this.x = x;
      this.track.style.transform = 'translate3d(' + -x + 'px,0,0)';
    }
    const location = free ? '归位' : (a.width / distanceUnit)+' 距';
    if (this.location !== location) {
      this.readout.textContent = this.location = location;
      this.readout.classList.toggle('free',free);
    }
    // Panning only moves the viewfinder. Redraw markers on snapshots and
    // movement events applied to the replay scene between snapshots.
    const key = [a.stage,a.turn,a.seq,bg.naturalWidth,target].join('|');
    const view = this.mini.nextElementSibling as HTMLElement;
    if (x !== this.areaX) {
      view.style.left = (100*x/a.width)+'%';
      this.areaX = x;
    }
    if (key === this.previous && this.previousArena === a) return;
    this.previousArena = a;
    this.previous = key;
    view.style.width = 100*frameRatio(a.width)+'%';
    const c = this.mini.getContext('2d')!;
    c.setTransform(2,0,0,2,0,0);
    c.clearRect(0,0,206,60);
    if (bg.naturalWidth) {
      const w = isMeadow(a)?miniWidth:miniX(a.width, W);
      c.save();
      c.globalAlpha = .65;
      c.drawImage(bg,0,0,w,65);
      if (w < miniWidth) {
        c.translate(w*2,0);
        c.scale(-1,1);
        c.drawImage(bg,0,0,w,65);
      }
      c.restore();
    }
    c.fillStyle = '#ffda78'; c.fillRect(0,46,miniWidth,1);
    for(let i=1;i<a.width/distanceUnit;i++) c.fillRect(miniX(a.width,i*distanceUnit),46,1,i%5 ? 4 : 8);
    for(const t of [...a.targets,...a.players]) {
      const friend = !('kind' in t);
      const rival = a.duel && friend && t.id!==self;
      if(rival && t.hidden) continue;
      const enemy = !friend && (t.kind === 'boss' || t.kind === 'enemy');
      c.save();
      c.translate(miniX(a.width,t.x), friend || enemy ? 39 : 27);
      c.fillStyle = rival ? '#ff4146' : friend ? t.hp ? '#0ec5ff':'#87889b' : enemy ? '#ed3742' : t.lit ? '#ffcf00':'#ff9435';
      c.strokeStyle = '#fff'; c.lineWidth = friend || t.id === target ? 2 : 1;
      c.beginPath();
      if (friend) c.arc(0,0,3,0,7);
      else if (t.kind === 'boss') {
        c.moveTo(-4,3); c.lineTo(-5,-3); c.lineTo(-2,0); c.lineTo(0,-4);
        c.lineTo(2,0); c.lineTo(5,-3); c.lineTo(4,3); c.closePath();
      } else { c.rotate(Math.PI/4); c.rect(-2.5,-2.5,5,5); }
      c.fill(); c.stroke(); c.restore();
    }
  }
}
