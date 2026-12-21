import { earlyMaps } from './duel-early';
import { lateMaps } from './duel-late';
import { frontierMaps } from './duel-frontiers';
import type { DuelMap } from './duel-shapes';

export const duelMaps:readonly DuelMap[]=[...earlyMaps,...lateMaps,...frontierMaps];
export function getDuelMap(id:string) {
  const map=duelMaps.find(m=>m.id===id);
  if(!map) throw new Error('竞技场地图不存在');
  return map;
}

// The server draws one seed per match. The quotient independently picks
// sides and shuffles the two seats within each team. Turn order stays separate.
export function pickDuelMap(seed:number) {
  return duelMaps[(seed>>>0)%duelMaps.length]!;
}
export function duelSpawns(map:DuelMap,seed:number) {
  const bits=Math.floor((seed>>>0)/duelMaps.length);
  const first=(bits&1)*2, second=2-first;
  const seats=map.spawns;
  const a=(bits>>1)&1, b=(bits>>2)&1;
  return [seats[first+a]!,seats[second+b]!,seats[first+1-a]!,seats[second+1-b]!] as const;
}
