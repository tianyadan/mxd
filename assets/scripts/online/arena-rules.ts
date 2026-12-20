import { bossGuarded, escortBoss, expeditionTargets, hitExpedition } from './encounter';
import { ground, aim } from './arena-aim';
import { emit } from './arena';
import type { Arena, Target } from './arena';
import { formations, guardCount, guards, guardWave } from './meadow';
import { twilightTargets, hitTwilight } from './twilight';
import { twilight, isMeadow, dungeonFor } from './arena-data';
import { cancel, finish, inDanger, mob, plates, projectedLoss, scaledDamage, target } from './arena-enemies';
export { beginRound, enemyPhase, finish, seatX, spawn, strike } from './arena-enemies';

const sides = ['left', 'right'];
const plateName = ['左', '右', '中'];
const mirrors = ['月牙', '菱形', '六角星'];
const bells = ['left', 'right', 'left'];
const notes = ['left', 'right', 'right', 'left'];

function mirrorIndex(a: Arena): number {
  const open = [0, 1, 2].filter(i => !a.flags[i]);
  return open[a.round % open.length] ?? 0;
}
function mirrorName(a: Arena, i: number): string {
  if (a.difficulty !== 'hard') return mirrors[i]!;
  return ['月牙·圆边', '月牙·方边', '六角星·圆边'][i]!;
}
function powered(a: Arena): boolean {
  return a.players.some(p => p.hp > 0 && Math.abs(p.x - a.origin - plates[a.progress]!) <= 24);
}
function side(id: string): string { return id === 'left' ? '左' : '右'; }
function opposite(id: string): string { return id === 'left' ? 'right' : 'left'; }
function bellHint(a: Arena): string {
  return '钟舌朝' + (a.round % 2 ? '右' : '左') + '，敲同侧真铃';
}

function warning(a: Arena): string {
  const danger=a.players.filter(p=>p.hp>0 && inDanger(a,p.x));
  if(danger.length) return '近身绝击 · '+danger.map(p=>p.name).join('、')+' 立即撤出红圈';
  const intent = a.intents.find(i => i.source === 'boss') ?? a.intents[0];
  if (!intent) return a.restUntil >= a.round ? '首领休整' : '';
  const enemy = a.targets.find(t => t.id === intent.source);
  const name = enemy?.name ?? '';
  const vehicle = intent.target === 'cart' || intent.target === 'ship';
  const victim=a.players.find(p=>p.id===intent.target);
  const factor = 1-(enemy?.weaken??0)/100;
  const amount = vehicle ? Math.round(intent.amount*factor) : victim && !intent.radius ? projectedLoss(a,victim,[intent])
    : Math.round(scaledDamage(a, intent.amount)*factor);
  if (victim && !amount && a.targets.find(t=>t.id===intent.source)?.behavior === 'melee')
    return name + ' · 正在追击 ' + victim.name;
  const who = intent.all ? '全队' : intent.radius ? (intent.radius === 320 ? side(a.threat) + '半场' : '躲开标记') :
    a.players.find(p => p.id === intent.target)?.name ?? '';
  return name + '·' + intent.text + ' −' + amount + ' ' + who;
}

