import { CharacterRenderData } from '../../assets/scripts/character';
import { transformPoint } from '../../assets/scripts/character/skeleton/Matrix';
import { CharacterView } from './CanvasCharacterRenderer';
export function drawStudioBackground(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  kind: string,
): void {
  context.clearRect(0, 0, width, height);
  context.fillStyle = kind === 'light' ? '#eaf0f5' : '#152237';
  context.fillRect(0, 0, width, height);
  if (kind === 'grid') {
    context.fillStyle = '#21334b';
    for (let row = 0; row < height; row += 32)
      for (let column = 0; column < width; column += 32)
        if ((row / 32 + column / 32) % 2 === 0) context.fillRect(column, row, 32, 32);
  }
}
export function drawStudioDebug(
  context: CanvasRenderingContext2D,
  data: CharacterRenderData,
  view: CharacterView,
  flags: { bones: boolean; attachments: boolean; bounds: boolean },
): void {
  const scale = view.height / data.body.designHeight;
  const at = (matrix: CharacterRenderData['bones'][number]['matrix']) => {
    const p = transformPoint(matrix);
    return { x: view.x + p.x * scale, y: view.y + p.y * scale };
  };
  context.save();
  try {
    if (flags.bounds) {
      context.strokeStyle = '#91abc6';
      context.lineWidth = 1;
      context.setLineDash([5, 5]);
      context.strokeRect(
        view.x - data.body.groundX * scale,
        view.y - data.body.groundY * scale,
        data.body.designWidth * scale,
        data.body.designHeight * scale,
      );
      context.setLineDash([]);
    }
    context.font = '12px sans-serif';
    if (flags.bones) {
      const byId = new Map(data.bones.map((bone) => [bone.id, bone]));
      for (const bone of data.bones) {
        const p = at(bone.matrix);
        context.strokeStyle = '#85dbb2';
        context.fillStyle = '#a6ffd5';
        if (bone.parentId) {
          const parent = at(byId.get(bone.parentId)!.matrix);
          context.beginPath();
          context.moveTo(parent.x, parent.y);
          context.lineTo(p.x, p.y);
          context.stroke();
        }
        context.beginPath();
        context.arc(p.x, p.y, 3, 0, Math.PI * 2);
        context.fill();
        context.fillText(bone.id, p.x + 5, p.y - 3);
      }
    }
    if (flags.attachments)
      for (const attachment of data.attachments) {
        const p = at(attachment.matrix);
        context.strokeStyle = '#ffd89c';
        context.beginPath();
        context.moveTo(p.x - 7, p.y);
        context.lineTo(p.x + 7, p.y);
        context.moveTo(p.x, p.y - 7);
        context.lineTo(p.x, p.y + 7);
        context.stroke();
        context.fillStyle = '#ffd89c';
        context.fillText(attachment.id, p.x + 8, p.y + 14);
      }
    context.strokeStyle = '#a1caff';
    context.beginPath();
    context.moveTo(view.x - 12, view.y);
    context.lineTo(view.x + 12, view.y);
    context.moveTo(view.x, view.y - 12);
    context.lineTo(view.x, view.y + 12);
    context.stroke();
  } finally {
    context.restore();
  }
}
