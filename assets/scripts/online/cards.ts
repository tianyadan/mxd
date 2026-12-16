import type { Profile } from './progression';

export const cardUnlock=15;
export const cardMax=30;
export const cardPacks={
  any:'星轨卡盒',relic:'神器卡盒','1':'晨露卡盒','2':'菌伞卡盒','3':'暮光卡盒','4':'流沙卡盒','5':'霜羽卡盒',
} as const;
export type CardPack=keyof typeof cardPacks;
export type DeckId=Exclude<CardPack,'any'>;
export const cardPackIds:CardPack[]=['any','relic','1','2','3','4','5'];
export function cardDungeonPack(id:string):CardPack {
  switch(id) {
    case 'first-seed': return '1';
    case 'mushroom-crossing': return '2';
    case 'twilight-warden': return '3';
    case 'sand-workshop': return '4';
    case 'snow-observatory': return '5';
    default: return 'any';
  }
}

export const cardStarter=10;
export const cardQualities=['铜','银','金'] as const;
export const cardRates=[75,22,3] as const;
export const cardOddsText=cardQualities.map((name,i)=>name+' '+cardRates[i]+'%').join('、');
export const cardSouls=[15,35,100] as const;
export const openingSouls=5;
export const cardAttributes={attack:'攻击',defense:'防御',hp:'生命',agility:'敏捷',luck:'幸运'} as const;
type Stat=keyof typeof cardAttributes;
type Effects=Record<Stat,number>;
type Bonus={count:number;stat:Stat;value:number};
type Spec={id:string;deck:DeckId;name:string;art:string;main:boolean;stat:Stat};
type Portrait=[name:string,art:string,stat:Stat];
type Deck={id:DeckId;name:string;cards:Spec[];bonuses:Bonus[]};

// Catalogue order is part of the save format. New designs get new IDs.
function deck(id:DeckId,name:string,effects:[Stat,number][],portraits:Portrait[]):Deck {
  const cards=portraits.map(([name,art,stat],i)=>({id:id+'-'+i,deck:id,name,art,main:!i,stat}));
  const bonuses=effects.map(([stat,value],i)=>({count:[2,4,5][i]!,stat,value}));
  return {id,name,cards,bonuses};
}
export const cardDecks:Deck[]=[
  deck('relic','五大神器',[['attack',2],['luck',4],['attack',5]],[
    ['星轨琴','weapon/06-06','attack'],['星翎回环','weapon/07-06','agility'],
    ['竹灵团团','weapon/08-06','hp'],['曜晶裂月','weapon/09-06','defense'],['啾啾飞航','weapon/10-06','luck']]),
  deck('1','第一颗种子',[['hp',20],['defense',4],['hp',40]],[
    ['花冠鹿王','boss/01','hp'],['橡盔卫','mob/meadow-acorn','defense'],
    ['莓果哨','mob/meadow-berry','attack'],['铃兰使','mob/meadow-dew','luck'],['葵冠长','mob/meadow-sun','agility']]),
  deck('2','蘑菇岔路',[['defense',2],['hp',30],['defense',6]],[
    ['拦路菇王','boss/02-night','defense'],['菌伞车长','boss/02','agility'],
    ['石壳菇','mob/02','hp'],['芽灵','mob/01','attack'],['矿桥铃','relic/01','luck']]),
  deck('3','暮光守林者',[['agility',20],['luck',4],['agility',60]],[
    ['暮光守林者','boss/03','agility'],['哨鸟','mob/03','attack'],
    ['巡林员','hero/01','defense'],['叶伞','relic/02','hp'],['月铃','relic/03','luck']]),
  deck('4','流沙工坊',[['luck',2],['agility',30],['attack',6]],[
    ['黄铜风驼王','boss/04','attack'],['沙鼹','mob/04','agility'],
    ['驿站技师','hero/03','luck'],['风帆叶','relic/04','defense'],['工坊沙漏','ui/hourglass','hp']]),
  deck('5','雪夜观星台',[['hp',16],['attack',4],['luck',6]],[
    ['霜羽领主','boss/05','luck'],['雪团兽','mob/05','hp'],
    ['观星员','hero/04','agility'],['暖绒灯','relic/05','defense'],['极地冰笼','pack/crystal','attack']]),
];
const designs=cardDecks.flatMap(d=>d.cards);
export const cardById:Readonly<Record<string,Spec>>=Object.fromEntries(designs.map(c=>[c.id,c]));
const validId=(id:unknown):id is string=>typeof id==='string' && Object.prototype.hasOwnProperty.call(cardById,id);
export interface EquippedCard { id:string; quality:number; level:number }
export interface CardResult { id:string; quality:number; kind:'new'|'promote'|'duplicate'; souls:number }
export interface Cards {
  collection:Record<string,{quality:number;level:number}>;
  slots:(string|null)[];
  souls:number;
  claimed:boolean;
  last:CardResult[];
}
export type CardAction={type:'cards'} & (
  | {op:'starter'}
  | {op:'open';pack:CardPack;count:1|10}
  | {op:'equip';id:string;slot:number}
  | {op:'remove';slot:number}
  | {op:'upgrade';id:string}
);

