import {
  armorGear,armorId,armorParts,armorValue,armorBase,fashionGlow,isArmorPart,type ArmorPart,
  smithMark,smithPlan,smithEquipped,smithGilded,salvageOptions,oreCosts,spiritParts,jewelParts,sigils,
  type SmithAction,type SmithUpgrade,type SpiritPart,type JewelPart,
} from '../assets/scripts/online/smith';
import { type Profile, type ProfileAction, weaponStats,weaponForm } from '../assets/scripts/online/progression';
import { advanceCost, advancePlan, affordableStones, enhancePlan, luckPerStone, rollSize, xpPerStone } from '../assets/scripts/online/weapon-growth';
import { limits, weapons } from '../assets/scripts/online/progression-data';
import { owned } from '../assets/scripts/online/market';
import { goods } from './catalog';
import { mainArt, steps } from './weapon-forms';
import { visibleLook } from '../assets/scripts/online/suits';
import { avatarHtml } from './avatar';
import { pieceIcon } from './avatar-art';

type Legacy='weapon'|'offhand'|'craft';
interface SmithUI {
  wallet:string;
  close:string;
  inert:boolean;
  button:(html:string,click:()=>void,cls:string,label?:string,disabled?:boolean,selected?:boolean)=>string;
  order:(title:string,description:string,action:ProfileAction,charges:[string,number,number][])=>void;
  refresh:()=>void;
  shop:(group:'material'|'smith')=>void;
  bag:()=>void;
  wardrobe?:(part:ArmorPart)=>void;
  kind:Legacy;
  selected?:string;
  chooseWeapon?:(id:string)=>void;
  select:(kind:Legacy)=>void;
  legacy:(kind:Legacy)=>string;
}
const names={
  enhance:'强化',advance:'进阶',inlay:'合成',salvage:'分解',gild:'镀金',enchant:'附魔',awaken:'奇灵',
};
type Page=keyof typeof names|'craft'|'smelt';
type Active=Exclude<Page,'enhance'|'craft'>;
const icons={enhance:'market/sand',advance:'market/stones',inlay:'market/smith-bird',salvage:'market/smith-ore',
  gild:'market/smith-blessing',enchant:'market/smith-soul',awaken:'market/smith-spirit'};
const keys=<T extends object>(o:T)=>Object.keys(o) as (keyof T)[];
const escape=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const img=(path:string)=>`<img draggable="false" alt="" src="/game-art/${escape(path)}.webp">`;
const percentage=(rate:number)=>rate/(rollSize/100);
export const rateText=(rate:number)=>percentage(rate)+'%';
function progress(label:string,value:number,total:number,detail:string) {
  return `<div class="sm-growth"><div><span>${label} <b>${value} / ${total}</b></span><strong>${detail}</strong></div>
    <progress aria-label="${label}" value="${value}" max="${total}"></progress></div>`;
}
const art=(key:string)=>img(goods(key)?.art??'pack/shard');
const label=(key:string)=>escape(goods(key)?.name??'材料');
const templates:Record<JewelPart,string>={ring1:'ruby',ring2:'sapphire',bracelet1:'violet',bracelet2:'jade',wedding:'wedding'};
const skills={weapon:'必杀伤害',body:'受到直接伤害',hat:'暴击额外承伤'};
const gilded={weapon:'武器伤害 +10%',body:'护甲 +10% · 生命 +60 · 防御 +6',hat:'护甲 +10% · 敏捷 +90 · 幸运 +6'};
function describe(a:SmithUpgrade,lv:number) {
  switch(a.op) {
    case 'inlay': {
      const s=sigils[a.target];
      return s.label+' +'+s.unit*lv;
    }
    case 'gild':return lv?gilded[a.target]:'未镀金';
    case 'enchant':return a.target==='wedding'?'生命 +'+lv*12:a.target.startsWith('ring')?'攻击 +'+lv*2:'防御 +'+lv*2;
    case 'awaken':return skills[a.target]+(a.target==='weapon'?' +'+lv:' −'+(a.target==='body'?lv/2:lv*3))+'%';
  }
}
function icon(p:Profile,part:SpiritPart) {
  if(part==='weapon') return img(mainArt(p.weapon,weaponForm(p.weapons[p.weapon]!)));
  if(part==='body') return pieceIcon('clothes',p.look);
  return smithEquipped(p,'hat')?pieceIcon('hat',p.look):img('doll/hats-01');
}

