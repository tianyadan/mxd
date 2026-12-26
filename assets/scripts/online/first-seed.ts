import type { Arena, Target } from './arena';
import { aim, ground } from './arena-aim';
import { cancel, finish } from './arena-enemies';
import { guards, type Guard } from './meadow';

// Both waves have equal numbers so kills alone are sufficient to resume after reconnect.
const easy:Guard[][]=[['acorn','berry'],['dew','sun']];
const normal:Guard[][]=[['acorn','berry','dew'],['sun','acorn','berry']];
export function nurseryWaves(a:Arena) { return a.difficulty==='easy'?easy:normal; }
export function nurseryGoal(a:Arena) { return nurseryWaves(a)[0]!.length*2; }

export const canalCapacity=5;
export const dewGoal=(a:Arena)=>6+2*a.partySize;
export const watchGoal=4, lampCapacity=6;
export const windGate=(a:Arena)=>a.wind>0?'east':'west';
type Add=(id:string,name:string,x:number,y?:number,r?:number,kind?:Target['kind'])=>void;
type Prompt=(objective:string,hint:string,recommended?:string)=>void;

export function seedTargets(a:Arena,add:Add,prompt:Prompt,mobs:Target[],bossHp:string) {
  if(a.seedTrial==='nursery') {
    const goal=nurseryGoal(a);
    if(a.progress>=goal) {
      add('plant','星种土床',690,ground,78,'ground');
      prompt('播种星种 · 0/1','让主弹落入金色土床','plant');
      return;
    }
    const focus=mobs.slice().sort((l,r)=>Number(r.guard==='sun')-Number(l.guard==='sun')||l.hp-r.hp)
      .find(t=>aim(a,t.id))??mobs[0];
    prompt('守卫 '+a.progress+'/'+goal+' · 第 '+(a.progress<goal/2?1:2)+' 波',focus?.guard?guards[focus.guard].tip:'守卫即将抵达',focus?.id);
    return;
  }
  if(a.seedTrial==='canal') {
    const gate=windGate(a);
    const other=gate==='east'?'west':'east';
    const w=a.watch;
    if(w) {
      add('west','西灯 '+w.west+'/'+lampCapacity,535,361,48);
      add('east','东灯 '+w.east+'/'+lampCapacity,1080,361,48);
      if(w.screen) add('patch','挡风 ×1',805,ground,68,'ground');
      const risk=w[gate]-2, safe=w[other]-1;
      const shield=w.screen && (Math.max(risk,safe)<=0 || a.progress===watchGoal-1);
      const first=w[gate]===lampCapacity || risk>safe?other:gate;
      const id=[shield?'patch':first,gate,other,'patch'].find(id=>aim(a,id));
      const wind=(gate==='east'?'东':'西')+'灯 −2，另一盏 −1';
      prompt('花田守夜 · '+a.progress+'/'+watchGoal+' 轮',
        a.waiting?'本轮无风 · 补灯 +3':wind+' · 补灯 +3',id);
      return;
    }
    add('west',gate==='west'?'西闸 +2':'西闸 +1',535,361,48);
    add('east',gate==='east'?'东闸 +2':'东闸 +1',1080,361,48);
    add('patch',a.turn===1?'另选 · 守夜':'修渠',805,ground,68,'ground');
    const goal=dewGoal(a);
    const last=a.progress>=goal-2;
    const repair=!last && a.durability<=2;
    const next=repair?'patch':gate;
    const order=[next,gate,other,'patch'];
    const id=order.find(id=>aim(a,id))??next;
    prompt('晨露 '+a.progress+'/'+goal+' · 渠壁 '+a.durability+'/'+canalCapacity,
      a.turn===1?'首发打闸引露，打中央守夜':repair?'命中中央修复，保住水渠':(gate==='east'?'东':'西')+'闸顺风 +2 露，额外耗 1 耐久',id);
    return;
  }
  const intent=a.intents.find(i=>i.source==='boss');
  if(a.phase===2) {
    if(a.interrupt) add('heart','藤心',625,300,50);
    prompt('花冠护盾',a.interrupt?'击破藤心，或移出藤圈':'花杖失衡，护盾即将解除',a.interrupt);
    return;
  }
  const tip=intent?.breakDamage?'万花齐放 · 再造成 '+intent.breakDamage+' 伤害打断':
    intent?.radius?'飞枝落印 · 移出落区后反击':intent?'鹿鸣追矢 · 隐身可躲避':'花杖失衡 · 集火鹿王';
  prompt(bossHp,tip,'boss');
}

