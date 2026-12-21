import type { Fighter } from '../assets/scripts/online/arena';
import type { Look } from '../assets/scripts/online/look';
import { fighter } from '../assets/scripts/online/progression';
import type { Snapshot } from '../assets/scripts/online/protocol';
import type { SocialData } from '../assets/scripts/online/social';
import { avatarHtml } from './avatar';
import { profileHalo } from './weapon-halo';

export function selfHero({profile:p,self:id,serverTime}:Snapshot):NonNullable<SocialData['inspected']> {
  const f=fighter(p,id,serverTime);
  return {id,name:p.name,...(f.vipLevel?{vipLevel:f.vipLevel}:{}),look:f.look!,gender:p.gender,level:p.level,online:true,power:f.display!.power,fighter:f};
}

// Battle inspection shares the outfit and companion but omits the enhancement ring.
export function portrait(look:Look, gear:Pick<Fighter,'form'|'weaponLevel'|'fashionGlow'> | null, flight?:string, glow=gear?.fashionGlow) {
  return (gear?profileHalo(gear):'')+(flight?'<img class="portrait-flight" src="/game-art/pack/phoenix.webp" alt="飞饰">':'')+
    avatarHtml(look,'stand','inv-hero','idle',undefined,glow);
}

export function publicAttributes(f:Fighter) {
  return {生命:f.hp,伤害:f.display?.baseDamage??f.damage,攻击:f.attack,防御:f.defense,敏捷:f.agility,幸运:f.luck};
}