// 只从战局生成机关和提示。移动、退出、换席时重算，不重复投骰或改变预警区域。
export function refresh(a: Arena): void {
  const { rule } = dungeonFor(a.dungeonId);
  if (a.status !== 'playing') return;
  const n = a.progress;
  a.targets = a.targets.filter(t => t.hp > 0 || t.stance !== undefined);
  a.intents = a.intents.filter(i => i.radius || i.all || i.target === 'ship' || i.target === 'cart' ||
    a.players.some(p => p.id === i.target && p.hp));
  function add(id: string, name: string, x: number, y = 416, radius = 50, kind: Target['kind'] = 'mechanism'): void {
    a.targets.push(target(id, name, a.origin + x, y, kind, radius));
  }
  function prompt(objective: string, hint: string, recommended = ''): void {
    a.objective = objective;
    a.hint = hint;
    a.recommended = recommended;
    a.warning = warning(a);
    if (recommended && mobs.some(t=>t.behavior==='melee') && !aim(a,recommended)) {
      const blocker = mobs.find(t=>t.behavior==='melee' && aim(a,t.id));
      if (blocker) {
        a.recommended = blocker.id;
        a.hint = '先击退挡路的' + blocker.name;
      }
    }
  }
  function weakPoints(trueLabel: string, falseLabel: string, y = 262): void {
    for (const id of sides) {
      if (hard || id === a.interrupt) add(id, id === a.interrupt ? trueLabel : falseLabel, id === 'left' ? 585 : 960, y, 40);
    }
  }
  const boss = a.targets.find(t => t.kind === 'boss');
  const bossHp = boss ? boss.name + ' ' + boss.hp + '/' + boss.maxHp : '';
  const mobs = a.targets.filter(t => t.kind === 'enemy');
  const first = a.stage === 1, odd = a.round % 2 === 1, hard = a.difficulty === 'hard';
  const counter = a.phase === 2;
  if(isMeadow(a)) {
    const priority=mobs.slice().sort((l,r)=>Number(r.guard==='sun')-Number(l.guard==='sun')||l.hp-r.hp);
    const focus=priority.find(t=>aim(a,t.id)) ?? priority[0];
    prompt('第 '+(guardWave(n)+1)+'/'+formations.length+' 波 · 击退 '+n+'/'+guardCount,
      focus?guards[focus.guard!].tip:'下一波即将到达',focus?.id);
    return;
  }
  if(boss) boss.guarded = bossGuarded(a);
  const scene=twilight(a);
  if(scene) twilightTargets(a,scene,add,prompt,bossHp);
  else if (!first && escortBoss(rule) && !bossGuarded(a)) prompt(bossHp,'','boss');
  else switch (rule) {
    case 'expedition': expeditionTargets(a,add,prompt,bossHp,mobs); break;
    case 'first-seed':
      if (first) {
        if (!n) add('left', '近土床', 525, ground, 60, 'ground');
        const rooting = n === 1 && a.round === 1;
        add('right', rooting ? '扎根中' : '远土床', 1490, ground, 60, 'ground');
        prompt('播种 ' + n + '/2', rooting ? '新苗扎根中，压制芽灵或跳过' :
          n ? '加大力度，落进远土床' : '按住蓄力，松手落进近土床', rooting ? (mobs[0]?.stance ? 'mob0' : '') : n ? 'right' : 'left');
      } else if (counter) {
        if (a.interrupt) weakPoints('花根', '叶根');
        prompt(bossHp, a.interrupt ? (hard ? '真根长花，' : '') + '打断亮根或走出藤圈' : '藤圈解除后再攻击', a.interrupt);
      } else {
        if (a.interrupt) add('horn', '亮角', 745, 245, 43);
        if (n < 2) {
          if (!n) add('left', '左露叶', 525, ground, 60, 'ground');
          add('right', '右露叶', odd ? 855 : 740, ground, 60, 'ground');
          prompt('鹿角开花 ' + n + '/2', n ? '右叶换位，接露可打断践踏' : '先落进左叶，再接右叶露水', n ? 'right' : 'left');
        } else prompt(bossHp, a.interrupt ? '击亮角打断践踏，或集中攻击鹿王' : '集中攻击鹿王，可追加两发', 'boss');
      }
      break;
    case 'mushroom-crossing':
      if (first) {
        add('left', '圆帽筐', a.flags[0] ? 960 : 550);
        add('right', '尖帽筐', a.flags[0] ? 550 : 960);
        prompt('装车 ' + n + '/3', '圆 → 尖 → 圆，投' + (n === 1 ? '尖' : '圆') + '帽筐。压制可停换位', bells[n]);
      } else {
        const night = hard && n === 2;
        if (!a.waiting) {
          if (night) {
            add('bell', odd ? '右铃' : '左铃', odd ? 1030 : 760, 260);
            add('decoy', odd ? '左铃' : '右铃', odd ? 760 : 1030, 260);
          } else add('bell', '桥铃' + (n + 1), 560 + 245 * n, 295);
        }
        const gnaw = a.intents.find(i => i.target === 'cart')?.source;
        prompt('护送 ' + n + '/3 · 耐久 ' + a.durability + '/90',
          a.waiting ? '轮末过桥，可清怪或跳过' : night ? bellHint(a) : '敲桥铃开路，打菇王腰铃可止锤',
          a.waiting ? gnaw ?? mobs[0]?.id : 'bell');
      }
      break;
    case 'twilight-warden':
      if (first) {
        add('left', '叶铃', 565, 350);
        add('right', '月铃', 1460, 310);
        prompt('回声 ' + n + '/3', '叶 → 月 → 叶，敲' + (n === 1 ? '月' : '叶') + '铃震退哨鸟', bells[n]);
      } else if (counter) {
        if (!a.flags[0]) add('left', '叶铃', 530, 314);
        if (!a.flags[1] && (a.difficulty === 'easy' || a.flags[0])) add('right', '月铃', 1110, 314);
        prompt('树皮护盾 ' + n + '/2', n === 2 ? '双铃已响，等待护盾瓦解' : '先敲叶铃，再敲月铃', n === 2 ? '' : a.flags[0] ? 'right' : 'left');
      } else {
        if (a.interrupt) {
          add('left', '叶铃', 530, 314);
          add('right', '月铃', 1110, 314);
        }
        const order = a.interrupt === 'left' ? '先月后叶' : '先叶后月';
        prompt(bossHp, a.interrupt ? (hard ? order + '，敲末响' : '敲亮铃') + '打断落枝' : '攻击守林者，增伤可配合连发', a.interrupt || 'boss');
      }
      break;
    case 'sand-workshop':
      if (first) {
        const x = 580 + 170 * n;
        const y = [430, 315, 365][n]!;
        add('left', '左叶', x - 80, y, 43);
        add('right', '右叶', x + 80, y, 43);
        prompt('风帆 ' + n + '/3 · 积沙 ' + a.sand + '/4',
          a.wind ? '迎风击' + (a.wind > 0 ? '左叶' : '右叶') + '，背风增加积沙' : '无风，两片均可', a.wind < 0 ? 'right' : 'left');
      } else {
        add('left', '左罐 ' + a.sand, 550);
        add('right', '右罐 ' + (4 - a.sand), 1000);
        if (a.interrupt) for (const id of sides) {
          if (hard || id === a.interrupt) add('valve-' + id, side(id) + '风阀', id === 'left' ? 630 : 940, 230, 36);
        }
        const balanced = a.sand === 2;
        prompt('平衡 ' + n + '/2 · ' + a.sand + '∶' + (4 - a.sand),
          (balanced ? '保持两轮' : '击中沙多的罐') + (a.interrupt ? '，击迎风' + side(a.interrupt) + '阀可止沙' : balanced ? '，可以跳过' : '，移一份到对面'),
          balanced ? (a.interrupt ? 'valve-' + a.interrupt : '') : a.sand > 2 ? 'left' : 'right');
      }
      break;
    case 'snow-observatory':
      if (first) {
        const lit = a.flags.slice(0, 2).map(x => Math.max(0, x - a.round + 1));
        add('left', '左灯 ' + lit[0], 545, 398);
        add('right', '右灯 ' + lit[1], 980, 370);
        prompt('点灯 ' + lit.filter(Boolean).length + '/2', '连续点亮两灯，先点未受扑的一侧',
          lit[0] ? 'right' : lit[1] ? 'left' : a.threat === 'left' ? 'right' : 'left');
      } else if (counter) {
        if (a.interrupt) weakPoints('收拢羽', '抖动羽');
        prompt(bossHp, a.interrupt ? (hard ? side(a.interrupt) + '翼先收，' : '') + '击亮羽或离开俯冲圈' : '等待星核显露', a.interrupt);
      } else {
        if (a.flags[0]! < 2) add('left', '冰笼 ×' + (2 - a.flags[0]!), 515);
        if (a.flags[1]! < 2) add('right', '冰笼 ×' + (2 - a.flags[1]!), 1115);
        prompt(n < 2 ? '救援 ' + n + '/2 · 寒冷 ' + (a.round - 1) + '/7' : bossHp,
          n < 2 ? '七轮内每笼直击两次，可化同侧霜' : '星幕消失，攻击领主',
          n < 2 ? a.flags[0]! < 2 ? 'left' : 'right' : 'boss');
      }
      break;
    case 'sky-harbor':
      if (first) {
        let wanted = '';
        for (const [i, id] of ['left', 'middle', 'right'].entries()) {
          if (a.flags[i]) continue;
          const grabbed = a.interrupt === id;
          add(id, ['左扣', '中扣', '右扣'][i] + (grabbed ? '·夹' : ''), 535 + i * 235, 410);
          if (!wanted || !grabbed) wanted = id;
        }
        prompt('松缆 ' + n + '/3', n ? '避开夹扣，或先驱赶寄居蟹' : '先解中间锁扣', n ? wanted : 'middle');
      } else {
        const repair = !a.waiting && a.durability < 100;
        if (repair) add('repair', '修理 +20', 535, 318);
        if (a.interrupt) weakPoints('缺口鳍', '反光鳍', 190);
        prompt('守船 ' + (a.round - 1) + '/6 · 耐久 ' + a.durability + '/100',
          a.interrupt ? '打' + side(a.interrupt) + '侧缺口鳍阻止卷浪' : repair ? '修理或击退寄居蟹' : mobs.length ? '击退寄居蟹' : '守住甲板，可以跳过',
          a.interrupt || (repair ? 'repair' : mobs[0]?.id));
      }
      break;
    case 'dew-gallery':
      if (first) {
        for (let i = 0; i < 3; i++) {
          add('plate' + i, plateName[i] + '板', plates[i]!, ground, 24, 'plate');
          if (i >= n) add('mirror' + i, ['右镜', '左镜', '顶镜'][i]!, [1000, 205, 900][i]!, i === 2 ? 236 : 340);
        }
        prompt('传光 ' + n + '/3', (powered(a) ? '光已接通' : '先移动到' + plateName[n] + '板') + '，再击' + ['右镜', '左镜', '顶镜'][n], 'mirror' + n);
      } else {
        for (let i = 0; i < 3; i++) if (!a.flags[i]) add('mirror' + i, mirrorName(a, i), 540 + i * 465, 370);
        prompt('封镜 ' + n + '/3', a.waiting ? '本轮已封镜，请跳过' : '兔耳' + mirrorName(a, mirrorIndex(a)) + '，击中同形镜面', a.waiting ? '' : 'mirror' + mirrorIndex(a));
      }
      break;
    case 'star-tide-court':
      if (first) {
        add('left', '左台', 545, 396);
        add('right', '右台', 980, 396);
        prompt('重奏 ' + n + '/4', '左 右｜右 左，本拍击' + (notes[n] === 'left' ? '左' : '右') + '台', notes[n]);
      } else {
        for (const [i, id] of sides.entries()) {
          if (counter && a.flags[i]) continue;
          const locked = counter && (a.waiting || mobs.some(t => t.id === 'mob' + i));
          add(id, side(id) + '台' + (locked ? '·锁' : ''), i ? 1125 : 545, i ? 310 : 374);
        }
        if (counter) {
          const ready = sides.find((id, i) => !a.flags[i] && !mobs.some(t => t.id === 'mob' + i));
          prompt('破封 ' + n + '/2', a.waiting ? '回声灵即将现身，请跳过' : mobs.length ? '击退回声灵，解锁同侧音台' : '直击解锁的音台', a.waiting ? '' : mobs[0]?.id ?? ready);
        } else {
          const beat = hard && a.threat ? '假拍' + side(opposite(a.threat)) + '，摆锤落' + side(a.threat) + '，' : '';
          prompt(bossHp, a.interrupt ? '直击亮台打断钟波' :
            a.threat ? beat + '躲开或击' + side(opposite(a.threat)) + '台止潮' : '攻击潮汐司钟', a.interrupt || 'boss');
        }
      }
      break;
  }
  // A breakable ridge blocks low arcs. Keep it clear of other interaction points.
  const d=dungeonFor(a.dungeonId);
  if (!a.broken && (d.route || hard || (d.level>=4 && a.difficulty==='normal'))) {
    const radius = 40 + (Number(d.art)%3)*8;
    // The ridge follows the encounter origin. It never follows a patrolling unit.
    if(a.ridgeX===undefined) {
      const preferred=d.route?.trial==='echo' ? 635 : 550+((Number(d.art)*47+a.stage*63)%172);
      a.ridgeX=[preferred,635,720,570].find(x=>a.targets.every(t=>
        Math.hypot(t.x-a.origin-x,t.y-ground+radius)>radius+t.radius+12)) ?? 0;
    }
    if(a.ridgeX) add('ridge','晶岩',a.ridgeX,ground-radius,radius);
  }
  for (const t of a.targets) {
    t.lit = t.id === a.recommended || (t.kind === 'plate' && t.id === 'plate' + n)
      || (rule === 'sand-workshop' && first && !a.wind && t.kind === 'mechanism')
      || t.id === a.interrupt && !(rule === 'sky-harbor' && first) && rule !== 'sand-workshop'
      || t.id === 'valve-' + a.interrupt
      || (rule === 'star-tide-court' && !!a.threat && t.id === opposite(a.threat));
  }
}

