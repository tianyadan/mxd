import { Color, Graphics } from 'cc';
import { Point, Rect } from '../types/GameTypes';

export function fillRect(graphics: Graphics, rect: Rect, color: string, radius = 0, offsetX = -640, offsetY = 360): void {
  graphics.fillColor = new Color().fromHEX(color);
  if (rect.width <= 0 || rect.height <= 0) return;
  if (radius) graphics.roundRect(rect.x + offsetX, offsetY - rect.y - rect.height, rect.width, rect.height, Math.min(radius, rect.width / 2, rect.height / 2));
  else graphics.rect(rect.x + offsetX, offsetY - rect.y - rect.height, rect.width, rect.height);
  graphics.fill();
}
export function fillCircle(graphics: Graphics, x: number, y: number, radius: number, color: string, offsetX = -640, offsetY = 360): void {
  graphics.fillColor = new Color().fromHEX(color);
  graphics.circle(x + offsetX, offsetY - y, radius);
  graphics.fill();
}
export function drawPath(graphics: Graphics, points: Point[], color: string, width: number, fill: boolean, offsetX = -640, offsetY = 360): void {
  if (!points.length) return;
  graphics.moveTo(points[0]!.x + offsetX, offsetY - points[0]!.y);
  for (const point of points.slice(1)) graphics.lineTo(point.x + offsetX, offsetY - point.y);
  if (fill) { graphics.close(); graphics.fillColor = new Color().fromHEX(color); graphics.fill(); }
  else { graphics.strokeColor = new Color().fromHEX(color); graphics.lineWidth = width; graphics.stroke(); }
}
