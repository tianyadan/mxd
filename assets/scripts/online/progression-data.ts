import { fashion } from './fashion';
import { duelRecovery, duelRules } from './combat';
// 同类物品的编号与美术图板一致。不同类别允许使用相同编号。
export const limits = {
  level: 70, petLevel: 60, stars: 5, enhance: 12, offhand: 10, tier: 3,
} as const;

export const extensions = {
  vip: { name: 'VIP', enabled: true, description: '使用 VIP 体验卡或激活码开启特权' },
  pvp: { name: 'PVP', enabled: true, description: '星雪竞技场 · 1 对 1 / 2 对 2 / 4 对 4 实时对战' },
} as const;

// 新币种在这里登记，并提升存档版本以便旧档补齐余额。商品价格与图鉴费使用同一币种。
export const currencies = {
  gold: { name: '金币', icon: 'coin', initial: 10000, description: '通关副本、完成任务或出售物品获得，可购买装备、激活图鉴、强化装备。' },
  pollen: { name: '点券', icon: 'pollen', initial: 0, description: '任务、活动奖励，可用于兑换时装和道具。' },
  diamonds: { name: '钻石', icon: 'diamonds', initial: 0, description: '充值货币，可在商城购买精选商品。' },
  sand: { name: '强化石', icon: 'crystal', initial: 0, description: '副本翻卡获得。和金币一起用于武器、副手、衣服和帽子的强化。每颗为武器或衣帽积累 10 点经验。' },
  stones: { name: '进阶石', icon: 'crystal', initial: 0, description: '首领翻卡可得。武器、衣服或帽子 +12 后每颗尝试进阶一次，失败提高下次成功率，幸运值满时必成。' },
} as const;
export type Currency = keyof typeof currencies;
export type Wallet = Record<Currency, number>;

export interface Attributes {
  hp: number;
  damage: number;
  attack: number;
  defense: number;
  agility: number;
  luck: number;
}

interface Item {
  id: string;
  name: string;
  description: string;
  price: number;
  currency: Currency;
}

interface Entry extends Item {
  activation: number;
  bonus: string;
  attributes: Partial<Attributes>;
}

export const rareDenominator = 100_000;
export const qualityColors = {
  普通:'#ffffff', 优秀:'#9df698', 精良:'#419bff', 史诗:'#c277ff', 卓越:'#ffad24', 传说:'#ff4349',
} as const;
export type Quality = keyof typeof qualityColors;
export interface Weapon extends Entry {
  quality: Quality;
  style: string;
  ultimate: string;
  fork?: boolean;
  dropOnly?: boolean;
  // Primary attributes of the equipped item, separate from permanent collection bonuses.
  base: [attack:number, defense:number, agility:number, luck:number];
  damage: number;
}

interface Pet extends Entry {
  base: Omit<Attributes, 'damage'>;
  growth: Omit<Attributes, 'damage'>;
}

// A single reward card grants the wearable cut for the recipient.
export const deerRelics = ['weapon:19','outfit:38','outfit:39'] as const;

