import { createHash, randomUUID } from 'node:crypto';
import type { Store } from './store';
import { bagKind, bagLimits, bagSize, type Attachment, type Goods } from '../assets/scripts/online/market';
import type { Profile } from '../assets/scripts/online/progression';

export const fullMessage='背包内容不足，请及时清理，物品放到附件中。';
export function storeOverflow(store:Store,id:string,rows:Attachment[]) {
  if(!rows.length) return;
  const letter=randomUUID(), now=Date.now();
  store.db.prepare(`INSERT INTO letters(id,recipient,sender,nonce,fingerprint,subject,body,attachments,created)
    VALUES(?,?,?,?,?,?,?,?,?)`).run(letter,id,'system',letter.replace(/-/g,''),createHash('sha256').update(JSON.stringify(rows)).digest('hex'),
      '背包已满 · 临时寄存',fullMessage,JSON.stringify(rows),now);
  store.db.prepare('INSERT INTO letter_expiry(letter,expires) VALUES(?,?)').run(letter,now+7*86400000);
}
export function expireLetters(store:Store,now=Date.now()) {
  return store.db.prepare('DELETE FROM letters WHERE id IN (SELECT letter FROM letter_expiry WHERE expires<=?)').run(now).changes;
}
export function latestOverflow(store:Store,id:string) {
  const row=store.db.prepare(`SELECT m.id FROM letters m JOIN letter_expiry e ON e.letter=m.id
    WHERE recipient=? AND removed=0 AND claimed=0 AND expires>? ORDER BY created DESC,m.rowid DESC LIMIT 1`).get(id,Date.now());
  return row?String(row.id):undefined;
}

// Legacy primary templates (including second rolls) fit under each cap.
// Only additional copies could overflow on upgrade. Keep worn gear in place.
export function migrateOverflow(store:Store,id:string,p:Profile,items:Goods[]) {
  if(!p.trade.reserve.length) return;
  const used=bagSize(p,items), overflow:Attachment[]=[];
  for(let i=p.trade.reserve.length-1;i>=0;i--) {
    const kind=bagKind(p.trade.reserve[i]!.key);
    if(used[kind]<=bagLimits[kind]) continue;
    used[kind]--;
    overflow.push(p.trade.reserve.splice(i,1)[0]!);
  }
  storeOverflow(store,id,overflow.reverse());
}
