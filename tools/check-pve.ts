// Run from the repository root with node --import tsx tools/check-pve.ts.
// Exercise actual inputs, including the required mechanisms and attack order.
// A fixed critical seed keeps the before/after values reproducible.
import {
  act, aim, createArena, dungeons, bossStage, type Arena, type Stage,
} from '../assets/scripts/online/arena';
import { requiredLevel, stageOrder } from '../assets/scripts/online/arena-data';
import { cardDecks, cardMax, firstCards } from '../assets/scripts/online/cards';
import { fighter, newProfile, upgradeProfile } from '../assets/scripts/online/progression';
import { firstTraining, trainingStats } from '../assets/scripts/online/training';

const builds=['入门','进阶','高养成','金卡镀金'] as const;
let checked=0;
type Build=typeof builds[number];

function hero(min:number,build:Build) {
  const p=newProfile('晴空','female');
  p.level=build==='入门'?min:build==='进阶'?25:70;
  const w=p.weapons[p.weapon]!;
  w.level=build==='入门'?0:build==='进阶'?6:12;
  if(build==='高养成' || build==='金卡镀金') {
    w.tier=3;
    p.training=firstTraining();
    for(const k of trainingStats) p.training.tracks[k].level=70;
  }
  if(build==='金卡镀金') {
    const deck=cardDecks.find(d=>d.id==='relic')!;
    p.cards=firstCards();
    for(const [i,card] of deck.cards.entries()) {
      p.cards.collection[card.id]={quality:2,level:cardMax};
      p.cards.slots[i]=card.id;
    }
    p.smith={'gild.weapon':{level:1,misses:0},'inlay.bird':{level:5,misses:0}};
  }
  return fighter(upgradeProfile(p),'a');
}

function play(a:Arena) {
  a.critSeed=1701;
  checked++;
  let hits=0;
  for(let turn=0;turn<150 && a.status==='playing';turn++) {
    const p=a.players.find(t=>t.id===a.active)!;
    if(a.intents.some(i=>i.source==='boss' && i.radius>0 && i.radius<60 && Math.abs(i.x-p.x)<=i.radius)) {
      act(a,p.id,{type:'move',dx:p.x<180?60:-60});
    }
    const prediction=a.recommended && aim(a);
    if(prediction) {
      const fight=a.recommended==='boss' || a.recommended.startsWith('mob');
      const focus=a.recommended==='boss';
      const combo=fight ? {extra:2 as const,fork:false,boost:50} : undefined;
      act(a,p.id,{type:'shoot',...prediction,combo});
      if(focus && a.lastShot?.hit==='boss') hits++;
    } else act(a,p.id,{type:'skip'});
  }
  const hp=a.players.reduce((sum,p)=>sum+p.hp,0);
  if(a.status!=='won' || (bossStage(a) && hits<3)) {
    process.exitCode=1;
    return '异常 '+[a.round,hits,hp].join('/')+'('+a.message+')';
  }
  return [a.round,hits,hp].join('/');
}
console.log('各档显示面板伤害、单人、四人，再依次检查中间关卡的单人、四人。每场记录回合数 / 对首领的攻击次数 / 剩余总生命。');
for (const d of dungeons.slice(0,5)) {
  for (const difficulty of ['easy','normal','hard'] as const) {
    const trials=builds.map(build=>{
      const h=hero(requiredLevel(d,difficulty),build);
      const stages=stageOrder(d,difficulty);
      const run=(partySize:number,stage:Stage=stages.at(-1)!)=>play(createArena(d.id,stage,
        Array.from({length:partySize},(_,i)=>({...h,id:String(i+1)})),partySize,difficulty));
      return [build+'('+h.damage+')',run(1),run(4),...stages.slice(1,-1).flatMap(n=>[run(1,n),run(4,n)])].join(' ');
    });
    console.log(d.boss,difficulty,trials.join(' | '));
  }
}
console.log('共检查 '+checked+' 场');
