import { type Traits, type Line, traits } from './combat';
import type { Profile } from './progression';
import { pets, weapons, type Attributes } from './progression-data';

export const slots = {
  bracelet1: '手镯一', bracelet2: '手镯二', necklace: '项链', flight: '飞饰',
  ring1: '戒指一', ring2: '戒指二', wedding: '婚戒', rank: '军衔',
} as const;
export type Slot = keyof typeof slots;
export const slotKeys = Object.keys(slots) as Slot[];
interface Accessory { id: string; name: string; fits: Slot[]; bonus: Partial<Attributes> }
export const accessories: Accessory[] = [
  { id:'ruby', name:'绯红戒指', fits:['ring1','ring2'], bonus:{ attack:2 } },
  { id:'sapphire', name:'深海戒指', fits:['ring1','ring2'], bonus:{ luck:2 } },
  { id:'violet', name:'紫晶手镯', fits:['bracelet1','bracelet2'], bonus:{ defense:2 } },
  { id:'jade', name:'翡翠手镯', fits:['bracelet1','bracelet2'], bonus:{ agility:2 } },
  { id:'pendant', name:'碧泉项链', fits:['necklace'], bonus:{ hp:12 } },
  { id:'wedding', name:'心约婚戒', fits:['wedding'], bonus:{ hp:4 } },
  { id:'rank', name:'晨星军衔', fits:['rank'], bonus:{ defense:1 } },
  { id:'phoenix', name:'流金火凤', fits:['flight'], bonus:{ attack:1, agility:1 } },
];
export interface Ornament {
  template:string;
  bound?:boolean;
  level:number;
  lines:Line[];
}
const engraving: Record<string,Line[]> = {
  ruby:[['crit',110],['surge',150],['crit',35]],
  sapphire:[['drain',53],['pierce',8],['shred',40]],
  violet:[['armor',45],['resist',100]],
  jade:[['speed',45],['antidote',105]],
  pendant:[['absorb',2],['antidote',65]],
  wedding:[['drain',28],['resist',60]],
  rank:[['shred',30],['armor',25]],
  phoenix:[['speed',35],['surge',85]],
};
export function ornament(template:string, alternate=false):Ornament {
  const variant:Record<string,Line[]> = {
    ruby:[['pierce',14],['surge',125],['shred',50],['drain',53]],
    jade:[['venom',65],['armor',35],['resist',75]],
  };
  const lines=(alternate && variant[template]) || engraving[template]!;
  return {template,level:0,lines:lines.map(([k,v])=>[k,v])};
}
export function ornamentLines(item:Ornament):Line[] {
  return item.lines.map(([k,v])=>[k,Math.round(v*(1+item.level*.1))]);
}
export function gearLines(kind:'weapon'|'offhand',id:string,level:number,alternate=false):Line[] {
  if(alternate) return kind==='offhand'
    ? [['reduction',30+level*5],['speed',80],['antidote',80]]
    : [['pierce',10],['crit',120],['shred',40],['drain',45]];
  if(kind==='offhand' && id==='03') return [['reduction',28+level*5],['resist',90],['antidote',85]];
  if(kind==='offhand') return id==='01'
    ? [['reduction',25+level*4],['antidote',117],['drain',35]]
    : [['reduction',40+level*6],['armor',45],['resist',125]];
  const table:Record<string,Line[]> = {
    '01':[['shred',20],['antidote',30]],
    '02':[['pierce',12],['venom',60]],
    '03':[['crit',125],['surge',165]],
    '04':[['speed',90],['shred',75]],
    '05':[['pierce',10],['resist',123],['antidote',98],['pierce',9]],
    '06':[['drain',65],['crit',170],['surge',196],['venom',58]],
    '07':[['speed',46],['drain',42],['crit',75]],
    '08':[['pierce',12],['shred',80],['venom',56]],
    '09':[['armor',52],['resist',110],['shred',65]],
    '10':[['crit',150],['surge',145],['speed',42]],
    '12':[['crit',125],['pierce',9],['surge',138]],
    '13':[['armor',48],['shred',52],['resist',80]],
    '14':[['pierce',11],['crit',108],['surge',110]],
    '15':[['crit',120],['drain',34],['antidote',70]],
    '16':[['speed',42],['shred',20],['antidote',30]],
    '17':[['speed',55],['pierce',10],['drain',42]],
    '18':[['shred',65],['armor',35],['surge',115]],
  };
  return table[id]??[];
}
export function equippedTraits(p:Profile) {
  const lines=gearLines('weapon',p.weapon,p.weapons[p.weapon]!.level,p.weapons[p.weapon]!.alternate);
  if(p.offhand) lines.push(...gearLines('offhand',p.offhand,p.offhands[p.offhand]!.level,p.offhands[p.offhand]!.alternate));
  for(const id of Object.values(p.pack.worn)) lines.push(...ornamentLines(p.pack.instances[id]!));
  const total:Traits={};
  for(const [key,value] of lines) total[key]=(total[key]??0)+value;
  return total;
}
export function accessoryFor(b:Pack,id:string|undefined) {
  return id ? accessories.find(a=>a.id===b.instances[id]?.template) : undefined;
}
export function addOrnament(b:Pack,template:string) {
  const count=b.owned.filter(id=>b.instances[id]!.template===template).length;
  const uid=count ? template+'-'+(count+1) : template;
  check(!b.owned.includes(uid));
  b.owned.push(uid);
  b.instances[uid]=ornament(template,count%2===1);
}