function thaw(a: Arena): void {
  a.intents = a.intents.filter(i => i.target !== 'zone');
  a.threat = '';
}

export function useRelic(a: Arena, requested?: string): void {
  if (!a.relic || a.relicUsed) throw new Error('本关没有可用道具');
  if (requested !== undefined && typeof requested !== 'string') throw new Error('道具目标无效');
  let id = requested, text = '';
  if (a.relic === '缚藤夹') {
    id ??= a.intents.find(i => i.target === 'cart')?.source;
    if (!id || (id !== 'mob0' && id !== 'mob1') || !a.intents.some(i => i.source === id)) {
      throw new Error('请选择能啃车的芽灵，首领免疫');
    }
    a.intents = a.intents.filter(i => i.source !== id);
    text = '芽灵本轮停手';
  } else if (a.relic === '暖绒灯') {
    id ??= a.threat;
    if (!id || id !== a.threat || !a.intents.some(i => i.target === 'zone')) throw new Error('请选结霜地块，暖灯不能抵挡俯冲');
    thaw(a);
    text = side(id) + '侧霜已化';
  } else {
    id ??= 'boss';
    if (id !== 'boss' || !a.intents.some(i => i.source === 'boss') ||
      (dungeonFor(a.dungeonId).rule === 'star-tide-court' && !a.threat && !a.interrupt)) {
      throw new Error('当前没有可重放的预告');
    }
    text = a.hint;
  }
  a.relicUsed = true;
  a.message = a.relic + ' · ' + text;
  emit(a, { kind: 'item', source: a.active, target: id, text: a.message, bubble: text, duration: 300 });
  refresh(a);
}

