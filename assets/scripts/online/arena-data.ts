import type { Difficulty } from './arena';
import { weapons } from './progression-data';
import { newChapters, type Route } from './expedition';
export const dungeonRounds = 200;
// 存档使用 id，关卡插画使用 art。rule 对应玩法，可把已有玩法用于后续内容包。
const rules = [
  'first-seed', 'mushroom-crossing', 'twilight-warden', 'sand-workshop',
  'snow-observatory', 'sky-harbor', 'dew-gallery', 'star-tide-court', 'expedition',
] as const;

export type Stage = 1 | 2 | 3 | 4;
type Sequence<T> = [T,T] | [T,T,T] | [T,T,T,T];
export type Encounter = {dungeonId:string;stage:Stage;difficulty?:Difficulty;legacyTwilight?:true};
export type Twilight = 'firefly'|'briar'|'owl'|'dragon';

export interface Dungeon {
  variant?: Difficulty;
  story: string; route?: Route; rare?: string; goals?: Sequence<string>;
  id: string; name: string; requires: string[]; stages: Sequence<string>;
  distances: Sequence<number>; wind: number; boss: string; level: number;
  rule: typeof rules[number]; art: string; deck: Sequence<number>;
}
const standardStages = [1, 2] as const;
const nurseryStages = [1,3] as const;
export function dungeonModes(d:Pick<Dungeon,'id'>):readonly Difficulty[] {
  return d.id==='first-seed' ? ['easy','normal'] : ['easy','normal','hard'];
}
const seedStages = [1, 2, 3] as const;
const courtStages = [1, 2, 3, 4] as const;
export function stageOrder(d: Pick<Dungeon,'rule'|'variant'>, difficulty=d.variant): readonly Stage[] {
  // Stable art/checkpoint IDs: the greenhouse is still stage 3 on both routes.
  if (d.rule==='first-seed' && (!difficulty || difficulty==='easy')) return nurseryStages;
  if (d.rule==='twilight-warden' && difficulty==='hard') return courtStages;
  return d.rule==='first-seed' || (d.rule==='twilight-warden' && difficulty==='normal') ? seedStages : standardStages;
}

// Room checkpoints, victory and the atlas all use the same route. The owl is
// a boss on both routes, but gives the end-of-dungeon rewards only on normal.
export function routeDifficulty(a:Encounter) {
  return a.legacyTwilight ? 'easy' : a.difficulty ?? 'easy';
}
export function twilight(a:Encounter): Twilight | undefined {
  const mode=routeDifficulty(a);
  if(a.dungeonId!=='twilight-warden' || mode==='easy' || a.stage===1) return;
  if(a.stage===2) return mode==='hard'?'briar':'firefly';
  return a.stage===3?'owl':'dragon';
}
export function encounterArt(a:Encounter) {
  const scene=twilight(a);
  const key=dungeonFor(a.dungeonId).art;
  return scene==='owl' || scene==='dragon' ? key+'-'+scene : key;
}
export function bossStage(a:Encounter) {
  return isFinal(a) || twilight(a)==='owl';
}
export function isMeadow(a: {dungeonId:string;stage:Stage}) {
  return a.stage===2 && dungeonFor(a.dungeonId).rule==='first-seed';
}
export function stageNumber(a:Encounter) {
  const order=stageOrder(dungeonFor(a.dungeonId),routeDifficulty(a));
  const index=order.indexOf(a.stage);
  return index<0 ? a.stage : index+1;
}
export function nextStage(a: Encounter) {
  // Existing rooms at the former easy meadow checkpoint still finish at the greenhouse.
  if(a.dungeonId==='first-seed' && a.stage===2) return 3;
  return stageOrder(dungeonFor(a.dungeonId),routeDifficulty(a))[stageNumber(a)];
}
export function isFinal(a: Encounter) {
  return nextStage(a)===undefined;
}
// Stage numbers are progression order. The original boss artwork remains at 01-2.
export function sceneKey(d:Dungeon, stage:Stage, hard:boolean) {
  const branch=twilight({dungeonId:d.id,stage,difficulty:d.variant??(hard?'hard':'easy')});
  const suffix=branch ?? (stage===1?'1':d.rule==='first-seed' && stage===2?'meadow':
    hard && d.id==='mushroom-crossing'?'night':'2');
  return 'stage/'+d.art+'-'+suffix;
}

