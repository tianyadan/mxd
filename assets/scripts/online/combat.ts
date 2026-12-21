import type { Dungeon } from './arena-data';
import type { Combo, Difficulty } from './arena';

export const traitNames = {
  armor: '护甲',
  pierce: '破防',
  shred: '破甲',
  crit: '暴击',
  resist: '抗暴',
  surge: '暴伤',
  venom: '毒素',
  antidote: '抗毒',
  drain: '吸血',
  absorb: '吸收',
  reduction: '减伤',
  speed: '速度',
  suppress: '抑疗',
};
export type Trait = keyof typeof traitNames;
export type Traits = Partial<Record<Trait, number>>;
export type Awakening = {weapon:number;body:number;hat:number};
export type Ratings = Traits & { awakened?: Awakening; attack?: number; defense?: number; luck?: number; agility?: number };
export type Line = [Trait, number];
export const traits = Object.keys(traitNames) as Trait[];

// 数值单位沿用苔光旧面板。敏捷成长点换成评级，其余四维中的攻、防、幸仍用原单位。
export const agilityScale = 150;
export const maxStamina = (agility = 0) => 240 + Math.floor(agility / 30);
const unitsPerStamina = 2;
export const walkCost = (distance: number) => Math.ceil(distance / unitsPerStamina);

// 分段或折返时保留已付费的余程。客户端还要为选中但未发射的道具预留体力。
export function availableWalk(p: { moved: number; stamina: number; rooted: number }, reserved = 0) {
  if (p.rooted) return 0;
  return Math.max(0, (p.stamina - reserved + walkCost(p.moved)) * unitsPerStamina - p.moved);
}

export const toolsCost = { hide: 50, fly: 150, delay: 200 };
export const comboPrices = { extra: [0, 110, 110], fork: 110, boost: [0, 50, 55, 70, 80, 85] };
const delays = { extra: [0, 500, 600], fork: 600, boost: [0, 70, 150, 200, 340, 400] };
export const boostLevels = [50, 40, 30, 20, 10] as const;

// 单次沿用原有数字格式。两张 +1 和一张 +2 发数相同，费用和延迟不同。
export function comboPicks<T extends number>(value: T | readonly T[]): readonly T[] {
  return typeof value === 'number' ? (value ? [value] : []) : value;
}
export function comboTotal(value: number | readonly number[]) {
  return typeof value === 'number' ? value : value.reduce((sum, n) => sum + n, 0);
}
// A second charge may add cards but cannot trade two +1s for a +2.
export function isComboExtension(old: Combo | undefined, next: Combo | undefined) {
  if (!old) return true;
  if (old.fork && !next?.fork) return false;
  for (const key of ['extra', 'boost'] as const) {
    const available = [...comboPicks<number>(next?.[key] ?? 0)];
    for (const value of comboPicks<number>(old[key])) {
      const index = available.indexOf(value);
      if (index < 0) return false;
      available.splice(index, 1);
    }
  }
  return true;
}
export function tally(c: Combo, table = comboPrices) {
  let cost = c.fork ? table.fork : 0;
  for (const n of comboPicks(c.extra)) cost += table.extra[n]!;
  for (const n of comboPicks(c.boost)) cost += table.boost[n / 10]!;
  return cost;
}
export function perBullet(c?: Combo) {
  if (!c) return 1;
  // +1 和 +2 原本全中均为 180%。每次增加 80 个百分点，均摊至所有波次。
  const perWave = (100 + 80 * comboPicks(c.extra).length) / (100 * (1 + comboTotal(c.extra)));
  return perWave * (c.fork ? 0.5 : 1) * (100 + comboTotal(c.boost)) / 100;
}

// 每档均可重复。同分时保留先遇到的高档，依次得到 50%、40%… 的优先顺序。
export function bestBoosts(stamina: number): number[] {
  if (!Number.isFinite(stamina) || stamina <= 0) return [];
  let budget = Math.floor(stamina);
  const totals = new Int32Array(budget + 1);
  const picks = new Uint8Array(budget + 1);
  for (let i = 1; i <= budget; i++) {
    for (const level of boostLevels) {
      const price = comboPrices.boost[level / 10]!;
      if (price > i) continue;
      const total = level + totals[i - price]!;
      if (total <= totals[i]!) continue;
      totals[i] = total;
      picks[i] = level;
    }
  }
  const result = [];
  while (picks[budget]) {
    const level = picks[budget]!;
    result.push(level);
    budget -= comboPrices.boost[level / 10]!;
  }
  return result;
}