export function hitMechanism(a: Arena, t: Target): void {
  const { rule } = dungeonFor(a.dungeonId);
  const first = a.stage === 1;
  const id = t.id, n = a.progress, hard = a.difficulty === 'hard';
  const index = id === 'left' ? 0 : 1;
  function advance(count: number, message: string): void {
    a.progress++;
    a.message = message;
    if (a.progress === count) finish(a, true, message + ' ' + count + '/' + count);
  }
  function stop(text: string, bubble?: string): void {
    a.interrupt = a.threat = '';
    cancel(a, 'boss', text, bubble);
  }
  if(id==='ridge') { a.broken=true; a.message='晶岩崩裂'; return; }
  if(rule==='expedition') return hitExpedition(a,t);
  const scene=twilight(a);
  if(scene) return hitTwilight(a,scene,t);
  a.message = '目标顺序不对';
  if (t.stance !== undefined) {
    if (!t.stance) { a.message = '本轮已压制'; return; }
    if (first) {
      a.interrupt = a.threat = '';
      cancel(a, id, t.name + '已压制', rule === 'sky-harbor' ? '哎，松手！' : undefined);
    } else if (rule === 'mushroom-crossing') stop('腰铃碎响，菇王停手');
    else a.message = '请攻击发亮的机关';
    return;
  }
  switch (rule) {
    case 'first-seed':
      if (first) {
        if (n && a.round === 1) a.message = '新苗扎根中';
        else if (id === (n ? 'right' : 'left')) advance(2, '幼苗发芽');
      } else if (id === a.interrupt) {
        stop(id === 'horn' ? '践踏已打断' : '藤圈已解除');
      } else if (n < 2 && id === (n ? 'right' : 'left')) {
        if (a.interrupt) stop('接露打断践踏');
        else a.message = '鹿角开花';
        a.progress++;
        emit(a, { kind: 'phase', source: 'boss', target: 'boss', before: 2 - n, after: 1 - n,
          text: '花苞保护 −1', bubble: '我的花苞……开了？' });
        if (a.progress === 2) {
          a.flags[2] = a.turn;
          mob(a, 0, '花芽卫', 630, 132, 'melee');
          mob(a, 1, '花芽卫', 770, 94);
        }
      }
      break;
    case 'mushroom-crossing':
      if (first) {
        if (id === bells[n]) advance(3, '蘑菇装车');
      } else if (id === 'bell') {
        a.waiting = true;
        stop('桥已开，轮末通车');
      } else a.message = '假铃，继续看钟舌方向';
      break;
    case 'twilight-warden':
      if (first) {
        if (id === bells[n]) {
          cancel(a, 'mob0', '哨鸟震退');
          advance(3, '回声相合');
        } else { a.progress = Math.max(0, n - 1); a.message = '错音，回退一格'; }
      } else if (a.phase === 2) {
        a.flags[index] = 1;
        a.progress++;
        a.message = '果铃已响';
      } else if (a.interrupt === id) {
        stop('落枝已打断', '谁把月铃敲响了？');
        if (hard) a.restUntil = a.round + 1;
      }
      break;
    case 'sand-workshop':
      if (first) {
        if (t.lit) { a.sand = Math.max(0, a.sand - 1); advance(3, '风帆校准'); }
        else if (++a.sand >= 4) finish(a, false, '积沙满四格，齿轮停转');
        else a.message = '请打亮起的一侧';
      } else if (id.startsWith('valve-')) {
        if (id === 'valve-' + a.interrupt) stop('风阀已关', '齿轮怎么空转了？');
        else a.message = '应打迎风阀';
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
      } else if (a.phase === 2) {
        if (id === a.interrupt) {
          stop('俯冲已打断');
          if (hard) a.restUntil = a.round + 1;
        } else a.message = '另一侧先收拢';
      } else {
        if (a.threat === id) thaw(a);
        a.flags[index] = a.flags[index]! + 1;
        a.message = '冰笼开裂';
        if (a.flags[index] === 2) {
          a.progress++;
          a.message = '观星员获救';
          if (a.progress === 2) a.flags[2] = a.turn;
        }
      }
      break;
    case 'sky-harbor':
      if (first) {
        if (!n && id !== 'middle') { a.message = '先解中扣'; break; }
        if (id === a.interrupt) { a.interrupt = ''; cancel(a, 'mob0', '寄居蟹已驱赶', '哎，松手！'); break; }
        a.flags[['left', 'middle', 'right'].indexOf(id)] = 1;
        advance(3, '解开缆绳');
      } else if (id === 'repair') {
        a.waiting = true;
        const before = a.durability;
        a.durability = Math.min(100, a.durability + 20);
        a.message = '修复船身';
        emit(a, { kind: 'heal', source: a.active, target: 'ship', before, after: a.durability, amount: a.durability - before });
      } else if (id === a.interrupt) stop('卷浪已打断', '风向变了？');
      else a.message = '这是反光，请认缺口鳍';
      break;
    case 'dew-gallery':
      if (first) {
        if (!powered(a)) a.message = '请先站上' + plateName[n] + '板';
        else if (id === 'mirror' + n) advance(3, '传光成功');
      } else if (a.waiting) a.message = '每轮只能封住一面镜子';
      else if (t.lit) {
        a.flags[mirrorIndex(a)] = 1;
        a.waiting = true;
        stop('投影已散', '又少了一面镜子！');
        a.progress++; a.message = a.progress===3?'真身显露':'封住镜面';
      } else {
        a.message = '错镜，镜狐将反击';
        const intent = a.intents.find(i => i.source === 'boss');
        if (intent && intent.text !== '错镜反击') {
          intent.text = '错镜反击';
          intent.amount = 20;
          intent.target = a.active;
          intent.x = a.players.find(p => p.id === a.active)!.x;
        }
      }
      break;
    case 'star-tide-court':
      if (first) {
        if (id === notes[n]) advance(4, '钟音相合');
        else {
          a.progress = n - n % 2;
          a.message = '错拍，本小节重来';
          if (a.intents.length && !a.intents.some(i => i.all)) {
            a.intents.push({ source: 'mob0', target: 'all', x: a.origin + 640, radius: 0, amount: 6, text: '声浪', all: true });
          }
        }
      } else if (a.phase === 2) {
        if (a.waiting || a.targets.some(m => m.id === 'mob' + index && m.hp > 0)) a.message = '先击退同侧回声灵';
        else {
          a.flags[index] = 1;
          a.message = '破除一道封印';
          a.progress++;
        }
      } else if (a.interrupt === id || (a.threat && id !== a.threat)) {
        if (a.threat) a.restUntil = a.round + 1;
        stop('预警已解除', '钟声……断了。');
      } else a.message = '音台未亮，请攻击首领';
      break;
  }
}
