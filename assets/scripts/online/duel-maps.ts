import { highlandMaps } from './duel-highlands';
import { earlyMaps } from './duel-early';
import { lateMaps } from './duel-late';
import { frontierMaps } from './duel-frontiers';
import type { DuelMap } from './duel-shapes';

export const ordinaryMaps:readonly DuelMap[]=[...earlyMaps,...lateMaps,...frontierMaps];
export const duelMaps:readonly DuelMap[]=[...ordinaryMaps,...highlandMaps];
export function duelPool(players:number) {
  return players===8 ? highlandMaps : ordinaryMaps;
}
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
  if(map.spawns.length===8) {
    // One side bit plus two independent 0..23 permutation ranks.
    function team(start:number,rank:number) {
      const pool=map.spawns.slice(start,start+4);
      const order=[];
      while(pool.length) {
        const pick=rank%pool.length;
        rank=Math.floor(rank/pool.length);
        order.push(pool.splice(pick,1)[0]!);
      }
      return order;
    }
    const side=(bits&1)*4;
    const a=team(side,(bits>>1)%24), b=team(4-side,Math.floor(bits/48)%24);
    return [a[0]!,b[0]!,a[1]!,b[1]!,a[2]!,b[2]!,a[3]!,b[3]!] as const;
  }
  const first=(bits&1)*2, second=2-first;
  const seats=map.spawns;
  const a=(bits>>1)&1, b=(bits>>2)&1;
  return [seats[first+a]!,seats[second+b]!,seats[first+1-a]!,seats[second+1-b]!] as const;
}
