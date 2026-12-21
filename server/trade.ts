import { activateTrial, claimVip, vipCardFor, vipInfo } from '../assets/scripts/online/vip';
import { rollPetBase } from '../assets/scripts/online/pet-growth';
import { equipPet, eggInfo, hatch } from '../assets/scripts/online/pets';
import { randomInt } from 'node:crypto';
import { editCards } from '../assets/scripts/online/cards';
import { editSmith } from '../assets/scripts/online/smith';
import { setInvestment } from '../assets/scripts/online/weapon-growth';
import { editOrbs, firstBoard, orbUnlock, rubyEssence } from '../assets/scripts/online/orbs';
import { editTraining } from '../assets/scripts/online/training';
import type { Store } from './store';
import { maxSaleRows, bagLimits, bagSize, boundCount, doses, owned, quote, stock, type Attachment, type Goods, type LineItem,
  type Money } from '../assets/scripts/online/market';
import { addOrnament, recipes, supply, accessories, type Fragment } from '../assets/scripts/online/pack';
import { genderForSet, pairedHairIds, pairedHairPartKeys, pieces, presetLook, setPrice } from '../assets/scripts/online/look';
import { editProfile, nicknameOf, updateCharacterGender, type Profile, type ProfileAction } from '../assets/scripts/online/progression';
import { awardXp } from '../assets/scripts/online/experience';
import { currencies, limits, pets } from '../assets/scripts/online/progression-data';
import { amount, catalogFor, check, fields } from './catalog';
import { playerCatalog } from './discounts';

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
    case 'renameCard': p.trade.renameCards=next; break;
    case 'genderCard': p.trade.genderCards=next; break;
    case 'trainingPotion': p.trade.trainingPotions=next; break;
    case 'vipCard': case 'petPill': case 'cardPack': case 'smith':
      if(key==='vipCard') p.trade.vipCards=next; // The original stack is the seven-day level 1 card.
      else if(next) (p.trade.supplies??={})[key]=next;
      else if(p.trade.supplies) delete p.trade.supplies[key];
      break;
    case 'orb': p.trade.jewels=next; break;
    case 'legacy': p.pack.xpPotions=next; break;
    case 'potion': p.trade.potions[+id-1]=next; break;
    default: throw Error('不能叠加此类物品');
  }
  setBound(p,key,locked);
}

export function consumeVipCard(p:Profile,key='vipCard') {
  check(vipCardFor(key) && owned(p,key)>0,'未持有该 VIP 体验卡');
  change(p,key,-1,boundCount(p,key)>0);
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
    case 'weapon':
      p.weapons[id]={level,tier,bound,active:false,custom};
      setInvestment(p.weapons[id],a.invested);
      break;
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
  check(item && row && !row.lock && amount(count,Number.MAX_SAFE_INTEGER) && row.count>=count,'数量不足、已绑定或物品使用中');
  const [,id='']=key.split(':');
  const shipment:Attachment={key,count,bound};
  if(row.level!==undefined) shipment.level=row.level;
  if(row.tier) shipment.tier=row.tier;
  setInvestment(shipment,row.invested);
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
  setInvestment(p.trade.reserve[slot],state.invested);
  setInvestment(state,a.invested);
  state.bound=true;
  state.custom=a.custom;
  state.level=a.level??0;
  if(kind==='weapon') p.weapons[id]!.tier=a.tier??0;
  p[kind]=id;
}

// Compare physical slots, not virtual outfit summaries. A full bag can still
// receive a stack it already owns or deliveries for another category.
export function fits(before:Profile,after:Profile,items:Goods[]) {
  const size=bagSize(after,items);
  return (Object.keys(bagLimits) as (keyof typeof bagLimits)[]).every(kind=>
    size[kind]<=bagLimits[kind] || size[kind]<=bagSize(before,items)[kind]);
}
export function receive(p:Profile,items:Goods[],a:Attachment,excess:Attachment[],completion=false) {
  const item=items.find(i=>i.key===a.key);
  check(item && item.kind!=='gift','附件已失效，请联系管理员');
  if(item.kind==='outfit') {
    // Each physical piece occupies a slot. Never grant already-owned
    // parts with a discounted completion, including via overflow mail.
    const id=a.key.slice(7);
    for(const piece of pieces) {
      if(piece.id!==id || !piece.price || (completion && p.wardrobe.includes(piece.key))) continue;
      receive(p,items,{key:'piece:'+piece.key,count:1,bound:a.bound},excess);
    }
    return;
  }
  const next=structuredClone(p);
  deposit(next,item,a,completion);
  if(fits(p,next,items)) Object.assign(p,next);
  else excess.push(a);
}
/** Only server-computed recipes reach this point. Consume inputs before
 * granting outputs so a freed slot can hold the product of the same action. */
