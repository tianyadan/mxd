import {
  care, crops, exchanges, farmLevel, fertilizerPrice, growthTime, land, pickable,
  production, type Barn, type FarmAction, type FarmBoard, type FarmRequest, type Plant, type Plot,
} from '../assets/scripts/online/farm';
import { petSkills } from '../assets/scripts/online/pets';
import { awardPetXp, petXpRoom, petStage } from '../assets/scripts/online/pet-growth';
import { editProfile, pets, walletSnapshot, type Profile } from '../assets/scripts/online/progression';
import type { Attachment } from '../assets/scripts/online/market';
import { amount, catalogFor, check, fields } from './catalog';
import { drawGacha, gachaConfig } from './farm-gacha';
import { storeOverflow } from './overflow';
import { isFriend } from './relations';
import { recordHash, type Store } from './store';
import { receive } from './trade';

interface Field {
  soil:number;
  plant?:Plant & {visitors:string[]};
}
interface Farm extends Barn {
  revision:number;
  xp:number;
  plots:Field[];
}
const openingCoins=10;
const plant = (crop:number,soil:number,sown:number) => ({
  crop,sown,ready:sown+growthTime(crop,soil),water:false,fertilize:false,visitors:[] as string[],
});

function opening(now:number):Farm {
  const plots:Field[]=Array.from({length:16},()=>({soil:0}));
  for(const i of [1,4,5,6,7,8,9,10,13]) plots[i]!.soil=1;
  for(const [i,crop] of [[1,0],[5,2],[8,1],[10,0]] as const)
    plots[i]!.plant=plant(crop,1,now-growthTime(crop,1));
  plots[4]!.plant=plant(1,1,now-70000);
  plots[6]!.plant=plant(2,1,now-20000);
  return {revision:0,xp:0,coins:openingCoins,plots,seeds:crops.map(c=>c.level===1?3:0),
    stock:crops.map(()=>0),fertilizer:3,log:[{at:now,text:'农场开张，赠送 '+openingCoins+' 农场币，田里已有四块地可以收获。'}]};
}

function load(store:Store,id:string) {
  const row=store.db.prepare('SELECT body FROM farms WHERE user_id=?').get(id);
  // Older saves get the same starting balance. Preserve an explicit zero after spending it.
  return row ? {coins:openingCoins,...JSON.parse(String(row.body))} as Farm : undefined;
}
function save(store:Store,id:string,f:Farm) {
  store.db.prepare(`INSERT INTO farms(user_id,body) VALUES(?,?)
    ON CONFLICT(user_id) DO UPDATE SET body=excluded.body`).run(id,JSON.stringify(f));
}
function note(f:Farm,at:number,text:string) {
  f.log.unshift({at,text});
  f.log.length=Math.min(f.log.length,25);
  f.revision++;
}
function visible(field:Field,id:string):Plot {
  if(!field.plant) return {soil:field.soil};
  const {visitors,...p}=field.plant;
  return {soil:field.soil,plant:{...p,picked:visitors.length,mine:visitors.includes(id)}};
}
function friends(store:Store,id:string,now:number) {
  const rows=store.db.prepare(`
    SELECT u.id,u.name,f.body FROM social_links l
      JOIN users u ON u.id=CASE WHEN l.sender=? THEN l.recipient ELSE l.sender END
      LEFT JOIN farms f ON f.user_id=u.id
    WHERE l.accepted=1 AND (l.sender=? OR l.recipient=?) ORDER BY u.name`).all(id,id,id);
  return rows.map(row=>{
    const farm:Farm|undefined=row.body ? JSON.parse(String(row.body)) : undefined;
    const ripe=farm?.plots.filter(field=>pickable(visible(field,id),now)).length??0;
    return {id:String(row.id),name:String(row.name),open:!!farm,ripe};
  }).sort((a,b)=>b.ripe-a.ripe || Number(b.open)-Number(a.open));
}
function cropAt(index:number) {
  check(amount(index,crops.length-1,0),'作物不存在');
  return crops[index]!;
}
function fieldAt(f:Farm,index:number) {
  check(amount(index,f.plots.length-1,0),'地块不存在');
  return f.plots[index]!;
}
function take(f:Farm,crop:number,count:number) {
  const c=cropAt(crop);
  check(f.stock[crop]!>=count,c.name+'不足');
  f.stock[crop]!-=count;
  return c;
}
function pay(p:Profile,n:number) {
  check(p.gold>=n,'金币不足');
  p.gold-=n;
}
function unlocked(f:Farm,crop:number) {
  const c=cropAt(crop);
  check(c.level<=farmLevel(f.xp),'农场 '+c.level+' 级解锁'+c.name);
  return c;
}
function pick(f:Farm,visitor:Farm,index:number,id:string,who:string,now:number) {
  const field=fieldAt(f,index);
  check(field.plant && now>=field.plant.ready,'这块地还没有成熟的作物');
  check(pickable(visible(field,id),now),'这茬已摘过或已达到采摘上限');
  const {crop,visitors}=field.plant;
  visitors.push(id);
  visitor.stock[crop]!++;
  const name=crops[crop]!.name;
  note(f,now,who+' 摘走了 1 份'+name);
  return name;
}

