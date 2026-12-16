import type { Profile } from './progression';

export const orbUnlock = 20;
export const orbMax = 21;
export const orbFusionLevel = 17;
export const orbFusionStart = 3;
export const orbStages = [1,3,6,9,13,orbFusionLevel,orbMax] as const;
export const orbFamilies = { stat:'属性', offense:'攻击', guard:'防御' } as const;
export type Family = keyof typeof orbFamilies;

// The same level curves feed the item card, stat sheet and encounter resolver.
const stat = (name:string, value:(level:number)=>number) => ({
  name, family:'stat' as const, value, chance:(_level:number)=>0, cooldown:0,
  describe:(level:number)=>name+' +'+value(level)+'。同名最多镶嵌 3 颗。',
});
function passive(family:'offense'|'guard', name:string, cooldown:number,
  rate:(level:number)=>number, value:(level:number)=>number, detail:(n:number,level:number)=>string) {
  const chance=(level:number)=>Math.round(rate(level)*10)/10;
  return {family,name,cooldown,chance,value,describe:(level:number)=>
    (family==='offense'?'攻击':'受到攻击')+'时有 '+chance(level)+'% 概率'+detail(value(level),level)+'。冷却 '+cooldown+' 回合。'};
}
const baseTypes = {
  attack:stat('攻击',l=>2*l), defense:stat('防御',l=>2*l),
  agility:stat('敏捷',l=>7*l), luck:stat('幸运',l=>2*l),
  hp:stat('生命',l=>8*l), damage:stat('伤害',l=>Math.floor(l*1.6)),
  armor:stat('护甲',l=>5*l), shred:stat('破甲',l=>5*l),
  combo:passive('offense','连击',4,l=>2+l*.4,()=>1,()=> '追加 1 次主弹攻击'),
  burst:passive('offense','强击',3,l=>10+l,l=>12+3*l,n=>'使本次伤害提高 '+n+'%'),
  wound:passive('offense','重伤',3,l=>12+l,l=>2+2*l,(n,l)=>'使每次命中额外造成 '+(1+l)+'% + '+n+' 伤害'),
  breach:passive('offense','穿甲',2,l=>12+l,l=>Math.min(100,20+6*l),n=>'使本次攻击忽略 '+n+'% 护甲与防御'),
  siphon:passive('offense','汲取',3,l=>10+l,l=>5+l,n=>'恢复实际伤害的 '+n+'% 生命'),
  frost:passive('offense','寒霜',3,l=>10+l,l=>15+3*l,n=>'使命中的敌人下次对角色造成的伤害降低 '+n+'%'),
  sturdy:passive('guard','坚韧',3,l=>13+l,l=>4+3*l,n=>'减少本次伤害 '+n+' 点'),
  fury:passive('guard','激怒',4,l=>2.8+l*.4,()=>100,()=> '立即回满怒气'),
  evade:passive('guard','免伤',4,l=>2.2+l*.4,()=>100,()=> '抵消本次伤害和附带的毒素'),
  shell:passive('guard','叶障',3,l=>10+l,l=>5+2*l,n=>'获得 '+n+' 点护盾，可抵挡本次和后续伤害'),
  renewal:passive('guard','回春',3,l=>10+l,l=>3+l,n=>'在受伤存活后恢复 '+n+'% 最大生命'),
  cleanse:passive('guard','净化',3,l=>12+l,l=>10+2*l,n=>'清除毒素和扎根，并减免本次 '+n+'% 伤害'),
};
export type BaseOrbKind = keyof typeof baseTypes;
type OrbStat = 'attack'|'defense'|'agility'|'luck'|'hp'|'damage'|'armor'|'shred';
type StatPart = [OrbStat,number];
const partText=([key,n]:StatPart)=>baseTypes[key].name+' +'+n;
function paired(name:string,first:OrbStat,second:OrbStat,left:number,right:number) {
  const primary=(level:number)=>Math.round(baseTypes[first].value(level)*left);
  const parts=(level:number):StatPart[]=>[
    [first,primary(level)],[second,Math.round(baseTypes[second].value(level)*right)],
  ];
  return {...stat(name,primary),first,second,parts,
    describe:(level:number)=>parts(level).map(partText).join('、')+'。同名最多镶嵌 3 颗。'};
}
function dual(name:string,first:'attack'|'defense'|'agility'|'luck',second:'damage'|'armor') {
  return {...paired(name,first,second,.75,.75),needs:[first,second] as const};
}
const dualTypes={
  attackDamage:dual('攻伤','attack','damage'),attackArmor:dual('攻甲','attack','armor'),
  defenseDamage:dual('防伤','defense','damage'),defenseArmor:dual('防甲','defense','armor'),
  agilityDamage:dual('敏伤','agility','damage'),agilityArmor:dual('敏甲','agility','armor'),
  luckDamage:dual('幸伤','luck','damage'),luckArmor:dual('幸甲','luck','armor'),
};
export const orbRecipes={
  ...dualTypes,
  superDamage:{...paired('超伤','damage','armor',1.5,.5),needs:['attackDamage','anyDual'] as const},
  superArmor:{...paired('超甲','damage','armor',.5,1.5),needs:['defenseArmor','anyDual'] as const},
  damageArmor:{...paired('伤甲','damage','armor',1,1),needs:['anyDual','anyDual'] as const},
};
export type RecipeKind=keyof typeof orbRecipes;
export type Ingredient=typeof orbRecipes[RecipeKind]['needs'][number];
export const orbTypes={...baseTypes,...orbRecipes};
export type OrbKind = keyof typeof orbTypes;
// Preserve the twenty-item reward cycle. Crafted kinds exist only in the book and the player's board.
export const orbKinds = Object.keys(baseTypes) as OrbKind[];
export const recipeKinds = Object.keys(orbRecipes) as RecipeKind[];
export const orbBook = [...orbKinds,...recipeKinds];
export const isRecipe=(k:OrbKind):k is RecipeKind=>recipeKinds.includes(k as RecipeKind);
export const isDual=(k:OrbKind)=>Object.prototype.hasOwnProperty.call(dualTypes,k);
export type EquippedOrb = { kind:OrbKind; level:number };
export type Orb = EquippedOrb & { id:number; xp:number; locked:boolean };
export interface OrbBoard {
  next:number; items:Orb[]; slots:(number|null)[];
  open:number; progress:number; drills:number; essence:number;
  day:number; drops:number;
}
// Inner triangle first, then the outer ring clockwise. Only the next socket can be drilled.
export const sockets:Family[] = ['offense','guard','stat','stat','stat','guard','stat','stat','stat','stat','stat','stat'];
export const initialHoles=5;
export const drillCosts=[2,4,7,12,18,26,36];
export const orbCapacity=200;
export const rubyEssence=180;
export const drillEssence=900;
export const orbRewards={
  daily:{count:3,level:3,drills:4,xp:450},
  quest:{count:1,level:2,drills:2,xp:180},
  easy:{count:1,level:1,drills:1,xp:120},
  normal:{count:2,level:2,drills:2,xp:200},
  hard:{count:2,level:3,drills:3,xp:320},
} as const;
export const orbDay=(now:number)=>Math.floor((now+8*3600000)/86400000);
export const drillNeed=(b:OrbBoard)=>drillCosts[b.open-initialHoles]??0;
export const orbTier=(l:number)=>orbStages.reduce<number>((t,start,i)=>l>=start?i:t,0);
const xpSteps=[30,60,90,180,350,550,900,1350,3800,5200,7100,7600,7900,8200,8500,8800,9100,9400,9700,10000];
export function orbNext(o:EquippedOrb) {
  const factor=o.kind==='damage'?3:orbTypes[o.kind].family==='stat'?1:2;
  return (xpSteps[o.level-1]??0)*factor;
}
export function orbRemaining(o:Orb) {
  let need=0;
  for(let level=o.level;level<orbMax;level++) need+=orbNext({...o,level});
  return need-o.xp;
}
function invested(o:Orb,from:number) {
  let xp=o.xp;
  for(let level=from;level<o.level;level++) xp+=orbNext({...o,level});
  return xp;
}
export const orbSalvage=(o:Orb)=>100+Math.floor(invested(o,1)*.8);
export const fusionRefund=(o:Orb)=>invested(o,orbFusionLevel);
export const matchesIngredient=(kind:OrbKind,need:Ingredient)=>need==='anyDual'?isDual(kind):kind===need;
export function fusionReady(b:OrbBoard,o:Orb) {
  return o.level>=orbFusionLevel&&!o.locked&&!b.slots.includes(o.id);
}
function add(b:OrbBoard,kind:OrbKind,level:number) {
  const orb={kind,level,id:b.next++,locked:false,xp:0};
  if(b.items.length<orbCapacity) b.items.push(orb);
  else b.essence+=orbSalvage(orb);
}
export function firstBoard():OrbBoard {
  const b:OrbBoard={next:1,items:[],slots:sockets.map(()=>null),open:initialHoles,
    progress:0,drills:3,essence:300,day:0,drops:0};
  for(const type of ['attack','hp','agility','combo','sturdy','fury'] as const) add(b,type,1);
  return b;
}
export function equippedOrbs(p:Profile):EquippedOrb[] {
  if(p.level<orbUnlock || !p.orbs) return [];
  const b=p.orbs;
  return b.items.filter(o=>b.slots.includes(o.id)).map(({kind,level})=>({kind,level}));
}
export function orbParts({kind,level}:EquippedOrb):StatPart[] {
  const def=orbTypes[kind];
  if(def.family!=='stat') return [];
  return 'parts' in def?def.parts(level):[[kind as OrbStat,def.value(level)]];
}
export const orbStatText=(o:EquippedOrb,separator='、')=>orbParts(o).map(partText).join(separator);
export function orbStats(p:Profile) {
  const bonus={attack:0,defense:0,agility:0,luck:0,hp:0,damage:0,armor:0,shred:0};
  for(const o of equippedOrbs(p)) for(const [attr,n] of orbParts(o)) bonus[attr]+=n;
  return bonus;
}
function check(ok:unknown,reason='宝珠存档损坏'):asserts ok {
  if(!ok) throw Error(reason);
}
const uint=(n:number)=>Number.isSafeInteger(n)&&n>=0;
export function validateOrbs(b:OrbBoard) {
  check(b && [b.next,b.open,b.progress,b.drills,b.essence,b.day,b.drops].every(uint) && b.next>0);
  check(Array.isArray(b.items)&&b.items.length<=orbCapacity && Array.isArray(b.slots)&&b.slots.length===sockets.length);
  check(b.open>=initialHoles&&b.open<=sockets.length && (drillNeed(b)?b.progress<drillNeed(b):b.progress===0));
  const ids=new Map<number,Orb>();
  for(const o of b.items) {
    check(o&&uint(o.id)&&o.id>0&&o.id<b.next&&!ids.has(o.id)&&orbBook.includes(o.kind)&&typeof o.locked==='boolean');
    check(uint(o.level)&&o.level>=(isRecipe(o.kind)?orbFusionStart:1)&&o.level<=orbMax&&uint(o.xp)&&o.xp<Math.max(1,orbNext(o)));
    ids.set(o.id,o);
  }
  const counts=new Map<OrbKind,number>();
  for(const [i,id] of b.slots.entries()) {
    if(id===null) continue;
    const o=ids.get(id);
    check(o&&i<b.open&&b.slots.indexOf(id)===i&&orbTypes[o.kind].family===sockets[i]);
    counts.set(o.kind,(counts.get(o.kind)??0)+1);
    check(counts.get(o.kind)!<=3);
  }
}

