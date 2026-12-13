import type { Store } from './store';
import { boundCount, doses, owned, quote, stock, type Attachment, type Goods, type LineItem,
  type Money } from '../assets/scripts/online/market';
import { addOrnament, recipes, supply, type Fragment } from '../assets/scripts/online/pack';
import { pieces, setPrice } from '../assets/scripts/online/look';
import { editProfile, type Profile, type ProfileAction } from '../assets/scripts/online/progression';
import { awardXp } from '../assets/scripts/online/experience';
import { currencies, limits } from '../assets/scripts/online/progression-data';
import { amount, catalogFor, check, fields } from './catalog';

export function bindStarter(p:Profile):Profile {
  for(const w of Object.values(p.weapons)) w.bound=true;
  for(const key of ['sand','stones'] as const) setBound(p,'material:'+key,p[key]);
  for(const [id,n] of Object.entries(p.shards)) setBound(p,'shard:'+id,n);
  return p;
}

function setBound(p:Profile,key:string,n:number) {
  if(n) p.trade.bound[key]=n;
  else delete p.trade.bound[key];
}
function change(p:Profile,key:string,n:number,bound:boolean) {
  const next=owned(p,key)+n, locked=boundCount(p,key)+(bound?n:0);
  check(amount(next,Number.MAX_SAFE_INTEGER,0) && locked>=0 && locked<=next,'物品数量不足或已超上限');
  const [kind,id='']=key.split(':');
  switch(kind) {
    case 'material': p[id as 'sand'|'stones']=next; break;
    case 'currency': p[id as Money]=next; return;
    case 'fragment': p.pack.fragments[id as Fragment]=next; break;
    case 'shard': p.shards[id]=next; break;
    case 'egg': if(next) p.pack.eggs[id]=next; else delete p.pack.eggs[id]; break;
    case 'orb': p.trade.jewels=next; break;
    case 'legacy': p.pack.xpPotions=next; break;
    case 'potion': p.trade.potions[+id-1]=next; break;
    default: throw Error('不能叠加此类物品');
  }
  setBound(p,key,locked);
}

function wardrobe(p:Profile,key:string,add:boolean,bound:boolean) {
  const outfit=key.startsWith('outfit:'), id=key.slice(key.lastIndexOf(':')+1);
  for(const piece of pieces.filter(x=>x.price && x.id===id && (outfit || 'piece:'+x.key===key))) {
    if(add) {
      if(p.wardrobe.includes(piece.key)) continue;
      p.wardrobe.push(piece.key);
    } else p.wardrobe=p.wardrobe.filter(k=>k!==piece.key);
    setBound(p,'piece:'+piece.key,Number(add&&bound));
  }
  if(!setPrice(p.wardrobe,id)) {
    if(!p.outfits.includes(id)) p.outfits.push(id);
  } else {
    p.outfits=p.outfits.filter(s=>s!==id);
    if(p.outfit===id) p.outfit='01';
  }
}

/** Called only on a private profile inside the enclosing transaction. */
export function deposit(p:Profile,item:Goods,a:Attachment,completion=false) {
  const {key,count,bound,level=0,tier=0,custom}=a, [,id='']=key.split(':');
  if(item.stack) return change(p,key,count,bound);
  // A gift must never replace a previously enhanced item, even for the same template.
  if(owned(p,key)) {
    p.trade.reserve.push({...a});
    return;
  }
  switch(item.kind) {
    case 'weapon': p.weapons[id]={level,tier,bound,active:false,custom}; break;
    case 'offhand': p.offhands[id]={level,bound,active:false}; break;
    case 'outfit': case 'piece':
      // Mail delivers a full set. A shop completion only purchases the missing pieces.
      if(item.kind==='outfit'&&!completion) for(const piece of pieces) {
        if(piece.id===id && piece.price && p.wardrobe.includes(piece.key))
          p.trade.reserve.push({key:'piece:'+piece.key,count:1,bound});
      }
      wardrobe(p,key,true,bound);
      break;
    case 'accessory':
      addOrnament(p.pack,id);
      Object.assign(p.pack.instances[id]!,{level,bound});
      break;
    default: throw Error('附件类型无效');
  }
}