function tend(store:Store,id:string,p:Profile,f:Farm,a:FarmAction,now:number) {
  if('count' in a) check(amount(a.count,99),'每次可操作 1 至 99 份');
  switch(a.type) {
    case 'land': {
      const field=fieldAt(f,a.plot);
      check(!field.plant,'收获后才能升级土地');
      const next=land[field.soil+1];
      check(next,'土地已满级');
      check(farmLevel(f.xp)>=next.level,'农场 '+next.level+' 级解锁'+next.name);
      pay(p,next.cost);
      field.soil++;
      return (field.soil===1?'已开垦':'已升级为')+next.name+'，花费 '+next.cost+' 金币';
    }
    case 'buy': {
      const c=a.item==='fertilizer'?undefined:unlocked(f,a.item);
      const cost=(c?.price??fertilizerPrice)*a.count;
      pay(p,cost);
      if(c) f.seeds[c.id]!+=a.count;
      else f.fertilizer+=a.count;
      return '买入'+(c?c.name+'种子':'肥料')+' × '+a.count+'，花费 '+cost+' 金币';
    }
    case 'sow': {
      const c=unlocked(f,a.crop);
      const fields=a.plot==='all'?f.plots:[fieldAt(f,a.plot)];
      check(f.seeds[c.id]!>0,'种子不足，请到商店购买');
      const empty=fields.filter(x=>x.soil && !x.plant).slice(0,f.seeds[c.id]);
      check(empty.length,'没有已经开垦的空地');
      for(const field of empty) field.plant=plant(c.id,field.soil,now);
      f.seeds[c.id]!-=empty.length;
      return '播下'+c.name+' × '+empty.length;
    }
    case 'water': case 'fertilize': {
      const water=a.type==='water';
      const fields=a.plot==='all' && water?f.plots:[fieldAt(f,a.plot as number)];
      let count=0;
      for(const {plant:b,soil} of fields) {
        if(!b || b.ready<=now || b[a.type]) continue;
        if(!water) {
          check(f.fertilizer>0,'肥料不足，请到商店补充');
          f.fertilizer--;
        }
        b[a.type]=true;
        b.ready=Math.max(now,b.ready-growthTime(b.crop,soil)*care[a.type]/100);
        count++;
      }
      check(count,water?'没有需要浇水的作物':'作物已成熟或已施肥');
      return (water?'浇水':'施肥')+' × '+count+'，生长时间缩短 '+care[a.type]+'%';
    }
    case 'harvest': {
      const fields=a.plot==='all'?f.plots:[fieldAt(f,a.plot)];
      const old=farmLevel(f.xp);
      let xp=0,count=0;
      for(const field of fields) {
        const b=field.plant;
        if(!b || b.ready>now) continue;
        const n=production(b.crop,field.soil)-b.visitors.length;
        f.stock[b.crop]!+=n;
        count+=n;
        xp+=crops[b.crop]!.xp;
        delete field.plant;
      }
      check(count,'还没有成熟的作物');
      f.xp+=xp;
      f.coins+=count;
      const level=farmLevel(f.xp);
      const unlock=crops.filter(c=>c.level>old && c.level<=level).map(c=>c.name);
      return '收获 '+count+' 份，农场币 +'+count+'，农场经验 +'+xp+(unlock.length?'，升至 '+level+' 级，解锁'+unlock.join('、'):'');
    }
    case 'sell': {
      const c=take(f,a.crop,a.count),gold=c.sell*a.count;
      p.gold+=gold;
      return '出售'+c.name+' × '+a.count+'，金币 +'+gold;
    }
    case 'exchange': {
      check(amount(a.recipe,exchanges.length-1,0),'兑换项目不存在');
      const recipe=exchanges[a.recipe]!;
      take(f,recipe.crop,recipe.count*a.count);
      const catalog=catalogFor(store), excess:Attachment[]=[];
      receive(p,catalog.data.items,{key:recipe.key,count:a.count,bound:true},excess);
      storeOverflow(store,id,excess);
      return '兑换'+catalog.keyed.get(recipe.key)!.name+' × '+a.count+(excess.length?'，已寄至邮箱':'，已放入背包');
    }
    case 'feed': case 'follow': {
      const species=pets.find(x=>x.id===a.pet);
      check(species || a.type==='follow' && a.pet==='','请选择宠物');
      const pet=p.pets[a.pet];
      if(a.type==='follow') {
        editProfile(p,{type:'equip',kind:'pet',id:a.pet});
        return species?species.name+' 已出战':'宠物已休息';
      }
      check(pet,'尚未拥有这只宠物');
      const room=petXpRoom(pet);
      check(room>0,'宠物已满级');
      const c=take(f,a.crop,a.count);
      check(a.count<=Math.ceil(room/c.food),'请选择更少的作物，避免浪费');
      const before=pet.level, xp=awardPetXp(pet,a.count*c.food);
      const stage=petStage(pet.level);
      const message=species!.name+' 经验 +'+xp+(before<pet.level?'，升至 '+pet.level+' 级！':'');
      if(stage===petStage(before)) return message;
      const learned=petSkills(a.pet,pet.level,pet.stars).filter(s=>s.level>before && s.level<=pet.level);
      return message+'进化为第'+(stage===2?'二':'三')+'形态，解锁'+learned.map(s=>s.name).join('、')+'！';
    }
    default: throw Error('无效农场操作');
  }
}

