import {comboCost,finisher,hideLimit,shotRatio,type Combo,type Direction,type Player} from '../assets/scripts/online/arena';
import {actionDelay,availableWalk,comboPrices,toolsCost} from '../assets/scripts/online/combat';
import {strideMs} from '../web/walk';
import {drawDial,dialAngle} from '../web/aim-guide';
import {skillSvg,type Tile} from '../web/skill-art';
import {fade} from './battle-hud';
import type {Stage} from './ui';
import type {Session} from './session';
import type {Field} from './field';

export type Card='plus1'|'plus2'|'fork'|'boost'|'clear';
export function nextCombo(c:Combo,key:Card,boost=0):Combo{
  switch(key){
    case 'plus1':return {...c,extra:c.extra===1?0:1};
    case 'plus2':return {...c,extra:c.extra===2?0:2};
    case 'fork':return {...c,fork:!c.fork};
    case 'boost':return {...c,boost:c.boost===boost?0:boost};
    case 'clear':return {extra:0,fork:false,boost:0};
  }
}
const cards=[
  ['plus1','Z','追加 +1',comboPrices.extra[1]!],['plus2','X','追加 +2',comboPrices.extra[2]!],
  ['fork','C','三叉',comboPrices.fork],['boost','V','增伤','⌄'],
] as const;
type State={
  player:Player;combo:Combo;angle:number;range:[number,number];power:number;
  mine:boolean;plane:boolean;charging:boolean;ultimate:boolean;offhand:boolean;boostOpen:boolean;
  change:(key:Card,boost?:number)=>void;
  step:(dir:Direction)=>void;aim:(angle:number)=>void;
  choose:(action:'fly'|'hide'|'ultimate'|'offhand')=>void;
  charge:()=>void;release:(cancel:boolean)=>void;
};

function gradient(u:Stage,y:number,h:number,stops:[number,string][]){
  const g=u.c.createLinearGradient(0,y,0,y+h);
  for(const [at,color] of stops)g.addColorStop(at,color);
  return g;
}
function gilt(u:Stage,x:number,y:number,w:number,h:number,r:number){
  u.rect(x,y+2,w,h,'#3817018f',r,'#784117',4);
  u.rect(x,y,w,h,gradient(u,y,h,[[0,'#fff9ce'],[.44,'#ffda67'],[.54,'#ffa421'],[1,'#ea760b']]),r,'#ffe48c',2);
}
function dim(u:Stage,on:boolean){
  if(!on)return;
  if('filter' in u.c)u.c.filter='grayscale(82%) brightness(82%)';
  else (u.c as CanvasRenderingContext2D).globalAlpha*=.57;
}
function highlight(u:Stage,x:number,y:number,w:number,h:number,disabled:boolean){
  if(u.hovering(x,y,w,h)&&'filter' in u.c)u.c.filter='brightness(1.14)';
  else dim(u,disabled);
}
function mini(u:Stage,text:string|number,x:number,y:number,w:number,fill='#caff71'){
  u.rect(x,y,w,17,'#351c12da',5);
  u.text(text,x+w/2,y+9,13,fill,w-2);
}

