import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dungeons } from '../assets/scripts/online/arena-data';
import { awardXp, clearXp, totalXp, xpNeeded } from '../assets/scripts/online/experience';
import { canEnter, grantVictory, newProfile } from '../assets/scripts/online/progression';
import { levelBadge, xpBar } from '../web/level';

const milestones = [
  [20, 1_200_000, 7], [30, 19_200_000, 30], [40, 91_200_000, 75],
  [50, 259_200_000, 150], [60, 595_200_000, 260], [70, 960_000_000, 365],
] as const;

test('1 级从零开始，逐级门槛递增且累计值精确到达每个里程碑', () => {
  let accumulated = 0;
  for (let level = 1; level < 70; level++) {
    const need = xpNeeded(level);
    assert(Number.isSafeInteger(need) && need > 0);
    if (level > 1) assert(need > xpNeeded(level - 1));
    assert.equal(totalXp(level), accumulated);
    accumulated += need;
  }
  for (const [level, total] of milestones) assert.equal(totalXp(level), total);
  assert.equal(accumulated, 960_000_000);
  assert.equal(xpNeeded(70), 0);
});

test('一次奖励可以跨越多个等级，满级只计入实际获得的经验', () => {
  const p = { level: 1, xp: 17 };
  assert.equal(awardXp(p, 1_199_982), 1_199_982);
  assert.deepEqual(p, { level: 19, xp: 161_999 });
  assert.equal(awardXp(p, 1), 1);
  assert.deepEqual(p, { level: 20, xp: 0 });
  awardXp(p, 18_000_003);
  assert.deepEqual(p, { level: 30, xp: 3 });
  assert.equal(awardXp(p, Number.MAX_SAFE_INTEGER), 940_799_997);
  assert.deepEqual(p, { level: 70, xp: 0 });
  assert.equal(awardXp(p, 999), 0);
  assert.deepEqual(p, { level: 70, xp: 0 });
});

test('拒绝负数、溢出和非整数经验，不改变原进度', () => {
  const p = { level: 50, xp: 43 };
  for (const amount of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1, NaN, Infinity]) {
    assert.throws(() => awardXp(p, amount), RangeError);
    assert.deepEqual(p, { level: 50, xp: 43 });
  }
  for (const value of [{ level: 0, xp: 1 }, { level: 1, xp: 34_000 }, { level: 70, xp: 1 }]) {
    assert.throws(() => awardXp(value, 1), RangeError);
  }
});

test('每天五次简单通关，优先最新解锁副本，首胜升到 2 级，第 365 天达到 70 级', () => {
  const p = newProfile('星萤');
  const latest = [...dungeons].reverse();
  let clears = 0;
  for (const [level, , day] of milestones) {
    while (clears < day * 5) {
      assert(p.level < level, '过早升到 ' + level + ' 级');
      const dungeon = latest.find(d => canEnter(p, d.id));
      assert(dungeon);
      grantVictory(p, dungeon.id, 8, 3);
      clears++;
      if (clears === 1) assert.deepEqual([p.level, p.xp], [2, 286]);
    }
    assert.equal(p.level, level);
  }
  assert.equal(p.xp, 0);
});

test('按副本等级档发放基础经验，普通和困难档提高奖励，70 级副本沿用最高档', () => {
  assert.equal(clearXp(1, 'easy'), clearXp(19, 'easy'));
  assert.equal(clearXp(30, 'easy'), 320_000);
  assert.equal(clearXp(30, 'normal'), 400_000);
  assert.equal(clearXp(30, 'hard'), 480_000);
  assert.equal(clearXp(70, 'easy'), 694_858);
  assert.throws(() => clearXp(0, 'easy'), RangeError);
  assert.throws(() => clearXp(1, 'other' as 'hard'), RangeError);
});

test('经验条保留完整八位数和进度，未满级不提前显示 100%', () => {
  const half = xpBar(69, 18_375_000);
  assert.match(half, /18,375,000 \/ 36,750,000/);
  assert.match(half, /50%/);
  assert.match(half, /aria-valuenow="18375000"/);
  assert.match(half, /aria-valuemax="36750000"/);
  assert.match(xpBar(69, 36_749_999), /99.9%/);
  const max = xpBar(70, 0);
  assert.match(max, /MAX/);
  assert.match(max, /100%/);
  assert.doesNotMatch(max, /NaN|Infinity|0 \/ 0/);
});

test('七套徽章每十级更换一次，数字与无障碍说明对应当前等级', () => {
  const artwork = new Set<string>();
  for (let tier = 1; tier <= 7; tier++) {
    const first = levelBadge(tier * 10 - 9);
    const last = levelBadge(tier * 10);
    const image = first.match(/<image [^>]*href="([^"]+)"/)?.[1];
    assert(image);
    assert(last.includes(image));
    artwork.add(image);
    assert(last.includes('aria-label="等级 ' + tier * 10 + '"'));
    assert(last.includes('>' + tier * 10 + '</text>'));
    // 营地按 HTML 比较是否刷新，重复生成时不能随机更换 SVG 编号。
    assert.equal(levelBadge(tier * 10), last);
  }
  assert.equal(artwork.size, 7);
});