export const studies = [
  { id:'jewel', name:'宝珠', art:'ruby', title:'赤焰宝珠', attribute:'attack', value:1 },
  { id:'train', name:'修炼', art:'jade', title:'疾风步法', attribute:'agility', value:1 },
  { id:'card', name:'卡牌', art:'rank', title:'守林者卡', attribute:'defense', value:1 },
  { id:'core', name:'圣核', art:'crystal', title:'生命之核', attribute:'hp', value:4 },
  { id:'etch', name:'刻印', art:'violet', title:'星运刻印', attribute:'luck', value:1 },
] as const;
export type Study = typeof studies[number]['id'];
export const fragments = {
  metal:'武器碎片', gem:'项链碎片', dust:'强化石碎片', spirit:'星辉碎片',
} as const;
export type Fragment = keyof typeof fragments;
type Ingredient = Fragment | '01' | '02';
export const bubbles = { pink: '桃心泡泡', blue: '星语泡泡' } as const;
export type Bubble = keyof typeof bubbles | '';
export interface Pack {
  owned: string[];
  instances:Record<string,Ornament>;
  worn: Partial<Record<Slot, string>>;
  gift: number;
  xpPotions: number;
  bubble: Bubble;
  eggs: Record<string, number>;
  fragments: Record<Fragment, number>;
  studies: Record<Study, number>;
}
export type PackAction =
  | { type:'wear'; slot:Slot; id:string }
  | { type:'bubble'; id:Bubble }
  | { type:'temper' | 'craft' | 'study'; id:string }
  | { type:'use'; id:string; bound?:boolean };
export function newPack(): Pack {
  return { owned:[], instances:{}, worn:{}, xpPotions:0, gift:1, bubble:'', eggs:{},
    fragments:{ metal:0, gem:0, dust:0, spirit:0 },
    studies:{ jewel:0, train:0, card:0, core:0, etch:0 } };
}

export function aura(weapon: { level:number; tier:number }) {
  return weapon.tier >= 3 ? 'gold' : weapon.level >= 12 ? 'red' : weapon.level >= 8 ? 'purple'
    : weapon.level >= 5 ? 'sun' : '';
}