// The SVG source for all four cards, tactical slots, and queued badges is
// the original tile template. Scale the cached vector for each placement.
function icon(u:Stage,f:Field,key:Tile,value:number,x:number,y:number,size:number){
  const power=key==='boost'?value:0;
  u.c.save();u.c.translate(x,y);u.c.scale(size/68,size/68);
  f.vectors.draw(key+power,()=>skillSvg(key,power),0,0,68,68);
  u.c.restore();
}
function card(u:Stage,x:number,y:number,w:number,h:number,chosen:boolean){
  const c=u.c;
  const g=c.createLinearGradient(x,y,x+w,y+h);
  g.addColorStop(0,'#aaa299');g.addColorStop(.42,'#544439');g.addColorStop(.82,'#201723');
  c.save();
  c.shadowBlur=chosen?14:5;c.shadowColor=chosen?'#fff34c':'#2a1006aa';c.shadowOffsetY=chosen?0:4;
  u.rect(x,y,w,h,'#512f1e',10,chosen?'#f3ab00':'#512f1e',chosen?6:4);
  c.restore();
  u.rect(x+1,y+1,w-2,h-2,g,9,chosen?'#fffcd4':'#ffe7ad',2);
  u.rect(x+3,y+3,w-6,h-6,'#00000000',7,chosen?'#ffdc1d':'#ffffff66',chosen?3:1);
}
function rail(u:Stage,f:Field,d:State){
  const c=u.c,p=d.player,combo=d.combo,ready=d.mine&&!d.charging;
  const near=f.nearRight;
  cards.forEach(([key,hotkey,title,cost],i)=>{
    const x=near?1014+66*i:1212,y=near?224:274+66*i;
    const selected=key==='fork'?combo.fork:key==='boost'?!!combo.boost:combo.extra===i+1;
    const disabled=key==='fork'&&d.ultimate;
    const short=comboCost(nextCombo(combo,key,combo.boost||10))>p.stamina;
    c.save();highlight(u,x,y,56,56,disabled||!selected&&short);
    card(u,x,y,56,56,selected);
    icon(u,f,key,combo.boost,x+2,y+2,52);
    mini(u,hotkey,x-4,y-3,15,'white');
    mini(u,cost,x+(i===3?42:30),y-3,i===3?17:29);
    if(selected){
      u.circle(x+4,y+43,12,'#4b9f0e','#fff',1);
      u.text('✓',x+4,y+43,18,'white');
    }
    c.restore();
    if(ready)u.hit(x,y,56,56,()=>d.change(key),title);
  });
  if(!d.boostOpen||!ready)return;
  const x=near?573:771,y=near?182:410;
  u.rect(x,y,422,113,'#372111e8',20,'#ffe48c',2);
  u.hit(x,y,422,113,()=>d.change('boost'),'收起增伤');
  for(let i=0;i<5;i++){
    const value=10*(i+1),bx=x+12+i*81,by=y+12;
    c.save();highlight(u,bx,by,74,89,comboCost(nextCombo(combo,'boost',value))>p.stamina);
    card(u,bx,by,74,89,combo.boost===value);
    icon(u,f,'boost',value,bx+5,by+2,64);
    u.text('体力 '+comboPrices.boost[i+1],bx+37,by+76,15,'#ffeab3',72);
    c.restore();
    u.hit(bx,by,74,89,()=>d.change('boost',value),'增伤 '+value+'%');
  }
}

function queue(u:Stage,f:Field,d:State){
  const a=f.actor,shot=f.presenting?f.replay?.shot:undefined;
  const combo=shot?.combo??d.combo,ult=shot?shot.skill==='ultimate':d.ultimate;
  const plane=d.plane||f.flyingNow;
  const tags:Tile[]=[];
  if(a.hidden)tags.push('hide');
  if(plane)tags.push('fly');
  if(combo.extra)tags.push(combo.extra===1?'plus1':'plus2');
  if(combo.fork)tags.push('fork');
  if(combo.boost)tags.push('boost');
  tags.forEach((key,i)=>{
    const x=220+31*i;
    card(u,x,526,28,28,false);icon(u,f,key,combo.boost,x+1,527,26);
  });
  if(ult||d.offhand){
    const x=220+tags.length*31;
    u.rect(x,526,35,24,u.gradient(526,24,'#f4a2ff','#571990'),5,'#ffeca0',1);
    u.text(ult?'必杀':'副手',x+17,538,13,'white');
  }
  const cost=comboCost(combo);
  if(cost||ult){
    const stamina=a.stamina+(shot?cost:0);
    const count=(1+combo.extra)*(combo.fork||ult&&finisher(a.weapon).fork?3:1);
    const ratio=Number((shotRatio(a.weapon,ult?'ultimate':'basic',combo)*100).toFixed(1));
    const info=count+' 枚 × '+ratio+'% · 体力 '+stamina+' → '+(stamina-cost)+' · '+actionDelay(a,combo)+' D';
    u.rect(420,526,396,26,u.gradient(526,26,'#6c3719fa','#371c0cfa'),13,'#ffedbb',1);
    u.c.save();u.c.textAlign='left';u.text(info,431,539,15,'#fff697',318);u.c.restore();
    if(d.mine&&!d.charging){
      gilt(u,755,526,56,26,12);u.text('清空',783,539,16);
      u.hit(751,520,68,36,()=>d.change('clear'),'清空组合');
    }
  }
}

