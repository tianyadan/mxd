import { readFileSync, readdirSync } from 'node:fs';
import { parseContent } from '../assets/scripts/config/Content';
import { GameContent, MapConfig, StoragePort } from '../assets/scripts/types/GameTypes';
import { Renderer } from '../assets/scripts/ui/Renderer';
import { BattleEngine } from '../assets/scripts/battle/BattleEngine';
import { GameApp } from '../assets/scripts/core/GameApp';
export function fixture(): GameContent {
  const resources = new URL('../assets/resources/', import.meta.url);
  const maps = Object.fromEntries(readdirSync(new URL('maps/', resources)).filter(name => name.endsWith('.json')).map(name => [`maps/${name.slice(0, -5)}`, JSON.parse(readFileSync(new URL(`maps/${name}`, resources), 'utf8'))])) as Record<string, MapConfig>;
  return parseContent(JSON.parse(readFileSync(new URL('game-data.json', resources), 'utf8')), maps);
}
export class MemoryStorage implements StoragePort {
  readonly data = new Map<string, string>();
  getItem(key: string): string | null { return this.data.get(key) ?? null; }
  setItem(key: string, value: string): void { this.data.set(key, value); }
}
export const noDraw: Renderer = { begin() {}, end() {}, rect() {}, circle() {}, ellipse() {}, gradient() {}, line() {}, polygon() {}, text() {}, actor() {} };
export function until(battle: BattleEngine, predicate: () => boolean, limit = 2000): void {
  for (let frame = 0; frame < limit && !predicate(); frame++) battle.update(1 / 60);
  if (!predicate()) throw new Error(`战斗未能继续：${battle.phase}, round=${battle.round}, active=${battle.activeActorId}`);
}
export function playTurn(battle: BattleEngine): void {
  if (battle.player.hp < 90 && battle.skills.some(skill => skill.id === 'bloom' && battle.canUse(skill))) battle.selectSkill('bloom');
  else if (battle.skills.some(skill => skill.id === 'nova' && battle.canUse(skill))) battle.selectSkill('nova');
  else battle.selectSkill('seed');
  const monsters = battle.livingMonsters;
  const target = monsters[Math.floor(monsters.length / 2)];
  if (target) battle.aimAt(target);
  if (!battle.fire()) throw new Error('已选动作无法执行');
}
export function tap(app: GameApp, x: number, y: number): void {
  app.render(noDraw); app.pointerDown({ x, y }); app.pointerUp({ x, y });
}
