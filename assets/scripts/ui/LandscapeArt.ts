import { MapConfig, Rect } from '../types/GameTypes';
import { Renderer } from './Renderer';

/** 同一张配置地图同时用于副本缩略图和战场，避免预览与实际场景不一致。 */
export function drawLandscape(r: Renderer, map: MapConfig, time: number, reducedMotion: boolean, area: Rect = { x: 0, y: 0, width: 1280, height: 720 }): void {
  if (r.clip) r.clip(area, () => paintLandscape(r, map, time, reducedMotion, area));
  else paintLandscape(r, map, time, reducedMotion, area);
}
function paintLandscape(r: Renderer, map: MapConfig, time: number, reducedMotion: boolean, area: Rect): void {
  const sx = area.width / 1280, sy = area.height / 720;
  const rect = (x: number, y: number, width: number, height: number, color: string, radius = 0) => r.rect({ x: area.x + x * sx, y: area.y + y * sy, width: width * sx, height: height * sy }, color, radius * Math.min(sx, sy));
  const oval = (x: number, y: number, rx: number, ry: number, color: string, light?: string) => r.ellipse(area.x + x * sx, area.y + y * sy, rx * sx, ry * sy, color, light);
  const poly = (points: number[][], color: string) => r.polygon(points.map(p => ({ x: area.x + p[0]! * sx, y: area.y + p[1]! * sy })), color);
  const theme = map.theme ?? 'forest';
  r.gradient(area, map.sky, theme === 'snow' ? '#dce6f4' : '#f9e4c9');
  oval(1010, 157, 100, 100, '#fff2cd35'); oval(1010, 157, 66, 66, '#ffe9bd80', '#fff9e8');
  const drift = reducedMotion ? 0 : Math.sin(time * 0.05) * 12;
  for (const [x, y, scale] of [[220, 150, 1], [570, 95, 0.6], [1110, 290, 0.7]]) {
    oval(x! + drift, y! + 10, 100 * scale!, 20 * scale!, '#9fb3c94a');
    oval(x! + drift, y!, 100 * scale!, 21 * scale!, '#fffaf0bb');
    oval(x! - 35 + drift, y! - 12, 37 * scale!, 30 * scale!, '#fffaf0bb');
    oval(x! + 20 + drift, y! - 18, 45 * scale!, 37 * scale!, '#fffaf0bb');
  }
  for (let index = 0; index < 7; index++) {
    const x = index * 225 - 60;
    const top = 230 + index % 3 * 35;
    poly([[x - 160, 500], [x + 40, top], [x + 250, 500]], `${map.far}70`);
    if (theme === 'snow') poly([[x - 22, top + 80], [x + 40, top], [x + 115, top + 90], [x + 60, top + 65], [x + 32, top + 91]], '#eff7ff');
  }
  for (let index = 0; index < 6; index++) {
    const x = index * 260 - 50;
    oval(x, 492, 235, 110 + index % 2 * 40, `${map.near}75`);
  }
  if (theme === 'castle' || theme === 'sky') {
    for (let index = 0; index < 4; index++) {
      const x = 360 + index * 145, height = 95 + index % 2 * 75;
      rect(x, 470 - height, 65, height, '#5f6b934f', 8);
      poly([[x - 8, 470 - height], [x + 32, 405 - height], [x + 73, 470 - height]], '#756f9b80');
      rect(x + 24, 490 - height, 17, 30, '#e8d7b088', 8);
    }
  }
  if (theme === 'forest' || theme === 'mushroom') {
    for (const [x, size] of [[-45, 1.5], [1230, 1.3], [440, 0.48], [700, 0.35]]) {
      const base = 520;
      if (theme === 'mushroom') {
        rect(x! - 18 * size!, base - 140 * size!, 38 * size!, 140 * size!, '#bdaba980', 18);
        oval(x!, base - 143 * size!, 82 * size!, 37 * size!, '#a56f9d', '#efbbce');
        for (const offset of [-38, 4, 42]) oval(x! + offset * size!, base - (149 + Math.abs(offset) / 10) * size!, 12 * size!, 7 * size!, '#f9e5cf');
      } else {
        rect(x! - 18 * size!, base - 210 * size!, 36 * size!, 230 * size!, '#64747788', 18);
        oval(x!, base - 200 * size!, 100 * size!, 73 * size!, '#6a9e9880', '#b1cfaf');
        oval(x! - 47 * size!, base - 164 * size!, 70 * size!, 61 * size!, '#558c8880');
      }
    }
  }
  if (theme === 'desert') {
    for (const x of [440, 670, 1110]) {
      rect(x - 18, 370, 38, 140, '#ad8b7980', 4);
      poly([[x - 38, 370], [x + 25, 335], [x + 39, 370]], '#b57b6a88');
      rect(x - 40, 392, 90, 7, '#ccac8e'); rect(x - 20, 352, 7, 65, '#ccac8e');
    }
  }
  const groundY = map.groundY;
  r.gradient({ x: area.x, y: area.y + groundY * sy, width: area.width, height: (720 - groundY) * sy }, map.ground, '#34394f');
  rect(0, groundY, 1280, 16, map.accent, 0);
  rect(0, groundY + 13, 1280, 9, '#3a4b5555');
  for (let index = 0; index < 30; index++) {
    const x = index * 47 + 14;
    if (theme === 'snow') oval(x, groundY + 3, 37, 8, '#eff7ff');
    else { oval(x, groundY + 3, 18, 5, `${map.accent}aa`); poly([[x - 4, groundY], [x + 1, groundY - 10], [x + 5, groundY]], map.accent); }
  }
}
