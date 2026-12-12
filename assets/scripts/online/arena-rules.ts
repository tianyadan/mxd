import { ground } from './arena-aim';
import type { Arena, Player, Target } from './arena';
import { dungeonFor, petTraits } from './arena-data';

function target(id: string, name: string, x: number, y: number, kind: Target['kind'], radius: number, hp = 0): Target {
  return { id, name, x, y, kind, radius, hp, maxHp: hp, lit: false, burn: 0 };
}

function mob(a: Arena, index: number, name: string, x: number, hp: number): void {
  a.targets.push(target('mob' + index, name, x, ground - 52, 'enemy', 43, hp));
}

export function spawn(a: Arena, count: number): void {
  const { rule, boss } = dungeonFor(a.dungeonId);
  if (a.stage !== 2) return;
  const hp = rule === 'twilight-warden' ? 184 : rule === 'snow-observatory' ? 140 :
    rule === 'star-tide-court' ? 260 : 0;
  if (hp) {
    a.targets.push(target('boss', boss, 825, ground - 106, 'boss', 96, Math.round(hp * (1 + .65 * (count - 1)))));
  }
  if (rule === 'mushroom-crossing') {
    a.durability = 90;
    mob(a, 0, '芽灵', 520, 52);
    mob(a, 1, '芽灵', 770, 52);
    mob(a, 2, '石壳菇', 1060, 68);
  }
  if (rule === 'sky-harbor') {
    a.durability = 100;
    mob(a, 0, '寄居蟹', 700, 68);
  }
  if (rule === 'sand-workshop') a.sand = 4;
}

function living(a: Arena): Player[] { return a.players.filter(p => p.hp > 0); }
function nextVictim(a: Arena, offset = 0): Player | undefined {
  const people = living(a);
  return people[(a.round - 1 + offset) % people.length];
}

export function beginRound(a: Arena): void {
  const { rule, wind: max } = dungeonFor(a.dungeonId);
  a.windSeed = (Math.imul(a.windSeed, 1664525) + 1013904223) >>> 0;
  const wind = (a.windSeed % (2 * max + 1)) - max;
  a.wind = rule === 'sand-workshop' && a.stage === 2 && a.round % 2 === 0 ?
    (a.wind > 0 ? -1 : 1) * Math.max(1, Math.abs(wind)) : wind;
  a.waiting = false;
  a.interrupt = '';
  a.threat = '';
  if (a.stage === 2) {
    const side = a.round % 2 ? 'left' : 'right';
    if (rule === 'twilight-warden' && a.phase !== 2 && a.round % 3 === 0) a.interrupt = side;
    if (rule === 'star-tide-court') {
      if (a.phase === 1 && a.round % 3 === 0) a.interrupt = side;
      if (a.phase === 3) a.threat = side;
    }
  } else if (rule === 'sky-harbor') {
    a.interrupt = a.round % 2 ? 'left' : 'right';
  }
  for (const p of a.players) {
    if (p.hp === 0) p.spirit = Math.min(3, p.spirit + 1);
    p.assisted = p.guide = p.warmed = p.ward = p.bloom = false;
    p.barrier = 0;
  }
}

const sides = ['left', 'right'];
const plates = [505, 775, 640];
const plateName = ['左', '右', '中'];
const mirrors = ['月牙', '菱形', '六角星'];
const bells = ['left', 'right', 'left'];
const notes = ['left', 'right', 'right', 'left'];

function mirrorIndex(a: Arena): number {
  const open = [0, 1, 2].filter(i => !a.flags[i]);
  return open[a.round % open.length] ?? 0;
}
function powered(a: Arena): boolean {
  return living(a).some(p => Math.abs(p.x - plates[a.progress]!) <= 24);
}

