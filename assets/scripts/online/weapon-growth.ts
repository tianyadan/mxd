import { limits } from './progression-data';

// Stones spent towards this physical weapon's next level (or next tier at
// +12). Keep a single counter so a completed step cannot retain old credit.
export interface Investment { invested?: number }
type Weapon = Investment & { level: number; tier: number };

export const xpPerStone = 10;
export const luckPerStone = 50;
const enhanceStones = [1, 5, 15, 35, 70, 150, 230, 330, 450, 600, 750, 900];
// Integer rolls preserve the smallest increment of 0.003 percentage points.
export const rollSize = 100_000;
const baseRate = 660;
const tiers = [
  { limit: 300, increase: 10 },
  { limit: 500, increase: 6 },
  { limit: 1000, increase: 3 },
];

export function enhanceCost(level: number, kind: 'weapon' | 'offhand' = 'weapon') {
  const sand = kind === 'weapon' ? enhanceStones[level] : level < limits.offhand ? level + 2 : 0;
  return sand ? { gold: 100 * (level + 1), sand } : { gold: 0, sand: 0 };
}

/** Price per attempt. A tier's guaranteed maximum is exposed by advancePlan. */
export function advanceCost(tier: number): number {
  return tiers[tier] ? 1 : 0;
}

export function enhancePlan(gear: Investment & { level: number }, count?: number) {
  const cost = enhanceCost(gear.level), limit = cost.sand;
  const invested = limit ? gear.invested ?? 0 : 0, remaining = limit - invested;
  if (count !== undefined && (!Number.isSafeInteger(count) || count < 1 || count > remaining))
    throw Error('强化石数量超出本级所需');
  const sand = count === undefined ? remaining : count;
  // Charge the difference of cumulative prices. Splitting a level into
  // multiple deposits can never change the price of the full level.
  const price = (n: number) => limit ? Math.ceil(cost.gold * n / limit) : 0;
  const gold = price(invested + sand) - price(invested);
  return { invested, limit, remaining, sand, gold };
}

export function affordableStones(gear: Weapon, wallet: { sand: number; gold: number }) {
  const { invested, remaining, limit, gold } = enhancePlan(gear);
  if (gold <= wallet.gold) return Math.min(remaining, wallet.sand);
  const total = enhanceCost(gear.level).gold;
  return Math.min(wallet.sand, Math.floor((total - gold + wallet.gold) * limit / total) - invested);
}

export function advancePlan({ level, tier, invested = 0 }: Weapon) {
  const rule = level === limits.enhance && tiers[tier];
  if (!rule) return { invested: 0, limit: 0, remaining: 0, rate: 0, increase: 0 };
  const { limit, increase } = rule, remaining = limit - invested;
  return { invested, limit, remaining, increase,
    rate: remaining === 1 ? rollSize : baseRate + invested * increase };
}

export function validInvestment(gear: Investment & { level?: number; tier?: number }, weapon: boolean) {
  const { level = 0, tier = 0, invested } = gear;
  if (invested === undefined) return true;
  const limit = level === limits.enhance ? tiers[tier]?.limit : !tier && enhanceStones[level];
  return weapon && !!limit && Number.isSafeInteger(invested) && invested > 0 && invested < limit;
}

export function setInvestment(gear: Investment, count?: number) {
  if (count) gear.invested = count;
  else delete gear.invested;
}

// Resolve the whole order before changing the weapon or wallet. Each roll
// includes the failures earlier in this order, and stops at the first success.
export function rollAdvance(gear: Weapon, count: number, randomInt: (size: number) => number) {
  const plan = advancePlan(gear);
  if (!Number.isSafeInteger(count) || count < 1 || count > plan.remaining)
    throw Error('进阶石数量超出本阶保底所需');
  for (let used = 1; used <= count; used++) {
    if (used === plan.remaining) return { used, success: true };
    const roll = randomInt(rollSize);
    if (!Number.isSafeInteger(roll) || roll < 0 || roll >= rollSize) throw Error('进阶随机数无效');
    if (roll < plan.rate + (used - 1) * plan.increase) return { used, success: true };
  }
  return { used: count, success: false };
}
