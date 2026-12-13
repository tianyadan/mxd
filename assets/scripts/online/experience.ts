// 每项为当前等级升到下一级所需的千点经验。前两行共 19 次升级，其后每行 10 次。
const previousSteps = [
     34,    36,    37,    38,    39,    40,    41,    42,    44,
     46,    49,    53,    59,    67,    78,    92,   110,   133,   162,
    220,   350,   550,   850,  1250,  1750,  2300,  2900,  3550,  4280,
   4500,  5100,  5700,  6300,  6900,  7500,  8100,  8700,  9300,  9900,
  10600, 11400, 12400, 13600, 15000, 16700, 18600, 20700, 23100, 25900,
  28400, 30200, 31700, 33100, 34200, 35000, 35500, 35800, 36000, 36100,
  36210, 36270, 36330, 36390, 36450, 36510, 36570, 36630, 36690, 36750,
];

// 按等级直接索引，1 级累计经验为零。
const totals = [0, 0];
const opening=[100,120,150,170,500,550,600,800,1000];
let cost=0;
for(let level=1;level<70;level++) {
  // 10→11 starts the +1,000 band. 20→21 starts +10,000.
  const increment=level<20?1000:level<25?10000:level<30?15000:(2+Math.floor((level-30)/5))*10000;
  cost=opening[level-1]??cost+increment;
  totals.push(totals[level]!+cost);
}
const cap = totals.length - 1;

export function totalXp(level: number): number {
  if (!Number.isInteger(level) || level < 1 || level > cap) throw new RangeError('角色等级无效');
  return totals[level]!;
}

export function xpNeeded(level: number): number {
  return level === cap ? 0 : totalXp(level + 1) - totalXp(level);
}

/** 角色存档只记本级经验。先限制奖励再相加，返回可写入结算回执的实得值。 */
export function awardXp(p: { level: number; xp: number }, amount: number): number {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new RangeError('经验奖励无效');
  if (!Number.isSafeInteger(p.xp) || p.xp < 0 || p.xp > Math.max(0, xpNeeded(p.level) - 1)) {
    throw new RangeError('角色经验无效');
  }
  const current = totalXp(p.level) + p.xp;
  const gained = Math.min(amount, totalXp(cap) - current);
  const next = current + gained;
  while (p.level < cap && next >= totalXp(p.level + 1)) p.level++;
  p.xp = next - totalXp(p.level);
  return gained;
}

// 1.6–1.7 recorded the level and the remainder, not total lifetime XP.
export function rescaleXp(p:{level:number;xp:number}) {
  const {level,xp}=p;
  if(!Number.isInteger(level)||level<1||level>70||!Number.isSafeInteger(xp)||xp<0||
      xp>Math.max(0,(previousSteps[level-1]??0)*1000-1)) throw Error('旧角色经验无效');
  const earned=previousSteps.slice(0,level-1).reduce((sum,n)=>sum+n*1000,xp);
  p.level=1;
  p.xp=0;
  awardXp(p,earned);
}

/** level 为副本解锁等级，70 级副本沿用最后一档。 */
export function clearXp(level: number, difficulty: 'easy' | 'normal' | 'hard'): number {
  if (!Number.isInteger(level) || level < 1 || level > cap) throw new RangeError('副本等级无效');
  // Daily repeat rewards taper as the campaign progresses.
  const ratio=level<=2?0.7:level<10?0.48:level<20?0.32:level<35?0.22:0.14;
  const easy=Math.round(xpNeeded(Math.min(69,level))*ratio);
  switch (difficulty) {
    case 'easy': return easy;
    case 'normal': return Math.round(easy * 1.25);
    case 'hard': return Math.round(easy * 1.5);
    default: throw new RangeError('副本难度无效');
  }
}