function skills(u:Stage,f:Field,d:State,reserved:number){
  const p=d.player,c=u.c;
  p.skills.forEach((k,i)=>{
    const x=222+i*86,y=555;
    if(!k){
      c.save();c.setLineDash?.([6,4]);
      u.rect(x+1,y+1,62,62,'#28233777',9,'#ffe3a888',2);c.restore();
      u.text('空位',x+32,y+32,15,'#fff1d4bf');
      return;
    }
    const fly=k==='fly',cd=(fly?p.flyAt:p.hideAt)-p.turns,uses=hideLimit-p.hideUses;
    const lock=!fly&&p.hidden?'隐身 '+(p.hideUntil-p.turns):!fly&&!uses?'用完':cd>0?'冷却 '+cd:'';
    const active=fly?d.plane:p.hidden;
    const disabled=!!lock||!d.mine||(fly?!!p.rooted||p.stamina<toolsCost.fly:p.stamina-reserved<toolsCost.hide);
    const title=fly?d.plane?'取消飞行':'纸飞机':'隐身';
    c.save();dim(u,disabled);
    const g=c.createRadialGradient(x+32,581,0,x+32,581,48);
    g.addColorStop(0,fly?'#55d9ff':'#dd85ec');g.addColorStop(.53,fly?'#0e70c6':'#76419f');g.addColorStop(.75,fly?'#062e67':'#431873');
    u.rect(x+1,y+1,62,62,g,9,active?'#fff766':'#ffdd90',active?5:2);
    icon(u,f,k,0,x+6,y,51);
    u.rect(x-2,y-1,18,22,'#ffdf84',6,'#824500',1);u.text(i+1,x+7,y+10,14);
    mini(u,toolsCost[k],x+37,y-4,32);
    u.rect(x-2,y+44,70,22,'#371904dc',6,'#ffce70',1);
    u.text(title+(fly?'':' ×'+uses),x+33,y+55,15,'white',68);
    if(lock){u.rect(x,y+13,64,32,'#171226c9',4);u.text(lock,x+32,y+29,16,'white',63);}
    c.restore();
    if(!disabled&&!d.charging)u.hit(x,y,64,64,()=>d.choose(k),title);
  });
  if(p.offhand){
    c.save();dim(u,!p.uses||p.offhand==='01'&&p.hp>=p.maxHp);
    u.image('ui/skill-04',480,556,63,62,'fill');u.image('offhand/'+p.offhand,485,558,53,52);
    if(d.offhand)u.rect(480,556,63,62,'#fff52622',8,'#ffee5c',3);
    u.rect(477,554,18,22,'#ffdf84',6,'#824500',1);u.text('4',486,565,14);
    mini(u,'×'+p.uses,522,554,27);
    u.rect(478,599,69,22,'#371904dc',5,'#ffce70',1);u.text('副手',512,610,15,'white');
    c.restore();
    if(d.mine&&!d.charging)u.hit(480,555,64,64,()=>d.choose('offhand'),'副手');
  }
}