// Mechanism hit volumes and HUD prompts are projections of the same stage state.
// Rebuild after each action, retaining only the actual combatants between turns.
export function refresh(a: Arena): void {
  const { rule } = dungeonFor(a.dungeonId);
  if (a.status !== 'playing') return;
  const n = a.progress;
  a.targets = a.targets.filter(t => t.hp > 0);
  a.warning = '';
  a.recommended = '';
  const victim = nextVictim(a)?.name ?? '';
  function add(id: string, name: string, x: number, y = 416, radius = 50, kind: Target['kind'] = 'mechanism'): void {
    a.targets.push(target(id, name, x, y, kind, radius));
  }
  function prompt(objective: string, hint: string, recommended = '', warning = ''): void {
    a.objective = objective;
    a.hint = hint;
    a.recommended = recommended;
    a.warning = warning;
  }
  const boss = a.targets.find(t => t.kind === 'boss');
  const mobs = a.targets.filter(t => t.kind === 'enemy');
  const first = a.stage === 1;
  const odd = a.round % 2 === 1;
  switch (rule) {
    case 'first-seed':
      if (!n) add('left', first ? '近土床' : '左露叶', 525, ground, 60, 'ground');
      add('right', first ? '远土床' : '右露叶', first ? 1010 : odd ? 1050 : 840, ground, 60, 'ground');
      prompt((first ? '播种 ' : '鹿角开花 ') + n + '/2',
        first ? (n ? '加大力度，落进远土床' : '按住蓄力，松手落进近土床') :
          (n ? '右叶每轮换位，调整力度' : '先落进左叶，再接右叶露水'), n ? 'right' : 'left');
      break;
    case 'mushroom-crossing':
      if (first) {
        add('left', '圆帽筐', odd ? 550 : 960);
        add('right', '尖帽筐', odd ? 960 : 550);
        prompt('装车 ' + n + '/3', '圆帽 → 尖帽 → 圆帽，本次投' + (n === 1 ? '尖帽' : '圆帽'), bells[n], '轮末交换两筐');
      } else {
        if (!a.waiting) add('bell', '桥铃' + (n + 1), 560 + 245 * n, 295);
        const gnaw = mobs.find(t => t.id !== 'mob2');
        prompt('护送 ' + n + '/3 · 耐久 ' + a.durability + '/90', a.waiting ? '轮末过桥，可清怪或跳过' : '击响桥铃，开路一站',
          a.waiting ? gnaw?.id ?? mobs[0]?.id : 'bell', gnaw ? '芽灵啃车 −12' : '');
      }
      break;
    case 'twilight-warden':
      if (first) {
        add('left', '叶铃', 565, 350);
        add('right', '月铃', 945, 310);
        prompt('回声 ' + n + '/3', '叶 → 月 → 叶，本次敲' + (n === 1 ? '月' : '叶') + '铃', bells[n], '错音回退一格');
      } else if (boss) {
        const shield = a.phase === 2;
        if (shield || a.interrupt) {
          if (!a.flags[0] || !shield) add('left', '叶铃', 530, 314);
          if (!a.flags[1] || !shield) add('right', '月铃', 1110, 314);
        }
        const warning = a.interrupt ? '落枝 · 全体 −22' : a.waiting ? '落枝已打断' :
          (shield ? '轻击 ' : a.phase === 3 ? '狂怒 ' : '挥枝 ') + victim;
        const player = a.players.find(p => p.id === a.active)!;
        const advice = player.rage === 100 ? '怒气已满，可用终结技' :
          player.hp <= 42 && (!player.skills || player.skills.includes('heal')) ? '生命偏低，留意回春芽' : '攻击守林者';
        prompt(shield ? '树皮护盾 ' + n + '/2' : '守林者 ' + boss.hp + '/' + boss.maxHp,
          shield ? '两铃各敲一次，解除护盾' : a.interrupt ? '敲亮铃打断落枝' : advice,
          shield ? (a.flags[0] ? 'right' : 'left') : a.interrupt || 'boss', warning);
      }
      break;
    case 'sand-workshop':
      if (first) {
        const x = 580 + 220 * n;
        const y = [430, 315, 365][n]!;
        add('left', '左叶', x - 80, y, 43);
        add('right', '右叶', x + 80, y, 43);
        prompt('风帆 ' + n + '/3 · 积沙 ' + a.sand + '/4',
          a.wind ? '瞄准迎风的' + (a.wind > 0 ? '左叶' : '右叶') : '无风，两片均可', a.wind < 0 ? 'right' : 'left', '背风叶增加积沙');
      } else {
        add('left', '左罐 ' + a.sand, 550);
        add('right', '右罐 ' + (4 - a.sand), 1000);
        prompt('平衡 ' + n + '/2 · ' + a.sand + '∶' + (4 - a.sand), a.sand === 2 ? '已平衡，跳过保持两轮' : '击中沙多的一侧，移一份到对面',
          a.sand === 2 ? '' : a.sand > 2 ? 'left' : 'right', odd ? '下轮侧风反向' : '');
      }
      break;
    case 'snow-observatory':
      if (first) {
        const lit = a.flags.map(x => Math.max(0, x - a.round + 1));
        add('left', '左灯 ' + lit[0], 545, 398);
        add('right', '右灯 ' + lit[1], 980, 370);
        prompt('点灯 ' + lit.filter(Boolean).length + '/2', '连续点亮两盏冰灯', lit[0] ? 'right' : 'left', '灯火持续至下轮结束');
      } else if (boss) {
        if (a.flags[0]! < 2) add('left', '冰笼 ×' + (2 - a.flags[0]!), 515);
        if (a.flags[1]! < 2) add('right', '冰笼 ×' + (2 - a.flags[1]!), 1115);
        prompt(n < 2 ? '救援 ' + n + '/2 · 寒冷 ' + (a.round - 1) + '/7' : '霜羽领主 ' + boss.hp + '/' + boss.maxHp,
          n < 2 ? '每笼直击两次，七轮内救出两人' : '星幕消失，攻击领主',
          n < 2 ? a.flags[0]! < 2 ? 'left' : 'right' : 'boss', '霜击 ' + victim);
      }
      break;
    case 'sky-harbor':
      if (first) {
        let wanted = '';
        for (const [i, id] of ['left', 'middle', 'right'].entries()) {
          if (a.flags[i]) continue;
          const grabbed = a.interrupt === id;
          add(id, ['左扣', '中扣', '右扣'][i] + (grabbed ? '·夹' : ''), 535 + i * 265, 410);
          if (!wanted || !grabbed) wanted = id;
        }
        prompt('松缆 ' + n + '/3', n ? '避开夹扣，或先驱赶寄居蟹' : '先解中间锁扣', n ? wanted : 'middle');
      } else {
        const repair = !a.waiting && a.durability < 100;
        if (repair) add('repair', '修理 +20', 535, 318);
        prompt('守船 ' + (a.round - 1) + '/6 · 耐久 ' + a.durability + '/100', repair ? '修理或击退寄居蟹' : mobs.length ? '击退寄居蟹' : '守住甲板，可以跳过',
          repair ? 'repair' : mobs[0]?.id, odd ? '下轮风暴 −20' : '轮末风暴 −20');
      }
      break;
    case 'dew-gallery':
      if (first) {
        for (let i = 0; i < 3; i++) {
          add('plate' + i, plateName[i] + '板', plates[i]!, ground, 24, 'plate');
          if (i >= n) add('mirror' + i, ['右镜', '左镜', '顶镜'][i]!, [1080, 205, 935][i]!, i === 2 ? 236 : 340);
        }
        prompt('传光 ' + n + '/3', (powered(a) ? '光已接通' : '先移动到' + plateName[n] + '板') + '，再击' + ['右镜', '左镜', '顶镜'][n], 'mirror' + n);
      } else {
        for (let i = 0; i < 3; i++) if (!a.flags[i]) add('mirror' + i, mirrors[i]!, 540 + i * 261, 370);
        prompt('封镜 ' + n + '/3', a.waiting ? '本轮已封镜，请跳过' : '兔耳纹样是' + mirrors[mirrorIndex(a)] + '，击中同形镜面', a.waiting ? '' : 'mirror' + mirrorIndex(a));
      }
      break;
    case 'star-tide-court':
      if (first) {
        add('left', '左台', 545, 396);
        add('right', '右台', 980, 396);
        prompt('重奏 ' + n + '/4', '左 右｜右 左，本拍击' + (notes[n] === 'left' ? '左' : '右') + '台', notes[n], '错拍重奏当前小节');
      } else if (boss) {
        for (const [i, id] of sides.entries()) {
          if (a.phase === 2 && a.flags[i]) continue;
          const locked = a.phase === 2 && (a.waiting || mobs.some(t => t.id === 'mob' + i));
          add(id, (i ? '右台' : '左台') + (locked ? '·锁' : ''), i ? 1125 : 485, 310);
        }
        if (a.phase === 2) {
          prompt('破封 ' + n + '/2', a.waiting ? '回声灵即将现身，请跳过' : mobs.length ? '击退回声灵，解锁同侧音台' : '直击解锁的音台', a.waiting ? '' : mobs[0]?.id ?? (a.flags[0] ? 'right' : 'left'));
        } else {
          const counter = a.threat === 'left' ? 'right' : 'left';
          prompt((a.phase === 1 ? '唤钟 ' : '逆潮 ') + boss.hp + '/' + boss.maxHp, a.interrupt ? '直击亮台打断钟波' :
            a.threat ? '躲开预警区或击' + (counter === 'left' ? '左' : '右') + '台，再攻钟灵' : '攻击潮汐司钟', a.interrupt || 'boss',
            a.interrupt ? '钟波 · 全体 −20' : a.threat ? (a.threat === 'left' ? '左' : '右') + '区逆潮 −26' : a.phase === 1 && !a.waiting ? '钟袭 ' + victim : '');
        }
      }
      break;
  }
  for (const t of a.targets) {
    t.lit = t.id === a.recommended || (t.kind === 'plate' && t.id === 'plate' + n)
      || (rule === 'sand-workshop' && first && !a.wind)
      || (a.threat !== '' && sides.includes(t.id) && t.id !== a.threat);
  }
}

