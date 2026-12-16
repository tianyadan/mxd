import {
  smithMark,smithPlan,smithEquipped,smithGilded,salvageOptions,oreCosts,spiritParts,jewelParts,sigils,
  type SmithAction,type SmithUpgrade,type SpiritPart,type JewelPart,
} from '../assets/scripts/online/smith';
import { type Profile, type ProfileAction, advanceCost,weaponStats,weaponForm } from '../assets/scripts/online/progression';
import { limits, weapons } from '../assets/scripts/online/progression-data';
import { owned } from '../assets/scripts/online/market';
import { goods } from './catalog';
import { mainArt, steps } from './weapon-forms';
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
const art=(key:string)=>img(goods(key)?.art??'pack/shard');
const label=(key:string)=>escape(goods(key)?.name??'材料');
const templates:Record<JewelPart,string>={ring1:'ruby',ring2:'sapphire',bracelet1:'violet',bracelet2:'jade',wedding:'wedding'};
const skills={weapon:'必杀伤害',body:'受到直接伤害',hat:'暴击额外承伤'};
const gilded={weapon:'武器伤害 +10%',body:'生命 +60　防御 +6',hat:'敏捷 +90　幸运 +6'};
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
  if(part==='body') return pieceIcon(p.look.dress?'dress':'top',p.look);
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

interface Option {
  id:string;
  title:string;
  summary:string;
  image:string;
  empty?:boolean;
  action:SmithAction|{type:'advance';id:string};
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
  const empty=a.op!=='inlay'&&!smithEquipped(p,a.target);
  const title=a.op==='inlay'?sigils[a.target].name+' · '+sigils[a.target].label:
    a.op==='enchant'?jewelParts[a.target]:spiritParts[a.target];
  const image=a.op==='inlay'?art(material):a.op==='enchant'?
    img('pack/'+(p.pack.instances[p.pack.worn[a.target]??'']?.template??templates[a.target])):icon(p,a.target);
  const summary=a.op==='gild'?(level?'已镀金':'未镀金'):'Lv.'+level+' / '+max;
  const before=describe(a,level),after=level===max?'已满级':describe(a,level+1);
  const note=a.op==='gild' && level && !smithGilded(p)[a.target]
    ? a.target==='weapon'?'当前武器未强化至 +12':'当前部位未穿戴'
    : level===max?'已达到最高阶段':rate===100?'本次必成':'成功率 '+rate+'%　'+remaining+' 次内必成';
  return {id:a.target,title,summary:empty?'未穿戴':summary,image,empty,
    full:level===max,perk:a.op==='gild'?gilded[a.target]:a.op==='awaken'?'每级 '+describe(a,1):undefined,
    action:{type:'smith',...a},material,cost:price,before,after,blocked,note,
    confirm:title+'　'+before+' → '+after+'<br>'+note+(rate<100?'，失败消耗材料，进度保留。':'。')};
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
      const id=w.id,g=p.weapons[id]!,cost=advanceCost(g.tier),title=label('weapon:'+id);
      const ready=g.level===limits.enhance,full=g.tier===limits.tier,tune=g.custom??p.tuning?.[id];
      const stats=(n:number)=>weaponStats(id,g.level,n,tune);
      const prev=stats(g.tier),next=stats(Math.min(limits.tier,g.tier+1));
      const step=weaponForm(g),summary=(p.weapon===id?'已装备　':'')+(g.tier?steps[step]:'+'+g.level);
      const image=img(mainArt(id,ready&&!full?step+1:step));
      return {id,title,summary,image,material:'material:stones',cost,full,
        action:{type:'advance',id},blocked:full?'已满阶':!ready?'需强化至 +12':'',
        before:'伤害 '+prev.damage,after:full?'已满阶':ready?'伤害 '+next.damage:'强化 +'+g.level,
        note:ready&&!full?steps[step]+' → '+steps[step+1]+'　·　强化保留':'当前 '+summary,
        hint:ready&&!full?'进阶后　攻击 '+next.attack+'　防御 '+next.defense+'　敏捷 '+next.agility+'　幸运 '+next.luck:undefined,
        confirm:title+(g.alternate?' · 异纹':'')+'　'+steps[step]+' → '+steps[step+1]+'<br>伤害 '+prev.damage+' → '+next.damage+'　·　保留强化 +12'};
    });
  }
}