function ruler(u:Stage,f:Field,d:State){
  u.rect(222,628,756,47,gradient(u,628,47,[[0,'#00000000'],[.28,'#26181883'],[1,'#130c1777']]),6);
  for(let i=0;i<=50;i++){
    const x=248+704*i/50;
    if(i%5===0){
      u.text(i*2,x,637,16,'white',42,'#25070688');
      u.rect(x-1,645,3,9,'#ffe7b6',0);
    }else u.rect(x,647,2,7,'#fff9ddcd',0);
  }
  u.rect(248,655,704,16,'#231122cc',4,'#fff3c8',1);
  if(d.power)u.rect(248,655,704*d.power/100,16,gradient(u,655,16,[
    [0,'white'],[.15,'#fff461'],[.49,'#ffc615'],[.61,'#e87d05'],[.9,'#ffac02'],[1,'#ffe93a']]),8);
  if(d.player.lastAim)u.text('△',248+7.04*d.player.lastAim.power,663,22,'white',29,'#290800');
  const band=f.band;
  if(band&&d.mine&&!d.offhand){
    const x=248+7.04*band.power;
    u.rect(248+7.04*band.low,655,Math.max(2,(band.high-band.low)*7.04),16,'#24faf36b',3,'#92f8ff',1);
    u.rect(x-2.5,648,5,27,'#61fffd',3,'#004970',1);
    const c=u.c;
    c.fillStyle='#28eeff';c.beginPath();c.moveTo(x-9,644);c.lineTo(x+9,644);c.lineTo(x,653);c.fill();
  }
}

function vitals(u:Stage,p:Player,stamina:number){
  const bars=[
    {x:226,w:p.pet?266:373,offset:62,title:'♥ 生命',value:p.hp,max:p.maxHp,
      fill:[[0,'#ffe5ce'],[.13,'#ff8370'],[.52,'#ff1f13'],[.58,'#d90d09'],[.91,'#fc3d2e'],[1,'#ffba89']]},
    {x:p.pet?506:613,w:p.pet?266:373,offset:55,title:'ϟ 体力',value:stamina,max:p.maxStamina,
      fill:[[0,'#efffa0'],[.16,'#c7fd38'],[.45,'#94d906'],[.6,'#57ae01'],[1,'#3d9d04']]},
    {x:786,w:200,offset:94,title:'◆ 宠物能量',value:p.petEnergy,max:60,
      fill:[[0,'#fff1fd'],[.17,'#ff9efb'],[.53,'#cb39ee'],[.6,'#961adc'],[1,'#b728fa']]},
  ];
  for(const b of bars.slice(0,p.pet?3:2)){
    const x=b.x+b.offset,w=b.w-b.offset-5;
    gilt(u,b.x,675,b.w,26,14);
    u.text(b.title[0]!,b.x+12,688,16,b===bars[0]?'#ee1d11':b===bars[1]?'#3a8500':'#9322ea',17);
    u.text(b.title.slice(2),x-5-(b.title.length-2)*8,688,16,'#4b1f05');
    u.rect(x,678,w,20,u.gradient(678,20,'#200f09','#543320'),10);
    u.rect(x,678,w*b.value/b.max,20,gradient(u,678,20,b.fill as [number,string][]),10);
    u.text(b.value+'/'+b.max,x+w/2,688,16,'white',w,'#431202');
  }
}

