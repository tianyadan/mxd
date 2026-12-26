// Reconstruct an archived nursery at its first turn. Pre-update rooms have no
// seedTrial discriminator and must keep their old targets until settlement.
import {createArena,type Fighter} from '../assets/scripts/online/arena';
import {spawn,beginRound} from '../assets/scripts/online/arena-enemies';
import {refresh} from '../assets/scripts/online/arena-rules';
export function classicSeed(players:Fighter[],stage:1|3=1) {
  const a=createArena('first-seed',stage,players);
  delete a.seedTrial;
  a.targets=[];
  a.windSeed=83+stage*17;
  a.turn=0;
  spawn(a,players.length);
  if(stage===3) a.targets[0]!.hp=a.targets[0]!.maxHp=600;
  beginRound(a);
  a.turn=1;
  a.players[0]!.guide=stage===1;
  refresh(a);
  return a;
}
