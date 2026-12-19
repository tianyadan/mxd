import { visibleLook } from '../assets/scripts/online/suits';
import { genderForPart, starterLook, type Look } from '../assets/scripts/online/look';
import type { Profile } from '../assets/scripts/online/progression';
import { avatarHtml } from './avatar';

// Only change the farm preview. The saved outfit, equipped items and combat
// portrait must survive both visits and switching between friends' farms.
export function farmAvatar(p: Pick<Profile, 'look' | 'gender' | 'suit'>): string {
  const {gender}=p,look=visibleLook(p);
  const uniform = gender ?? genderForPart('frontHair', look.frontHair) ?? 'female';
  const base = starterLook(uniform);
  const farmer: Look = {
    ...look, top: base.top, bottom: base.bottom, shoes: base.shoes,
    dress: '', coat: '', back: '', hideBack: false,
  };
  return avatarHtml(farmer, 'stand', '', 'idle', uniform);
}
