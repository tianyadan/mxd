import type { Arena, Target } from './arena';
import { emit } from './arena';
import { cancel, finish } from './arena-enemies';
import type { Twilight } from './arena-data';

const sites = [530, 772, 1018];
const lanterns = ['近灯','中灯','远灯'];
const thorns = ['左棘核','中棘核','右棘核'];
export const bridgeHp=4;
export const lockCount=(a:Arena,scene:Twilight)=>scene==='dragon'?3:a.difficulty==='hard'?2:1;
const key=(n:number)=>'glade'+n;

// Resolve only at round boundaries. Re-aiming, reconnecting or switching
// teammates never moves a telegraph or spends the bridge's durability.
export function twilightPlan(a:Arena,scene:Twilight) {
  const living=a.players.filter(p=>p.hp);
  const p=living[(a.round-1)%living.length]!;
  const hard=a.difficulty==='hard', enraged=a.phase===3;
  const scout=scene==='firefly'||scene==='briar';
  const source=scout?'mob0':'boss';
  const mark=(text:string,amount:number,radius=0,x=p.x)=>{
    a.intents.push({source,text,amount,target:radius?'zone':p.id,x,radius});
  };
  function party(text:string,amount:number) {
    a.intents.push({source,text,amount,target:'all',x:a.origin+640,radius:0,all:true});
  }
  if(scout) {
    if(scene==='briar') mark('穿棘突袭',19,54);
    else mark('萤粉俯冲',16,46);
    return;
  }
  if(a.round<=a.restUntil) return;
  if(a.phase===2) {
    if(a.progress===lockCount(a,scene)) return;
    if(scene==='owl') mark('月影缚足',hard?22:16,50);
    else party('灼心脉冲',12+5*(3-a.progress));
    return;
  }
  if(scene==='owl') {
    if(a.round%3===0) {
      a.interrupt=a.wind<0?'dusk':'dawn';
      party('午夜鸣钟',enraged?46:35);
    } else if(a.round%3===1) {
      mark('落月飞羽',enraged?31:24,51);
      if(hard) mark('逆风追羽',21,44,Math.min(a.width-44,Math.max(44,p.x+(a.wind<0?-1:1)*124)));
    } else mark('掠影钩爪',enraged?27:19);
  } else {
    // The last landing point smoulders until the following enemy action.
    if(a.round%3===0) {
      a.interrupt='ember';
      party('焚林龙息',enraged?58:41);
    } else if(a.round%3===1) {
      a.flags[0]=p.x;
      mark('熔核坠击',enraged?39:31,55);
    } else {
      if(a.flags[0]) mark('余烬复燃',26,57,a.flags[0]);
      mark('棘尾横扫',enraged?26:19);
    }
  }
}

type Add=(id:string,name:string,x:number,y:number,radius:number)=>void;
type Prompt=(goal:string,hint:string,recommended?:string)=>void;
export function twilightTargets(a:Arena,scene:Twilight,add:Add,prompt:Prompt,hp:string) {
  const n=a.progress;
  if(scene==='firefly'||scene==='briar') {
    const bridge=scene==='briar';
    const order=bridge?[1,0,2,1]:[0,2,1];
    const goal=order[n]!;
    const names=bridge?thorns:lanterns;
    for(const [i,x] of sites.entries()) {
      if(!bridge && order.indexOf(i)<n) continue;
      add(key(i),names[i]!,x,(bridge?380:328)-(i%2)*86,45);
    }
    if(bridge) prompt('断棘 '+n+'/4 · 栈道 '+a.durability+'/'+bridgeHp,'击中'+names[goal]+'，失手扣一格',key(goal));
    else prompt('引萤 '+n+'/3','瞄准'+names[goal]+'，让萤群引路',key(goal));
    return;
  }
  const owl=scene==='owl';
  if(a.phase===2) {
    const count=lockCount(a,scene);
    const objective=(owl?'月蚀':'熄灭龙心')+' '+n+'/'+count;
    if(n===count) return prompt(objective,'封印已破，等首领显形');
    const index=owl ? n*2 : [1,2,0][n]!;
    const id=owl?'lunar'+index:'core'+index;
    add(id,owl?(n?'残月':'新月'):'龙心',sites[index]!,index===1?172:211,43);
    return prompt(objective,owl?'击中月印解开月蚀':'逐个破心，减轻全队灼伤',id);
  }
  if(a.interrupt) {
    if(owl) {
      add('dusk','暮钟',532,287,42);
      add('dawn','晓钟',1030,201,42);
      prompt(hp,'敲'+(a.interrupt==='dusk'?'暮钟':'晓钟')+'打断鸣钟，枭王停一轮',a.interrupt);
    } else {
      add('ember','冷泉',548,276,46);
      prompt(hp,'击中冷泉，浇灭焚林龙息','ember');
    }
    return;
  }
  prompt(hp,a.restUntil>=a.round?'枭王失衡，趁机攻击':owl?'避开落羽，留意下一次鸣钟':
    a.round%3===1?'撤出落点，下轮余烬复燃':'避开余烬，集中攻击棘龙','boss');
}

export function hitTwilight(a:Arena,scene:Twilight,t:Target) {
  if(t.stance!==undefined) return cancel(a,t.id,'哨鸟被压制');
  if(!t.lit) {a.message=scene==='firefly'?'萤群还没飞到这里':'没有命中发光的目标';return;}
  if(scene==='firefly'||scene==='briar') {
    const bridge=scene==='briar';
    cancel(a,'mob0',bridge?'棘核崩裂':'萤灯点亮');
    a.flags[0]=a.round;
    if(++a.progress===(bridge?4:3)) finish(a,true,bridge?'荆棘退散 · 栈道保全':'三灯齐明 · 钟楼显现');
  } else if(a.phase===2) {
    a.progress++;
    const last=a.progress===lockCount(a,scene);
    if(last) cancel(a,'boss',scene==='owl'?'月蚀破裂':'龙心熄灭');
    else if(scene==='dragon') {
      for(const intent of a.intents) if(intent.text==='灼心脉冲') intent.amount-=5;
      a.message='龙心暗淡，灼伤减弱';
    } else a.message='月印破裂';
  } else if(a.interrupt===t.id) {
    a.interrupt='';
    if(scene==='owl') a.restUntil=a.round+1;
    cancel(a,'boss',scene==='owl'?'午夜鸣钟已打断':'龙息已浇灭');
  }
}

export function bridgeEnd(a:Arena) {
  if(a.flags[0]===a.round) return;
  const left=--a.durability;
  emit(a,{kind:'mechanism',source:'mob0',target:'mob0',text:'荆棘蔓延 · 栈道 −1',duration:220,before:left+1,after:left});
  if(!left) finish(a,false,'栈道坍塌 · 每轮击破发光棘核');
}