export const weapons: Weapon[] = [
  { id: '01', name: '橡果手炮', description: '林叶流光 · 均衡单发', damage: 110,
    quality:'普通', style:'均衡', ultimate:'橡果雨', base:[4, 4, 0, 2],
    currency: 'gold', price: 0, activation: 0, bonus: '生命 +4', attributes: { hp: 4 } },
  { id: '02', name: '日曜榴弹', description: '日轮绽放 · 范围爆破', damage: 114,
    quality:'优秀', style:'范围', ultimate:'日轮绽放', base:[3, 5, 1, 2],
    currency: 'gold', price: 0, activation: 0, bonus: '防御 +1', attributes: { defense: 1 } },
  { id: '03', name: '月晶发射器', description: '月下冰莲 · 单体高伤', damage: 122,
    quality:'精良', style:'强攻', ultimate:'冰莲落', base:[6, 2, 0, 4],
    currency: 'gold', price: 0, activation: 0, bonus: '攻击 +1', attributes: { attack: 1 } },
  { id: '04', name: '彩云风铃', description: '彩虹铃雨 · 云海回响', damage: 120,
    quality:'精良', style:'灵巧', ultimate:'彩虹铃雨', fork:true, base:[3, 4, 2, 4],
    currency: 'gold', price: 300, activation: 50, bonus: '伤害 +1', attributes: { damage: 1 } },
  { id: '05', name: '蔷薇魔典', description: '荆藤缠绕 · 蔷薇花窗', damage: 127,
    quality:'史诗', style:'防御', ultimate:'蔷薇花窗', base:[4, 7, 1, 3],
    currency: 'gold', price: 450, activation: 60, bonus: '幸运 +2', attributes: { luck: 2 } },
  { id: '06', name: '星轨琴', description: '金弦拨动 · 星轨共鸣', damage: 147,
    quality:'传说', style:'灵巧', ultimate:'星轨共鸣', base:[7, 5, 3, 4],
    currency: 'gold', price: 600, activation: 80, bonus: '敏捷 +450', attributes: { agility: 3 } },
  { id: '07', name: '星翎回环', description: '星光沿着羽尖流转，进阶三时双翼化为金色。', damage: 138,
    quality:'卓越', style:'灵巧', ultimate:'星翎回旋', fork:true, base:[5, 4, 3, 5], dropOnly:true,
    currency: 'gold', price: 0, activation: 100, bonus: '生命 +5', attributes: { hp: 5 } },
  { id: '08', name: '竹灵团团', description: '团团趴在翠竹上听风，进阶三时竹叶化金。', damage: 141,
    quality:'卓越', style:'强攻', ultimate:'万竹听风', base:[8, 4, 2, 3], dropOnly:true,
    currency: 'gold', price: 0, activation: 100, bonus: '生命 +5', attributes: { hp: 5 } },
  { id: '09', name: '曜晶裂月', description: '一弯银月渐化成双。进阶三时，金色双月环抱赤晶。', damage: 137,
    quality:'卓越', style:'防御', ultimate:'双月共鸣', base:[4, 9, 1, 3], dropOnly:true,
    currency: 'gold', price: 0, activation: 100, bonus: '生命 +5', attributes: { hp: 5 } },
  { id: '10', name: '啾啾飞航', description: '扣好风镜，蛋舱起飞！进阶三时展开金翼。', damage: 139,
    quality:'卓越', style:'幸运', ultimate:'彩蛋巡游', fork:true, base:[5, 3, 2, 7], dropOnly:true,
    currency: 'gold', price: 0, activation: 100, bonus: '生命 +5', attributes: { hp: 5 } },
  { id: '11', name: '祥云火炬', description: '萤火照亮银色云纹，三道炬火绽成五彩祥云。进阶三时炬身化金。', damage: 140,
    quality:'卓越', style:'均衡', ultimate:'虹焰流云', fork:true, base:[6, 4, 2, 5], dropOnly:true,
    currency: 'gold', price: 0, activation: 100, bonus: '生命 +5', attributes: { hp: 5 } },
  { id: '12', name: '虹糖泡泡', description: '庆典的惊喜藏在七彩泡泡里。三串泡泡一起升空，化作缤纷礼雨。', damage: 139,
    quality:'卓越', style:'范围', ultimate:'缤纷礼雨', fork:true, base:[5, 4, 2, 6], dropOnly:true,
    currency: 'gold', price: 0, activation: 100, bonus: '生命 +5', attributes: { hp: 5 } },
  { id: '13', name: '青瓷破浪', description: '小小青瓷缸里藏着一片海。瓷甲碎裂时，浪花向四周涌开。', damage: 130,
    quality:'史诗', style:'防御', ultimate:'惊涛碎玉', base:[5, 7, 1, 2],
    currency: 'gold', price: 450, activation: 60, bonus: '防御 +1', attributes: { defense: 1 } },
  { id: '14', name: '星芒手术刀', description: '星光凝成一道银芒，在夜空中划出细长的弧线。', damage: 132,
    quality:'史诗', style:'强攻', ultimate:'银星切线', base:[7, 2, 2, 4],
    currency: 'gold', price: 450, activation: 60, bonus: '攻击 +1', attributes: { attack: 1 } },
  { id: '15', name: '引力果篮', description: '苹果沿着看不见的星轨打转，丰收时节，鲜果成群落下。', damage: 128,
    quality:'史诗', style:'幸运', ultimate:'丰收星雨', fork:true, base:[4, 3, 1, 7],
    currency: 'gold', price: 450, activation: 60, bonus: '幸运 +2', attributes: { luck: 2 } },
  { id: '16', name: '神风旋扇', description: '迎风展开轻盈的扇面，千羽随风起舞。新角色获赠一把。', damage: 126,
    quality:'史诗', style:'灵巧', ultimate:'千羽风暴', base:[4, 3, 4, 4],
    currency: 'gold', price: 450, activation: 60, bonus: '敏捷 +150', attributes: { agility: 1 } },
  { id: '17', name: '星河飞帚', description: '飞帚掠过夜空，扫落一捧星屑。三道彗尾划过星河。', damage: 138,
    quality:'卓越', style:'灵巧', ultimate:'彗星巡游', fork:true, base:[5, 3, 5, 4], dropOnly:true,
    currency: 'gold', price: 0, activation: 100, bonus: '生命 +5', attributes: { hp: 5 } },
  { id: '18', name: '窑火金砖', description: '窑火沿着金纹流淌。金砖翻转落下，在竞技场的地面砸出方坑。', damage: 129,
    quality:'史诗', style:'均衡', ultimate:'四方镇印', base:[6, 6, 1, 2],
    currency: 'gold', price: 450, activation: 60, bonus: '防御 +1', attributes: { defense: 1 } },
  { id:'19', name:'鹿鸣花杖', description:'花冠鹿王的金枝。翡翠种子落地时绽开白花，进阶三时双角环抱金轮。第一颗种子首领翻卡获得。', damage:136,
    quality:'卓越', style:'均衡', ultimate:'万木逢春', base:[6,5,2,5], dropOnly:true,
    currency:'gold', price:0, activation:100, bonus:'生命 +5', attributes:{hp:5} },
];

