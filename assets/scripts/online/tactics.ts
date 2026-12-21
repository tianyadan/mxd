import { emit, type Arena, type Player } from './arena';
import { ground, visibleEnemy } from './arena-aim';
import { hideLimit, isTactic, tactics } from './arena-data';
import { duelRecovery, toolsCost } from './combat';
import { duelRivals, sameTeam } from './duel';

export type TacticId = keyof typeof tactics;
export type TacticLevels = Partial<Record<TacticId,number>>;
export type TacticUses = Partial<Record<TacticId,{used:number;readyAt:number}>>;
const upgradePrices = [300,600,1200,2400] as const;
export const tacticMaxLevel = upgradePrices.length + 1;

// One source for lobby previews, charge reservations and authoritative costs.
// Cooldowns count the owner's actions. Limits cover all stages of one run.
export function tacticInfo(id:TacticId,level=1) {
  if(!isTactic(id) || !Number.isInteger(level) || level<1 || level>tacticMaxLevel) throw Error('道具或等级无效');
  const rank=level-1;
  const info=(cost:number,cooldown:number,limit:number,value:number,description:string,duration=0)=>({
    cost,cooldown,limit:limit+Math.floor(rank/2),value,description,duration,upgradeCost:upgradePrices[rank]??0,
    endsTurn:id==='fly'||id==='heal'||id==='teamHeal',
  });
  switch(id) {
    case 'fly': return info(toolsCost.fly-5*rank,2,Infinity,0,'蓄力飞至落点，结束行动');
    case 'hide': return info(toolsCost.hide-3*rank,3,hideLimit,0,'自身隐身 2 回合，仍受范围伤害',2);
    case 'teamHide': return info(60-3*rank,4,2,0,'全队隐身 2 回合，仍受范围伤害',2);
    case 'heal': {
      const n=15+2*rank;
      return info(30,3,3,n,'自身恢复 '+n+'% 生命，结束行动');
    }
    case 'teamHeal': {
      const n=10+rank;
      return info(30,4,2,n,'全队各恢复 '+n+'% 生命，结束行动');
    }
    case 'noPit': {
      const n=4+rank, turns=level>=3?2:1;
      return info(60-3*rank,4,2,n,'脚下免坑 '+turns+' 回合，副本获得 '+n+'% 生命护盾',turns);
    }
    case 'weaken': {
      const n=12+2*rank;
      return info(60,3,2,n,'所有可见敌人下次攻击伤害降低 '+n+'%');
    }
    case 'enrage': {
      const n=45+5*rank;
      return info(20,3,2,n,'自身怒气 +'+n+'，满怒可选择必杀');
    }
    case 'cleanse': return info(40-5*rank,2,3,0,'解除全队中毒、定身、寒霜和弱化');
    case 'guide': return info(60-3*rank,3,2,0,'下次射击靠近可见敌人时追踪，无法穿墙');
  }
}

function allies(a:Arena,p:Player) {
  return a.players.filter(q=>q.hp>0 && (!a.duel || sameTeam(p,q)));
}

function visibleEnemies(a:Arena,p:Player) {
  if(a.duel) return duelRivals(a,p.id).filter(t=>!t.hidden);
  return a.targets.filter(visibleEnemy);
}

function debuffed(p:Player) {
  return !!(p.poison || p.rooted || p.frost || p.weaken);
}

