import { emit, type Arena, type Target } from './arena';
import { cancel, closeRange } from './arena-enemies';

export const cartX = 379;
const tuning = {
  easy:   { gnaw:6, hammer:18, interrupt:6 },
  normal: { gnaw:7, hammer:22, interrupt:8 },
  hard:   { gnaw:8, hammer:26, interrupt:10 },
};

// Only roll the next skill at a round boundary. The wind-up, landing point
// and remaining damage to interrupt travel with the saved arena.
export function planMushroom(a:Arena, mobs:Target[]) {
  const {gnaw,hammer,interrupt}=tuning[a.difficulty];
  const players=a.players.filter(p=>p.hp);
  const victim=players[(a.round-1)%players.length]!;
  const x=a.origin+cartX;
  const bonus=a.phase===3 ? 5 : 0;
  const source='boss';
  switch(a.round%4) {
    case 1:
      a.intents.push({source,target:'zone',text:'爆裂孢子',x:victim.x,radius:52,amount:18+bonus});
      break;
    case 2: {
      const king=a.targets.find(t=>t.id===source)!;
      const breakDamage=Math.ceil(king.maxHp*interrupt/100);
      a.intents.push({source,target:'cart',text:'碎轨重锤',x,radius:0,amount:hammer+bonus,breakDamage});
      break;
    }
    case 3:
      a.intents.push({source,target:'all',text:'震地冲击',x:a.origin+640,radius:0,all:true,amount:14+bonus});
      break;
    default:
      a.intents.push({source,target:victim.id,text:'追踪毒菇',x:victim.x,radius:0,amount:16+bonus});
  }
  // Older rooms can still have a second sprout. Only one gnaws the axle.
  const biter=mobs.find(t=>t.behavior==='ranged');
  for(const t of mobs) {
    if(t===biter) a.intents.push({source:t.id,target:'cart',x,radius:0,amount:gnaw,text:'啃车'});
    else a.intents.push({source:t.id,target:victim.id,x:victim.x,radius:0,amount:6,text:t.behavior==='melee'?'撞击':'吐籽'});
  }
}

export function hitMushroom(a:Arena,king:Target,damage:number) {
  const hammer=a.intents.find(i=>i.source===king.id && i.breakDamage);
  if(hammer?.breakDamage) {
    hammer.breakDamage=Math.max(0,hammer.breakDamage-damage);
    if(!hammer.breakDamage) cancel(a,king.id,'碎轨重锤已打断');
  }
  // Phase 2 is the shared invulnerable intermission. The king skips it,
  // retaining all incoming damage and effects, even on the crossing hit.
  if(a.phase===1 && king.hp*2<=king.maxHp) {
    a.phase=3;
    a.phaseRound=a.round;
    emit(a,{kind:'phase',source:king.id,target:king.id,after:king.hp,text:'菇王暴怒',duration:420});
  }
}

export function mushroomHint(a:Arena) {
  const intent=a.intents.find(i=>i.source==='boss');
  if(!intent) return a.round%4===2 ? '重锤已打断，继续集火' : '直接攻击菇王';
  if(intent.breakDamage) return '碎轨重锤 · 还差 '+intent.breakDamage+' 伤害打断';
  if(intent.all) return '震地冲击 · 全队受击，可弱化';
  if(intent.radius) return intent.text+' · 走出红区再打';
  const victim=a.players.find(p=>p.id===intent.target);
  return '追踪毒菇 · '+(victim?.hidden?'已躲开':(victim?.name??'')+'可隐身');
}

// Advance for spores and hammer, back off to cast the ranged skills.
// Never walk over a player or pull them into a new instant-kill zone.
export function mushroomStep(a:Arena,king:Target) {
  const forward=(a.round-1)%4<2;
  let x=a.origin+(forward?745:1045);
  for(const p of a.players) {
    if(!p.hp) continue;
    if(p.x<king.x) x=Math.max(x,p.x+closeRange+1);
    else x=Math.min(x,p.x-closeRange-1);
  }
  for(const t of a.targets) {
    if(!t.hp || t===king) continue;
    if(t.x<king.x) x=Math.max(x,Math.min(king.x,t.x+170));
    else x=Math.min(x,Math.max(king.x,t.x-170));
  }
  return king.x+Math.max(-150,Math.min(150,x-king.x));
}