// Leave room for the far seed bed, moon bell and last mirror respectively.
export function encounterDistance(rule: Dungeon['rule'], stage: Stage): number {
  if (rule === 'first-seed' && stage === 2) return 15;
  if (stage === 1 && rule === 'first-seed') return 13;
  if (stage === 1 && rule === 'twilight-warden') return 12;
  if (stage === 2 && rule === 'dew-gallery') return 13;
  return 10;
}

export function requiredLevel(d:Dungeon,difficulty:'easy'|'normal'|'hard'='easy') {
  return Math.min(70,d.level+({easy:0,normal:2,hard:4})[difficulty]);
}

export interface ArenaPack {
  id: string;
  version: number;
  dungeons: Dungeon[];
}

// 每个包只启用一个版本。替换版本时沿用已发放的副本 id，递增 version。
// deck 是每一关的原画缩放到 720 高度后的地面纵坐标。
export const arenaPacks: ArenaPack[] = [{
  id: 'grove',
  version: 11,
  dungeons: [
    { id: 'first-seed', rule: 'first-seed', story:'一颗从星空坠下的种子让鹿角长出花苞。穿过芽灵把守的苗圃，让第一颗星种发芽。循着花杖的回声，救出被藤蔓缠住的鹿王。', art: '01', deck: [548, 550, 532], name: '第一颗种子',
      requires: [], stages: ['晨露苗圃', '露风水渠', '金叶温室'], goals:['击退两波芽灵，播下星种','看风引露，修复水渠','打断花杖蓄力，避开藤圈'], distances: [13, 15, 12], wind: 8, boss: '花冠鹿王', level: 1 },
    { id: 'mushroom-crossing', rule: 'mushroom-crossing', story:'种子要搭蘑菇车穿过废矿。拦路菇王举起了重锤，快打退它，保住车上的星图！', art: '02', deck: [464, 482], name: '蘑菇岔路',
      requires: ['first-seed'], stages: ['菌伞车站', '铃桥矿谷'], distances: [11, 14], wind: 10, boss: '拦路菇王', level: 2 },
    { id: 'twilight-warden', rule: 'twilight-warden', story:'钟声唤醒了沉睡的哨鸟。敲开守林者的树皮，取回通往镜桥的第一片叶钥。', art: '03', deck: [468, 470], name: '暮光守林者',
      requires: ['mushroom-crossing'], stages: ['暮林哨径', '树心王庭'], distances: [12, 15], wind: 14, boss: '暮光守林者', level: 4 },
    { id: 'sand-workshop', rule: 'sand-workshop', story:'来自沙海的风吹乱了工坊。平衡沙漏，让黄铜风驼王露出齿轮心脏。', rare:'07', art: '04', deck: [488, 458], name: '流沙工坊',
      requires: [], stages: ['风帆驿站', '沙漏机城'], distances: [14, 16], wind: 20, boss: '黄铜风驼王', level: 6 },
    { id: 'snow-observatory', rule: 'snow-observatory', story:'风驼王留下了一盏暖灯。带它上山，救出被困的观星员。', rare:'08', art: '05', deck: [552, 568], name: '雪夜观星台',
      requires: ['sand-workshop'], stages: ['冰灯雪径', '霜羽天穹'], distances: [13, 16], wind: 12, boss: '霜羽领主', level: 9 },
    { id: 'sky-harbor', rule: 'sky-harbor', story:'观星员的飞船遭遇风暴。修好甲板，让鳐王落地，夺回第二片叶钥。', rare:'09', art: '06', deck: [552, 548], name: '云海浮港',
      requires: ['snow-observatory'], stages: ['晴空船坞', '风暴锚地'], distances: [16, 18], wind: 25, boss: '风暴鳐王', level: 12 },
    { id: 'dew-gallery', rule: 'dew-gallery', story:'两片叶钥合拢，镜桥才显出真形。循着兔耳的光纹，在重影里找出镜狐。', rare:'10', art: '07', deck: [592, 592], name: '露镜回廊',
      requires: ['twilight-warden', 'sky-harbor'], stages: ['碧潭镜桥', '月棱长廊'], distances: [15, 18], wind: 10, boss: '琉璃镜狐', level: 15 },
    { id: 'star-tide-court', rule: 'star-tide-court', story:'星潮淹没了钟庭。清除占据音台的回声灵，让司钟交出失落的海图。', rare:'10', art: '08', deck: [570, 548], name: '星潮钟庭',
      requires: ['dew-gallery'], stages: ['星轨前厅', '终夜钟庭'], distances: [18, 20], wind: 15, boss: '潮汐司钟', level: 18 },
    ...newChapters(),
  ],
}];

