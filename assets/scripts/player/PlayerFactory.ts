import { Actor, GameContent, Loadout, Point } from '../types/GameTypes';
import { appearanceFor } from './Equipment';
export function createPlayer(content: GameContent, position: Point, loadout?: Loadout): Actor {
  return { id: 'player', kind: 'player', name: content.player.name, team: 'player',
    ...position, hp: content.player.hp, maxHp: content.player.hp, damage: 0,
    radius: 28, color: content.player.color, boss: false, statuses: [], appearance: appearanceFor(content, loadout) };
}