export type ComboCard = 'plus1' | 'plus2' | 'fork' | 'boost';
/** 预览、点击和快捷键共用。不可追加时保留当前组合。 */
export function addComboCard(c: Combo, key: ComboCard, stamina: number, ultimate = false, preserveBoosts = false): Combo | undefined {
  if (key === 'boost') {
    // 竞技场保留已选档位，只用剩余体力追加。副本切换必杀时可重新优化。
    if (preserveBoosts && c.boost) {
      const more = bestBoosts(stamina - tally(c));
      if (!more.length) return;
      return { ...c, boost: [...comboPicks(c.boost), ...more] };
    }
    const boosts = bestBoosts(stamina - tally({ ...c, boost: 0 }));
    if (comboTotal(boosts) <= comboTotal(c.boost)) return;
    return { ...c, boost: boosts.length === 1 ? boosts[0]! : boosts };
  }
  const remaining = stamina - tally(c);
  if (key === 'fork') {
    if (c.fork || ultimate || remaining < comboPrices.fork) return;
    return { ...c, fork: true };
  }
  const extra = key === 'plus1' ? 1 : 2;
  if (remaining < comboPrices.extra[extra]!) return;
  return { ...c, extra: c.extra ? [...comboPicks(c.extra), extra] : extra };
}

export function actionDelay(p: Ratings & { moved?: number; extraDelay?: number; duelTempo?: number }, c?: Combo) {
  const cost = (p.extraDelay ?? 0) + walkCost(p.moved ?? 0) * 2 + (c ? tally(c, delays) : 0);
  // The HUD and server share this clock. In a duel even the most expensive
  // legal combo plus movement takes less than two unmodified fast turns.
  if (p.duelTempo !== undefined) return p.duelTempo + Math.round(900 * cost / (1300 + cost));
  const agi = p.agility ?? 0;
  return Math.max(800, 1600 - Math.floor((1200 * agi) / (agi + 1200)) + (p.attack ?? 0) - (p.speed ?? 0)) + cost;
}
// Both sides share the same two-action pressure tier. The first ten
// actions play at full recovery and without a damage modifier.
export const duelRules = {
  pressureStart:11, pressureStep:20, maxPressure:90,
  basicLimit:36, ultimateLimit:48, wardPercent:15,
} as const;
export function duelPressure(turn:number) {
  const tier=1+Math.floor((turn-duelRules.pressureStart)/2);
  return Math.min(duelRules.maxPressure,duelRules.pressureStep*Math.max(0,tier));
}
export function duelRecovery(amount:number, turn:number) {
  return Math.ceil(amount*(100-duelPressure(turn))/100);
}
export const enemyPeriod = 1600;
// Awakening levels travel with the fighter. Only direct hits are scaled,
// leaving status damage, fall deaths and scripted defeats untouched.
export const spiritUltimate=(p?:Ratings)=>1+(p?.awakened?.weapon??0)*.01;
export const spiritGuard=(p:Ratings)=>1-(p.awakened?.body??0)*.005;
export const spiritCrit=(p?:Ratings)=>1-(p?.awakened?.hat??0)*.03;
export function multiplier(a: Ratings, b: Ratings) {
  const d = Math.max(0, (b.defense ?? 0) - (a.pierce ?? 0) - (a.luck ?? 0) * 0.5);
  const g = Math.max(0, (b.armor ?? 0) - (a.shred ?? 0));
  return (((100 / (100 + d)) * 500) / (500 + g)) * (1 - Math.min(0.4, (b.reduction ?? 0) / 1000))*spiritGuard(b);
}
// 后续命中波次在本次攻击内削甲；同一波的扇形弹共享穿透值。
export function waveMultiplier(a: Ratings, b: Ratings, wave: number) {
  return multiplier(a, { ...b, armor: Math.max(0, (b.armor ?? 0) - 65 * wave) });
}
export function critRate(a: Ratings, b: Ratings) {
  return Math.max(0, Math.min(0.6, ((a.luck ?? 0) * 10 + (a.crit ?? 0) - (b.resist ?? 0)) / 2000));
}
export const critBonus = (a: Ratings, b?:Ratings) => (0.5 + (a.surge ?? 0) / 1000)*spiritCrit(b);
export function meanHit(a: Ratings, b: Ratings, amount: number) {
  return amount * multiplier(a, b) * (1 + critRate(a, b) * critBonus(a,b));
}
export const poisonTick = (a: Ratings, b: Ratings) =>
  Math.round((12 * (a.venom ?? 0)) / (100 + (a.venom ?? 0) + (b.antidote ?? 0)));
