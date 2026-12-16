import { bossStage, stageOrder, type Stage, dungeonFor, dungeons, type Dungeon } from './arena-data';
import type { Arena, Difficulty, ShotSkill, Target } from './arena';
import { emit } from './arena';
import { critRate, critBonus, multiplier, type Ratings } from './combat';
import { cancel, finish, mob } from './arena-enemies';

// Fixed encounter budgets. Party size is captured when the battle starts;
// equipment upgrades, a dropped connection or a KO never move the goalposts.
const earlyHp:Partial<Record<Dungeon['rule'],number>>={
  'first-seed':600, 'mushroom-crossing':680, 'twilight-warden':990,
  'sand-workshop':1215, 'snow-observatory':1460,
};

export function bossHealth(d: Dungeon, difficulty: Difficulty, count = 1, stage:Stage=stageOrder(d,difficulty).at(-1)!) {
  const base = d.rule==='twilight-warden' && stage===4 ? 1200 : earlyHp[d.rule] ?? (440 + 84 * d.level + d.level * d.level);
  return Math.round(base * {easy:1, normal:1.25, hard:1.5}[difficulty] * [1,1.65,2.3,2.95][count-1]!);
}

// Only the excess over the knee is absorbed. A stronger shot always helps,
// including when the entire volley crits. One use per target, never per hit.
export function pveImpact(d:Dungeon,difficulty:Difficulty,
  t:Pick<Target,'kind'|'behavior'|'maxHp'>, amount:number, skill:ShotSkill, stage?:Stage) {
  if (!earlyHp[d.rule]) return amount;
  let knee:number, ceiling:number;
  if (t.kind==='boss') {
    // Use the solo budget even in co-op. A fourth team member should not
    // quadruple the amount one carry can deal in a single action.
    const base=bossHealth(d,difficulty,1,stage);
    knee=base*0.30;
    ceiling=base*(skill==='ultimate'?0.58:0.46);
  } else if (t.kind==='enemy' && t.behavior==='melee' && skill!=='ultimate') {
    knee=t.maxHp*0.64;
    ceiling=t.maxHp*0.94;
  } else return amount;
  if (amount<=knee) return amount;
  const room=ceiling-knee, excess=amount-knee;
  return knee+room*(excess/(room+excess));
}

// Armour and crit are applied before resilience. Averaging the two raw
// hits first would overestimate damage when only the crit crosses the knee.
export function bossPreview(d:Dungeon,difficulty:Difficulty,player:Ratings & {shot:number},enemy:Ratings,stage?:Stage) {
  const maxHp=bossHealth(d,difficulty,1,stage);
  const chance=critRate(player,enemy);
  const raw=player.shot*multiplier(player,enemy);
  const damage=(amount:number)=>pveImpact(d,difficulty,{kind:'boss',maxHp},amount,'basic',stage);
  const average=damage(raw)*(1-chance)+damage(raw*(1+critBonus(player)))*chance;
  return {maxHp,average:Math.round(average),resilient:!!earlyHp[d.rule]};
}

export function bossGuarded(a: Arena) {
  if (!bossStage(a)) return false;
  if (a.phase === 2) return true;
  switch (dungeonFor(a.dungeonId).rule) {
    case 'mushroom-crossing': case 'dew-gallery': return a.progress < 3;
    case 'sand-workshop': return a.progress < 2;
    case 'sky-harbor': return a.round <= 6;
    case 'first-seed': case 'snow-observatory': return a.progress < 2 || a.flags[2] === a.turn;
    default: return false;
  }
}
export function escortBoss(rule: Dungeon['rule']) {
  return ['mushroom-crossing','dew-gallery','sand-workshop','sky-harbor'].includes(rule);
}
export function sealCount(a: Arena) {
  return a.difficulty === 'hard' ? 3 : a.difficulty === 'normal' ? 2 : 1;
}

function trialCount(a: Arena) { return 3 + (a.difficulty === 'hard' ? 1 : 0); }
function summon(a: Arena, index: number, x: number, melee = false) {
  const d = dungeonFor(a.dungeonId);
  const hp = Math.round((60 + d.level * 9) * (1 + .28*(a.players.length-1)) * (1 + .15*sealCount(a)));
  mob(a,index,d.route!.mob,x,hp,melee ? 'melee' : 'ranged');
}