export function settleSupplies(store:Store,p:Profile,deltas:Record<string,number>,excess:Attachment[]) {
  const entries=Object.entries(deltas);
  if(!entries.length) return;
  const {keyed,data}=catalogFor(store);
  for(const [key,n] of entries) {
    const it=keyed.get(key);
    check(it?.stack && ['cardPack','smith','material','fragment'].includes(it.kind)
      && Number.isSafeInteger(n),'配方物品或数量无效');
    const next=owned(p,key)+n;
    check(next>=0,it.name+'不足');
    check(Number.isSafeInteger(next),it.name+'数量已达上限');
  }
  for(const [key,n] of entries) if(n<0) {
    const bound=Math.min(boundCount(p,key),-n);
    if(bound) change(p,key,-bound,true);
    if(n+bound<0) change(p,key,n+bound,false);
  }
  for(const [key,count] of entries) if(count>0) {
    receive(p,data.items,{key,count,bound:true},excess);
  }
}

function checkout({data,keyed}:ReturnType<typeof playerCatalog>,p:Profile,lines:LineItem[],revision:number,excess:Attachment[],hairStyle?:string) {
  check(data.revision===revision,'商品或价格已更新，请重新确认');
  check(Array.isArray(lines) && amount(lines.length,20),'购物车需包含 1 至 20 件商品');
  if(hairStyle!==undefined) {
    check(typeof hairStyle==='string' && pairedHairIds.includes(hairStyle) &&
      p.gender===genderForSet(hairStyle),'发型不存在或与角色性别不符');
    const expected=pairedHairPartKeys(presetLook(hairStyle)).filter(key=>!p.wardrobe.includes(key))
      .map(key=>'piece:'+key);
    check(expected.length>0 && lines.length===expected.length &&
      lines.every(line=>fields(line,['key','count']) && line.count===1 && expected.includes(line.key)) &&
      new Set(lines.map(line=>line.key)).size===expected.length,'请按整款发型补齐尚未拥有的部件');
    const costs={gold:0,pollen:0,diamonds:0};
    for(const key of expected) {
      const item=keyed.get(key);
      check(item?.retired && item.hairBundle && item.price>0,'发型已下架');
      costs[item.currency]+=item.price;
    }
    for(const currency of ['gold','pollen','diamonds'] as const)
      check(p[currency]>=costs[currency],currencies[currency].name+'不足');
    for(const currency of ['gold','pollen','diamonds'] as const) p[currency]-=costs[currency];
    for(const key of expected) receive(p,data.items,{key,count:1,bound:false},excess,true);
    return;
  }
  const cart=new Set<string>();
  for(const line of lines) {
    check(fields(line,['key','count'])&&typeof line.key==='string','商品参数无效');
    const item=keyed.get(line.key);
    check(item?.listed&&item.shop&&!item.retired&&amount(line.count,item.stack?9999:1),'商品已下架或数量无效');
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
    receive(p,data.items,{key,count,bound:false},excess,true);
  }
}

// Use bound materials first and keep crafted products from laundering a binding.
function craftOrUse(p:Profile,action:ProfileAction,items:Goods[],excess:Attachment[]) {
  if(action.type==='use') {
    check(action.id==='gift','请在背包道具栏选择宠物蛋孵化');
    check(p.pack.gift===1,'未持有礼盒');
    p.pack.gift=0;
    for(const a of accessories) if(a.id!=='pendant'&&!p.pack.owned.includes(a.id))
      receive(p,items,{key:'accessory:'+a.id,count:1,bound:true},excess);
    for(const [name,count] of Object.entries(supply))
      receive(p,items,{key:'fragment:'+name,count,bound:true},excess);
    return;
  }
  const previous=action.type==='craft'||action.type==='duplicate'?structuredClone(p):null;
  const keys=Object.keys(p.trade.bound);
  const before=keys.map(k=>owned(p,k));
  const recipe=action.type==='craft'?recipes.find(x=>x.id===action.id):undefined;
  editProfile(p,action,randomInt);
  let used=false;
  keys.forEach((key,i)=>{
    const consumed=before[i]!-owned(p,key);
    if(consumed>0) {
      used=true;
      setBound(p,key,Math.max(0,p.trade.bound[key]!-consumed));
    }
  });
  if(!previous) return;
  const full=!fits(previous,p,items);
  if(recipe) {
    if(recipe.kind==='weapon') {
      if(used) p.weapons[recipe.output]!.bound=true;
      if(full) {delete p.weapons[recipe.output]; excess.push({key:'weapon:'+recipe.output,count:1,bound:used});}
    } else if(recipe.kind==='accessory') {
      const uid=p.pack.owned[p.pack.owned.length-1]!;
      if(used) p.pack.instances[uid]!.bound=true;
      if(full) {
        p.pack.owned.pop();
        delete p.pack.instances[uid];
        excess.push({key:'accessory:'+recipe.output,count:1,bound:used});
      }
    } else if(recipe.kind==='sand') {
      p.sand-=3;
      receive(p,items,{key:'material:sand',count:3,bound:used},excess);
    }
  }
  if(action.type==='duplicate') {
    const gear=(action.kind==='weapon'?p.weapons:p.offhands)[action.id]!;
    if(used) gear.spare!.bound=true;
    if(full) {
      delete gear.spare;
      delete gear.alternate;
      excess.push({key:action.kind+':'+action.id,count:1,bound:used});
    }
  }
}

