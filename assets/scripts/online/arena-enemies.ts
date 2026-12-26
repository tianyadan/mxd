import { canalCapacity, canalEnd, nurseryGoal, nurseryWaves, stagPlan } from './first-seed';
import { bossHealth, bossGuarded, escortBoss, sealCount, planExpedition, checkTrial } from './encounter';
import { critRate, critBonus, enemyRatings, multiplier, poisonTick } from './combat';
import { emit, triggerOrb } from './arena';
import { orbTypes } from './orbs';
import { ground, distanceUnit } from './arena-aim';
import type { Arena, Intent, Player, Target } from './arena';
import { hitMushroom, mushroomStep, planMushroom } from './mushroom';
import { twilightPlan, bridgeHp, bridgeEnd, lockCount } from './twilight';
import { dungeonFor, twilight, isMeadow, type Stage } from './arena-data';
import { earlyMobHealth, formations, guardCount, guardHealth, guards, guardWave, waveSize } from './meadow';
import type { Dungeon } from './arena-data';

export const plates = [505, 775, 640] as const;
// Local to the encounter, in the same units as the mechanism positions.
// Leave 80 units for the right-hand toolbar and enough space for the
// largest sprite/guard ring. Keep the two flanking objectives accessible.
const positions: Record<Dungeon['rule'], { scout: number; boss: number }> = {
  expedition: {scout:1090,boss:913},
  'first-seed':        { scout: 1060, boss: 1040 },
  'mushroom-crossing': { scout: 1110, boss: 1045 },
  'twilight-warden':   { scout: 1050, boss: 825 },
  'sand-workshop':     { scout: 1120, boss: 775 },
  'snow-observatory':  { scout: 1120, boss: 815 },
  'sky-harbor':        { scout: 1120, boss: 1040 },
  'dew-gallery':       { scout: 1120, boss: 770 },
  'star-tide-court':   { scout: 1120, boss: 825 },
};

export function seatX(rule: Dungeon['rule'], stage: Stage, index: number, size: number) {
  if (rule === 'dew-gallery' && stage === 1) return [640, 550, 730, 820][index]!;
  // Preserve the tutorial's initial range. Spread the party within the space
  // before the first objective, with more room in smaller groups.
  if (size === 1) return rule === 'first-seed' && stage === 1 ? 126 : 180;
  return 126 + index * [0, 0, 160, 130, 90][size]!;
}

const bosses: Partial<Record<Dungeon['rule'], { gate: number; counter: string }>> = {
  expedition: {gate:.5,counter:'星印屏障'},
  'first-seed': { gate: .5, counter: '藤圈收紧' },
  'twilight-warden': { gate: .5, counter: '树皮护盾' },
  'snow-observatory': { gate: .6, counter: '冰羽俯冲' },
  'star-tide-court': { gate: .65, counter: '双封印' },
};
const scouts: Record<Dungeon['rule'], string> = {
  expedition:'巡逻队', 'first-seed': '芽灵', 'mushroom-crossing': '搬运菇', 'twilight-warden': '哨鸟',
  'sand-workshop': '沙鼹', 'snow-observatory': '雪团兽', 'sky-harbor': '寄居蟹',
  'dew-gallery': '镜兔', 'star-tide-court': '回声灵',
};

export function target(id: string, name: string, x: number, y: number, kind: Target['kind'], radius: number, hp = 0): Target {
  return { id, name, x, y, kind, radius, hp, maxHp: hp, lit: false, burn: 0 };
}

const pursuitStep = 135;
const reach = 150;
export function mob(a: Arena, index: number, name: string, x: number, hp: number,
  behavior: 'melee' | 'ranged' = 'ranged'): void {
  x += a.origin;
  const d=dungeonFor(a.dungeonId);
  if(d.rule==='first-seed' || d.rule==='mushroom-crossing') {
    hp=earlyMobHealth(hp,a.partySize,a.difficulty);
  }
  const t = target('mob' + index, name, x, ground - 52, 'enemy', 43, hp);
  t.behavior = behavior;
  t.spawnX = x;
  Object.assign(t,enemyRatings(d.rule,a.difficulty,false,d.level));
  a.targets.push(t);
  if (a.turn) emit(a, { kind: 'summon', source: 'boss', target: t.id, text: name + '加入，下轮行动', to: pos(t), duration: 240 });
}