const actionFields:Record<FarmAction['type'],string[]> = {
  land:['plot'],buy:['item','count'],sow:['plot','crop'],water:['plot'],fertilize:['plot'],
  harvest:['plot'],steal:['plot'],sell:['crop','count'],exchange:['recipe','count'],
  draw:['currency','count','configVersion'],feed:['crop','pet','count'],follow:['pet'],
};

// One write lock covers the owner's plant, the visitor's basket and any profile rewards.
export function farmRequest(store:Store,id:string,input:FarmRequest,now=Date.now()):FarmBoard {
  return store.transaction(()=>{
    check(fields(input,['owner','nonce','revision','action']),'农场请求无效');
    const {owner=id,nonce,revision,action}=input;
    const visiting=owner!==id;
    check(typeof owner==='string' && (!visiting || isFriend(store,id,owner)),'只能拜访已添加的好友');
    const p=store.profile(id);
    let f=load(store,owner);
    if(!f) {
      check(!visiting,'好友还没有开通农场');
      f=opening(now);
      save(store,id,f);
    }
    const host=visiting?store.profile(owner):p;
    const gacha=gachaConfig(store);
    let message:string|undefined,draw:FarmBoard['draw'];
    if(action!==undefined) {
      check(action && typeof action.type==='string' && Object.prototype.hasOwnProperty.call(actionFields,action.type),'农场操作无效');
      const keys=actionFields[action.type];
      check(fields(action,['type',...keys]) && keys.every(k=>Object.prototype.hasOwnProperty.call(action,k)),'农场参数无效');
      check(typeof nonce==='string' && /^[a-f0-9]{32}$/.test(nonce),'操作编号无效');
      check(visiting===(action.type==='steal'),'不能操作别人的农场');
      const fingerprint=recordHash(['farm',owner,revision,action]);
      const prior=store.db.prepare('SELECT fingerprint FROM requests WHERE user=? AND nonce=?').get(id,nonce);
      if(prior) {
        check(prior.fingerprint===fingerprint,'请勿复用操作编号');
        if(action.type==='draw') {
          const row=store.db.prepare('SELECT item FROM ledger WHERE user=? AND source=?').get(id,'farm/'+nonce);
          check(row,'未找到本次扭蛋记录');
          draw=JSON.parse(String(row.item)).draw;
        }
        message='操作已处理，农场已刷新';
      } else {
        check(!store.db.prepare('SELECT 1 FROM seats WHERE user=?').get(id),'请先退出队伍，再经营农场');
        check(revision===f.revision,'农场已更新，请重新确认');
        const balance=()=>({...walletSnapshot(p),coins:visiting?undefined:f.coins});
        const before=balance();
        if(action.type==='steal') {
          const visitor=load(store,id);
          check(visitor,'请先开通自己的农场');
          const name=pick(f,visitor,action.plot,id,p.name,now);
          message='从'+host.name+'的农场摘到'+name+' × 1';
          note(visitor,now,message);
          save(store,id,visitor);
        } else {
          if(action.type==='draw') ({draw,message}=drawGacha(store,id,p,f,gacha,action));
          else message=tend(store,id,p,f,action,now);
          if(p.gold<crops[0]!.price && !f.stock.some(Boolean) && !f.seeds.some(Boolean) && !f.plots.some(x=>x.plant)) {
            f.seeds[0]=1;
            message+='，补给胡萝卜种子 × 1';
          }
          note(f,now,message);
          store.save(id,p);
        }
        save(store,owner,f);
        store.db.prepare('INSERT INTO requests(user,nonce,fingerprint,created) VALUES(?,?,?,?)').run(id,nonce,fingerprint,now);
        store.db.prepare('INSERT INTO ledger(user,source,item,previous,balance,created) VALUES(?,?,?,?,?,?)')
          .run(id,'farm/'+nonce,JSON.stringify({owner,action,message,draw}),JSON.stringify(before),JSON.stringify(balance()),now);
      }
    }
    const buddy=host.pet||Object.keys(host.pets)[0]||'';
    return {owner,name:host.name,now,revision:f.revision,xp:f.xp,plots:f.plots.map(x=>visible(x,id)),
      buddy,buddyLevel:host.pets[buddy]?.level,message,draw,
      home:visiting?undefined:{vipDraws:p.vip?.draws,eggDraws:f.eggDraws??0,gold:p.gold,coins:f.coins,diamonds:p.diamonds,gacha,
        active:p.pet,seeds:f.seeds,stock:f.stock,fertilizer:f.fertilizer,log:f.log,
        pets:p.pets,friends:friends(store,id,now)}};
  });
}
