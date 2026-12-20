import { limits, pets, type Attributes } from './progression-data';
import type { Profile } from './progression';
import type { Arena, Player } from './arena';
import { duelRecovery } from './combat';
import { sameTeam } from './duel';
import { petSlots, sproutForms, validPetSlots, type SproutSkill } from './sprout';

export type PetAction =
  | {type:'petCare';op:'hatch';id:string;bound:boolean}
  | {type:'petCare';op:'slots';id:string;slots:SproutSkill[]}
  | {type:'petCare';op:'buy'|'wear';id:string;clothes:string};

interface PetClothes {
  id:string; name:string; price:number; bonus:string; stats:Partial<Attributes>;
}
export const petClothes:PetClothes[]=[
  {id:'scarf',name:'绒雪围巾',price:300,bonus:'生命 +18',stats:{hp:18}},
  {id:'cape',name:'星月斗篷',price:450,bonus:'攻击 +3',stats:{attack:3}},
  {id:'bell',name:'金铃背心',price:450,bonus:'防御 +3',stats:{defense:3}},
];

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

export function equipPet(p:Profile,action:Exclude<PetAction,{op:'hatch'}>) {
  check(Object.keys(action).length===4 && pets.some(x=>x.id===action.id),'请选择宠物');
  const pet=p.pets[action.id];
  check(pet,'请先孵化宠物');
  if(action.op==='slots') {
    check(validPetSlots(action.id,pet.level,action.slots),'请选择已解锁且不重复的宠物技能');
    pet.slots=action.slots.slice();
    return;
  }
  if(action.op==='wear' && action.clothes==='') {
    delete pet.clothes;
    return;
  }
  const outfit=petClothes.find(x=>x.id===action.clothes);
  check(outfit,'宠物服饰不存在');
  const unlocked=p.petClothes?.includes(outfit.id);
  if(action.op==='buy') {
    check(!unlocked,'已解锁该服饰');
    check(p.gold>=outfit.price,'金币不足');
    p.gold-=outfit.price;
    (p.petClothes??=[]).push(outfit.id);
  } else check(action.op==='wear' && unlocked,'尚未解锁该服饰');
  pet.clothes=outfit.id;
}

export const petSkillCost=30;
type Effect='ward'|'rage'|'heal'|'damage'|'cleanse';
interface Skill {
  name:string; level:number; description:string;
  effect:Effect; amount:number; team:boolean;
}

// The same data drives the journal, the battle sheet and turn resolution.
export function petSkills(id:string,level:number,stars:number):Skill[] {
  const rank=Math.max(1,Math.min(limits.stars,stars));
  const scale=rank+Math.floor((level-1)/3);
  const skill=(name:string,level:number,effect:Effect,amount=0,team=false):Skill=>{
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
    case '01': return [
      skill('青苔护盾',1,'ward',4+scale),skill('林间露珠',5,'heal',3),skill('净土',10,'cleanse'),
    ];
    case '02': return [
      skill('引星',1,'rage',8+scale),skill('萤火之力',5,'damage',6),skill('星光漫游',10,'rage',6,true),
    ];
    case '03': return [
      skill('春芽雨',sproutForms[0].level,'heal',2+scale,true),
      skill('叶露',sproutForms[1].level,'cleanse'),skill('新绿',sproutForms[2].level,'ward',3,true),
    ];
    case '04': return [
      skill('铁甲工事',1,'ward',6+scale),skill('不屈',5,'rage',8),skill('蚁巢壁垒',10,'ward',5,true),
    ];
    case '05': return [
      skill('波纹鼓舞',1,'rage',3+scale,true),skill('浮泡屏障',5,'ward',4,true),skill('潮汐之歌',10,'cleanse',0,true),
    ];
    case '06': return [
      skill('啄击追击',1,'damage',6+scale),skill('晨鸣',5,'rage',10),skill('烈羽',10,'damage',8),
    ];
    default:return [];
  }
}

interface PetEvent {kind:'skill'|'shield'|'heal'; target:Player; text:string; before:number; after:number}
export function petTurn(a:Arena,p:Player) {
  delete p.petBoost;
  const events:PetEvent[]=[];
  const level=p.display?.petLevel??0;
  if(!p.pet || !level || !p.hp || p.petEnergy<petSkillCost) return events;
  const party=a.players.filter(q=>q.hp>0 && (!a.duel||sameTeam(p,q)));
  const slots=p.pet==='03'?petSlots(level,p.petSlots):undefined;
  for(const [i,s] of petSkills(p.pet,level,p.petStars??1).entries()) {
    if(s.level>level) continue;
    if(slots && !slots.includes(sproutForms[i]!.skill)) continue;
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
  if(events.length) p.petEnergy-=petSkillCost;
  return events;
}
