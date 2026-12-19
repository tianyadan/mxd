import type { Fighter } from '../assets/scripts/online/arena';
import type { Look } from '../assets/scripts/online/look';
import { fighter } from '../assets/scripts/online/progression';
import type { Snapshot } from '../assets/scripts/online/protocol';
import type { SocialData } from '../assets/scripts/online/social';
import { avatarHtml } from './avatar';
import { profileHalo } from './weapon-halo';

export function selfHero({profile:p,self:id}:Snapshot):NonNullable<SocialData['inspected']> {
  const f=fighter(p,id);
  return {id,name:p.name,look:f.look!,gender:p.gender,level:p.level,online:true,power:f.display!.power,fighter:f};
}

// The same idle action, enhancement ring and equipped companion in all public mirrors.
export function portrait(look:Look, gear:Pick<Fighter,'form'|'weaponLevel'>, flight?:string) {
  return profileHalo(gear)+(flight?'<img class="portrait-flight" src="/game-art/pack/phoenix.webp" alt="飞饰">':'')+
    avatarHtml(look,'stand','inv-hero');
}

export function publicAttributes(f:Fighter) {
  return {生命:f.hp,伤害:f.display?.baseDamage??f.damage,攻击:f.attack,防御:f.defense,敏捷:f.agility,幸运:f.luck};
}