export function spawn(a: Arena, count: number): void {
  const { rule, boss } = dungeonFor(a.dungeonId);
  if (a.seedTrial==='canal') { a.durability=canalCapacity; return; }
  if (isMeadow(a) || a.seedTrial==='nursery') return; // Formation and intent are both established in beginRound.
  const position = positions[rule];
  const scene=twilight(a);
  if(scene==='firefly' || scene==='briar') {
    const x=a.origin+1140;
    if(scene==='briar') a.durability=bridgeHp;
    a.targets.push({...target('mob0',scene==='briar'?'棘羽哨鸟':'引萤哨鸟',x,ground-52,'enemy',43),stance:1,behavior:'ranged',spawnX:x});
    return;
  }
  if (a.stage === 1) {
    if(rule==='expedition') {
      if(dungeonFor(a.dungeonId).route!.trial==='relay') a.durability=100;
      return;
    }
    const scout = a.origin + position.scout;
    a.targets.push({ ...target('mob0', scouts[rule], scout, ground - 52, 'enemy', 43), stance: 1, behavior:'ranged', spawnX:scout });
    return;
  }
  const d = dungeonFor(a.dungeonId);
  const hp = bossHealth(d,a.difficulty,count,a.stage);
  const name=scene==='owl'?'月翎枭王':scene==='dragon'?'烬冠棘龙':boss;
  const enemy = target('boss', name, a.origin + (scene?943:position.boss), ground - 106, 'boss', 96, hp);
  Object.assign(enemy, enemyRatings(rule,a.difficulty,true,d.level));
  a.targets.push(enemy);
  if (rule === 'mushroom-crossing') {
    a.durability = 90;
    a.relic = '缚藤夹';
    mob(a, 0, '啃车芽灵', 642, 98);
    mob(a, 2, '石壳菇', 511, 158, 'melee');
  }
  if (rule === 'sky-harbor') {
    a.durability = 100;
    mob(a, 0, '寄居蟹', 700, 68);
  }
  if (rule === 'sand-workshop') a.sand = 4;
  if (rule === 'snow-observatory') a.relic = '暖绒灯';
  if (rule === 'dew-gallery' || rule === 'star-tide-court') a.relic = '映潮镜';
}

function pos(t: {x: number; y: number}) { return { x: t.x, y: t.y }; }
function living(a: Arena): Player[] { return a.players.filter(p => p.hp > 0); }

export function cancel(a: Arena, source: string, text: string, bubble?: string): void {
  const t = a.targets.find(t => t.id === source);
  if (t?.stance !== undefined) t.stance = 0;
  a.intents = a.intents.filter(i => i.source !== source);
  a.message = text;
  emit(a, { kind: 'block', source: a.active, target: source, text, bubble, duration: 220 });
}

// World coordinates never follow a checkpoint. The meadow is the only
// encounter that changes its spawn window, after the old wave has cleared.
export function beginRound(a: Arena): void {
  const { rule, wind: max } = dungeonFor(a.dungeonId);
  a.windSeed = (Math.imul(a.windSeed, 1664525) + 1013904223) >>> 0;
  const wind = (a.windSeed & 0x10000 ? 1 : -1) * (1 + (a.windSeed >>> 8) % max);
  a.wind = rule === 'sand-workshop' && a.stage === 2 && a.round % 2 === 0 ?
    (a.wind > 0 ? -1 : 1) * Math.max(1, Math.abs(wind)) : wind;
  // The canal reverses its current each round so consecutive low-level
  // turns don't all reward shooting the same gate.
  if(a.seedTrial==='canal' && a.prevWind) a.wind=-Math.sign(a.prevWind)*Math.abs(wind);
  a.waiting = false;
  a.interrupt = a.threat = '';
  for (const p of a.players) {
    if (p.hp === 0) p.spirit = Math.min(3, p.spirit + 1);
    p.assisted = p.guide = p.warmed = p.ward = false;
    p.barrier = 0;
  }
  for (const t of a.targets) if (t.stance !== undefined) t.stance = 1;
  a.intents = [];
  planAttacks(a, rule);
}