// 在加载时一次校验整张解锁图。允许按任意顺序登记跨包前置，不做部分注册。
export function registerDungeons(packs: readonly ArenaPack[]): Dungeon[] {
  const packIds = new Set<string>();
  const entries = new Map<string, Dungeon>();
  const validKey = (value: string) => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
  for (const pack of packs) {
    if (!validKey(pack.id) || !Number.isSafeInteger(pack.version) || pack.version < 1) {
      throw new Error('无效的副本内容包或版本 ' + pack.id);
    }
    if (packIds.has(pack.id)) throw new Error('内容包重复 ' + pack.id);
    packIds.add(pack.id);
    for (const dungeon of pack.dungeons) {
      const { id, art, deck, rule, stages } = dungeon;
      if (entries.has(id)) throw new Error('副本 ID 重复 ' + id);
      if (!validKey(id) || !validKey(art) || !rules.includes(rule)) throw new Error('副本 ID、美术 ID 或玩法无效 ' + id);
      const order = rule==='first-seed' ? seedStages : stageOrder(dungeon);
      if (dungeon.distances?.length !== order.length || dungeon.distances.some((n,i) => !Number.isInteger(n) || n < encounterDistance(rule, order[i]!) || n > 20)
          || !Number.isInteger(dungeon.wind) || dungeon.wind < 1 || dungeon.wind > 25)
        throw new Error('关卡距离或风力无效 ' + id);
      if (!Number.isInteger(dungeon.level) || dungeon.level < 1 || dungeon.level > 70 || !dungeon.story ||
        (rule === 'expedition' && !dungeon.route)) throw new Error('关卡等级或剧情无效 ' + id);
      if (deck.length !== order.length || stages.length !== order.length ||
          deck.some(y => !Number.isInteger(y) || y < 0 || y > 720) ||
          stages.some(name => !name.trim())) {
        throw new Error('关卡名称、地面坐标无效 ' + id);
      }
      entries.set(id, dungeon);
    }
  }
  const checked = new Set<string>();
  const visiting = new Set<string>();
  function visit(id: string): void {
    if (checked.has(id)) return;
    if (visiting.has(id)) throw new Error('副本前置循环 ' + id);
    const dungeon = entries.get(id);
    if (!dungeon) throw new Error('未登记的前置副本 ' + id);
    visiting.add(id);
    for (const dependency of dungeon.requires) visit(dependency);
    visiting.delete(id);
    checked.add(id);
  }
  for (const id of entries.keys()) visit(id);
  return [...entries.values()];
}

export const dungeons = registerDungeons(arenaPacks);
const dungeonMap = new Map(dungeons.map(d => [d.id, d]));
const grove=dungeonMap.get('twilight-warden')!;
const echoes:Record<'normal'|'hard',Dungeon>={
  normal: {
    ...grove, variant:'normal', boss:'月翎枭王',
    story:'哨鸟的回声惊散了引路萤。点亮回廊，登上钟楼，在月蚀合拢前夺回叶钥。',
    stages:[grove.stages[0],'流萤回廊','月轮钟楼'], distances:[12,12,14], deck:[468,470,470],
    goals:['按叶、月、叶敲响果铃','追随流萤，点亮三盏灯','破月蚀，击败月翎枭王'],
  },
  hard: {
    ...grove, variant:'hard', boss:'烬冠棘龙',
    story:'叶钥坠进了燃烧的树根。斩开荆棘，冲破枭王的封锁，赶在龙焰吞没王庭前救下暮林。',
    stages:[grove.stages[0],'荆棘栈道','月轮钟楼','烬根王庭'], distances:[12,13,14,15], deck:[468,470,470,470],
    goals:['按叶、月、叶敲铃','击破棘核，守住栈道','破除枭王的双月蚀','熄灭龙心，击败棘龙'],
  },
};
export function dungeonFor(id: string,difficulty:Difficulty='easy'): Dungeon {
  const dungeon = dungeonMap.get(id);
  if (!dungeon) throw new Error('找不到关卡');
  if(id==='first-seed' && difficulty!=='easy') return {...dungeon,variant:difficulty,
    goals:['击退两波苗圃守卫','看风引露，修复水渠','打断花杖蓄力，避开藤圈']};
  if(id===grove.id && difficulty!=='easy') return echoes[difficulty];
  return dungeon;
}