export function smithNotice(before:Profile,p:Profile,a:SmithAction) {
  if(a.op==='smelt') return '熔炼完成 · '+goods('smith:'+a.target)?.name+' × 1';
  if(a.op==='salvage') {
    const ore=salvageOptions(before).find(row=>row.key===a.key&&row.slot===a.slot);
    return '分解完成 · 星辉矿砂 × '+(ore?.yield??0);
  }
  const done=smithMark(p,a);
  if(done.misses) {
    const plan=smithPlan(p,a);
    return names[a.op]+'未成功，原属性保留 · '+(plan.remaining===1?'下次必成':'再试 '+plan.remaining+' 次内必成');
  }
  return names[a.op]+'成功 · '+describe(a,done.level);
}

type GrowthAction=Extract<ProfileAction,{type:'enhance'|'advance'}>;
export function growthNotice(before:Profile,p:Profile,a:GrowthAction) {
  if(a.type==='enhance' && a.kind==='offhand') return '强化成功';
  const gear=(profile:Profile)=>isArmorPart(a.kind)?armorGear(profile,a.kind):profile.weapons[a.id]!;
  const item=gear(p),prev=gear(before);
  if(a.type==='enhance') {
    const paid='消耗强化石 '+(before.sand-p.sand)+' 颗';
    if(item.level>prev.level) return '强化成功 +'+item.level+' · '+paid;
    return paid+' · 还需 '+enhancePlan(item).remaining+' 颗升至 +'+(item.level+1);
  }
  const paid='消耗进阶石 '+(before.stones-p.stones)+' 颗';
  if(item.tier>prev.tier) return '进阶成功 · '+steps[3+item.tier]+' · '+paid;
  const {rate,remaining}=advancePlan(item);
  return '本次未进阶 · '+paid+' · '+(remaining===1?'下次必成':'下次 '+rateText(rate));
}

