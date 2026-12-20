import { emit, type Arena, type ArenaAction, type Player } from './arena';
import { ground } from './arena-aim';
import { dungeonFor } from './arena-data';
import { guardDamage, strike } from './arena-enemies';
import { duelRecovery, multiplier } from './combat';
import { duelImpact, duelMultiplier, duelRivals } from './duel';
import { bossGuarded, pveImpact } from './encounter';
import { offhandWard } from './progression-data';
import { petSlots, sproutForms, sproutPower, validPetSlots } from './sprout';

export function petAttackState(a:Arena,p:Player,slot:number) {
  if(p.pet!=='03' || (slot!==0 && slot!==1)) return;
  const level=p.display?.petLevel??0;
  const slots=petSlots(level,p.petSlots);
  if(!validPetSlots(p.pet,level,slots)) return;
  const skill=sproutForms.find(s=>s.skill===slots[slot]);
  if(!skill) return;
  // A hidden opponent, an invulnerable boss and puzzle objects are never
  // acquired. Client and server both derive targets from the visible field.
  const candidates=a.duel ? duelRivals(a,p.id).filter(q=>!q.hidden) :
    a.targets.filter(t=>t.hp>0 && t.stance===undefined && (t.kind==='enemy' || t.kind==='boss' && !bossGuarded(a)));
  if(skill.skill==='dew') candidates.sort((x,y)=>x.hp-y.hp);
  else candidates.sort((x,y)=>Math.abs(x.x-p.x)-Math.abs(y.x-p.x));
  const targets=skill.skill==='bloom'?candidates:candidates.slice(0,1);
  const cooldown=Math.max(0,(p.petReady?.[skill.skill]??0)-p.turns);
  const reason=cooldown?'还需 '+cooldown+' 回合冷却':p.petUsed===p.turns?'本回合已使用宠物技能':
    !targets.length?'没有可攻击的敌人':'';
  return {skill,targets,cooldown,reason,power:sproutPower(skill,level,p.petStars??1)};
}

export function usePetAttack(a:Arena,p:Player,action:Extract<ArenaAction,{type:'petSkill'}>) {
  const state=petAttackState(a,p,action.slot);
  if(!state || Object.keys(action).length!==2) throw Error('未携带该宠物技能');
  const {skill,targets,reason,power}=state;
  if(reason) throw Error(reason);
  (p.petReady??={})[skill.skill]=p.turns+skill.cooldown;
  p.petUsed=p.turns;
  const from={x:p.x,y:p.y??ground};
  const source=p.id, text=skill.name, raw=p.damage*power/100;
  emit(a,{kind:'skill',source,target:source,text,petSkill:p.pet,petStrike:skill.skill,from,to:{x:from.x,y:from.y-95}});
  for(const target of targets) {
    if(a.status!=='playing') break;
    const before=target.hp;
    const to={x:target.x,y:'kind' in target ? target.y : (target.y??ground)-48};
    const impact=emit(a,{kind:'hit',source,target:target.id,text,from,to,before,petStrike:skill.skill});
    if('kind' in target) {
      const amount=pveImpact(dungeonFor(a.dungeonId),a.difficulty,target,raw*multiplier(p,target),'basic',a.stage);
      strike(a,target,Math.max(1,Math.round(amount)),false,source);
    } else {
      const amount=duelImpact(raw*duelMultiplier(p,target,0,false),target.maxHp,'basic',a.turn);
      const ward=target.ward?offhandWard(target.maxHp,true):0;
      const guard=guardDamage(a,target,source,Math.max(0,Math.round(amount)-(target.absorb??0)-ward));
      target.ward=false;
      target.hp=Math.max(0,before-guard.damage);
      if(guard.damage) target.rage=Math.min(100,target.rage+15);
      if(!target.hp) emit(a,{kind:'death',source,target:target.id,duration:240,text:target.name+' 倒下了'});
      else if(guard.recover && guard.damage) {
        const hp=target.hp;
        target.hp=Math.min(target.maxHp,hp+duelRecovery(guard.recover,a.turn));
        emit(a,{kind:'heal',source:target.id,target:target.id,text:'回春宝珠',before:hp,after:target.hp,amount:target.hp-hp,to});
        impact.after=hp;
      }
    }
    impact.after??=target.hp;
    impact.amount=before-impact.after;
    if(!impact.amount) impact.kind='block';
  }
}
