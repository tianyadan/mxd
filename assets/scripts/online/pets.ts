import { limits, pets } from './progression-data';
import type { Profile } from './progression';
import type { Arena, Player } from './arena';
import { duelRecovery } from './combat';
import { sameTeam } from './duel';
import { petClothes, petGear, petGearSlots, type PetGearSlot } from './pet-growth';
export { petClothes } from './pet-growth';

export type PetAction =
  | {type:'petCare';op:'hatch';id:string;bound:boolean}
  | {type:'petCare';op:'wash'|'accept'|'keep';id:string}
  | {type:'petCare';op:'remove';id:string;slot:PetGearSlot}
  | {type:'petCare';op:'buy'|'wear';id:string;clothes:string};

function check(ok:unknown,message:string):asserts ok {
  if(!ok) throw Error(message);
}
export function eggInfo(id:string) {
  const species=pets.find(p=>p.id===id || p.id+'-4'===id);
  check(species,'宠物蛋不存在');
  return {pet:species.id,stars:id===species.id?1:4};
}

// The trade layer removes the selected stack and delivers bound shards or mail.
export function hatch(profile:Profile,{pet,stars}:ReturnType<typeof eggInfo>) {
  const old=profile.pets[pet];
  if(!old) {
    profile.pets[pet]={level:1,xp:0,stars,active:0};
    return;
  }
  const count=Math.min(old.stars,stars)*5;
  old.stars=Math.max(old.stars,stars);
  return {key:'shard:'+pet,count,bound:true};
}

export function equipPet(p:Profile,action:Extract<PetAction,{op:'buy'|'wear'|'remove'}>) {
  check(Object.keys(action).length===4 && pets.some(x=>x.id===action.id),'请选择宠物');
  const pet=p.pets[action.id];
  check(pet,'请先孵化宠物');
  const gear=petGear(pet);
  if(action.op==='remove') {
    check(petGearSlots.includes(action.slot) && gear[action.slot],'该部位尚未装备');
    delete gear[action.slot];
  } else if(action.op==='wear' && action.clothes==='') {
    // Legacy clients can only clear their single equipped item.
    const slots=petGearSlots.filter(slot=>gear[slot]);
    check(slots.length===1,'请选择要卸下的部位');
    delete gear[slots[0]!];
  } else {
    const outfit=petClothes.find(x=>x.id===action.clothes);
    check(outfit,'宠物装备不存在');
    const unlocked=p.petClothes?.includes(outfit.id);
    if(action.op==='buy') {
      check(!unlocked,'已解锁该装备');
      check(p.gold>=outfit.price,'金币不足');
      p.gold-=outfit.price;
      (p.petClothes??=[]).push(outfit.id);
    } else check(action.op==='wear' && unlocked,'尚未解锁该装备');
    gear[outfit.slot]=outfit.id;
  }
  delete pet.clothes;
  if(Object.keys(gear).length) pet.gear=gear;
  else delete pet.gear;
}

export const petSkillCost=30;
export const petShell={name:'宠物炮弹',amount:200};
export const petRam='冲撞追击';
export function ramPower(level:number,stars:number) {
  return 20+Math.floor(level/5)+Math.max(1,Math.min(limits.stars,stars))-1;
}

type TurnEffect='ward'|'rage'|'heal'|'damage'|'cleanse';
interface Skill {
  name:string; level:number; description:string;
  effect:'ram'|'shell'|TurnEffect; amount:number; team:boolean;
}

// The same data drives the journal, the battle sheet and turn resolution.
export function petSkills(id:string,level:number,stars:number):Skill[] {
  const power=ramPower(level,stars);
  const common:Skill[]=[
    {name:petRam,level:1,effect:'ram',amount:power,team:false,
      description:'普攻或必杀末弹命中后追击一次，造成普攻 '+power+'% 的伤害'},
    {...petShell,level:1,effect:'shell',team:false,
      description:'消耗 '+petSkillCost+' 能量，按住蓄力，松开发射宠物，命中造成 '+petShell.amount+'% 暴击'},
  ];
  const skill=(name:string,level:number,effect:TurnEffect,amount=0,team=false):Skill=>{
    const description=(team?'全队':'自身')+({
      ward:'获得生命上限 '+amount+'% 的护盾',
      rage:'怒气 +'+amount,
      heal:'恢复生命上限的 '+amount+'%',
      damage:'本回合伤害 +'+amount+'%',
      cleanse:'解除中毒、定身、寒霜和弱化',
    }[effect]);
    return {name,level,description,effect,amount,team};
  };
  switch(id) {
    case '01': return [...common,skill('青苔护盾',20,'ward',4),skill('林间露珠',40,'heal',3)];
    case '02': return [...common,skill('引星',20,'rage',8),skill('星光漫游',40,'rage',4,true)];
    case '03': return [...common,skill('火眼金睛',20,'cleanse'),skill('大圣护体',40,'ward',4,true)];
    case '04': return [...common,skill('铁甲工事',20,'ward',6),skill('蚁巢壁垒',40,'ward',3,true)];
    case '05': return [...common,skill('波纹鼓舞',20,'rage',3,true),skill('潮汐之歌',40,'cleanse',0,true)];
    case '06': return [...common,skill('晨鸣',20,'rage',5),skill('烈羽',40,'damage',8)];
    default:return [];
  }
}

interface PetEvent {kind:'skill'|'shield'|'heal'; target:Player; text:string; before:number; after:number}
export function petTurn(a:Arena,p:Player) {
  delete p.petBoost;
  const events:PetEvent[]=[];
  const level=p.display?.petLevel??0;
  if(!p.pet || !level || !p.hp) return events;
  const party=a.players.filter(q=>q.hp>0 && (!a.duel||sameTeam(p,q)));
  for(const s of petSkills(p.pet,level,p.petStars??1)) {
    if(s.level>level || s.effect==='ram' || s.effect==='shell') continue;
    for(const target of s.team?party:[p]) {
      const emit=(kind:PetEvent['kind'],before:number,after:number)=>{
        if(before!==after) events.push({kind,target,before,after,text:s.name});
      };
      const value=Math.ceil(target.maxHp*s.amount/100);
      const recovery=a.duel?duelRecovery(value,a.turn):value;
      switch(s.effect) {
        case 'heal': {
          const before=target.hp;
          target.hp=Math.min(target.maxHp,before+recovery);
          emit('heal',before,target.hp);
          break;
        }
        case 'rage': {
          const before=target.rage;
          target.rage=Math.min(100,before+s.amount);
          emit('skill',before,target.rage);
          break;
        }
        case 'ward': {
          // Pet shields stop growing at 25%, but never reduce an existing barrier.
          const before=target.barrier;
          const limit=Math.ceil(target.maxHp*.25);
          target.barrier=Math.max(before,Math.min(limit,before+recovery));
          emit('shield',before,target.barrier);
          break;
        }
        case 'damage': {
          const before=target.petBoost??0;
          target.petBoost=before+s.amount;
          emit('skill',before,target.petBoost);
          break;
        }
        case 'cleanse':
          if(target.poison||target.rooted||target.frost||target.weaken) {
            delete target.poison;
            target.rooted=0;
            delete target.frost;
            delete target.weaken;
            emit('skill',0,1);
          }
      }
    }
  }
  return events;
}