// Cycle through all twenty before repeating. Neither retries nor practice reroll drops.
export function orbReward(p:Profile,source:keyof typeof orbRewards) {
  if(p.level<orbUnlock) return '';
  const b=p.orbs??=firstBoard();
  const {count,level,drills,xp}=orbRewards[source];
  const names:string[]=[];
  const overflow=Math.max(0,b.items.length+count-orbCapacity);
  for(let i=0;i<count;i++) {
    const kind=orbKinds[(b.drops++*7+5)%orbKinds.length]!;
    add(b,kind,level);
    names.push(orbTypes[kind].name);
  }
  b.drills+=drills;
  b.essence+=xp;
  return names.join('、')+'宝珠 '+level+'级'+' · 钻头 +'+drills+' · 珠尘 +'+xp+(overflow?' · 满仓转珠尘 ×'+overflow:'');
}

export type OrbAction = {type:'orbs'} & (
  | {op:'daily'}
  | {op:'drill';count:number}
  | {op:'recycle';count:number}
  | {op:'fuse';id:number;partner:number;result:RecipeKind}
  | {op:'set';id:number;slot:number}
  | {op:'remove'|'lock'|'salvage'|'level';id:number}
);
export function editOrbs(p:Profile,a:OrbAction,now:number) {
  check(p.level>=orbUnlock,'角色 20 级开放宝珠');
  const b=p.orbs??firstBoard();
  if(a.op==='daily') {
    const day=orbDay(now);
    check(day>b.day,'今天的星辉礼已经领取');
    p.orbs=b;
    b.day=day;
    orbReward(p,'daily');
  } else if(a.op==='drill') {
    const cost=drillNeed(b);
    check(cost>0,'全部孔位已开放');
    check(uint(a.count)&&a.count>0&&a.count<=cost-b.progress && a.count<=b.drills,'钻头不足或投入过多');
    b.drills-=a.count;
    b.progress+=a.count;
    if(b.progress===cost) { b.open++; b.progress=0; }
  } else if(a.op==='recycle') {
    check(b.open===sockets.length,'全部开孔后可提炼钻头');
    check(uint(a.count)&&a.count>0&&a.count<=b.drills,'钻头数量无效');
    check(uint(b.essence+drillEssence*a.count),'珠尘数量超限');
    b.drills-=a.count;
    b.essence+=drillEssence*a.count;
  } else {
    const o=b.items.find(it=>it.id===a.id);
    check(o,'未持有这颗宝珠');
    const slot=b.slots.indexOf(o.id);
    switch(a.op) {
      case 'fuse': {
        check(recipeKinds.includes(a.result),'进阶配方无效');
        const partner=b.items.find(it=>it.id===a.partner);
        check(partner&&partner.id!==o.id,'请选择两颗不同的宝珠');
        const [left,right]=orbRecipes[a.result].needs;
        check(matchesIngredient(o.kind,left)&&matchesIngredient(partner.kind,right)||
          matchesIngredient(partner.kind,left)&&matchesIngredient(o.kind,right),'宝珠与配方不符');
        check(fusionReady(b,o)&&fusionReady(b,partner),'材料须达到 17 级，且已解锁、未镶嵌');
        const refund=fusionRefund(o)+fusionRefund(partner);
        check(uint(b.essence+refund)&&uint(b.next+1),'进阶数量超限');
        b.items=b.items.filter(it=>it!==o&&it!==partner);
        b.items.push({kind:a.result,level:orbFusionStart,id:b.next++,locked:true,xp:0});
        b.essence+=refund;
        break;
      }
      case 'set': {
        check(uint(a.slot)&&a.slot<b.open,'请先开启孔位');
        check(slot<0&&sockets[a.slot]===orbTypes[o.kind].family,'宝珠类型与孔位不符');
        const same=b.slots.filter((id,i)=>i!==a.slot && id!==null && b.items.find(item=>item.id===id)?.kind===o.kind);
        check(same.length<3,'同名属性宝珠最多镶嵌 3 颗');
        b.slots[a.slot]=o.id;
        break;
      }
      case 'remove':
        check(slot>=0,'这颗宝珠尚未镶嵌');
        b.slots[slot]=null;
        break;
      case 'lock': o.locked=!o.locked; break;
      case 'salvage':
        check(!o.locked && slot<0,'请先解锁并卸下宝珠');
        b.essence+=orbSalvage(o);
        b.items.splice(b.items.indexOf(o),1);
        break;
      case 'level': {
        const need=orbNext(o)-o.xp;
        check(need>0,'已达到最高等级');
        check(b.essence>0,'珠尘不足');
        const spend=Math.min(b.essence,need);
        b.essence-=spend;
        o.xp+=spend;
        if(o.xp===orbNext(o)) {o.level++; o.xp=0;}
        break;
      }
      default: throw Error('未知宝珠操作');
    }
  }
  validateOrbs(b);
  p.orbs=b;
}
