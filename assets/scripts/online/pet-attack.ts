import { emit, shotImpact, type Arena, type BattleEvent, type Player, type Shot, type Target } from './arena';
import { ground } from './arena-aim';
import { strike } from './arena-enemies';
import { multiplier } from './combat';
import { duelMultiplier } from './duel';
import { bossGuarded } from './encounter';
import { arrivalMs } from './flight-clock';
import { petRam, petSkillCost, ramPower } from './pets';
import { pets } from './progression-data';

export function petAttackState(p:Player) {
  if(!p.display?.petLevel || !pets.some(pet=>pet.id===p.pet)) return;
  return {level:p.display.petLevel,reason:p.petEnergy<petSkillCost?'宠物能量还差 '+(petSkillCost-p.petEnergy)+' 点':''};
}

interface Contacts {
  impacts:BattleEvent[];
  cumulative:number[];
  adjusted:number;
}

// Follow only the final physical impact, including split and orb branches.
// A direct contact owns the follow-up. Splash alone picks the nearest victim.
// Never search the field for a replacement after a miss, KO or concealment.
export function followPet(a:Arena,p:Player,shot:Shot,contacts:ReadonlyMap<Target,Contacts>) {
  if(shot.skill==='pet' || !p.hp || !shot.damage || a.status!=='playing') return;
  const pet=petAttackState(p);
  if(!pet) return;
  const bullets=shot.bullets;
  let last=0;
  for(let i=1;i<bullets.length;i++) if(arrivalMs(bullets[i]!)>=arrivalMs(bullets[last]!)) last=i;
  const bullet=bullets[last]!;
  if(bullet.offMap) return;
  const end=bullet.path.at(-1)!;
  let victim:Target|undefined, closest=Infinity;
  for(const [t,series] of contacts) {
    if(!series.impacts.some(e=>e.bullet===last && e.kind==='hit')) continue;
    if(t.id===bullet.hit) { victim=t; break; }
    const distance=Math.hypot(t.x-end.x,t.y-end.y);
    if(distance<closest) { victim=t; closest=distance; }
  }
  if(!victim || !victim.hp || (bullet.hit && bullet.hit!==victim.id) ||
    victim.kind==='boss' && bossGuarded(a)) return;
  const rival=a.duel ? a.players.find(q=>q.id===victim.id) : undefined;
  if(a.duel && (!rival?.hp || rival.hidden)) return;
  const target=rival??victim;
  const before=target.hp;
  // Apply only the marginal damage allowed by this shot's existing burst
  // curve. The preceding hit already consumed the target's wards and rolls.
  const series=contacts.get(victim)!;
  const power=ramPower(pet.level,p.petStars??1);
  const raw=p.damage*(1+(p.petBoost??0)/100)*power/100;
  const hit=a.duel ? raw*(1-(p.frost??0)/100)*duelMultiplier(p,victim,0,false)
    : raw*multiplier(p,victim);
  const sum=series.cumulative.at(-1)!;
  const total=shotImpact(a,p,victim,sum+hit,shot.skill);
  const damage=Math.round(total)-Math.round(series.adjusted);
  if(damage<=0) return;
  const source=p.id;
  const impact=emit(a,{kind:'hit',source,target:target.id,text:petRam,before,petStrike:'ram',duration:460,
    from:{x:p.x,y:p.y??ground},to:{x:target.x,y:rival?(rival.y??ground)-47:victim.y}});
  if(rival) {
    rival.hp=Math.max(0,before-damage);
    if(!rival.hp) emit(a,{kind:'death',source,target:rival.id,duration:240,text:rival.name+' 倒下了'});
  } else strike(a,victim,damage,false,source);
  impact.after=target.hp;
  impact.amount=before-target.hp;
}
