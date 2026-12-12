import { Actor, SkillConfig } from '../types/GameTypes';
export function availableSkill(skill: SkillConfig, mana: number, cooldowns: Readonly<Record<string, number>>): boolean {
  return mana >= skill.cost && (cooldowns[skill.id] ?? 0) === 0;
}
export function applyStatus(actor: Actor, kind: 'burn' | 'shield', turns: number, value: number): void {
  const existing = actor.statuses.find(status => status.kind === kind);
  if (existing) { existing.turns = Math.max(existing.turns, turns); existing.value = Math.max(existing.value, value); }
  else actor.statuses.push({ kind, turns, value });
}