export function finish(a: Arena, won: boolean, message: string): void {
  a.status = won ? 'won' : 'lost';
  a.message = message;
  if (won) a.objective = message;
  a.warning = a.recommended = '';
  a.hint = '';
  a.active = '';
  a.targets = a.targets.filter(t => t.hp > 0);
}

export function hitMechanism(a: Arena, t: Target): void {
  const { rule } = dungeonFor(a.dungeonId);
  const first = a.stage === 1;
  const id = t.id, n = a.progress;
  const index = id === 'left' ? 0 : 1;
  function advance(count: number, message: string): void {
    a.progress++;
    a.message = message;
    if (a.progress === count) finish(a, true, message + ' ' + count + '/' + count);
  }
  a.message = '目标顺序不对';
  switch (rule) {
    case 'first-seed':
      if (id === (n ? 'right' : 'left')) advance(2, first ? '幼苗发芽' : '鹿角开花');
      break;
    case 'mushroom-crossing':
      if (first) {
        if (id === bells[n]) advance(3, '蘑菇装车');
      } else {
        a.waiting = true;
        a.message = '桥已开，轮末通车';
      }
      break;
    case 'twilight-warden':
      if (first) {
        if (id === bells[n]) advance(3, '回声相合');
        else { a.progress = Math.max(0, n - 1); a.message = '错音，回退一格'; }
      } else if (a.phase === 2) {
        a.flags[index] = 1;
        a.message = '果铃已响';
        if (++a.progress === 2) { a.phase = 3; a.message = '树皮护盾破裂'; }
      } else if (a.interrupt === id) {
        a.interrupt = '';
        a.waiting = true;
        a.message = '落枝已打断';
      }
      break;
    case 'sand-workshop':
      if (first) {
        if (t.lit) { a.sand = Math.max(0, a.sand - 1); advance(3, '风帆校准'); }
        else if (++a.sand >= 4) finish(a, false, '积沙满四格，齿轮停转');
        else a.message = '请打亮起的一侧';
      } else {
        const next = a.sand + (index ? 1 : -1);
        if (next < 0 || next > 4) a.message = '空罐没有沙';
        else { a.sand = next; a.message = '转移一份沙'; }
      }
      break;
    case 'snow-observatory':
      if (first) {
        a.flags[index] = a.round + 1;
        a.message = '点亮冰灯';
        if (a.flags[1 - index]! >= a.round) finish(a, true, '冰灯齐亮 2/2');
      } else {
        a.flags[index] = a.flags[index]! + 1;
        a.message = '冰笼开裂';
        if (a.flags[index] === 2) { a.progress++; a.message = '观星员获救'; }
      }
      break;
    case 'sky-harbor':
      if (first) {
        if (!n && id !== 'middle') { a.message = '先解中扣'; break; }
        if (id === a.interrupt) { a.interrupt = ''; a.message = '寄居蟹已驱赶'; break; }
        a.flags[['left', 'middle', 'right'].indexOf(id)] = 1;
        advance(3, '解开缆绳');
      } else {
        a.waiting = true;
        a.durability = Math.min(100, a.durability + 20);
        a.message = '修复船身';
      }
      break;
    case 'dew-gallery':
      if (first) {
        if (!powered(a)) a.message = '请先站上' + plateName[n] + '板';
        else if (id === 'mirror' + n) advance(3, '传光成功');
      } else if (a.waiting) a.message = '每轮只能封住一面镜子';
      else if (t.lit) { a.flags[mirrorIndex(a)] = 1; a.waiting = true; advance(3, '封住真身'); }
      break;
    case 'star-tide-court':
      if (first) {
        if (id === notes[n]) advance(4, '钟音相合');
        else { a.progress = n - n % 2; a.message = '错拍，本小节重来'; }
      } else if (a.phase === 2) {
        if (a.waiting || a.targets.some(m => m.id === 'mob' + index && m.hp > 0)) a.message = '先击退同侧回声灵';
        else {
          a.flags[index] = 1;
          a.message = '破除一道封印';
          if (++a.progress === 2) { a.phase = 3; a.message = '双封印解除'; }
        }
      } else if (a.interrupt === id || (a.threat && id !== a.threat)) {
        a.interrupt = a.threat = '';
        a.waiting = true;
        a.message = '预警已解除';
      } else a.message = '音台未亮，请攻击首领';
      break;
  }
}