// 只在新一轮开场确定攻击对象。中途刷新瞄准、换席、玩家退出都不能重选目标。
function planMeadow(a:Arena) {
  const players=living(a);
  const nursery=a.seedTrial==='nursery';
  const waves=nursery?nurseryWaves(a):formations;
  const size=nursery?waves[0]!.length:waveSize;
  const wave=nursery?Math.floor(a.progress/size):guardWave(a.progress);
  if(wave>=waves.length) return;
  a.targets=a.targets.filter(t=>t.hp>0);
  if(!a.targets.length) {
    a.origin=Math.round((a.width-10*distanceUnit)*wave/(waves.length-1));
    // Reserve the original positions first. Only relocate new arrivals whose
    // spawn points are occupied. Never push a player to clear a spawn.
    const positions=(nursery?[574,821,1050].slice(0,size):[574,754,925,1096]).map(x=>a.origin+x);
    const free=(x:number)=>players.every(p=>Math.abs(x-p.x)>=96);
    const occupied=positions.filter(free);
    for (const [index,want] of positions.entries()) {
      if (free(want)) continue;
      for (let step=4;step<a.width;step+=4) {
        const slot=[want+step,want-step].find(x=>x>=60 && x<=a.width-60 &&
          free(x) && occupied.every(other=>Math.abs(other-x)>=108));
        if(slot===undefined) continue;
        positions[index]=slot;
        occupied.push(slot);
        break;
      }
    }
    waves[wave]!.forEach((guard,i)=>{
      const g=guards[guard], x=positions[i]!;
      const t=target('mob'+(wave*size+i),g.name,x,ground-52,'enemy',43,guardHealth(guard,a.partySize,a.difficulty));
      Object.assign(t,enemyRatings('first-seed',a.difficulty,false,1));
      if(nursery) {
        t.maxHp=t.hp=Math.round(t.hp*(a.difficulty==='easy' ? .65 : .88));
      }
      t.guard=guard;
      t.armor=(t.armor??0)+g.armor;
      t.behavior=guard==='acorn'?'melee':'ranged';
      t.spawnX=x;
      a.targets.push(t);
      if(wave) emit(a,{kind:'summon',source:t.id,target:t.id,to:pos(t),duration:125,text:g.name+'入场'});
    });
  }
  let turn=a.round-1;
  for(const t of a.targets) {
    const g=guards[t.guard!];
    const p=t.behavior==='melee'?players.reduce((l,r)=>Math.abs(l.x-t.x)<Math.abs(r.x-t.x)?l:r):players[turn++%players.length]!;
    a.intents.push({source:t.id,target:p.id,x:p.x,radius:t.guard==='dew'?65:0,all:t.guard==='sun',
      text:g.skill,amount:nursery?g.damage+3:g.damage});
  }
}

