import { Actor, MonsterConfig, Point } from '../types/GameTypes';
export function createMonster(config: MonsterConfig, position: Point, index: number): Actor {
  return { id: `${config.id}-${index}`, kind: config.id, name: config.name,
    team: 'monster', ...position, hp: config.hp, maxHp: config.hp,
    damage: config.damage, radius: config.radius, color: config.color,
    boss: config.boss, statuses: [] };
}