// Both direct hits and damage over time use this gate. Overkill cannot skip a puzzle.
export function strike(a: Arena, t: Target, amount: number, fire = false): number {
  const { rule } = dungeonFor(a.dungeonId);
  const hp = t.hp;
  const boss = t.kind === 'boss';
  const clock = rule === 'star-tide-court';
  const ice = rule === 'snow-observatory';
  if (boss && (a.phase === 2 || (ice && a.progress < 2))) {
    a.message = ice ? '先解开冰笼' : '首领有护盾';
    return 0;
  }
  t.hp = Math.max(0, hp - amount);
  if (fire) t.burn = 2;
  if (boss && !ice && a.phase === 1 && t.hp <= Math.round(t.maxHp * (clock ? .65 : .5))) {
    t.hp = Math.round(t.maxHp * (clock ? .65 : .5));
    a.phase = 2;
    a.interrupt = '';
    a.waiting = clock;
    a.message = clock ? '双封印出现' : '树皮护盾出现';
  } else if (t.hp === 0 && boss) finish(a, true, '击败' + t.name);
  else a.message = t.name + ' −' + (hp - t.hp);
  return hp - t.hp;
}

function hurt(a: Arena, player: Player | undefined, amount: number): void {
  if (!player || player.hp <= 0 || a.status !== 'playing') return;
  const afterArmor = amount * 100 / (100 + (player.defense ?? 0)) - (player.armor ?? 0) - (player.ward ? 4 : 0);
  const petRate = player.rooted > 0 ? ((player.petStars ?? 1) >= 5 ? .65 : (player.petStars ?? 1) >= 3 ? .75 : .85) : 1;
  const raw = Math.max(1, Math.round(afterArmor * (player.shield ? .45 : 1) * petRate));
  const absorbed = Math.min(raw, player.barrier);
  player.barrier -= absorbed;
  if (raw <= absorbed) return;
  player.hp = Math.max(0, player.hp - (raw - absorbed));
  player.rage = Math.min(100, player.rage + 15);
  if (player.hp && petTraits(player.pet).passive === 'bloom' && (player.petStars ?? 1) >= 2 && !player.bloom) {
    player.hp = Math.min(player.maxHp, player.hp + (player.petStars! >= 4 ? 4 : 2));
    player.bloom = true;
  }
  if (!living(a).length) finish(a, false, '所有队员都已倒下');
}

