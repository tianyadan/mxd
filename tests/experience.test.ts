import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dungeons } from '../assets/scripts/online/arena-data';
import { awardXp, clearXp, totalXp, xpNeeded } from '../assets/scripts/online/experience';
import { canEnter, grantVictory, newProfile } from '../assets/scripts/online/progression';
import { levelBadge, xpBar } from '../web/level';

const milestones = [
  [10,3990],[20,68990],[25,273990],[30,803990],[35,1783990],
  [40,3413990],[50,9623990],[60,21433990],[70,40843990],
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
  assert.equal(accumulated, 40_843_990);
  assert.equal(xpNeeded(70), 0);
});

test('一次奖励可以跨越多个等级，满级只计入实际获得的经验', () => {
  const p = { level: 1, xp: 17 };
  assert.equal(awardXp(p, 68_972), 68_972);
  assert.deepEqual(p, { level: 19, xp: 10_999 });
  assert.equal(awardXp(p, 1), 1);
  assert.deepEqual(p, { level: 20, xp: 0 });
  awardXp(p, 735_003);
  assert.deepEqual(p, { level: 30, xp: 3 });
  assert.equal(awardXp(p, Number.MAX_SAFE_INTEGER), 40_039_997);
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
  for (const value of [{ level: 0, xp: 1 }, { level: 1, xp: 100 }, { level: 70, xp: 1 }]) {
    assert.throws(() => awardXp(value, 1), RangeError);
  }
});

test('新手期逐级匹配策划表，十级起按指定区间递增',()=>{
  assert.deepEqual(Array.from({length:10},(_,i)=>xpNeeded(i+1)),[100,120,150,170,500,550,600,800,1000,2000]);
  for(const [a,b,step] of [[10,20,1000],[20,25,10000],[25,30,15000],[30,35,20000],[35,40,30000],[40,45,40000],[65,70,90000]] as const)
    for(let i=a;i<b;i++) assert.equal(xpNeeded(i)-xpNeeded(i-1),step);
});
test('每个阶段都能靠正式副本逐步升级，最终可解锁整条路线',()=>{
  const p=newProfile('星萤');
  const latest=[...dungeons].reverse();
  for(let n=0;p.level<70 && n<1000;n++) {
    const dungeon=latest.find(d=>canEnter(p,d.id));
    assert(dungeon);
    grantVictory(p,dungeon.id,8,3);
    if(n===0) assert.deepEqual([p.level,p.xp],[1,70]);
  }
  assert.equal(p.level,70);
  assert.equal(p.xp,0);
  assert(canEnter(p,latest[0]!.id));
});

test('按副本等级档发放基础经验，普通和困难档提高奖励，70 级副本沿用最高档', () => {
  assert.equal(clearXp(1, 'easy'), 70);
  assert.equal(clearXp(30, 'easy'), 34_320);
  assert.equal(clearXp(30, 'normal'), 42_900);
  assert.equal(clearXp(30, 'hard'), 51_480);
  assert.equal(clearXp(70, 'easy'), 327_040);
  assert.throws(() => clearXp(0, 'easy'), RangeError);
  assert.throws(() => clearXp(1, 'other' as 'hard'), RangeError);
});

test('经验条保留完整七位数和进度，未满级不提前显示 100%', () => {
  const half = xpBar(69, 1_168_000);
  assert.match(half, /1,168,000 \/ 2,336,000/);
  assert.match(half, /50%/);
  assert.match(half, /aria-valuenow="1168000"/);
  assert.match(half, /aria-valuemax="2336000"/);
  assert.match(xpBar(69, 2_335_999), /99.9%/);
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