export const firstCards=():Cards=>({collection:{},slots:[null,null,null,null,null],souls:0,claimed:false,last:[]});
export function cardTitle(c:EquippedCard) {
  return cardQualities[c.quality]+' · '+cardById[c.id]!.name+' Lv.'+c.level;
}
export function equippedCards(p:Profile):EquippedCard[] {
  const b=p.cards;
  if(!b || p.level<cardUnlock) return [];
  return b.slots.flatMap(id=>id?[{id,...b.collection[id]!}]:[]);
}

export const cardCost=(level:number)=>level>=cardMax?0:level<10?10:level<20?20:40;
const blank=():Effects=>({attack:0,defense:0,hp:0,agility:0,luck:0});
// Agility is already in final rating points. Upgrade health on every level,
// and increase the specialty every five levels.
export function cardEffect(c:EquippedCard):Effects {
  const spec=cardById[c.id]!, bonus=blank();
  const amount=[2,4,7][c.quality]!+(spec.main?2:0)+Math.floor(c.level/5);
  bonus[spec.stat]=amount*({attack:1,defense:1,hp:6,agility:10,luck:1}[spec.stat]);
  bonus.hp+=c.level;
  return bonus;
}
export function cardGroups(cards:EquippedCard[]) {
  return cardDecks.map(deck=>{
    const count=cards.filter(c=>cardById[c.id]!.deck===deck.id).length;
    return {deck,count,active:deck.bonuses.filter(b=>count>=b.count)};
  });
}
export function cardBonuses(cards:EquippedCard[]):string[] {
  return cardGroups(cards).flatMap(({deck,active})=>active.map(b=>
    deck.name+' '+b.count+' 件 · '+cardAttributes[b.stat]+' +'+b.value));
}
export function cardEffects(cards:EquippedCard[]) {
  const total=blank();
  for(const c of cards) {
    const effect=cardEffect(c);
    for(const key of Object.keys(total) as Stat[]) total[key]+=effect[key];
  }
  for(const {active} of cardGroups(cards)) for(const b of active) total[b.stat]+=b.value;
  return total;
}
export const cardStats=(p:Profile)=>cardEffects(equippedCards(p));