interface Option {
  id:string;
  title:string;
  summary:string;
  image:string;
  empty?:boolean;
  action:SmithAction|Extract<GrowthAction,{type:'advance'}>;
  growth?:ReturnType<typeof advancePlan>;
  material:string;
  cost:number;
  before:string;
  after:string;
  blocked:string;
  note:string;
  confirm:string;
  hint?:string;
  perk?:string;
  full?:boolean;
}
function upgrade(p:Profile,a:SmithUpgrade):Option {
  const {level,max,material,price,blocked,rate,remaining}=smithPlan(p,a);
  const armor=a.op==='gild'&&isArmorPart(a.target)?a.target:undefined;
  const empty=armor?!armorId(p,armor):a.op!=='inlay'&&!smithEquipped(p,a.target);
  const title=a.op==='inlay'?sigils[a.target].name+' · '+sigils[a.target].label:
    a.op==='enchant'?jewelParts[a.target]:spiritParts[a.target];
  const image=a.op==='inlay'?art(material):a.op==='enchant'?
    img('pack/'+(p.pack.instances[p.pack.worn[a.target]??'']?.template??templates[a.target])):icon(p,a.target);
  const summary=a.op==='gild'?(level?'已镀金':'未镀金'):'Lv.'+level+' / '+max;
  const show=(rank:number)=>armor?(empty?'未穿戴':'护甲 '+armorValue(armorGear(p,armor),!!rank)):describe(a,rank);
  const before=show(level),after=level===max?'已满级':armor&&empty?'护甲 +10%':show(level+1);
  const note=a.op==='gild' && level && !smithGilded(p)[a.target]
    ? a.target==='weapon'?'当前武器未强化至 +12':'当前部位未穿戴'
    : level===max?'已达到最高阶段':rate===100?'本次必成':'成功率 '+rate+'%　'+remaining+' 次内必成';
  return {id:a.target,title,summary:empty?'未穿戴':summary,image,empty,
    hint:armor&&!empty?'强化 +'+armorGear(p,armor).level+'　·　镀金后脚底光环染上金色':undefined,
    full:level===max,perk:a.op==='gild'?gilded[a.target]:a.op==='awaken'?'每级 '+describe(a,1):undefined,
    action:{type:'smith',...a},material,cost:price,before,after,blocked,note,
    confirm:title+'　'+before+' → '+after+'<br>'+(armor?gilded[armor]+'<br>':'')+note+(rate<100?'，失败消耗材料，进度保留。':'。')};
}
function options(p:Profile,tab:Active):Option[] {
  switch(tab) {
    case 'inlay':return keys(sigils).map(target=>upgrade(p,{op:tab,target}));
    case 'gild':case 'awaken':return keys(spiritParts).map(target=>upgrade(p,{op:tab,target}));
    case 'enchant':return keys(jewelParts).map(target=>upgrade(p,{op:tab,target}));
    case 'smelt':return keys(oreCosts).map(target=>{
      const key='smith:'+target, cost=oreCosts[target], title=label(key);
      return {id:target,title,summary:'矿砂 × '+cost,image:art(key),action:{type:'smith',op:'smelt',target},
        material:'smith:ore',cost,before:'矿砂 × '+cost,after:title+' × 1',blocked:'',
        note:'成功率 100%　·　产物绑定',confirm:'消耗 '+cost+' 份矿砂，获得绑定的'+title+' × 1。'};
    });
    case 'salvage':return salvageOptions(p).map(entry=>{
      const {slot,key,cost}=entry,title=label(key),result='星辉矿砂 × '+entry.yield;
      const summary=slot!==null?'备用件 '+(slot+1):entry.bound!==undefined?'闲置装备':'每次消耗 '+cost;
      const source=entry.bound===undefined?'材料':(entry.bound?'绑定':'未绑定')+' · '+summary;
      return {id:key+'#'+slot,title,image:art(key),summary,material:key,cost,blocked:'',
        before:title+' × '+cost,after:result,note:source+'　·　不可撤销',
        action:{type:'smith',op:'salvage',key,slot},
        confirm:'将永久移除'+source+'「'+title+'」× '+cost+'<br>获得绑定的'+result+'，分解后无法恢复。'};
    });
    case 'advance':return weapons.filter(w=>p.weapons[w.id]).map(w=>{
      const id=w.id,g=p.weapons[id]!,growth=advancePlan(g),title=label('weapon:'+id);
      const ready=g.level===limits.enhance,full=g.tier===limits.tier,tune=g.custom??p.tuning?.[id];
      const stats=(n:number)=>weaponStats(id,g.level,n,tune);
      const prev=stats(g.tier),next=stats(Math.min(limits.tier,g.tier+1));
      const step=weaponForm(g),summary=(p.weapon===id?'已装备 ':'')+(g.tier?steps[step]:'+'+g.level);
      const image=img(mainArt(id,ready&&!full?step+1:step));
      const {rate,remaining}=growth;
      const chance=remaining===1?'本次必成 · 100%':'下次成功率 '+rateText(rate)+' · '+remaining+' 颗内必成';
      return {id,title,summary,image,material:'material:stones',cost:advanceCost(g.tier),full,growth,
        action:{type:'advance',id},blocked:full?'已满阶':!ready?'需强化至 +12':'',
        before:'伤害 '+prev.damage,after:full?'已满阶':ready?'伤害 '+next.damage:'强化 +'+g.level,
        note:remaining?chance:'当前 '+summary,
        hint:remaining?steps[step+1]+'　攻击 '+next.attack+'　防御 '+next.defense+'　敏捷 '+next.agility+'　幸运 '+next.luck:undefined,
        confirm:title+(g.alternate?' · 异纹':'')+'　'+steps[step]+' → '+steps[step+1]+'<br>伤害 '+prev.damage+' → '+next.damage+'　·　保留强化 +12<br>'+chance};
    });
  }
}