function planAttacks(a: Arena, rule: Dungeon['rule']): void {
  if (a.seedTrial==='canal') return;
  if (a.seedTrial==='stag') return stagPlan(a,a.targets.find(t=>t.kind==='boss')!);
  if (a.seedTrial==='nursery' || isMeadow(a)) return planMeadow(a);
  const scene=twilight(a);
  if(scene) return twilightPlan(a,scene);
  if (rule==='expedition') return planExpedition(a);
  const people = living(a);
  let index = a.round - 1;
  const victim = () => people[index++ % people.length]!;
  const odd = a.round % 2 !== 0, third = a.round % 3 === 0;
  const side = odd ? 'left' : 'right';
  const source = a.stage === 1 ? 'mob0' : 'boss';
  const attack = (text: string, amount: number, radius = 0, who = victim(), id = source) => {
    a.intents.push({ source: id, target: who.id, x: who.x, radius, amount, text });
  };
  const all = (text: string, amount: number) => {
    a.intents.push({ source, target: 'all', x: a.origin + 640, radius: 0, amount, text, all: true });
  };
  const zone = (text: string, amount: number, x: number, radius: number) => {
    a.intents.push({ source, target: 'zone', x, radius, amount, text });
  };
  if (a.stage === 1) {
    switch (rule) {
      case 'first-seed': attack('吐籽', 8, 46); break;
      case 'mushroom-crossing': attack('飞孢', 12, 52); break;
      case 'twilight-warden': attack('俯冲', 15, 52); break;
      case 'sand-workshop': attack('抛沙', 16, 48); break;
      case 'snow-observatory': {
        a.threat = odd ? 'right' : 'left';
        zone('扑' + (odd ? '右' : '左') + '灯', 18, a.origin + (odd ? 980 : 545), 100);
        break;
      }
      case 'sky-harbor':
        a.interrupt = side;
        attack('蟹钳弹跳', 10, 54);
        break;
      case 'dew-gallery': {
        const plate = a.origin + plates[a.progress]!;
        const onPlate = people.some(p => Math.abs(p.x - plate) <= 24);
        if (onPlate) zone('踏板回波', 9, plate, 42);
        else attack('镜面回波', 8, 46);
        break;
      }
      case 'star-tide-court': attack('回声', 10); break;
    }
    return;
  }
  const mobs = a.targets.filter(t => t.kind === 'enemy' && t.hp > 0);
  if (escortBoss(rule) && !bossGuarded(a)) {
    if (third) all('绝境反扑', 26);
    else attack('重击', 22, odd ? 54 : 0);
    for (const t of mobs) attack('突袭',8,0,victim(),t.id);
    return;
  }
  if (rule === 'mushroom-crossing') return planMushroom(a,mobs);
  if (rule === 'sky-harbor') {
    if (mobs[0]) a.intents.push({ source: mobs[0].id, target: 'ship', x: a.origin + 405, radius: 0, amount: 10, text: '啃船' });
    for (const t of mobs.slice(1)) attack('横冲', 16, 0, victim(), t.id);
    if (!odd) {
      a.interrupt = a.round % 4 === 2 ? 'left' : 'right';
      a.intents.push({ source, target: 'ship', x: a.origin + 405, radius: 0, amount: 20, text: '卷浪' });
    } else attack('掠过甲板', 12, 52);
    return;
  }
  if (a.round > a.restUntil) switch (rule) {
    case 'first-seed':
      if (a.phase === 2) { a.interrupt = side; attack('藤圈', 16, 50); }
      else if (!odd) { a.interrupt = 'horn'; all('践踏', 20); }
      else attack('藤蔓', 14, 52);
      break;
    case 'twilight-warden':
      if (a.phase === 2) attack('轻击', 12);
      else if (third) { a.interrupt = side; all('落枝', 22); }
      else if (a.phase === 3) attack('狂怒', 30);
      else attack('挥枝', 24);
      break;
    case 'sand-workshop':
      if (third) {
        a.interrupt = a.wind < 0 ? 'right' : 'left';
        a.threat = side;
        zone('卷沙', 20, a.origin + (odd ? 320 : 960), 320);
      } else attack('踏沙', 10, 55);
      break;
    case 'snow-observatory':
      if (a.phase === 2) { a.interrupt = side; attack('冰羽俯冲', 26, 55); }
      else {
        const p = victim();
        attack('霜击', a.progress < 2 ? 10 : 16, 0, p);
        a.threat = p.x < a.origin + 640 ? 'left' : 'right';
        zone('结霜', 5, p.x, 45);
      }
      break;
    case 'dew-gallery': attack('镜狐投影', 14); break;
    case 'star-tide-court':
      if (a.phase === 3) {
        a.threat = side;
        zone('逆潮', 26, a.origin + (odd ? 320 : 960), 320);
      } else if (a.phase === 1) {
        if (third) { a.interrupt = side; all('钟波', 20); }
        else attack('钟袭', 16);
      }
      break;
  }
  for (const t of mobs) attack(t.behavior === 'melee' ? '突袭' : rule === 'first-seed' ? '飞花' : '灵音', 6, 0, victim(), t.id);
}

export function finish(a: Arena, won: boolean, message: string): void {
  a.status = won ? 'won' : 'lost';
  a.message = message;
  if (won) a.objective = message;
  a.warning = a.recommended = a.hint = a.active = '';
  a.intents = [];
  a.targets = a.targets.filter(t => t.hp > 0);
}

// A shielded boss or one approaching a scripted phase gate survives
// even a lethal burst and must keep its collision volume.
export function canDefeat(a:Arena,t:Target):boolean {
  return t.kind!=='boss' || (!bossGuarded(a) && !(a.phase===1 && bosses[dungeonFor(a.dungeonId).rule]));
}