function check(ok:unknown,reason='卡牌存档无效'):asserts ok {
  if(!ok) throw Error(reason);
}
const numberIn=(n:number,top:number)=>Number.isSafeInteger(n)&&n>=0&&n<=top;
const quality=(n:number)=>numberIn(n,cardQualities.length-1);
export function validateCards(b:Cards) {
  check(b && typeof b.claimed==='boolean' && numberIn(b.souls,Number.MAX_SAFE_INTEGER)
    && b.collection && typeof b.collection==='object' && !Array.isArray(b.collection));
  for(const [id,card] of Object.entries(b.collection))
    check(validId(id) && card && quality(card.quality) && numberIn(card.level,cardMax));
  check(Array.isArray(b.slots)&&b.slots.length===5);
  const seen=new Set<string>();
  for(const [slot,id] of b.slots.entries()) if(id!==null) {
    check(validId(id) && b.collection[id] && cardById[id]!.main===(slot===0) && !seen.has(id));
    seen.add(id);
  }
  check(Array.isArray(b.last) && [0,1,10].includes(b.last.length));
  for(const draw of b.last) check(draw && validId(draw.id) && b.collection[draw.id]
    && quality(draw.quality) && ['duplicate','promote','new'].includes(draw.kind)
    && numberIn(draw.souls,openingSouls+Math.max(...cardSouls)));
}

type RandomInt=(n:number)=>number;
function draw(b:Cards,pool:Spec[],randomInt:RandomInt):CardResult {
  const index=randomInt(pool.length), roll=randomInt(100);
  check(numberIn(index,pool.length-1)&&numberIn(roll,99),'开盒结果异常');
  const {id}=pool[index]!;
  const quality=roll<cardRates[0]?0:roll<cardRates[0]+cardRates[1]?1:2;
  const previous=b.collection[id];
  const kind=!previous?'new':quality>previous.quality?'promote':'duplicate';
  const souls=openingSouls+(previous?cardSouls[Math.min(quality,previous.quality)]!:0);
  b.souls+=souls;
  b.collection[id]={quality:Math.max(quality,previous?.quality??0),level:previous?.level??0};
  return {id,quality,kind,souls};
}

// Apply stock changes through the same inventory transaction as the updated
// collection. The client never chooses the result or supplies a seed.
export function editCards(p:Profile,a:CardAction,randomInt:RandomInt):Record<string,number> {
  check(p.level>=cardUnlock,'角色 15 级开放卡牌');
  check(a && a.type==='cards' && !Array.isArray(a),'卡牌操作无效');
  const old=p.cards??firstCards();
  const b:Cards={...old,slots:[...old.slots],collection:{...old.collection}};
  const delta:Record<string,number>={};
  const fields=(n:number)=>check(Object.keys(a).length===n+2,'卡牌参数无效');
  switch(a.op) {
    case 'starter':
      fields(0);
      check(!b.claimed,'已领取初见礼');
      b.claimed=true;
      delta['cardPack:any']=cardStarter;
      break;
    case 'open': {
      fields(2);
      check(cardPackIds.includes(a.pack) && (a.count===1||a.count===10),'卡盒或数量无效');
      const key='cardPack:'+a.pack;
      check((p.trade.supplies?.[key]??0)>=a.count,'卡盒数量不足');
      const pool=a.pack==='any'?designs:cardDecks.find(d=>d.id===a.pack)!.cards;
      b.last=Array.from({length:a.count},()=>draw(b,pool,randomInt));
      check(Number.isSafeInteger(b.souls),'卡魂已达存储上限');
      delta[key]=-a.count;
      break;
    }
    case 'equip':
      fields(2);
      check(validId(a.id)&&b.collection[a.id],'尚未收集这张卡');
      check(numberIn(a.slot,4)&&cardById[a.id]!.main===(a.slot===0),'请将主卡、副卡放入对应卡槽');
      check(!b.slots.includes(a.id),'该卡已出战');
      b.slots[a.slot]=a.id;
      break;
    case 'remove':
      fields(1);
      check(numberIn(a.slot,4)&&b.slots[a.slot],'该卡槽为空');
      b.slots[a.slot]=null;
      break;
    case 'upgrade': {
      fields(1);
      check(validId(a.id)&&b.collection[a.id],'尚未收集这张卡');
      const c=b.collection[a.id]!;
      const cost=cardCost(c.level);
      check(cost,'该卡已满级');
      check(b.souls>=cost,'卡魂不足');
      b.souls-=cost;
      b.collection[a.id]={...c,level:c.level+1};
      break;
    }
    default:throw Error('卡牌操作无效');
  }
  p.cards=b;
  return delta;
}
