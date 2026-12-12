import { Actor, Point, Rect } from '../types/GameTypes';
import { drawChibi, drawMonster } from './ChibiArt';

/** 逻辑坐标统一使用左上角原点，Cocos 适配器负责坐标转换。 */
export interface Renderer {
  begin(): void;
  end(): void;
  rect(rect: Rect, color: string, radius?: number): void;
  circle(x: number, y: number, radius: number, color: string): void;
  ellipse(x: number, y: number, rx: number, ry: number, color: string, light?: string): void;
  gradient(rect: Rect, top: string, bottom: string, radius?: number): void;
  clip?(rect: Rect, paint: () => void): void;
  line(points: Point[], color: string, width?: number): void;
  polygon(points: Point[], color: string): void;
  text(text: string, x: number, y: number, size: number, color: string, align?: 'left' | 'center' | 'right', bold?: boolean): void;
  actor(actor: Actor, time: number, active: boolean, reducedMotion: boolean): void;
}
export const PALETTE = {
  background: '#92bac7', panel: '#25364e', panelLight: '#435575', ink: '#fff8ec',
  muted: '#bac9df', accent: '#ffce7c', dark: '#443443', danger: '#ffa3a3'
};

export function drawCreature(renderer: Pick<Renderer, 'circle' | 'ellipse' | 'rect' | 'polygon' | 'line'>, actor: Actor, time: number, active: boolean, reducedMotion: boolean): void {
  if (actor.team === 'player' && actor.appearance) { drawChibi(renderer, actor, time, active, reducedMotion); return; }
  drawMonster(renderer, actor, time, active, reducedMotion);
}
