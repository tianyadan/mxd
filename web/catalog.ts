import { defaultCatalog, type CatalogData } from '../assets/scripts/online/market';
import { outfits, offhands, weapons } from '../assets/scripts/online/progression-data';
import { pieces } from '../assets/scripts/online/look';
import { accessories } from '../assets/scripts/online/pack';

// One revision per client, shared by wardrobe, forge, battle previews and mail.
// Prices are always reconfirmed by the server. The simulation keeps its own snapshots.
export let listings=defaultCatalog();
let index=new Map(listings.items.map(x=>[x.key,x]));
export const goods=(key:string)=>index.get(key);
export function installCatalog(data:CatalogData) {
  listings=data;
  index=new Map(data.items.map(x=>[x.key,x]));
  for(const [kind,group] of Object.entries({weapon:weapons,offhand:offhands,outfit:outfits,accessory:accessories}))
    for(const entry of group) {
      const item=goods(kind+':'+entry.id);
      if(item) entry.name=item.name;
    }
  for(const piece of pieces) piece.name=goods('piece:'+piece.key)?.name??piece.name;
  for(const w of weapons) {
    const entry=goods('weapon:'+w.id);
    if(entry) w.quality=entry.quality;
  }
}