// 普攻、连击总伤害及灼烧都经过同一阶段阈值，不让一次松手跳过反击轮。
export function strike(a: Arena, t: Target, amount: number, fire = false, source = a.active, bullet?:number): number {
  const { rule } = dungeonFor(a.dungeonId);
  const hp = t.hp;
  const boss = t.kind === 'boss';
  if (a.status !== 'playing' || !hp) return 0;
  if (boss && bossGuarded(a)) {
    a.message = '首领有护盾';
    return 0;
  }
  t.hp = Math.max(0, hp - amount);
  if (fire) t.burn = 2;
  const scene=boss && twilight(a);
  const profile = scene==='owl'?{gate:.5,counter:'月蚀合拢'}:
    scene==='dragon'?{gate:.6,counter:'烬冠燃起'}:boss ? bosses[rule] : undefined;
  const threshold = profile ? Math.round(t.maxHp * profile.gate) : 0;
  if (profile && a.phase === 1 && t.hp <= threshold) {
    const protection = Math.min(12, Math.floor((amount - (hp - threshold)) / 10));
    t.hp = Math.min(hp,threshold);
    t.burn = 0;
    delete t.poison;
    a.phase = 2;
    a.phaseRound = a.round;
    a.interrupt = a.threat = '';
    a.waiting = rule === 'star-tide-court';
    a.intents = a.intents.filter(i => i.source !== t.id);
    a.message = profile.counter + '，下轮反击';
    emit(a, { kind: 'phase', source: t.id, target: t.id, after: t.hp, text: a.message, bubble: profile.counter + '！', duration: 450 });
    for (const p of living(a)) {
      p.protection = protection;
      if (protection) emit(a, { kind: 'shield', source: t.id, target: p.id, amount: protection, text: '下轮保护 +' + protection });
    }
  } else {
    a.message = t.name + ' −' + (hp - t.hp);
    if(boss && t.hp && a.seedTrial==='stag') {
      const bloom=a.intents.find(i=>i.source===t.id && i.breakDamage);
      if(bloom?.breakDamage) {
        bloom.breakDamage=Math.max(0,bloom.breakDamage-(hp-t.hp));
        if(!bloom.breakDamage) cancel(a,t.id,'万花齐放已打断','花杖的共鸣被切断了！');
      }
    }
    if (boss && t.hp && rule==='mushroom-crossing') hitMushroom(a,t,hp-t.hp);
    if (!t.hp) {
      emit(a, { kind: 'death', source, target: t.id, bullet, to: pos(t), text: t.name + '退场', duration: 240 });
      a.intents = a.intents.filter(i => i.source !== t.id);
      if(t.guard && a.seedTrial==='nursery') {
        if(++a.progress===nurseryGoal(a) && a.difficulty!=='easy') finish(a,true,'苗圃守卫已清退');
      } else if (t.guard && ++a.progress===guardCount) finish(a,true,'草甸畅通 · 击退 '+guardCount+' 名芽灵');
      if (boss) finish(a, true, '击败' + t.name);
    }
  }
  return hp - t.hp;
}

export function scaledDamage(a: Arena, amount: number): number {
  return amount * (1.08 + .021*dungeonFor(a.dungeonId).level) * { easy: 1, normal: 1.1, hard: 1.2 }[a.difficulty];
}

// 敌方使用可预告的固定暴击序列，预览、回放和重连共用同一个结果。
export function incoming(a:Arena,player:Player,intent:Intent) {
  const t=a.targets.find(x=>x.id===intent.source);
  return t ? incomingHit(a,player,intent,t).damage : 0;
}

function incomingHit(a:Arena,player:Player,intent:Intent,t:Target) {
  if (t.behavior === 'melee' && Math.abs(player.x-t.x) > reach + pursuitStep) return {damage:0,critical:false};
  const critical=((a.round*37+11)%100)/100 < critRate(t,player);
  // Only direct fire crossing the crystal is reduced. Area effects still land.
  const x=a.origin+(a.ridgeX??0);
  const cover=a.ridgeX && !a.broken && !intent.radius && !intent.all &&
    (player.x-x)*(t.x-x)<0 && Math.abs(player.x-x)<=170 ? .7 : 1;
  const afterArmor=Math.max(0,scaledDamage(a,intent.amount)*cover*multiplier(t,player)*(critical?1+critBonus(t,player):1)
    - (player.absorb??0) - (player.ward?4:0));
  const damage=Math.max(1, Math.round(afterArmor * (player.shield ? .45 : 1)*(1-(t.chill??0)/100)*(1-(t.weaken??0)/100)));
  return {damage,critical};
}

