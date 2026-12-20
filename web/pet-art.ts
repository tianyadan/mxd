import { petStage } from '../assets/scripts/online/pet-growth';

interface PetLook {
  pet?:string;
  petClothes?:string;
  petLevel?:number;
  display?:{petLevel:number};
  pets?:Record<string,{level:number;clothes?:string}>;
}

/** Lobby seats, saved profiles and battle snapshots share a single sprite key. */
export function petArt(p:PetLook):string {
  const pet=p.pet??'', owned=p.pets?.[pet];
  const level=p.petLevel??p.display?.petLevel??owned?.level??1;
  const stage=petStage(level);
  return 'pet/'+pet+(stage===1?'':'-'+stage);
}

/** Keep the active pet outside the angle readout beside the fighter. */
export function petPosition(x:number,y:number,dir:number,width:number) {
  return {x:Math.max(42,Math.min(width-42,x-dir*119)),y:Math.max(140,y-143)};
}
