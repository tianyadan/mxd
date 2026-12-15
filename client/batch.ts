import {maxSaleRows,type Goods,type StockRow} from '../assets/scripts/online/market';

export type Entry={item:Goods;row:StockRow};
export function rowKey({row}:Entry){
  return [row.key,row.bound,row.slot??'main'].join('/');
}
export const allowedSale=({item,row}:Entry)=>item.sell>0&&!row.lock&&row.slot!==-1&&
  (item.kind!=='outfit'||row.slot!==undefined);
export const description=({item,row}:Entry)=>item.name+
  (row.level!==undefined?' +'+row.level:'')+(row.custom?' · 定制':'')+
  (row.slot===-1?' · 异纹':row.slot!==undefined?' · 备用 '+(row.slot+1):'');

export function groupStacks(stock:Entry[]){
  const bound=new Map<string,number>();
  for(const {item,row} of stock){
    if(item.stack&&row.bound&&row.slot===undefined)bound.set(row.key,row.count);
  }
  return stock.flatMap(({item,row})=>item.stack&&!row.bound&&row.slot===undefined&&bound.has(row.key)
    ?[{item,free:row.count,bound:bound.get(row.key)!}]:[]);
}

// A snapshot can be reconstructed on every poll. Neither an array index nor
// object identity identifies a physical stack across pages and refreshes.
export class Batch {
  private chosen=new Map<string,Entry>();
  constructor(readonly profileKey:string,readonly revision:number){}
  valid(key:string,revision:number){return this.profileKey===key&&this.revision===revision;}
  has(entry:Entry){return this.chosen.has(rowKey(entry));}
  get size(){return this.chosen.size;}
  get entries(){return [...this.chosen.values()];}
  get total(){return this.entries.reduce((n,{row,item})=>n+row.count*item.sell,0);}
  lines(){
    return this.entries.map(({row:{key,count,bound,slot}})=>({key,count,bound,slot}));
  }
  toggle(page:Entry[]){
    const eligible=page.filter(allowedSale);
    const more=eligible.filter(v=>!this.has(v));
    if(this.size+more.length>maxSaleRows)return false;
    if(more.length)for(const entry of more)this.chosen.set(rowKey(entry),entry);
    else for(const entry of eligible)this.chosen.delete(rowKey(entry));
    return true;
  }
}
export class BagState {
  selection?:Batch;
  quantity=1;
  focused='';
  review?:{kind:'sale';batch:Batch;multi:boolean;page:number}|
    {kind:'organize';mixed:ReturnType<typeof groupStacks>;profileKey:string;page:number};

  back(){
    if(this.review)this.review=undefined;
    else if(this.selection)this.selection=undefined;
    else return false;
    return true;
  }
}