export function tacticState(p:Player,id:TacticId,reserved=0,a?:Arena) {
  if(!isTactic(id)) throw Error('战斗道具无效');
  const level=p.tacticLevels?.[id]??1;
  const info=tacticInfo(id,level);
  if(id==='fly' && p.soulBuff?.plane) return {...info,level,cost:0,remaining:1,cd:0,
    reason:!p.hp?'已倒下':p.rooted?'定身中':''};
  const enemies=a && (id==='weaken' || id==='guide') ? visibleEnemies(a,p) : undefined;
  const uses=p.tacticUses?.[id];
  const remaining=info.limit-(id==='hide'?p.hideUses:uses?.used??0);
  const readyAt=id==='fly'?p.flyAt:id==='hide'?p.hideAt:uses?.readyAt??0;
  const cd=Math.max(0,readyAt-p.turns);
  const reason=!p.skills.includes(id) ? '未携带'+tactics[id] :
    !p.hp ? '已倒下' :
    id==='guide' && (p.guided || p.soulBuff?.guide) ? '已有引导' :
    remaining<=0 ? '本场'+tactics[id]+'次数已用完' :
    cd ? tactics[id]+'冷却中' :
    id!=='fly' && p.tacticTurn===p.turns ? '本回合已使用道具' :
    p.stamina-reserved<info.cost ? '体力不足' :
    id==='noPit' && a?.terrain?.indestructible ? '地形固定，无需免坑' :
    id==='fly' && p.rooted ? '定身中' :
    id==='hide' && p.hidden ? '已隐身' :
    id==='heal' && p.hp>=p.maxHp ? '生命已满' :
    id==='enrage' && p.rage>=100 ? '怒气已满' :
    a && id==='cleanse' && !allies(a,p).some(debuffed) ? '没有可净化的状态' :
    a && id==='teamHeal' && allies(a,p).every(q=>q.hp>=q.maxHp) ? '全队生命已满' :
    a && id==='teamHide' && allies(a,p).every(q=>q.hidden) ? '全队已隐身' :
    enemies && !enemies.length ? '没有可见的敌人' :
    id==='weaken' && enemies?.every(t=>(t.weaken??0)>=info.value) ? '敌人已被弱化' : '';
  return {...info,level,remaining,cd,reason};
}

export function useTactic(a:Arena,p:Player,id:TacticId) {
  if(id==='fly') throw Error('纸飞机需要蓄力');
  const {reason,cost,cooldown,value,endsTurn,duration}=tacticState(p,id,0,a);
  if(reason) throw Error(reason);
  const text=tactics[id];
  const source=p.id;
  const from={x:p.x,y:(p.y??ground)-70};
  switch(id) {
    case 'heal': case 'teamHeal': {
      // Advance playback once. Each ally receives the heal on the same frame.
      let castMs=480;
      for(const q of id==='heal'?[p]:allies(a,p)) {
        if(q.hp>=q.maxHp) continue;
        const before=q.hp, amount=Math.ceil(q.maxHp*value/100);
        q.hp=Math.min(q.maxHp,before+(a.duel?duelRecovery(amount,a.turn):amount));
        emit(a,{kind:'heal',source,target:q.id,text,before,after:q.hp,amount:q.hp-before,
          from,to:{x:q.x,y:(q.y??ground)-70},duration:castMs});
        castMs=0;
      }
      break;
    }
    case 'hide': case 'teamHide':
      for(const q of id==='hide'?[p]:allies(a,p)) {
        q.hidden=true;
        q.hideUntil=Math.max(q.hideUntil,q.turns+duration);
        emit(a,{kind:'skill',source,target:q.id,text:text+' '+duration+' 回合 · 仍会受到范围伤害'});
      }
      break;
    case 'enrage': {
      const before=p.rage;
      p.rage=Math.min(100,before+value);
      emit(a,{kind:'skill',source,target:source,text:text+' · 怒气 +'+(p.rage-before),before,after:p.rage,amount:p.rage-before});
      break;
    }
    case 'noPit': {
      p.noPit=duration;
      const before=p.barrier;
      if(!a.duel) p.barrier+=Math.ceil(p.maxHp*value/100);
      emit(a,{kind:'shield',source,target:source,text:'免坑 '+duration+' 回合',before,after:p.barrier,amount:p.barrier-before});
      break;
    }
    case 'guide':
      p.guided=true;
      emit(a,{kind:'skill',source,target:source,text:text+' · 下次射击追踪可见敌人'});
      break;
    case 'weaken': {
      for(const enemy of visibleEnemies(a,p)) {
        if((enemy.weaken??0)>=value) continue;
        enemy.weaken=value;
        emit(a,{kind:'skill',source,target:enemy.id,text:text+' · 下次攻击 −'+value+'%'});
      }
      break;
    }
    case 'cleanse':
      for(const q of allies(a,p).filter(debuffed)) {
        delete q.poison;
        q.rooted=0;
        delete q.frost;
        delete q.weaken;
        emit(a,{kind:'skill',source,target:q.id,text});
      }
      break;
  }
  p.stamina-=cost;
  p.tacticTurn=p.turns;
  p.extraDelay+=toolsCost.delay;
  if(id==='hide') {
    p.hideUses++;
    p.hideAt=p.turns+cooldown;
  } else {
    const uses=p.tacticUses??={};
    uses[id]={used:(uses[id]?.used??0)+1,readyAt:p.turns+cooldown};
  }
  return endsTurn;
}