function bossAttack(a: Arena): void {
  const { rule } = dungeonFor(a.dungeonId);
  if (rule === 'snow-observatory') {
    hurt(a, nextVictim(a), a.progress < 2 ? 10 : 16);
  } else if (rule === 'twilight-warden') {
    if (a.interrupt) for (const p of living(a)) hurt(a, p, 22);
    else if (!a.waiting) hurt(a, nextVictim(a), a.phase === 2 ? 12 : a.phase === 3 ? 30 : 24);
  } else if (a.phase === 1) {
    if (a.interrupt) for (const p of living(a)) hurt(a, p, 20);
    else if (!a.waiting) hurt(a, nextVictim(a), 16);
  } else if (a.threat) {
    for (const p of living(a)) if ((p.x < 640 ? 'left' : 'right') === a.threat) hurt(a, p, 26);
  }
}

export function enemyPhase(a: Arena): void {
  const { rule } = dungeonFor(a.dungeonId);
  if (a.stage === 1) return;
  let attacked = false;
  let offset = 0;
  const cart = rule === 'mushroom-crossing', ship = rule === 'sky-harbor';
  const enemies = a.targets.filter(t => t.hp > 0);
  if (cart) {
    const x = 150 + 320 * a.progress;
    enemies.sort((l, r) => Math.abs(l.x - x) - Math.abs(r.x - x));
  }
  for (const t of enemies) {
    if (t.burn) {
      t.burn--;
      strike(a, t, 5);
      if (a.status !== 'playing') return;
      if (t.hp === 0) continue;
    }
    if (t.kind === 'boss') bossAttack(a);
    else if (!attacked && ((cart && t.id !== 'mob2') || ship)) {
      attacked = true;
      a.durability = Math.max(0, a.durability - (cart ? 12 : 10));
      if (!a.durability) { finish(a, false, cart ? '蘑菇车损毁' : '飞船损毁'); return; }
    } else {
      const amount = ship ? 16 : cart ? (t.id === 'mob2' ? 16 : 12) : 6;
      hurt(a, nextVictim(a, offset++), amount);
    }
    if (a.status !== 'playing') return;
  }
  if (cart && a.waiting && ++a.progress === 3) finish(a, true, '护送到站 3/3');
  if (rule === 'sand-workshop') {
    a.progress = a.sand === 2 ? a.progress + 1 : 0;
    if (a.progress === 2) finish(a, true, '沙漏平衡 2/2');
  }
  if (rule === 'snow-observatory' && a.progress < 2 && a.round >= 7) finish(a, false, '冰笼已冻结');
  if (ship && a.round % 2 === 0) {
    a.durability = Math.max(0, a.durability - 20);
    if (!a.durability) finish(a, false, '风暴摧毁了飞船');
    else if (a.round === 6) finish(a, true, '成功起飞 6/6');
    else mob(a, a.round / 2, '寄居蟹', a.round === 2 ? 920 : 1120, 68);
  }
  if (rule === 'star-tide-court' && a.phase === 2 && a.waiting) {
    mob(a, 0, '回声灵', 570, 28);
    mob(a, 1, '回声灵', 1070, 28);
  }
}