const notes:Record<Active,string>={
  advance:'武器强化至 +12 后可进阶三次。每颗进阶石单独判定，失败提高成功率。换装、跨天均保留进度。',
  inlay:'四象合成提升武器栏的四项属性。每种最高 5 级，换装保留。失败消耗一颗合成石，提升保底进度。',
  smelt:'分解闲置装备和材料获得矿砂。选择一种结晶定向熔炼，背包满时产物会寄到邮箱。',
  salvage:'可分解多余碎片、四象石和闲置装备。已穿戴、已培养、定制、初始或限定装备受保护。产物绑定。',
  gild:'30 级开放。武器、衣服和帽子强化至 +12 后可永久镀金。失败消耗一颗祝福宝珠，保留进度。',
  enchant:'40 级开放。戒指提升攻击，手镯提升防御，婚戒提升生命。消耗灵魂石，换装保留，空位暂停生效。',
  awaken:'50 级开放。启灵珠解锁部位技能，最高 10 级。未穿戴时暂停生效。失败消耗宝珠并累计进度。',
};
const tabs=['enhance','advance','inlay','salvage','gild','enchant','awaken'] as const;
const pages:Record<Page,string>={...names,craft:'碎片合成',smelt:'矿砂熔炼'};
const craftTabs={inlay:'四象合成',smelt:'矿砂熔炼',craft:'碎片合成'} as const;
const empty=`<div class="sm-empty">${img('dock/forge')}<b>暂无可分解物品</b>通关收集碎片，或放入闲置装备</div>`;

export class SmithView {
  private tab:Page='enhance';
  private chosen='';
  private armor?:ArmorPart;
  private batches={enhance:Infinity,advance:1};
  open(tab:Page) {this.tab=tab; this.chosen='';this.armor=undefined;this.batches.advance=1;}
  openArmor(part:ArmorPart,tab:'enhance'|'advance'|'gild'='enhance') {
    this.open(tab);
    if(tab==='gild') this.chosen=part;
    else this.armor=part;
  }
  private quantity(op:'enhance'|'advance',max:number,ui:Pick<SmithUI,'button'|'refresh'>) {
    const count=Math.max(1,Math.min(max,this.batches[op]));
    if(max<=1) return {count,html:''};
    const options=max>10?[1,10,max]:[1,max];
    const buttons=options.map(n=>{
      const title=(n===max?'最多 ':'')+n+' 颗';
      return ui.button(title,()=>{this.batches[op]=n===max?Infinity:n;ui.refresh();},
        'inv-sub',title,false,n===count);
    }).join('');
    return {count,html:'<div class="sm-quantity"><span>投入</span>'+buttons+'</div>'};
  }
  enhancement(p:Profile,id:string,ui:Pick<SmithUI,'button'|'refresh'>) {
    const gear=p.weapons[id]!;
    const {count,html}=this.quantity('enhance',affordableStones(gear,p),ui);
    const plan=enhancePlan(gear,count);
    const {invested,remaining,limit}=plan;
    const gauge=progress('强化经验',invested*xpPerStone,limit*xpPerStone,'还需 '+remaining+' 颗升至 +'+(gear.level+1));
    const result=count===remaining?'本次升至 +'+(gear.level+1):'还需 '+(remaining-count)+' 颗升级';
    const confirm='每颗 +'+xpPerStone+' 经验 · '+result+'<br>强化经验 '+invested*xpPerStone+' → '+(invested+count)*xpPerStone+' / '+limit*xpPerStone;
    return {plan,controls:gauge+html,confirm};
  }
  material(id:string) {
    if(id==='ore') return this.open('smelt');
    if(id==='soul') return this.open('enchant');
    if(id==='blessing') return this.open('gild');
    if(id==='spirit') return this.open('awaken');
    this.open('inlay');this.chosen=id;
  }
  window(p:Profile,ui:SmithUI) {
    const {button,refresh}=ui, tab=this.tab;
    const change=(next:Page)=>{
      this.open(next);
      if(next==='craft') ui.select('craft');
      if(next==='advance') this.chosen=ui.selected??'';
      if(next==='enhance' && ui.kind==='craft') ui.select('weapon');
      refresh();
    };
    const craft=tab==='inlay'||tab==='smelt'||tab==='craft';
    const nav=tabs.map(k=>button(img(icons[k])+names[k],()=>change(k),'sm-tab',names[k],false,k===tab||k==='inlay'&&craft)).join('');
    let sub='';
    if(craft) sub=keys(craftTabs).map(k=>button(craftTabs[k],()=>change(k),'inv-sub',craftTabs[k],false,tab===k)).join('');
    const armor=this.armor;
    if(tab==='enhance') sub=(['weapon','offhand'] as const).map(k=>{
      const title=k==='weapon'?'武器强化':'副手强化';
      return button(title,()=>{this.armor=undefined;ui.select(k);refresh();},'inv-sub',title,false,!armor&&k===(ui.kind==='craft'?'weapon':ui.kind));
    }).join('');
    if(tab==='advance') sub=button('武器进阶',()=>change('advance'),'inv-sub','武器进阶',false,!armor);
    if(tab==='enhance'||tab==='advance') {
      const title='衣帽'+names[tab];
      sub+=button(title,()=>{this.openArmor(armor??(!armorId(p,'body')&&armorId(p,'hat')?'hat':'body'),tab);refresh();},'inv-sub',title,false,!!armor);
    }
    const legacy=tab==='craft'||tab==='enhance'&&!armor;
    const body=armor&&(tab==='enhance'||tab==='advance')?this.armorBench(p,armor,tab,ui):
      tab==='craft'||tab==='enhance'?ui.legacy(tab==='craft'?'craft':ui.kind==='craft'?'weapon':ui.kind):this.bench(p,tab,ui,change);
    return `<div class="sm-shell" ${ui.inert?'inert':''}>
      <div class="sm-head">
        <h2>${img('dock/forge')}铁匠铺</h2>
        <div class="inv-purse">${ui.wallet}</div>${ui.close}
      </div>
      <div class="sm-shop">
        <nav class="sm-tabs" aria-label="铁匠铺工位">${nav}</nav>
        <section class="sm-work ${legacy?'sm-classic':''}" aria-label="${pages[tab]}">
          ${sub?'<div class="sm-sub">'+sub+'</div>':''}${body}
        </section>
      </div>
    </div>`;
  }

