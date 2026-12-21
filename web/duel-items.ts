import { comboCost, validatePlane, validateShot, type Arena, type Combo, type Player } from '../assets/scripts/online/arena';
import { isComboExtension } from '../assets/scripts/online/combat';
import type { Room } from '../assets/scripts/online/protocol';

type Selection={mode:'basic'|'ultimate'|'offhand';combo:Combo;flying:boolean};
const storageKey='star-duel-selection';

// The server knows the choice from the first charge onwards. A reload before
// that charge (or after adding another card) should preserve the local picks too.
export function rememberSelection(match:string,turn:number,id:string,selection:Selection) {
  try {
    sessionStorage.setItem(storageKey,JSON.stringify({match,turn,id,selection}));
  } catch { /* Storage may be disabled in a WebView. */ }
}

export function restoreSelection(a:Arena,p:Player,room:Room):Selection|undefined {
  if(!a.duel || a.status!=='playing' || a.active!==p.id || room.volley) return;
  const combo=room.chargingCombo ?? {extra:0,boost:0,fork:false};
  const mode=room.chargingSkill==='ultimate'?'ultimate':'basic';
  if(room.chargingPlane) return {mode,combo,flying:true};
  const committed=mode==='ultimate' || comboCost(combo)>0;
  try {
    const saved=JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
    if(saved && saved.match===room.match && saved.turn===a.turn && saved.id===p.id) {
      const choice:Selection=saved.selection;
      const {flying,mode:next,combo:cards}=choice;
      if(typeof flying==='boolean' && cards && (mode==='basic' || next==='ultimate')) {
        if(flying && !committed && next==='basic' && !comboCost(cards)) {
          validatePlane(p);
          return choice;
        }
        if(!flying && !committed && next==='offhand' && p.uses && p.offhand && !comboCost(cards)) return choice;
        if(!flying && (next==='basic' || next==='ultimate')) {
          validateShot(p,next,cards);
          if(isComboExtension(combo,cards)) return choice;
        }
      }
    }
  } catch { /* A stale or unreadable choice never overrides the server. */ }
  return committed ? {mode,combo,flying:false} : undefined;
}