export interface Recipe {
  id:string; name:string; ingredient:Ingredient; cost:number; kind:'weapon'|'egg'|'sand'|'accessory'; output:string;
}
export const recipes: Recipe[] = [
  { id:'pendant', name:'碧泉项链', ingredient:'gem', cost:6, kind:'accessory', output:'pendant' },
  { id:'ruby', name:'绯红戒指', ingredient:'gem', cost:4, kind:'accessory', output:'ruby' },
  { id:'jade', name:'翡翠手镯', ingredient:'gem', cost:4, kind:'accessory', output:'jade' },
  { id:'sand', name:'强化石 × 3', ingredient:'dust', cost:4, kind:'sand', output:'sand' },
  ...weapons.filter(w=>w.price && !w.dropOnly).map((w,i) => ({
    id:'weapon'+w.id, name:w.name, ingredient:'metal', cost:10+i*3, kind:'weapon', output:w.id,
  } as const)),
  ...pets.filter(p=>p.id==='01'||p.id==='02').map(p => ({
    id:'egg'+p.id, name:p.name+'宠物蛋', ingredient:p.id as '01'|'02', cost:10, kind:'egg', output:p.id,
  } as const)),
];
export function ingredientCount(p: Profile, key: Ingredient): number {
  return key === '01' || key === '02' ? p.shards[key] ?? 0 : p.pack.fragments[key];
}
export function ingredientName(key: Ingredient): string {
  return key === '01' || key === '02' ? pets.find(p=>p.id===key)!.name+'碎片' : fragments[key];
}
export function craftBlock(p: Profile, r:Recipe): string {
  if (r.kind==='weapon' && p.weapons[r.output]) return '已拥有';
  if (r.kind==='accessory' && p.pack.owned.filter(id=>p.pack.instances[id]!.template===r.output).length >=
    (r.output==='pendant'?1:2)) return '已集齐';
  if (r.kind==='egg') return '暂未开放';
  return ingredientCount(p,r.ingredient)<r.cost ? '碎片不足' : '';
}
export const supply = { metal:10, gem:6, dust:4, spirit:5 };
export function awardFragments(pack:Pack, amounts:Record<Fragment,number>) {
  for (const key of Object.keys(fragments) as Fragment[]) pack.fragments[key]+=amounts[key];
}
function check(value:unknown, message='背包数据无效'): asserts value {
  if (!value) throw new Error(message);
}
const dictionary = (o:unknown) => !!o && typeof o === 'object' && !Array.isArray(o);
const validCount = (n:number) => Number.isSafeInteger(n) && n>=0;
export function validatePack(b:Pack) {
  check(dictionary(b) && Array.isArray(b.owned) && dictionary(b.worn) && dictionary(b.studies) &&
    dictionary(b.eggs) && dictionary(b.fragments) && validCount(b.xpPotions) && validCount(b.gift) && b.gift<=1);
  check(b.bubble==='' || b.bubble==='pink' || b.bubble==='blue');
  check(dictionary(b.instances) && Object.keys(b.instances).length===b.owned.length && new Set(b.owned).size===b.owned.length);
  for (const uid of b.owned) {
    const instance=b.instances[uid], item=accessoryFor(b,uid);
    check(item && instance && (uid===item.id || (uid===item.id+'-2' && ['ruby','jade'].includes(item.id) && b.owned.includes(item.id))));
    check(validCount(instance.level) && instance.level<=5 && Array.isArray(instance.lines));
    const expected=ornament(item.id,uid!==item.id).lines;
    check(instance.lines.length===expected.length && instance.lines.every((line,i)=>Array.isArray(line) &&
      line.length===2 && traits.includes(line[0]) && line[0]===expected[i]![0] && line[1]===expected[i]![1]));
  }
  const worn=Object.values(b.worn);
  check(new Set(worn).size===worn.length);
  for(const [slot,id] of Object.entries(b.worn)) {
    check(b.owned.includes(id) && accessoryFor(b,id)?.fits.includes(slot as Slot));
  }
  check(Object.keys(b.studies).length===studies.length && studies.every(s=>validCount(b.studies[s.id]) && b.studies[s.id]<=5));
  check(Object.keys(b.fragments).length===Object.keys(fragments).length &&
    Object.keys(fragments).every(key=>validCount(b.fragments[key as Fragment])));
  check(Object.entries(b.eggs).every(([id,n])=>pets.some(p=>p.id===id || p.id+'-4'===id) && validCount(n) && n>=1));
}
export function packBonus(pack:Pack, includeLegacyJewel:boolean): Attributes {
  const total:Attributes = { hp:0, attack:0, defense:0, damage:0, luck:0, agility:0 };
  for (const uid of Object.values(pack.worn)) {
    const item=accessoryFor(pack,uid)!;
    for (const key of Object.keys(item.bonus) as (keyof Attributes)[]) total[key]+=item.bonus[key]!;
  }
  for (const s of studies) if (s.id!=='jewel'||includeLegacyJewel) total[s.attribute]+=pack.studies[s.id]*s.value;
  return total;
}
export function editPack(p:Profile, action:PackAction) {
  const b=p.pack, id=action.id;
  check(typeof id==='string' && Object.keys(action).length===(action.type==='wear'?3:2),'背包操作无效');
  switch(action.type) {
    case 'wear': {
      const slot=action.slot;
      check(slotKeys.includes(slot),'装备栏位无效');
      if (id==='') {
        check(b.worn[slot],'该栏位为空');
        delete b.worn[slot];
        return;
      }
      check(b.owned.includes(id) && accessoryFor(b,id)?.fits.includes(slot),'未持有或栏位不符');
      check(!Object.values(b.worn).includes(id),'已经穿戴');
      b.worn[slot]=id;
      b.instances[id]!.bound=true;
      return;
    }
    case 'bubble':
      check(id==='' || id==='pink'||id==='blue','泡泡无效');
      b.bubble=id;
      return;
    case 'study': {
      const s=studies.find(entry=>entry.id===id);
      check(s,'培养类别无效');
      check(s.id!=='card','请在卡牌页使用卡魂升级');
      check(s.id!=='train','请在修炼页使用修炼药水');
      check(s.id!=='jewel','请在宝珠页镶嵌或升级');
      const level=b.studies[s.id];
      check(level<5 && b.fragments.spirit>=level+1,'已满级或星辉碎片不足');
      b.fragments.spirit-=level+1;
      b.studies[s.id]++;
      return;
    }
    case 'temper': {
      const piece=b.instances[id];
      check(b.owned.includes(id) && piece && piece.level<5,'未持有或已满级');
      const cost=piece.level+1;
      check(p.sand>=cost,'强化石不足');
      p.sand-=cost;
      piece.level++;
      return;
    }
    case 'craft': {
      const r=recipes.find(entry=>entry.id===id);
      check(r,'配方无效');
      const reason=craftBlock(p,r);
      check(!reason,reason);
      const key=r.ingredient;
      if (key==='01'||key==='02') p.shards[key]=p.shards[key]!-r.cost;
      else b.fragments[key]-=r.cost;
      if(r.kind==='weapon') p.weapons[r.output]={level:0,tier:0,active:false};
      if(r.kind==='egg') b.eggs[r.output]=1;
      if(r.kind==='accessory') addOrnament(b,r.output);
      if(r.kind==='sand') p.sand+=3;
      return;
    }
    case 'use': {
      if(id==='gift') {
        check(b.gift===1,'礼盒已领取');
        b.gift=0;
        for(const a of accessories) if(a.id!=='pendant' && !b.owned.includes(a.id)) addOrnament(b,a.id);
        awardFragments(b,supply);
        return;
      }
      throw Error('旧版道具入口未开放，请在宠物界面孵化');
    }
  }
}
