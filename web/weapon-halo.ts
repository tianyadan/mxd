import { aura } from '../assets/scripts/online/pack';
import type { Fighter } from '../assets/scripts/online/arena';

type Equipped = Pick<Fighter,'weaponLevel'|'form'>;

// weaponForm uses frames 3–6 for +12 and its three advancement tiers.
// The form alone cannot distinguish +7 from +8, so preload from the level too.
export function haloPath(p:Equipped) {
  const color=aura({level:p.weaponLevel??0,tier:Math.max(0,p.form-3)});
  return color?'vfx/halo-'+color:'';
}

export function profileHalo(p:Equipped) {
  const key=haloPath(p);
  return key?`<img class="weapon-halo" alt="" aria-hidden="true" src="/game-art/${key}.webp">`:'';
}