export const offhands: (Entry & { quality:Quality })[] = [
  { id: '01', name: '晨露铃', quality:'精良', description: '副本恢复 30 生命，竞技场恢复生命上限的 15%',
    currency: 'gold', price: 150, activation: 0, bonus: '生命 +4', attributes: { hp: 4 } },
  { id: '02', name: '叶脉护符', quality:'精良', description: '副本本轮每次直伤减 4，竞技场抵挡下次直伤，最多生命上限的 15%',
    currency: 'gold', price: 200, activation: 30, bonus: '防御 +1', attributes: { defense: 1 } },
  { id: '03', name: '星羽天使', quality:'史诗', description: '恢复自身生命上限的 30%，向上取整。满血时不消耗次数。',
    currency: 'gold', price: 350, activation: 60, bonus: '生命 +6', attributes: { hp: 6 } },
];

export function offhandWard(maxHp:number, duel:boolean) {
  return duel ? Math.ceil(maxHp*duelRules.wardPercent/100) : 4;
}

export function offhandHeal(id:string|undefined, maxHp:number, duelTurn=0) {
  if(id==='01') return duelTurn ? duelRecovery(Math.ceil(maxHp*15/100),duelTurn) : 30;
  if(id==='03') return duelRecovery(Math.ceil(maxHp*3/10),duelTurn);
  return 0;
}

