import { StudioController } from './StudioController';
const root = document.querySelector<HTMLElement>('#studio')!;
const studio = new StudioController(root);
void studio.start().catch((error) => {
  const status = root.querySelector('#status');
  if (status) status.textContent = `人物工作台加载失败：${String(error)}`;
  console.error(error);
});