export function threatens(p:Player,i:Intent) {
  if(i.all) return true;
  if(!i.radius) return !p.hidden && i.target===p.id;
  return Math.abs(p.x-i.x)<=i.radius;
}

export function projectedLoss(a:Arena,p:Player,intents:Intent[]) {
  const defense=p.barrier+(a.phaseRound+1===a.round?p.protection:0);
  const total=intents.reduce((n,i)=>n+(threatens(p,i)?incoming(a,p,i):0),0);
  return Math.max(0,total-defense);
}

function hurt(a: Arena, player: Player, intent: Intent, t:Target): void {
  const { source, text } = intent;
  const target = player.id, to = { x: player.x, y: ground - 48 };
  const hit=incomingHit(a,player,intent,t);
  const {damage,recover,cleanse}=guardDamage(a,player,source,hit.damage);
  if (!damage) return;
  const before = player.hp;
  player.hp = Math.max(0, before - damage);
  const dot=cleanse?0:poisonTick(t,player);
  if (player.hp && dot) player.poison={amount:Math.max(dot,player.poison?.amount??0),left:2};
  player.rage = Math.min(100, player.rage + 15);
  emit(a, { kind: 'hit', source, target, to, text, before, after: player.hp, amount: before - player.hp, critical:hit.critical });
  if(player.hp && recover) {
    const hp=player.hp;
    player.hp=Math.min(player.maxHp,player.hp+recover);
    emit(a,{kind:'heal',source:target,target,to,text:'回春宝珠',before:hp,after:player.hp,amount:player.hp-hp});
  }
  if (!player.hp) {
    emit(a, { kind: 'death', source, target, to, text: player.name + '被' + text + '击倒', duration: 240 });
    if (!living(a).length) finish(a, false, '所有队员都已倒下 · ' + text);
  }
}

function walk(a: Arena, t: Target, x: number, text: string): void {
  const from = pos(t);
  t.x = Math.max(60, Math.min(a.width - 60, x));
  if (t.x === from.x) return;
  emit(a, {kind:'move',source:t.id,target:t.id,text,from,to:pos(t),
    duration: Math.min(460, 180 + Math.abs(t.x-from.x)*2)});
}

function resolveIntent(a: Arena, t: Target, intent: Intent): void {
  const { source, target, radius, amount, text, x } = intent;
  const vehicle = target === 'cart' || target === 'ship';
  const players = living(a).filter(p=>threatens(p,intent));
  const to = { x: radius || !players.length ? x : players[0]!.x, y: ground - 48 };
  // 指名目标已离开战场则取消。地面攻击仍在原地落下，可打到后来走入区域的队员。
  if (!vehicle && !radius && !players.length) {
    return;
  }
  if (t.behavior === 'melee') {
    const dx = to.x - t.x;
    const step = Math.min(pursuitStep,Math.max(0,Math.abs(dx)-135));
    walk(a,t,t.x+Math.sign(dx)*step,'追击');
    if (Math.abs(t.x-to.x)>reach) return;
  }
  emit(a, { kind: 'attack', source, target, from: pos(t), to, text, duration: source === 'boss' ? 1000 : 620 });
  if (vehicle) {
    const before = a.durability;
    a.durability = Math.max(0, before - Math.round(amount*(1-(t.weaken??0)/100)));
    emit(a, { kind: 'hit', source, target, to, text, amount: before - a.durability, before, after: a.durability });
    if (!a.durability) finish(a, false, target === 'cart' ? '蘑菇车损毁' : '飞船损毁');
  } else if (!players.length) {
    emit(a, { kind: 'miss', source, target, to, text: text + '落空', bubble: '咦？刚还在那儿！' });
  } else {
    for (const p of players) hurt(a, p, intent,t);
    delete t.chill;
  }
  delete t.weaken;
}