// Start a wave only at a round boundary. Refreshing targets, reconnecting and
// changing the active seat must never reroll the attack or repeat an assist.
export function planExpedition(a: Arena) {
  const d = dungeonFor(a.dungeonId), route = d.route!;
  const living = a.players.filter(p => p.hp);
  const first = a.stage === 1;
  const hasMob = a.targets.some(t=>t.kind==='enemy' && t.hp);
  if (first) {
    if (!hasMob && (a.round===1 || route.trial==='hunt' || a.progress>=trialCount(a))) {
      summon(a,a.round-1,1090);
      if (route.trial==='hunt' && (a.difficulty!=='easy' || a.progress)) summon(a,1000+a.round,750,true);
    }
  } else {
    const victim = living[(a.round-1)%living.length]!;
    const x = victim.x, burst = a.round%3===0;
    const spell = (amount:number, radius=0, at=x, all=false) => {
      a.intents.push({source:'boss',target:all?'all':radius?'zone':victim.id,x:at,radius,amount,text:route.spell,all});
    };
    switch(route.pattern) {
      case 'surge':
        if (a.round%2===0) {
          a.threat=a.round%4?'left':'right';
          spell(45,320,a.origin+(a.round%4?320:960));
        }
        else spell(21);
        break;
      case 'frost':
        spell(16); spell(burst?28:19,burst?95:52);
        break;
      case 'summon':
        if (!hasMob && a.round%3===1) summon(a,a.round,670,true);
        spell(burst?32:20,burst?0:55);
        break;
      case 'storm':
        if (burst) spell(32,0,x,true);
        else spell(28,60,x);
        break;
      case 'eclipse': spell(a.phase===2?36:23); break;
    }
    if (route.guest && a.round%3===1) {
      const amount = 20+d.level;
      for (const p of living) p.barrier += amount;
      const guest = dungeons.find(g=>g.art===route.guest)!.boss;
      emit(a,{kind:'shield',source:'guest',target:victim.id,text:guest+'援护',amount,duration:300});
    }
  }
  let i = a.round;
  for (const t of a.targets.filter(t=>t.kind==='enemy' && t.hp)) {
    if (first && route.trial==='relay') {
      a.intents.push({source:t.id,target:'ship',x:a.origin+350,radius:0,amount:14,text:'撞击星舟'});
    } else {
      const p=living[i++%living.length]!;
      a.intents.push({source:t.id,target:p.id,x:p.x,radius:0,amount:first?17:10,text:t.name+'突袭'});
    }
  }
}

type Add = (id:string,name:string,x:number,y:number,radius:number)=>void;
type Prompt = (objective:string,hint:string,recommended?:string)=>void;
export function expeditionTargets(a:Arena, add:Add, prompt:Prompt, bossHp:string, mobs:Target[]) {
  const {trial,sigil,pattern}=dungeonFor(a.dungeonId).route!;
  const n=a.progress, count=trialCount(a), mobId=mobs.find(t=>t.behavior==='melee')?.id ?? mobs[0]?.id;
  if (a.stage===2) {
    if (a.phase!==2 || n>=sealCount(a)) {
      prompt(bossHp,'',mobId ?? (a.phase===2?'':'boss'));
      return;
    }
    const left=(a.round+n)%2===0;
    add('seal',sigil,left?550:980,204,44);
    if (pattern==='eclipse' || a.difficulty==='hard') add('falseSeal','幻象',left?980:550,204,44);
    prompt('破盾 '+n+'/'+sealCount(a),'','seal');
    return;
  }
  if (trial==='hunt' || n>=count || (trial==='siege' && mobId && !n)) {
    prompt('清剿 '+Math.min(n,count)+'/'+count,'',mobId);
    return;
  }
  let id='rune';
  if (trial==='echo') {
    id='echo'+[1,0,2,1][n];
    for(let i=0;i<3;i++) add('echo'+i,sigil+['Ⅱ','Ⅰ','Ⅲ'][i],520+i*220,275,45);
  } else if (trial==='relay') add(id,sigil,535+135*n,340,48);
  else if (trial==='siege') add(id,sigil,550+(n%2)*400,415-125*Math.floor(n/2),55);
  else {
    const left=a.round%2===0;
    add(id,sigil,left?535:923,282,46);
    if(a.difficulty!=='easy') add('falseSeal','残影',left?923:535,282,46);
  }
  prompt(sigil+' '+n+'/'+count+(trial==='relay'?' · 星舟 '+a.durability:''),'',id);
}
export function hitExpedition(a:Arena,t:Target) {
  if(!t.lit) {
    a.message='回声反噬';
    if(a.stage===1 && a.progress) a.progress--;
    else for (const i of a.intents) i.amount+=10;
    return;
  }
  a.progress++;
  a.message=t.name+'已激活';
  if(a.stage===2) cancel(a,'boss','封印破裂');
}

export function checkTrial(a:Arena) {
  const {trial}=dungeonFor(a.dungeonId).route!;
  if (a.targets.some(t=>t.kind==='enemy' && t.hp)) return;
  if (trial==='hunt') a.progress++;
  if (a.progress>=trialCount(a)) finish(a,true,'航道畅通');
}
