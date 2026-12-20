import { starterLook, type Gender, type Look } from './look';

// A costume is one atomic visual override, never a list of newly owned pieces.
// Unlocks are independent of the base wardrobe and the three saved looks.
const styles = [
  {id:'pilot',name:'云帆领航员',male:{style:'07',hat:'07',hair:'03',color:'03',glasses:'03',face:'03'},
    female:{style:'23',hat:'23',hair:'04',color:'04',glasses:'02',face:'04'}},
  {id:'scholar',name:'月夜观星师',male:{style:'12',hat:'12',hair:'01',color:'02',glasses:'01',face:'02'},
    female:{style:'24',hat:'24',hair:'06',color:'06',glasses:'06',face:'06'}},
] as const;

export const suits:ReadonlyArray<{id:string;name:string}>=styles;
export type Suit = {id:string;hidden:boolean;hideHat?:boolean;hideGlasses?:boolean};
export function suitLook(id:string,gender:Gender):Look {
  const style=styles.find(s=>s.id===id)?.[gender];
  if(!style) throw new Error('套装不存在');
  return {...starterLook(gender),frontHair:style.hair,backHair:style.hair,hairColor:style.color,faceType:style.face,
    hat:style.hat,glasses:style.glasses,top:style.style,bottom:style.style,shoes:style.style};
}

export function visibleLook(p:{look:Look;gender?:Gender|null;suit?:Suit}):Look {
  if (!p.suit || p.suit.hidden || !p.gender) return p.look;
  const look=suitLook(p.suit.id,p.gender);
  // Neither free suit includes a back piece. Keep the equipped one and its visibility.
  look.back=p.look.back;
  look.hideBack=p.look.hideBack;
  if(p.suit.hideHat) look.hideHat=true;
  if(p.suit.hideGlasses) look.hideGlasses=true;
  return look;
}