export const closeRange = 1.5 * distanceUnit;
export function inDanger(a:Arena, x:number) {
  return a.targets.some(t=>t.kind==='boss' && t.hp>0 && Math.abs(t.x-x)<=closeRange);
}

// Check actual positions at the start of the enemy action, including after
// a successful plane landing. This skill replaces the boss's ordinary turn.
function closeAttack(a:Arena, boss:Target) {
  const caught=living(a).filter(p=>Math.abs(p.x-boss.x)<=closeRange);
  if(!caught.length) return false;
  const text='近身绝击';
  emit(a,{kind:'attack',source:boss.id,target:caught[0]!.id,from:pos(boss),to:{x:caught[0]!.x,y:ground-46},
    duration:1260,text,bubble:'近身绝击！',cast:'proximity'});
  for(const p of caught){
    const before=p.hp, to={x:p.x,y:ground-46};
    p.hp=0;
    emit(a,{kind:'hit',source:boss.id,target:p.id,to,before,amount:before,after:0,text});
    emit(a,{kind:'death',source:boss.id,target:p.id,to,text:p.name+'被近身绝击击倒',duration:240});
  }
  if(!living(a).length) finish(a,false,'近身绝击 · 请在首领行动前撤出红圈');
  return true;
}

function resolveEnemies(a: Arena): void {
  // 记录开场预告次序。即便敌人本轮被道具打断，仍先结算它的灼烧。
  const order = new Set([...a.intents.map(i => i.source), ...a.targets.filter(t => t.burn).map(t => t.id)]);
  for(const t of a.targets) if(t.kind==='boss' && t.hp) order.add(t.id);
  for (const source of order) {
    const t = a.targets.find(u => u.id === source);
    if (!t) continue;
    if (t.burn) {
      t.burn--;
      const loss = emit(a, { kind: 'hit', source: 'burn', target: t.id, before: t.hp, to: pos(t), text: '灼烧' });
      loss.amount = strike(a, t, 5, false, 'burn');
      loss.after = t.hp;
      if (a.status !== 'playing') return;
    }
    if (!t.hp && !t.stance) continue;
    if (t.kind==='boss' && closeAttack(a,t)) {
      if(a.status!=='playing') return;
      continue;
    }
    if(t.kind==='boss' && a.seedTrial==='stag' && a.phase!==2 && a.round>a.restUntil && a.intents.length) {
      const x=a.origin+[938,1060,1150,1020][(a.round-1)%4]!;
      if(living(a).every(p=>Math.abs(p.x-x)>closeRange+32)) walk(a,t,x,'踏花移步');
    }
    if(t.kind==='boss' && a.dungeonId==='mushroom-crossing') {
      const x=mushroomStep(a,t);
      walk(a,t,x,x<t.x?'进逼':'后撤');
    }
    if(t.kind==='boss' && twilight(a)==='owl' && a.phase!==2 && a.round%3===2 && a.round>a.restUntil) {
      const x=a.origin+(a.round%2===0?817:943);
      if(living(a).every(p=>Math.abs(p.x-x)>closeRange)) walk(a,t,x,'换翼');
    }
    if (t.behavior === 'ranged' && t.spawnX !== undefined) {
      const x = t.spawnX + [-24,0,24,0][(a.round-1)%4]!;
      if (!living(a).some(p=>Math.abs(p.x-x)<t.radius+26)) walk(a,t,x,'巡逻');
    }
    for (const intent of a.intents.filter(i => i.source === t.id)) {
      resolveIntent(a, t, intent);
      // End-of-round poison cannot interrupt an attack that has landed.
      if (intent.breakDamage) delete intent.breakDamage;
      if (a.status !== 'playing') return;
    }
  }
}