const notes:Record<Active,string>={
  advance:'选择已拥有的武器。强化至 +12 后，依次消耗 10、20、30 颗进阶石。左侧预览下一阶造型。',
  inlay:'四象合成提升武器栏的四项属性。每种最高 5 级，换装保留。失败消耗一颗合成石，提升保底进度。',
  smelt:'分解闲置装备和材料获得矿砂。选择一种结晶定向熔炼，背包满时产物会寄到邮箱。',
  salvage:'可分解多余碎片、四象石和闲置装备。已穿戴、已培养、定制、初始或限定装备受保护。产物绑定。',
  gild:'30 级开放。祝福宝珠永久镀金，换装保留。武器需强化 +12 才生效，衣帽需穿戴。失败消耗宝珠并累计进度。',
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
  open(tab:Page) {this.tab=tab; this.chosen='';}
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
    if(tab==='enhance') sub=(['weapon','offhand'] as const).map(k=>{
      const title=k==='weapon'?'武器强化':'副手强化';
      return button(title,()=>{ui.select(k);refresh();},'inv-sub',title,false,k===(ui.kind==='craft'?'weapon':ui.kind));
    }).join('');
    const legacy=tab==='craft'||tab==='enhance';
    const body=legacy?ui.legacy(tab==='craft'?'craft':ui.kind==='craft'?'weapon':ui.kind):this.bench(p,tab,ui,change);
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

  private bench(p:Profile,tab:Active,ui:SmithUI,change:(next:Page)=>void) {
    const list=options(p,tab);
    const current=this.chosen||(tab==='advance'?ui.selected??p.weapon:'');
    const selected=list.find(row=>row.id===current)??(tab==='advance'?list.find(row=>row.id===p.weapon):undefined)??list[0];
    const {button,refresh}=ui;
    const choose=(id:string)=>{this.chosen=id;if(tab==='advance') ui.chooseWeapon?.(id);refresh();};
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
    const heading=tab==='inlay'||tab==='smelt'?'':`<div class="sm-label">${pages[tab]} · ${tab==='salvage'?'选择要分解的物品':tab==='advance'?'选择武器':'选择部位'}</div>`;
    const layout=tab==='smelt'?'sm-more':tab==='gild'||tab==='awaken'?'sm-slots':visible.length<=2?'sm-few':'';
    const right=`<div class="inv-panel sm-right">${heading}
      <div class="sm-options ${layout}">${cards||empty}</div>${pager}
      <div class="sm-notes">${selected?.hint?'<b>'+selected.hint+'</b>':''}${notes[tab]}</div>
      </div>`;
    if(!selected) return `<div class="sm-placeholder">${img('market/smith-ore')}<strong>分解可获得星辉矿砂</strong>
      ${button('查看背包',ui.bag,'inv-action inv-teal')}</div>`+right;
    const o=selected,have=owned(p,o.material),lack=have<o.cost;
    const cta=tab==='smelt'?'熔炼':tab==='awaken'?'启灵':pages[tab];
    const confirm=()=>ui.order('确认'+cta,o.confirm,o.action,[[label(o.material),have,o.cost]]);
    const act=button(o.blocked||(lack?'材料不足':cta),confirm,
      'inv-action '+(tab==='salvage'?'inv-red':'inv-orange'),'确认'+cta,!!o.blocked||lack);
    const link=tab==='smelt'?button('去分解',()=>change('salvage'),'inv-action inv-teal')
      :tab==='salvage'?button('去熔炼',()=>change('smelt'),'inv-action inv-teal')
      :o.empty?button('查看背包',ui.bag,'inv-action inv-teal')
      :tab==='advance'&&o.blocked&&o.cost?button('去强化',()=>{ui.chooseWeapon?.(o.id);ui.select('weapon');change('enhance');},'inv-action inv-teal')
      :button('购买材料',()=>ui.shop(tab==='advance'?'material':'smith'),'inv-action inv-teal');
    const cost=o.full?`<div class="sm-price">该项已满级</div>`:
      `<div class="sm-price">${art(o.material)}${label(o.material)}
      <b class="${lack?'inv-short':'inv-green'}">${have} / ${o.cost}</b></div>`;
    return `<div class="sm-bench" data-page="${tab}">
      <div class="sm-display">
        <div class="sm-wheel"></div><div class="sm-gem${o.empty?' muted':''}">${o.image}</div>
        <b class="sm-heading">${o.title}</b><div class="sm-banner">${o.note}</div>
      </div>
      <div class="sm-stats"><b>${o.before}</b><i>➜</i><b>${o.after}</b></div>
      ${cost}
      <div class="inv-actions">${link}${act}</div>
    </div>`+right;
  }
}
