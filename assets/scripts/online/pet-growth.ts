import { limits, pets, type Attributes } from './progression-data';
import type { PetState } from './progression';

export const petStage = (level:number) => level>=40 ? 3 : level>=20 ? 2 : 1;

// As with character XP, a save only carries the remainder within its current level.
const totals=[0,0];
let step=50;
for(let level=1;level<limits.petLevel;level++) {
  if(level>1) step+=[10,20,40][petStage(level)-1]!;
  totals.push(totals[level]!+step);
}

export function petXpNeeded(level:number) {
  if(!Number.isInteger(level) || level<1 || level>limits.petLevel) throw RangeError('宠物等级无效');
  return level===limits.petLevel ? 0 : totals[level+1]!-totals[level]!;
}

type PetXp=Pick<PetState,'level'|'xp'>;
export function petXpRoom({level,xp}:PetXp) {
  const step=petXpNeeded(level);
  if(!Number.isSafeInteger(xp) || xp<0 || xp>Math.max(0,step-1)) throw RangeError('宠物经验无效');
  return totals[limits.petLevel]!-totals[level]!-xp;
}

export function awardPetXp(pet:PetXp,amount:number) {
  if(!Number.isSafeInteger(amount) || amount<0) throw RangeError('宠物经验奖励无效');
  const gained=Math.min(petXpRoom(pet),amount);
  const total=totals[pet.level]!+pet.xp+gained;
  while(pet.level<limits.petLevel && total>=totals[pet.level+1]!) pet.level++;
  pet.xp=total-totals[pet.level]!;
  return gained;
}

export type PetBase=Omit<Attributes,'damage'>;
const stats=['attack','defense','agility','luck','hp'] as const;
export function petBase(id:string,pet?:Pick<PetState,'base'>):PetBase {
  const species=pets.find(p=>p.id===id);
  if(!species) throw Error('宠物编号无效');
  return {...(pet?.base??species.base)};
}

// Always roll against the species template. Repeated washes cannot compound the ranges.
export function petRanges(id:string) {
  const base=petBase(id);
  const ranges={} as Record<keyof PetBase,[number,number]>;
  for(const key of stats) {
    const n=base[key];
    ranges[key]=[Math.max(1,Math.floor(n*.75)),n+Math.max(4,n)];
  }
  return ranges;
}

export function validPetBase(id:string,base:PetBase) {
  if(!base || typeof base!=='object' || Array.isArray(base) || Object.keys(base).length!==stats.length) return false;
  const ranges=petRanges(id);
  return stats.every(key=>{
    const [min,max]=ranges[key];
    return Number.isInteger(base[key]) && base[key]>=min && base[key]<=max;
  });
}

export function rollPetBase(id:string,randomInt:(size:number)=>number):PetBase {
  const base={} as PetBase, ranges=petRanges(id);
  for(const key of stats) {
    const [min,max]=ranges[key];
    base[key]=min+randomInt(max-min+1);
  }
  return base;
}

export function petQuality(id:string,base:PetBase) {
  // Each attribute has equal weight, regardless of its unit or growth per level.
  const ranges=petRanges(id);
  const score=stats.reduce((sum,key)=>{
    const [min,max]=ranges[key];
    return sum+(base[key]-min)/(max-min);
  },0)/stats.length + Number.EPSILON; // Include exact thresholds such as 0.3 after summing fractions.
  return score>=.75 ? '传说' : score>=.60 ? '史诗' : score>=.45 ? '精良' : score>=.30 ? '优秀' : '普通';
}

export const petGearSlots=['hat','clothes','weapon','necklace'] as const;
export type PetGearSlot=typeof petGearSlots[number];
export type PetGear=Partial<Record<PetGearSlot,string>>;
export const petGearNames={hat:'帽子',clothes:'衣服',weapon:'武器',necklace:'项链'} as const;
interface PetClothes {
  id:string; slot:PetGearSlot; name:string; price:number; bonus:string; stats:Partial<Attributes>;
}
export const petClothes:PetClothes[]=[
  {id:'scarf',slot:'necklace',name:'绒雪围巾',price:300,bonus:'生命 +18',stats:{hp:18}},
  {id:'cape',slot:'clothes',name:'星月斗篷',price:450,bonus:'攻击 +3',stats:{attack:3}},
  {id:'bell',slot:'clothes',name:'金铃背心',price:450,bonus:'防御 +3',stats:{defense:3}},
  {id:'crown',slot:'hat',name:'星羽冠',price:450,bonus:'幸运 +3',stats:{luck:3}},
  {id:'staff',slot:'weapon',name:'如意棒',price:600,bonus:'攻击 +4',stats:{attack:4}},
];

export function petGear(pet?:Pick<PetState,'gear'|'clothes'>):PetGear {
  const legacy=pet?.clothes && petClothes.find(c=>c.id===pet.clothes);
  return legacy ? {[legacy.slot]:legacy.id} : {...pet?.gear};
}