export function seedHit(a:Arena,id:string) {
  if(a.seedTrial==='nursery' && id==='plant' && a.progress===nurseryGoal(a))
    return finish(a,true,'星种发芽 · 苗圃复苏');
  if(a.seedTrial==='stag' && id==='heart' && a.interrupt===id) {
    a.interrupt='';
    a.restUntil=a.round+1;
    return cancel(a,'boss','藤心破裂 · 鹿王下轮休整','花杖……失去了力量！');
  }
  if(a.seedTrial!=='canal') return;
  if(a.watch) {
    const w=a.watch;
    if(id==='patch' && w.screen) {
      w.screen=false;
      a.waiting=true;
      a.message='升起风障 · 双灯本轮不耗火';
    } else if(id==='west' || id==='east') {
      const value=Math.min(lampCapacity-w[id],3);
      w[id]+=value;
      a.message=(id==='west'?'西':'东')+'灯添火 +'+value;
    }
  } else if(id==='patch' && a.turn===1) {
    a.watch={west:4,east:4,screen:true,started:a.round};
    a.message='花田入夜 · 守住两盏灯 4 轮';
  } else if(id==='patch') {
    a.durability=canalCapacity;
    a.waiting=true;
    a.message='渠壁修复 · 本轮不漏水';
  } else if(id==='west' || id==='east') {
    const swift=id===windGate(a);
    a.progress=Math.min(dewGoal(a),a.progress+(swift?2:1));
    if(a.progress===dewGoal(a)) return finish(a,true,'花田灌满 · 通往金叶温室');
    if(swift) a.durability=Math.max(0,a.durability-1);
    a.message=swift?'顺风引露 +2 · 渠壁 −1':'缓流引露 +1';
  }
}

// The opening shot selects the shared route. Don't spend a night before
// the last teammate has had a chance to see the lamps.
export function canalEnd(a:Arena) {
  const w=a.watch;
  if(!w) {
    if(!a.waiting) a.durability=Math.max(0,a.durability-1);
    if(!a.durability) finish(a,false,'水渠干涸 · 余量不足时，命中中央修复渠壁');
    return;
  }
  if(a.round===w.started) return;
  if(!a.waiting) {
    for(const side of ['west','east'] as const)
      w[side]=Math.max(0,w[side]-(windGate(a)===side?2:1));
  }
  if(!w.west || !w.east) return finish(a,false,'花灯熄灭 · 先补迎风灯，危急时命中中央挡风');
  if(++a.progress>=watchGoal) finish(a,true,'双灯长明 · 晨光照亮金叶温室');
}

export function stagPlan(a:Arena,king:Target) {
  if(a.round<=a.restUntil) return;
  const victim=a.players.filter(p=>p.hp>0);
  const p=victim[(a.round-1)%victim.length]!;
  const mark={source:king.id,target:p.id,x:p.x};
  const fury=a.phase===3;
  if(a.phase===2) {
    a.interrupt='heart';
    a.intents.push({...mark,text:'藤圈',amount:33,radius:56});
  } else if(a.round%3===2 || (fury && a.round%2===0)) {
    const breakDamage=Math.ceil(king.maxHp*(a.difficulty==='easy' ? .065 : .085));
    a.intents.push({...mark,text:'万花齐放',amount:fury?42:32,radius:0,target:'all',all:true,breakDamage});
  } else if(a.round%3===0) {
    a.intents.push({...mark,text:'鹿鸣追矢',amount:fury?21:15,radius:0});
  } else {
    a.intents.push({...mark,text:'飞枝落印',amount:fury?29:22,radius:fury?58:48});
  }
}