export function deck(u:Stage,f:Field,g:Session,d:State){
  const p=d.player,c=u.c,ready=d.mine&&!d.charging;
  const reserved=d.plane?toolsCost.fly:comboCost(d.combo);
  c.save();
  if(!d.mine){c.globalAlpha=.78;if('filter' in c)c.filter='grayscale(65%)';}
  const a=f.arena;
  if(!a.duel&&a.relic&&!a.relicUsed&&d.mine){
    const id=a.relic==='缚藤夹'?'04':a.relic==='暖绒灯'?'05':'06';
    u.rect(16,176,130,41,u.gradient(176,41,'#82bf30','#437308'),19,'#ffedb1',2);
    u.image('relic/'+id,21,178,37,37);u.text(a.relic+' ×1',99,197,18,'#fff8d7',83);
    if(ready)u.hit(16,176,130,41,()=>g.play({type:'item',target:a.targets.find(t=>t.id===f.selected&&t.name.startsWith('芽灵'))?.id}),a.relic);
  }
  c.save();
  if(d.charging){c.shadowBlur=6;c.shadowColor='#8cfff6';}
  c.translate(14,530);c.scale(166/190,127/145);
  drawDial(c,d.range,d.angle,p.lastAim?.angle,false);
  c.restore();
  c.save();c.shadowColor='#125800';c.shadowBlur=6;
  u.text(d.angle+'°',56,635,36,'white',87,'#125800');c.restore();
  if(d.mine)u.drag(14,530,166,127,'角度盘',(x,y)=>{
    const set=(x:number,y:number)=>d.aim(dialAngle({x:(x-14)*190/166,y:(y-530)*145/127}));
    set(x,y);return set;
  },()=>d.aim(d.angle+1));
  const walk=availableWalk(p,reserved)>0;
  ([-1,1] as const).forEach((dir,i)=>{
    const x=10+103*i;
    c.save();dim(u,!walk);gilt(u,x,662,96,40,18);u.text(i?'▶':'◀',x+48,682,20,'#4b240e');c.restore();
    if(ready&&walk)u.repeat(x,662,97,40,i?'向右移动':'向左移动',strideMs,()=>d.step(dir));
  });
  queue(u,f,d);skills(u,f,d,reserved);
  const name=finisher(p.weapon);
  const text=name.name+' · '+(name.fork?'三叉':'单发')+'必杀';
  fade(u,700,565,280,47,'#362035c4',.2);
  const offset=Math.min(121,text.length*9+6);
  u.text('✦',840-offset,579,18,'#ffcc69');u.text('✦',840+offset,579,18,'#ffcc69');
  u.text(text,840,579,18,p.rage===100?'#ffea71':'#fff6db',214,'#311813');
  u.rect(718,593,244,12,'#261324',6,'#ebb276',1);
  u.rect(719,594,242*p.rage/100,10,gradient(u,594,10,[[0,'#fffcd3'],[.24,'#ffdc44'],[.6,'#ff7b00'],[1,'#ff4510']]),5);
  ruler(u,f,d);
  vitals(u,p,Math.max(0,p.stamina-reserved));
  c.save();
  c.shadowColor=p.rage>=100?'#ff7417':'#1b0d03a6';c.shadowBlur=p.rage>=100?10:4;
  if(d.ultimate){
    u.circle(1071.5,645.5,47,'#ffbb19','#fffac1',4);
  }else if(d.mine&&p.rage>=100&&g.effects){
    const pulse=(1-Math.cos(Math.PI*u.now/700))/2;
    c.shadowBlur=5+7*pulse;
    if('filter' in c)c.filter='brightness('+(1+.17*pulse)+')';
  }
  if(p.rage<100&&'filter' in c)c.filter='grayscale(75%) brightness(94%)';
  else dim(u,p.rage<100);
  u.image('ui/ultimate',1028,602,87,87);
  u.text('必杀',1072,661,21,'white',82,'#6c1b03');
  u.text(d.ultimate?'取消':p.rage===100?'可用':p.rage+'%',1072,691,18,'#ffe792',86,'#3f1402');
  c.restore();
  if(ready)u.hit(1028,602,87,87,()=>d.choose('ultimate'),'必杀');
  const nameFire=!d.mine?'等待中':d.charging?'松开发射':d.plane?'蓄力飞行':d.offhand?'确认施放':'按住蓄力';
  c.save();c.shadowBlur=d.charging?9:5;c.shadowColor=d.charging?'#61dfff':'#1b0d03a6';c.shadowOffsetY=3;
  u.image(d.charging?'ui/fire-down':'ui/fire',1130,565,137,137);
  if(d.charging)u.text(d.power+'%',1198,616,34,'#fff695',116,'#123881');
  u.text(nameFire,1198,660,22,'white',125,'#123881');
  c.restore();
  if(ready&&!d.offhand)u.hold(1130,565,137,137,nameFire,d.charge,d.release);
  else if(d.mine)u.hit(1130,565,137,137,d.offhand?d.charge:()=>d.release(false),nameFire);
  rail(u,f,d);
  c.restore();
}

export function distanceRuler(u:Stage){
  u.rect(0,719,1280,1,'#ffde45',0);
  u.text('0',8,712,13,'#ffe358');
  for(let i=1;i<=10;i++){
    u.rect(128*i-1,705,1,15,'#ffe358',0);
    u.rect(128*i-64,714,1,5,'#ffe355ab',0);
    u.text(i,128*i-(i===10?12:8),712,13,'#ffe358');
  }
}