  private armorBench(p:Profile,part:ArmorPart,tab:'enhance'|'advance',ui:SmithUI) {
    const {button,refresh}=ui,gear=armorGear(p,part),id=armorId(p,part);
    const name=spiritParts[part],gilt=smithGilded(p),advance=tab==='advance';
    const ready=gear.level===limits.enhance, full=gear.tier===limits.tier;
    const blocked=!id?'请先穿戴'+name:advance?!ready?'需强化至 +12':full?'已满阶':'':ready?'强化已满':'';
    const step=(target:ArmorPart)=>{
      const {level,tier}=armorGear(p,target);
      return '+'+level+(tier?' · '+steps[3+tier]:'')+(gilt[target]?' · 镀金':'');
    };
    const select=(target:ArmorPart,page:'enhance'|'advance'|'gild')=>{this.openArmor(target,page);refresh();};
    const choices=armorParts.map(target=>{
      const has=!!armorId(p,target), title=spiritParts[target];
      const value=armorValue(armorGear(p,target),gilt[target]);
      return button(`<span class="sm-mark ${has?'':'muted'}">${has?icon(p,target):img('dock/outfit')}</span>
        <span><b>${title}</b><small>${has?step(target):'未穿戴'}</small></span>
        <em>${has?'护甲 '+value:'进度保留'}</em>`,()=>select(target,tab),'sm-choice',title,false,target===part);
    }).join('');
    const next={...gear,level:gear.level+Number(!advance),tier:gear.tier+Number(advance)};
    const from=armorValue(gear,gilt[part]), to=armorValue(next,gilt[part]);
    const plan=advancePlan(gear), hasPlan=!blocked;
    const max=!hasPlan?0:advance?Math.min(plan.remaining,p.stones):affordableStones(gear,p);
    const {count,html}=this.quantity(tab,max,ui);
    const cost=hasPlan&&!advance?enhancePlan(gear,count):undefined;
    const charges:[string,number,number][]=advance?[['进阶石',p.stones,count]]:
      [['强化石',p.sand,count],['金币',p.gold,cost?.gold??0]];
    const price=charges.map(([title,held,due],i)=>`<span>
      ${img('market/'+(advance?'stones':i?'gold':'sand'))}${title}
      <b class="${held<due?'inv-short':'inv-green'}">${held} / ${due}</b></span>`).join('');
    const progressBar=cost?progress('强化经验',cost.invested*xpPerStone,cost.limit*xpPerStone,'还需 '+cost.remaining+' 颗升级'):
      hasPlan?progress('幸运值',plan.invested*luckPerStone,plan.limit*luckPerStone,plan.remaining+' 颗内必成'):'';
    const note=blocked||(advance?'下次成功率 '+rateText(plan.rate)+'　·　失败累计幸运值':
      count===cost!.remaining?'本次升至 +'+next.level:'投入后还需 '+(cost!.remaining-count)+' 颗升级');
    const order=()=>ui.order('确认'+names[tab],name+' '+step(part)+'　·　护甲 '+from+' → '+to+
      '（升级后）<br>'+note+(advance?'<br>最多用 '+count+' 颗，逐颗判定，成功即停。':''),
      {type:tab,kind:part,id,count},charges);
    const confirm=button(blocked||(!max?'材料不足':advance&&count>1?'连续进阶':names[tab]),order,
      'inv-action inv-orange','确认'+names[tab],!max);
    const wardrobe=()=>ui.wardrobe?ui.wardrobe(part):ui.bag();
    const link=!id?button('穿戴时装',wardrobe,'inv-action inv-teal','穿戴时装'):
      full&&gilt[part]?button('查看时装',wardrobe,'inv-action inv-teal','查看时装'):
      advance&&!ready?button('去强化',()=>select(part,'enhance'),'inv-action inv-teal','去强化'):
      !advance&&ready&&!full?button('去进阶',()=>select(part,'advance'),'inv-action inv-teal','去进阶'):
      ready&&!gilt[part]&&full?button('去镀金',()=>select(part,'gild'),'inv-action inv-teal','去镀金'):
      button('购买材料',()=>ui.shop('material'),'inv-action inv-teal','购买材料');
    const preview=avatarHtml(visibleLook(p),'stand','sm-armor-model','idle',undefined,fashionGlow(p));
    return `<div class="sm-bench sm-armor${html?' sm-batch':''}" data-page="${tab}">
      <div class="sm-display">
        ${preview}<b class="sm-heading">${name} ${id?step(part):''}</b><div class="sm-banner">${note}</div>
      </div>
      <div class="sm-stats"><b>${id?'护甲 '+from:'未穿戴'}</b><i>➜</i><b>${blocked||'护甲 '+to}</b></div>
      <div class="sm-price">${hasPlan?price:!id?'在背包「时装」页穿戴'+name:'已投进度永久保留'}</div>
      ${html}<div class="inv-actions">${link}${confirm}</div>
    </div><div class="inv-panel sm-right">
      <div class="sm-label">选择穿戴部位</div>
      <div class="sm-options sm-slots">${choices}</div>
      <div class="sm-notes">${progressBar}<b>基础护甲 ${armorBase}　·　每次强化、进阶或镀金提升 10%</b>
        +12 点亮脚底光环，可进阶三次，30 级可镀金。进度随部位保留，卸下暂停加成。</div>
      ${ready&&id&&!gilt[part]&&!full?button('去镀金',()=>select(part,'gild'),'inv-sub sm-gilt-link','去镀金'):''}
    </div>`;
  }

