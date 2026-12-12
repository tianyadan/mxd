import { Actor, Point, Rect } from '../assets/scripts/types/GameTypes';
import { drawCreature, Renderer } from '../assets/scripts/ui/Renderer';
export class CanvasRenderer implements Renderer {
  characterPresenter?: {beginFrame():void;paint(actor:Actor,time:number,reducedMotion:boolean,active?:boolean):boolean;endFrame():void;dispose():void};
  constructor(private readonly context: CanvasRenderingContext2D) {}
  begin(): void { this.context.clearRect(0, 0, 1280, 720); this.characterPresenter?.beginFrame(); }
  end(): void {this.characterPresenter?.endFrame();}
  rect(rect: Rect, color: string, radius = 0): void {
    if (rect.width <= 0 || rect.height <= 0) return;
    const context = this.context; context.beginPath(); context.fillStyle = color;
    if (radius) context.roundRect(rect.x, rect.y, rect.width, rect.height, Math.min(radius, rect.width / 2, rect.height / 2));
    else context.rect(rect.x, rect.y, rect.width, rect.height);
    context.fill();
  }
  circle(x: number, y: number, radius: number, color: string): void {
    const context = this.context; context.beginPath(); context.fillStyle = color;
    context.arc(x, y, radius, 0, Math.PI * 2); context.fill();
  }
  ellipse(x: number, y: number, rx: number, ry: number, color: string, light?: string): void {
    const context = this.context;
    context.beginPath();
    if (light) {
      const gradient = context.createRadialGradient(x - rx * 0.35, y - ry * 0.5, 1, x, y, Math.max(rx, ry));
      gradient.addColorStop(0, light); gradient.addColorStop(1, color); context.fillStyle = gradient;
    } else context.fillStyle = color;
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); context.fill();
  }
  gradient(rect: Rect, top: string, bottom: string, radius = 0): void {
    const context = this.context;
    const gradient = context.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.height);
    gradient.addColorStop(0, top); gradient.addColorStop(1, bottom);
    context.fillStyle = gradient; context.beginPath();
    context.roundRect(rect.x, rect.y, rect.width, rect.height, radius); context.fill();
  }
  clip(rect: Rect, paint: () => void): void {
    this.context.save();
    try {
      this.context.beginPath(); this.context.rect(rect.x, rect.y, rect.width, rect.height); this.context.clip();
      paint();
    } finally { this.context.restore(); }
  }
  line(points: Point[], color: string, width = 1): void {
    if (!points.length) return;
    const context = this.context; context.beginPath(); context.strokeStyle = color; context.lineWidth = width; context.lineCap = 'round';
    context.moveTo(points[0]!.x, points[0]!.y);
    for (const point of points.slice(1)) context.lineTo(point.x, point.y);
    context.stroke();
  }
  polygon(points: Point[], color: string): void {
    if (!points.length) return;
    const context = this.context; context.beginPath(); context.fillStyle = color;
    context.moveTo(points[0]!.x, points[0]!.y);
    for (const point of points.slice(1)) context.lineTo(point.x, point.y);
    context.closePath(); context.fill();
  }
  text(text: string, x: number, y: number, size: number, color: string, align: 'left' | 'center' | 'right' = 'left', bold = false): void {
    const context = this.context;
    context.font = `${bold ? 600 : 400} ${size}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
    context.fillStyle = color; context.textAlign = align; context.textBaseline = 'alphabetic'; context.fillText(text, x, y);
  }
  actor(actor: Actor, time: number, active: boolean, reducedMotion: boolean): void {
    if(this.characterPresenter?.paint(actor,time,reducedMotion,active))return;
    drawCreature(this, actor, time, active, reducedMotion);
  }
}
