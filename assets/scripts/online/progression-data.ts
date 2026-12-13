// 同类物品的编号与美术图板一致。不同类别允许使用相同编号。
export const limits = {
  level: 10, petLevel: 10, petXp: 50, stars: 5, enhance: 12, offhand: 10, tier: 3,
} as const;

export const extensions = {
  vip: { name: 'VIP', enabled: false, description: '特权系统暂未开放' },
  pvp: { name: 'PVP', enabled: false, description: '竞技场暂未开放' },
} as const;

// 新币种在这里登记，并提升存档版本以便旧档补齐余额。商品价格与图鉴费使用同一币种。
export const currencies = {
  gold: { name: '金币', icon: 'coin', initial: 12000, description: '通关副本获得，可购买装备、激活图鉴、强化装备或给宠物升星。' },
  pollen: { name: '花粉', icon: 'pollen', initial: 360, description: '首次通关副本获得，可在商城兑换永久时装。' },
  sand: { name: '强化石', icon: 'crystal', initial: 120, description: '通关副本获得，和金币一起用于主手、副手强化。' },
  stones: { name: '进阶石', icon: 'crystal', initial: 60, description: '通关露镜回廊、星潮钟庭可得。主手强化至 +12 后可进阶。' },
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

interface Weapon extends Entry {
  damage: number;
}

interface Pet extends Entry {
  base: Omit<Attributes, 'damage'>;
  growth: Omit<Attributes, 'damage'>;
}

export const weapons: Weapon[] = [
  { id: '01', name: '橡果手炮', description: '林叶流光 · 均衡单发', damage: 36,
    currency: 'gold', price: 0, activation: 0, bonus: '生命 +4', attributes: { hp: 4 } },
  { id: '02', name: '日曜榴弹', description: '日轮绽放 · 范围爆破', damage: 30,
    currency: 'gold', price: 0, activation: 0, bonus: '防御 +1', attributes: { defense: 1 } },
  { id: '03', name: '月晶发射器', description: '月下冰莲 · 单体高伤', damage: 45,
    currency: 'gold', price: 0, activation: 0, bonus: '攻击 +1', attributes: { attack: 1 } },
  { id: '04', name: '彩云风铃', description: '彩虹铃雨 · 云海回响', damage: 40,
    currency: 'gold', price: 300, activation: 50, bonus: '伤害 +1', attributes: { damage: 1 } },
  { id: '05', name: '蔷薇魔典', description: '荆藤缠绕 · 蔷薇花窗', damage: 42,
    currency: 'gold', price: 450, activation: 60, bonus: '幸运 +2', attributes: { luck: 2 } },
  { id: '06', name: '星轨琴', description: '金弦拨动 · 星轨共鸣', damage: 44,
    currency: 'gold', price: 600, activation: 80, bonus: '敏捷 +450', attributes: { agility: 3 } },
];

export const offhands: Entry[] = [
  { id: '01', name: '晨露铃', description: '恢复自身 30 生命 · 暮光守林者首通赠送',
    currency: 'gold', price: 150, activation: 0, bonus: '生命 +4', attributes: { hp: 4 } },
  { id: '02', name: '叶脉护符', description: '本轮敌方阶段每次直接受伤减 4',
    currency: 'gold', price: 200, activation: 30, bonus: '防御 +1', attributes: { defense: 1 } },
];

export const pets: Pet[] = [
  { id: '01', name: '苔团', description: '守护型 · 扎根减伤 · 蘑菇岔路首通赠送',
    currency: 'gold', price: 250, activation: 0, bonus: '每星防御 +1、生命 +2', attributes: { defense: 1, hp: 2 },
    base: { attack: 4, defense: 6, agility: 2, luck: 2, hp: 20 },
    growth: { attack: 1, defense: 2, agility: 1, luck: 1, hp: 5 } },
  { id: '02', name: '星萤', description: '支援型 · 流光回复 · 雪夜观星台首通赠送',
    currency: 'gold', price: 350, activation: 0, bonus: '每星攻击 +1、幸运 +1', attributes: { attack: 1, luck: 1 },
    base: { attack: 6, defense: 2, agility: 4, luck: 4, hp: 15 },
    growth: { attack: 2, defense: 1, agility: 1, luck: 2, hp: 4 } },
];

export const outfits: Item[] = [
  { id: '01', name: '林间游侠', description: '绿叶贝雷帽与轻便短披肩', currency: 'pollen', price: 0 },
  { id: '02', name: '月光法师', description: '紫色星帽与月牙金饰', currency: 'pollen', price: 60 },
  { id: '03', name: '天空船长', description: '红金护目镜与航行短外套', currency: 'pollen', price: 90 },
  { id: '04', name: '樱糖礼裙', description: '银白双马尾与蓝蝴蝶结', currency: 'pollen', price: 120 },
  { id: '05', name: '雪夜星使', description: '冰蓝斗篷与雪花耳罩', currency: 'pollen', price: 150 },
  { id: '06', name: '星潮乐师', description: '星冠与金线层裙', currency: 'pollen', price: 180 },
];

export const catalog = { weapon: weapons, offhand: offhands, pet: pets, outfit: outfits };
export type ItemKind = keyof typeof catalog;

interface ExtraReward {
  pet?: string;
  offhand?: string;
  shards?: Record<string, number>;
  stones?: number;
}

export const rewards: Record<string, ExtraReward> = {
  'mushroom-crossing': { pet: '01', shards: { '01': 1 } },
  'twilight-warden': { offhand: '01', shards: { '01': 2 } },
  'snow-observatory': { pet: '02', shards: { '02': 1 } },
  'sky-harbor': { shards: { '02': 2 } },
  'dew-gallery': { shards: { '01': 1, '02': 1 }, stones: 2 },
  'star-tide-court': { shards: { '01': 2, '02': 2 }, stones: 3 },
};