export interface WeaponTraits {
  angles: [number, number];
  radius: number;
  extraRange: number;
  ultimate: number;
}
const standard: WeaponTraits = { angles: [15, 80], radius: 8, extraRange: 0, ultimate: 1.5 };
const weaponOverrides = new Map<string, WeaponTraits>([
  ['02', { ...standard, radius: 11, extraRange: 80 }],
  ['03', { ...standard, radius: 6 }],
  ['04', { ...standard, angles: [25, 70], ultimate: 1.6 }],
  ['07', { ...standard, angles:[15,82], radius:7, extraRange:22 }],
  ['08', { ...standard, angles:[20,78], radius:6, ultimate:1.65 }],
  ['09', { ...standard, angles:[22,75], radius:11, extraRange:54 }],
  ['10', { ...standard, angles:[15,80], radius:9, extraRange:33, ultimate:1.55 }],
  ['11', { ...standard, extraRange:26, ultimate:1.55 }],
  ['12', { ...standard, angles:[15,82], radius:10, extraRange:40, ultimate:1.55 }],
  ['13', { ...standard, angles:[20,78], radius:11, extraRange:60, ultimate:1.6 }],
  ['14', { ...standard, angles:[15,80], radius:6, ultimate:1.65 }],
  ['15', { ...standard, angles:[20,80], radius:9, extraRange:32 }],
  ['16', { ...standard, angles:[15,83], radius:8, extraRange:15, ultimate:1.6 }],
  ['17', { ...standard, angles:[16,84], radius:7, extraRange:27, ultimate:1.55 }],
  ['19', { ...standard, angles:[15,80], radius:8, extraRange:48, ultimate:1.56 }],
  ['18', { ...standard, angles:[20,80], radius:10, extraRange:40, ultimate:1.55 }],
]);

// 基础伤害在角色面板中计算。这里仅登记与通用投射规则不同的参数。
export function weaponTraits(id: string): WeaponTraits {
  return weaponOverrides.get(id) ?? standard;
}

export const tactics = {
  fly:'纸飞机', hide:'隐身', heal:'个人加血', teamHide:'组队隐身', teamHeal:'组队加血',
  noPit:'免坑', weaken:'弱化', enrage:'激怒', cleanse:'净化', guide:'引导',
} as const;
export type Tactic = keyof typeof tactics | '';
export const skillSlots=3;
export const hideLimit=3;
export const defaultSkills=():Tactic[]=>['fly','hide',''];

export function isTactic(value:unknown):value is keyof typeof tactics {
  return typeof value==='string' && Object.prototype.hasOwnProperty.call(tactics,value);
}

export function skillLoadout(input:unknown):Tactic[] {
  if (!Array.isArray(input) || input.length>skillSlots ||
      !input.every(k=>k==='' || isTactic(k))) {
    throw new Error('最多携带三种已开放的技能');
  }
  const equipped=input.filter(Boolean);
  if (new Set(equipped).size!==equipped.length) throw new Error('不能重复携带同一种技能');
  return Array.from({length:skillSlots},(_,i)=>input[i]??'');
}

export const ultimateMs=1550;

// The battle, inventory and guide share the weapon catalogue's names.
export function finisher(id:string) {
  const weapon = weapons.find(w => w.id === id);
  return { name:weapon?.ultimate ?? '苔光爆发', fork:!!weapon?.fork };
}