export const stolen = (a: Ratings, b: Ratings, loss: number) =>
  loss * Math.min(0.12, (a.drain ?? 0) / 1000) * (1 - Math.min(1, (b.suppress ?? 0) / 100));
export function enemyRatings(rule: Dungeon['rule'], difficulty: Difficulty, boss: boolean, level=0): Ratings {
  const table: Record<Dungeon['rule'], Ratings> = {
    'expedition': { defense: 18, armor: 110, resist: 130 },
    'first-seed': { defense: 9 },
    'mushroom-crossing': { armor: 95, venom: 32 },
    'twilight-warden': { defense: 18, armor: 60, antidote: 80 },
    'sand-workshop': { armor: 175, resist: 80 },
    'snow-observatory': { defense: 10, armor: 125, resist: 180 },
    'sky-harbor': { armor: 90, antidote: 100 },
    'dew-gallery': { resist: 200, shred: 35 },
    'star-tide-court': { defense: 15, armor: 90, resist: 100, suppress: 45, venom: 26 },
  };
  const r: Ratings = boss ? { ...table[rule] } : { armor: rule === 'sky-harbor' ? 30 : 0 };
  if (level) {
    r.armor = (r.armor ?? 0) + (boss ? 20+4*level : 2*level);
    r.defense = (r.defense ?? 0) + Math.floor(level * (boss ? .7 : .35));
  }
  if (difficulty !== 'easy' && boss) {
    r.armor = (r.armor ?? 0) + (difficulty === 'hard' ? 40 : 20);
    if (rule === 'star-tide-court' || rule === 'snow-observatory') r.crit = 240;
    r.pierce = difficulty === 'hard' ? 3 : 1;
  }
  return r;
}

// 单位时间内按相同操作策略对三种固定敌人估算输出与有效血量，避免重复计入敏捷。
export function rating(p: Ratings & { hp: number; shot: number }) {
  const targets: Ratings[] = [
    {},
    { defense: 25, armor: 160 },
    { resist: 170, venom: 90, crit: 320, antidote: 130, suppress: 30 },
  ];
  const cap = maxStamina(p.agility);
  let sum = 0;
  for (const t of targets) {
    let best = 0;
    for (const extra of [0, 1, 2] as const)
      for (const fork of [true, false])
        for (const boost of [0, 10, 20, 30, 40, 50]) {
          const c = { extra, fork, boost };
          if (tally(c) > cap) continue;
          let outgoing = 0;
          for (let i = 0; i <= extra; i++) outgoing += waveMultiplier(p, t, i);
          const direct = p.shot * outgoing * (1 + critRate(p, t) * critBonus(p)) * perBullet(c) * (fork ? 3 : 1);
          best = Math.max(best, (direct * enemyPeriod) / actionDelay(p, c));
        }
    const taken = Math.max(1, meanHit(t, p, 35) - (p.absorb ?? 0)) + poisonTick(t, p);
    const sustain = Math.min(taken * 0.4, stolen(p, t, best));
    sum += (0.6 * (best + poisonTick(p, t))) / 60 + (0.4 * (p.hp / 160) * 35) / (taken - sustain);
  }
  return Math.round((1000 * sum) / targets.length);
}