export function enemyPhase(a: Arena): void {
  const { rule } = dungeonFor(a.dungeonId);
  resolveEnemies(a);
  if (a.status !== 'playing') return;
  for(const t of a.targets) if(t.hp && t.poison) {
    const dot=t.poison;
    if(!--dot.left) delete t.poison;
    const event=emit(a,{kind:'hit',source:'poison',target:t.id,before:t.hp,to:pos(t),text:'毒素'});
    event.amount=strike(a,t,dot.amount,false,'poison');
    event.after=t.hp;
    if(a.status!=='playing') return;
  }
  if(a.seedTrial==='canal') return canalEnd(a);
  if (isMeadow(a)) return;
  const scene=twilight(a);
  if(scene==='briar') return bridgeEnd(a);
  if (a.stage === 1) {
    if (rule === 'expedition') return checkTrial(a);
    if (rule === 'mushroom-crossing' && a.targets.find(t => t.id === 'mob0')?.stance) a.flags[0] = 1 - a.flags[0]!;
    if (rule === 'snow-observatory' && a.threat) {
      // 受扑的灯仍可维持到下一轮结束，单人有一次补点另一盏灯的机会。
      const index = a.threat === 'left' ? 0 : 1;
      if (a.flags[index]! > a.round) {
        emit(a, { kind: 'mechanism', source: 'mob0', target: a.threat, text: '灯芯受冻，剩一次补灯机会' });
      }
    }
    return;
  }
  if (rule === 'sand-workshop' && a.progress<2) {
    a.progress = a.sand === 2 ? a.progress + 1 : 0;
    if (a.progress === 2) a.message='沙漏平衡，风驼破防';
  }
  if (rule === 'snow-observatory' && a.progress < 2 && a.round >= 7) finish(a, false, '冰笼已冻结');
  if (rule === 'sky-harbor' && a.round<=6 && a.round % 2 === 0) {
    if (a.round === 6) a.message='成功起飞，鳐王破防';
    else mob(a, a.round / 2, '寄居蟹', a.round === 2 ? 920 : 1120, 68, 'melee');
  }
  if (a.phase !== 2 || a.status !== 'playing') return;
  if (a.round === a.phaseRound) {
    if (rule === 'star-tide-court') {
      mob(a, 0, '回声灵', 570, 28, 'melee');
      mob(a, 1, '回声灵', 1070, 28);
    }
    return;
  }
  for (const p of a.players) p.protection = 0;
  if(scene) {
    if(a.progress<lockCount(a,scene)) return;
    a.phase=3;
    emit(a,{kind:'phase',source:'boss',target:'boss',text:scene==='owl'?'月影消散':'烬冠碎裂',duration:300});
    return;
  }
  if ((rule === 'star-tide-court' || rule === 'twilight-warden') && a.progress < 2) return;
  if (rule==='expedition' && a.progress<sealCount(a)) return;
  a.phase = 3;
  const text = rule==='expedition'?'星印瓦解':rule === 'snow-observatory' ? '星核显露' : rule === 'twilight-warden' ? '树皮护盾破裂' :
    rule === 'star-tide-court' ? '双封印解除' : '藤圈消散';
  emit(a, { kind: 'phase', source: 'boss', target: 'boss', text, duration: 300 });
}

export function guardDamage(a:Arena, player:Player, source:string, damage:number) {
  const target=player.id, to={x:player.x,y:ground-48};
  let recover=0, cleanse=false;
  for(const [i,orb] of (player.orbs??[]).entries()) {
    const spec=orbTypes[orb.kind];
    if(!damage || spec.family!=='guard' || !triggerOrb(a,player,orb,source+'/'+i)) continue;
    const value=spec.value(orb.level), original=damage;
    switch(orb.kind) {
      case 'sturdy': damage=Math.max(0,damage-value); break;
      case 'evade': damage=0; break;
      case 'shell': player.barrier+=value; break;
      case 'fury': player.rage=100; break;
      case 'renewal': recover=Math.ceil(player.maxHp*value/100); break;
      case 'cleanse':
        cleanse=true;
        delete player.poison;
        player.rooted=0;
        damage=Math.round(damage*(1-value/100));
        break;
    }
    if(original>damage) emit(a,{kind:'block',source,target,to,amount:original-damage,text:spec.name});
  }
  for (const key of ['protection', 'barrier'] as const) {
    if (key === 'protection' && a.phaseRound + 1 !== a.round) continue;
    const absorbed = Math.min(damage, player[key]);
    if (!absorbed) continue;
    const before = player[key];
    player[key] -= absorbed;
    damage -= absorbed;
    emit(a, { kind: 'block', source, target, to, amount: absorbed, before, after: player[key],
      text: (key === 'protection' ? '反击保护' : '微光护佑') + '吸收 ' + absorbed });
  }
  return {damage,recover,cleanse};
}