export const pets: Pet[] = [
  { id: '01', name: '苔团', description: '守护型 · 生命与防御成长',
    currency: 'gold', price: 250, activation: 0, bonus: '每星防御 +1、生命 +2', attributes: { defense: 1, hp: 2 },
    base: { attack: 4, defense: 6, agility: 2, luck: 2, hp: 20 },
    growth: { attack: 1, defense: 2, agility: 1, luck: 1, hp: 5 } },
  { id: '02', name: '星萤', description: '支援型 · 敏捷与幸运成长',
    currency: 'gold', price: 350, activation: 0, bonus: '每星攻击 +1、幸运 +1', attributes: { attack: 1, luck: 1 },
    base: { attack: 6, defense: 2, agility: 4, luck: 4, hp: 15 },
    growth: { attack: 2, defense: 1, agility: 1, luck: 2, hp: 4 } },
  { id:'03',name:'齐天大圣',description:'攻辅型 · 火眼金睛与大圣护体',
    currency:'gold',price:300,activation:0,bonus:'每星生命 +5',attributes:{hp:5},
    base:{attack:3,defense:5,agility:3,luck:3,hp:25},growth:{attack:1,defense:1,agility:2,luck:1,hp:7} },
  { id:'04',name:'蚂蚁',description:'守护型 · 护甲与团队屏障',
    currency:'gold',price:300,activation:0,bonus:'每星防御 +1、敏捷 +1',attributes:{defense:1,agility:1},
    base:{attack:4,defense:8,agility:1,luck:1,hp:20},growth:{attack:1,defense:3,agility:1,luck:1,hp:4} },
  { id:'05',name:'波谷',description:'支援型 · 团队鼓舞与净化',
    currency:'gold',price:300,activation:0,bonus:'每星敏捷 +2、幸运 +1',attributes:{agility:2,luck:1},
    base:{attack:3,defense:3,agility:6,luck:4,hp:18},growth:{attack:1,defense:1,agility:3,luck:1,hp:5} },
  { id:'06',name:'小鸡',description:'强攻型 · 爆发与追击',
    currency:'gold',price:300,activation:0,bonus:'每星攻击 +1、生命 +2',attributes:{attack:1,hp:2},
    base:{attack:8,defense:2,agility:3,luck:3,hp:14},growth:{attack:3,defense:1,agility:1,luck:1,hp:4} },
];

export const outfits: Item[] = [
  { id: '01', name: '林间游侠', description: '绿叶贝雷帽与轻便短披肩', currency: 'pollen', price: 0 },
  { id: '02', name: '月光法师', description: '紫色星帽与月牙金饰', currency: 'pollen', price: 60 },
  { id: '03', name: '天空船长', description: '红金护目镜与航行短外套', currency: 'pollen', price: 90 },
  { id: '04', name: '樱糖礼裙', description: '银白双马尾与蓝蝴蝶结', currency: 'pollen', price: 120 },
  { id: '05', name: '雪夜星使', description: '冰蓝斗篷与雪花耳罩', currency: 'pollen', price: 150 },
  { id: '06', name: '星潮乐师', description: '星冠与金线层裙', currency: 'pollen', price: 180 },
  ...fashion.map(set => ({ ...set, currency: 'pollen' as const })),
];

export const catalog = { weapon: weapons, offhand: offhands, pet: pets, outfit: outfits };
export type ItemKind = keyof typeof catalog;

// Extra entries in the standard flip pool of the original chapters.
export const rewards: Record<string,{ shards?: Record<string,number> }> = {
  'mushroom-crossing': { shards: { '01': 1 } },
  'twilight-warden': { shards: { '01': 2 } },
  'snow-observatory': { shards: { '02': 1 } },
  'sky-harbor': { shards: { '02': 2 } },
  'dew-gallery': { shards: { '01': 1, '02': 1 } },
  'star-tide-court': { shards: { '01': 2, '02': 2 } },
};