/** Do not trust any stats or ownership flags from the sender. */
export function withdraw(p:Profile,items:Goods[],request:LineItem & {slot?:number},bound:boolean):Attachment {
  const {key,count,slot}=request;
  const item=items.find(i=>i.key===key);
  const row=stock(p,items).find(x=>x.key===key&&x.slot===slot&&x.bound===bound);
  check(item && row && !row.lock && amount(count) && row.count>=count,'数量不足、已绑定或物品使用中');
  const [,id='']=key.split(':');
  const shipment:Attachment={key,count,bound};
  if(row.level!==undefined) shipment.level=row.level;
  if(row.tier) shipment.tier=row.tier;
  if(row.custom) shipment.custom=row.custom;
  if(slot!==undefined) {
    check(amount(slot,p.trade.reserve.length-1,0),'副本编号无效');
    p.trade.reserve.splice(slot,1);
  } else if(item.stack) change(p,key,-count,bound);
  else {
    switch(item.kind) {
      case 'weapon': delete p.weapons[id]; break;
      case 'offhand': delete p.offhands[id]; break;
      case 'outfit': case 'piece': wardrobe(p,key,false,false); break;
      case 'accessory':
        p.pack.owned=p.pack.owned.filter(x=>x!==id);
        delete p.pack.instances[id];
        break;
      default: throw Error('物品不可转移');
    }
    // Promote an identical spare when the primary copy leaves the bag.
    const other=p.trade.reserve.findIndex(x=>x.key===key);
    if(other>=0) deposit(p,item,p.trade.reserve.splice(other,1)[0]!);
    if(item.kind==='outfit' && other<0) for(const piece of pieces) {
      if(piece.id!==id || !piece.price) continue;
      const index=p.trade.reserve.findIndex(a=>a.key==='piece:'+piece.key);
      if(index>=0) {
        const [copy]=p.trade.reserve.splice(index,1);
        wardrobe(p,copy!.key,true,copy!.bound);
      }
    }
  }
  return shipment;
}

function selectCopy(p:Profile,slot:number) {
  check(amount(slot,p.trade.reserve.length-1,0),'备用装备不存在');
  const a=p.trade.reserve[slot]!, [kind,id='']=a.key.split(':');
  check(kind==='weapon'||kind==='offhand','只能切换主副手');
  const state=kind==='weapon'?p.weapons[id]:p.offhands[id];
  check(state,'请重新打开背包');
  p.trade.reserve[slot]={key:a.key,count:1,bound:!!state.bound,level:state.level,
    tier:kind==='weapon'?p.weapons[id]!.tier:0,custom:state.custom};
  state.bound=a.bound;
  state.custom=a.custom;
  state.level=a.level??0;
  if(kind==='weapon') p.weapons[id]!.tier=a.tier??0;
  p[kind]=id;
}

function checkout(store:Store,p:Profile,lines:LineItem[],revision:number) {
  const {data,keyed}=catalogFor(store);
  check(data.revision===revision,'商品或价格已更新，请重新确认');
  check(Array.isArray(lines) && amount(lines.length,20),'购物车需包含 1 至 20 件商品');
  const cart=new Set<string>();
  for(const line of lines) {
    check(fields(line,['key','count'])&&typeof line.key==='string','商品参数无效');
    const item=keyed.get(line.key);
    check(item?.listed&&item.shop&&amount(line.count,item.stack?9999:1),'商品已下架或数量无效');
    check(!cart.has(item.key),'同一商品请合并数量');
    cart.add(item.key);
  }
  for(const {key,count} of lines) {
    const item=keyed.get(key)!;
    if(item.kind==='piece') check(!cart.has('outfit:'+key.split(':')[2]),'整套和散件不可重复购买');
    if(!item.stack&&item.kind!=='weapon') check(!owned(p,key),'已经拥有该物品');
    const cost=quote(p,item)*count;
    check(cost>0 && p[item.currency]>=cost,currencies[item.currency].name+'不足');
    p[item.currency]-=cost;
    deposit(p,item,{key,count,bound:false},true);
  }
}