  private bench(p:Profile,tab:Active,ui:SmithUI,change:(next:Page)=>void) {
    const list=options(p,tab);
    const current=this.chosen||(tab==='advance'?ui.selected??p.weapon:'');
    const selected=list.find(row=>row.id===current)??(tab==='advance'?list.find(row=>row.id===p.weapon):undefined)??list[0];
    const {button,refresh}=ui;
    const choose=(id:string)=>{this.chosen=id;if(tab==='advance') {this.batches.advance=1;ui.chooseWeapon?.(id);}refresh();};
    const size=tab==='smelt'?8:6, offset=selected?Math.floor(list.indexOf(selected)/size)*size:0;
    const visible=list.slice(offset,offset+size);
    const cards=visible.map(o=>
      button(`<span class="sm-mark ${o.empty?'muted':''}">${o.image}</span><span><b>${o.title}</b><small>${o.summary}</small></span>
        ${o.perk?'<em>'+o.perk+'</em>':''}`,
        ()=>choose(o.id),'sm-choice','',false,selected===o)).join('');
    const page=(delta:number)=>choose(list[offset+delta*size]!.id);
    const pager=list.length>size?`<div class="sm-turn">
      ${button('‹ 上一页',()=>page(-1),'inv-sub','',offset===0)}
      ${1+offset/size} / ${Math.ceil(list.length/size)}
      ${button('下一页 ›',()=>page(1),'inv-sub','',offset+size>=list.length)}
      </div>`:'';
    const heading=tab==='inlay'||tab==='smelt'||tab==='advance'?'':`<div class="sm-label">${pages[tab]} · ${tab==='salvage'?'选择要分解的物品':'选择部位'}</div>`;
    const layout=tab==='smelt'?'sm-more':tab==='gild'||tab==='awaken'?'sm-slots':visible.length<=2?'sm-few':'';
    const plan=selected?.growth;
    const note=plan?.remaining
      ? progress('幸运值',plan.invested*luckPerStone,plan.limit*luckPerStone,'已投 '+plan.invested+' / '+plan.limit+' 颗')+
        (plan.remaining===1?'下一颗必成，进阶后保留 +12。':
          '每颗 +'+luckPerStone+' 幸运。失败后成功率提高 '+percentage(plan.increase)+' 个百分点，进度跨天保留。')
      :notes[tab];
    const right=`<div class="inv-panel sm-right">${heading}
      <div class="sm-options ${layout}">${cards||empty}</div>${pager}
      <div class="sm-notes">${selected?.hint?'<b>'+selected.hint+'</b>':''}${note}</div>
      </div>`;
    if(!selected) return `<div class="sm-placeholder">${img('market/smith-ore')}<strong>分解可获得星辉矿砂</strong>
      ${button('查看背包',ui.bag,'inv-action inv-teal')}</div>`+right;
    const o=selected,have=owned(p,o.material);
    const batch=plan?.remaining?this.quantity('advance',Math.min(plan.remaining,have),ui):undefined;
    const due=batch?.count??o.cost,lack=have<due;
    const cta=tab==='smelt'?'熔炼':tab==='awaken'?'启灵':pages[tab];
    const confirm=()=>{
      const action=o.action.type==='advance'?{...o.action,count:due}:o.action;
      const detail=plan&&plan.remaining>1
        ? '<br>'+(due>1?'最多用 '+due+' 颗，逐颗判定，成功即停。':'消耗 1 颗，失败保留幸运值。'):'';
      ui.order('确认'+cta,o.confirm+detail,action,[[label(o.material),have,due]]);
    };
    const act=button(o.blocked||(lack?'材料不足':batch&&due>1?'连续进阶':cta),confirm,
      'inv-action '+(tab==='salvage'?'inv-red':'inv-orange'),'确认'+cta,!!o.blocked||lack);
    const link=tab==='smelt'?button('去分解',()=>change('salvage'),'inv-action inv-teal')
      :tab==='salvage'?button('去熔炼',()=>change('smelt'),'inv-action inv-teal')
      :o.empty?button('查看背包',()=>isArmorPart(o.id)&&ui.wardrobe?ui.wardrobe(o.id):ui.bag(),'inv-action inv-teal')
      :tab==='gild'&&isArmorPart(o.id)&&armorGear(p,o.id).level<limits.enhance
        ?button('去强化',()=>{if(isArmorPart(o.id)) this.openArmor(o.id);refresh();},'inv-action inv-teal')
      :tab==='advance'&&o.blocked&&o.cost?button('去强化',()=>{ui.chooseWeapon?.(o.id);ui.select('weapon');change('enhance');},'inv-action inv-teal')
      :button('购买材料',()=>ui.shop(tab==='advance'?'material':'smith'),'inv-action inv-teal');
    const cost=o.full?`<div class="sm-price">该项已满级</div>`:
      `<div class="sm-price">${art(o.material)}${label(o.material)}
      <b class="${lack?'inv-short':'inv-green'}">${have} / ${due}</b></div>`;
    return `<div class="sm-bench${batch?.html?' sm-batch':''}" data-page="${tab}">
      <div class="sm-display">
        <div class="sm-wheel"></div><div class="sm-gem${o.empty?' muted':''}">${o.image}</div>
        <b class="sm-heading">${o.title}</b><div class="sm-banner">${o.note}</div>
      </div>
      <div class="sm-stats"><b>${o.before}</b><i>➜</i><b>${o.after}</b></div>
      ${cost}${batch?.html??''}
      <div class="inv-actions">${link}${act}</div>
    </div>`+right;
  }
}