export function tradeAction(store:Store,p:Profile,a:ProfileAction,excess:Attachment[] = [],now=Date.now()) {
  check(!!a&&typeof a.type==='string','物品操作无效');
  switch(a.type) {
    case 'vipActivate': {
      check(fields(a,['type','key']),'激活参数无效');
      const key=a.key===undefined?'vipCard':a.key;
      check(!vipInfo(p,now).active,'VIP 生效期间不可使用体验卡，请用激活码续期');
      consumeVipCard(p,key);
      activateTrial(p,key,now);
      return;
    }
    case 'vipClaim': {
      check(fields(a,['type']),'领取参数无效');
      const {sand,stones,pollen,diamonds}=claimVip(p,now);
      const items=catalogFor(store).data.items;
      for(const [key,count] of Object.entries({'material:sand':sand,'material:stones':stones,
        'currency:pollen':pollen,'currency:diamonds':diamonds})) {
        receive(p,items,{key,count,bound:true},excess);
      }
      return;
    }
    case 'petCare': {
      if(a.op==='buy' || a.op==='wear' || a.op==='remove') return equipPet(p,a);
      if(a.op==='wash' || a.op==='accept' || a.op==='keep') {
        check(fields(a,['type','op','id']) && pets.some(x=>x.id===a.id),'请选择宠物');
        const pet=p.pets[a.id];
        check(pet,'请先孵化宠物');
        if(a.op==='wash') {
          check(!pet.pendingBase,'请先选择保留或替换上次的洗髓结果');
          check(owned(p,'petPill')>0,'洗髓丹不足');
          const next=rollPetBase(a.id,randomInt);
          change(p,'petPill',-1,boundCount(p,'petPill')>0);
          pet.pendingBase=next;
        } else {
          check(pet.pendingBase,'没有待确认的洗髓结果');
          if(a.op==='accept') pet.base=pet.pendingBase;
          delete pet.pendingBase;
        }
        return;
      }
      check(a.op==='hatch','宠物操作无效');
      check(fields(a,['type','op','id','bound']) && typeof a.bound==='boolean','请选择一枚宠物蛋');
      const egg=eggInfo(a.id);
      change(p,'egg:'+a.id,-1,a.bound);
      const shards=hatch(p,egg);
      if(shards) receive(p,catalogFor(store).data.items,shards,excess);
      return;
    }
    case 'orbs': return editOrbs(p,a,now);
    case 'cards': return settleSupplies(store,p,editCards(p,a,randomInt),excess);
    case 'smith': return settleSupplies(store,p,editSmith(p,a,randomInt),excess);
    case 'training': {
      const key='trainingPotion';
      const delta=editTraining(p,a,now);
      if(delta>0) return receive(p,catalogFor(store).data.items,{key,count:delta,bound:true},excess);
      const useBound=Math.min(boundCount(p,key),-delta);
      change(p,key,-useBound,true);
      change(p,key,delta+useBound,false);
      return;
    }
    case 'checkout':
      return checkout(playerCatalog(store,now),p,a.lines,a.revision,excess,a.hairStyle);
    case 'organize': {
      check(typeof a.bind==='boolean','请确认绑定方式');
      // Identical stacks already share a count. Only merge keys that have
      // both kinds, leaving every entirely unbound stack giftable.
      if(a.bind) for(const it of catalogFor(store).data.items) {
        const n=boundCount(p,it.key);
        if(it.stack && n>0 && n<owned(p,it.key)) setBound(p,it.key,owned(p,it.key));
      }
      return;
    }
    case 'sellMany': {
      const {data,keyed}=playerCatalog(store,now);
      check(data.revision===a.revision,'回收价格已更新，请重新确认');
      check(Array.isArray(a.lines)&&amount(a.lines.length,maxSaleRows),'请选择要出售的物品');
      const seen=new Set<string>();
      const next=structuredClone(p);
      for(const row of a.lines) {
        check(fields(row,['key','count','slot','bound']) && typeof row.bound==='boolean' &&
          (row.slot===undefined||amount(row.slot,p.trade.reserve.length-1,0)), '请选择背包中的物品');
        const it=keyed.get(row.key);
        check(it && it.sell>0 && (it.kind!=='outfit'||row.slot!==undefined),'该物品不可出售');
        const key=[row.key,row.slot,it.stack&&row.bound].join('@');
        check(!seen.has(key),'选择了重复物品');
        seen.add(key);
      }
      // Remove reserve slots first, before promotion of any primary copies.
      for(const row of [...a.lines].sort((x,y)=>(y.slot??-1)-(x.slot??-1))) {
        withdraw(next,data.items,row,row.bound);
        change(next,'currency:gold',row.count*keyed.get(row.key)!.sell,false);
      }
      Object.assign(p,next);
      return;
    }
    case 'drinkXp': {
      const n=boundCount(p,'legacy'), bound=a.bound??(n>0);
      check(typeof bound==='boolean' && (bound?n:p.pack.xpPotions-n)>0,'未持有该药剂');
      editProfile(p,{type:'drinkXp'});
      if(bound) setBound(p,'legacy',n-1);
      return;
    }
    case 'sell': {
      const {data,keyed}=playerCatalog(store,now);
      check(data.revision===a.revision,'回收价格已更新，请重新确认');
      const it=keyed.get(a.key);
      check(it && it.sell>0 && typeof a.bound==='boolean','该物品不可出售');
      withdraw(p,data.items,a,a.bound);
      change(p,'currency:gold',a.count*it.sell,false);
      return;
    }
    case 'rename': {
      check(fields(a,['type','nickname','purchase']),'改名参数无效');
      const name=nicknameOf(a.nickname);
      check(name.toLowerCase()!==p.name.toLowerCase(),'新昵称不能与当前昵称相同');
      check(!store.db.prepare('SELECT 1 FROM users WHERE name=?').get(name),'昵称已被使用，请换一个');
      if(owned(p,'renameCard')) {
        check(a.purchase===undefined,'已持有改名卡，请直接使用');
        change(p,'renameCard',-1,boundCount(p,'renameCard')>0);
      } else {
        // The player must explicitly confirm the current shop quote. Purchase
        // and use are atomic and require no temporary free inventory slot.
        const buy=a.purchase;
        check(buy && fields(buy,['revision','price']),'请先购买改名卡');
        const {data,keyed}=playerCatalog(store,now);
        const item=keyed.get('renameCard');
        check(item?.listed && item.shop && item.currency==='diamonds' && item.price>0,'改名卡暂未上架');
        check(data.revision===buy.revision && item.price===buy.price,'改名卡价格已更新，请重新确认');
        check(p.diamonds>=item.price,'钻石不足');
        p.diamonds-=item.price;
      }
      p.name=name;
      return;
    }
    case 'changeGender': {
      check(fields(a,['type','target','bound']) && typeof a.bound==='boolean','请确认变性卡');
      check(p.gender,'请先选择角色性别');
      const target=p.gender==='female'?'male':'female';
      check(a.target===target,'角色性别已变化，请重新确认');
      change(p,'genderCard',-1,a.bound);
      updateCharacterGender(p,target);
      return;
    }
    case 'orb': {
      check(a.refine===true,'旧版培养已关闭，请刷新后确认提炼');
      check(typeof a.bound==='boolean'&&amount(a.count),'宝珠数量无效');
      check(p.level>=orbUnlock,'角色 20 级开放宝珠');
      change(p,'orb',-a.count,a.bound);
      (p.orbs??=firstBoard()).essence+=rubyEssence*a.count;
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
        typeof a.id==='string' && (part||['weapon','offhand','outfit'].includes(a.kind)),'请在商城购买商品');
      const key=part?'piece:'+a.part+':'+a.id:a.kind+':'+a.id;
      check(!owned(p,key),'已经拥有该物品');
      const catalog=playerCatalog(store,now);
      checkout(catalog,p,[{key,count:1}],catalog.data.revision,excess);
      if(!part && a.activate && owned(p,key)) editProfile(p,{type:'activate',kind:a.kind,id:a.id});
      return;
    }
    default: return craftOrUse(p,a,catalogFor(store).data.items,excess);
  }
}