// Use bound materials first and keep crafted products from laundering a binding.
function craftOrUse(p:Profile,action:ProfileAction) {
  if(action.type==='use') {
    const {id,bound}=action;
    if(id==='gift') {
      const first=p.pack.owned.length;
      editProfile(p,action);
      for(const key of p.pack.owned.slice(first)) p.pack.instances[key]!.bound=true;
      for(const [name,n] of Object.entries(supply)) {
        const key='fragment:'+name;
        setBound(p,key,boundCount(p,key)+n);
      }
      return;
    }
    check(fields(action,['type','id','bound'])&&typeof id==='string'&&id.startsWith('egg')&&
      (bound===undefined||typeof bound==='boolean'),'孵化参数无效');
    const pet=id.slice(3), key='egg:'+pet, locked=boundCount(p,key);
    const takeBound=bound??(locked>0);
    check(takeBound?locked:owned(p,key)-locked,'未持有该宠物蛋');
    const duplicate=!!p.pets[pet];
    editProfile(p,{type:'use',id});
    if(takeBound) {
      setBound(p,key,locked-1);
      const shard='shard:'+pet;
      if(duplicate) setBound(p,shard,boundCount(p,shard)+10);
    }
    return;
  }
  const keys=Object.keys(p.trade.bound);
  const before=keys.map(k=>owned(p,k));
  const recipe=action.type==='craft'?recipes.find(x=>x.id===action.id):undefined;
  editProfile(p,action);
  let used=false;
  keys.forEach((key,i)=>{
    const consumed=before[i]!-owned(p,key);
    if(consumed>0) {
      used=true;
      setBound(p,key,Math.max(0,p.trade.bound[key]!-consumed));
    }
  });
  if(!used) return;
  if(recipe) {
    if(recipe.kind==='weapon') p.weapons[recipe.output]!.bound=true;
    else if(recipe.kind==='accessory') p.pack.instances[p.pack.owned[p.pack.owned.length-1]!]!.bound=true;
    else {
      const key=recipe.kind==='sand'?'material:sand':'egg:'+recipe.output;
      setBound(p,key,(p.trade.bound[key]??0)+(recipe.kind==='sand'?3:1));
    }
  }
  if(action.type==='duplicate') {
    const gear=(action.kind==='weapon'?p.weapons:p.offhands)[action.id]!;
    gear.spare!.bound=true;
  }
}

export function tradeAction(store:Store,p:Profile,a:ProfileAction) {
  check(!!a&&typeof a.type==='string','物品操作无效');
  switch(a.type) {
    case 'checkout':
      return checkout(store,p,a.lines,a.revision);
    case 'sell': {
      const {data,keyed}=catalogFor(store);
      check(data.revision===a.revision,'回收价格已更新，请重新确认');
      const it=keyed.get(a.key);
      check(it && it.sell>0 && typeof a.bound==='boolean','该物品不可出售');
      withdraw(p,data.items,a,a.bound);
      change(p,'currency:gold',a.count*it.sell,false);
      return;
    }
    case 'orb': {
      check(typeof a.bound==='boolean'&&amount(a.count),'宝珠数量无效');
      const count=Math.min(5-p.pack.studies.jewel,a.count);
      check(count>0,'宝珠已满级');
      change(p,'orb',-count,a.bound);
      p.pack.studies.jewel+=count;
      return;
    }
    case 'selectCopy': return selectCopy(p,a.slot);
    case 'potion': {
      check(amount(a.id,5)&&amount(a.count),'经验药水等级或数量无效');
      check(p.level<limits.level,'角色已满级');
      const key='potion:'+a.id, bound=boundCount(p,key), total=owned(p,key);
      check(a.bound===undefined||typeof a.bound==='boolean','请选择药水');
      check((a.bound===undefined?total:a.bound?bound:total-bound)>=a.count,'药水数量不足');
      const xp=doses[a.id-1]!;
      const gain=awardXp(p,xp*a.count);
      const used=Math.ceil(gain/xp), useBound=a.bound===false?0:Math.min(bound,used);
      change(p,key,-useBound,true);
      change(p,key,useBound-used,false);
      return;
    }
    // Keep older single-buy shortcuts on the same pricing and listing rules.
    case 'buyPart': case 'buy': {
      const part=a.type==='buyPart';
      check(fields(a,part?['type','part','id']:['type','kind','id','activate']) &&
        typeof a.id==='string' && (part||['weapon','offhand','outfit'].includes(a.kind)),'请在商城购买商品或宠物蛋');
      const key=part?'piece:'+a.part+':'+a.id:a.kind+':'+a.id;
      check(!owned(p,key),'已经拥有该物品');
      checkout(store,p,[{key,count:1}],catalogFor(store).data.revision);
      if(!part && a.activate) editProfile(p,{type:'activate',kind:a.kind,id:a.id});
      return;
    }
    default: return craftOrUse(p,a);
  }
}
