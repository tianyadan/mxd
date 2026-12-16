import type { Profile } from '../assets/scripts/online/progression';
import { drillCosts, initialHoles, drillNeed, firstBoard, orbFamilies, orbKinds, orbMax, orbNext, orbUnlock,
  orbRewards, orbCapacity, orbTypes, orbSalvage, orbDay, sockets, orbTier, type Family,
  orbBook, orbStages, orbRemaining, orbStatText, orbParts, orbStats, drillEssence, rubyEssence,
  orbFusionStart, orbFusionLevel, recipeKinds, orbRecipes, fusionReady, matchesIngredient, fusionRefund,
  isDual, isRecipe, type RecipeKind, type Ingredient,
  type OrbAction, type OrbBoard, type Orb, type OrbKind } from '../assets/scripts/online/orbs';
import { orbIcon, drillIcon, dustIcon } from './orb-art';

type Mode='set'|'level'|'fuse'|'salvage'|'book';
type FusionDialog={page:'fuse';kind:RecipeKind;first?:number;second?:number;confirm?:boolean};
export type OrbDialog =
  | { page:'drill'|'daily'|'stats' }
  | FusionDialog
  | { page:'book'; kind:OrbKind; level:number }
  | { page:'item'|'level'|'salvage'|'replace'; id:number };
interface Controls {
  visit?:(place:'quests'|'adventure')=>void;
  button:(html:string,fn:()=>void,css:string,label?:string,disabled?:boolean,selected?:boolean)=>string;
  open:(view?:OrbDialog)=>void;
  send:(action:OrbAction)=>void;
}
const tabs={set:'镶嵌',level:'升级',fuse:'进阶',salvage:'分解',book:'图鉴'};
const tabSigns={
  set:'M18 3 32 11V25L18 33 4 25V11ZM18 10 25 14V22L18 26 11 22V14Z',
  level:'M18 3 31 17H24V27H12V17H5ZM7 32H29',
  fuse:'M18 2 26 10 18 18 10 10ZM3 20 10 16 17 23 10 32ZM33 20 26 16 19 23 26 32Z',
  salvage:'M19 4 6 9 3 17 15 30 13 19 18 15 15 11ZM23 6 31 10 34 17 19 32 22 21 19 17 24 12Z',
  book:'M18 31Q10 26 3 28V6Q11 4 18 9Q25 4 33 6V28Q25 26 18 31V9',
};
const lock=(open=false)=>`<svg viewBox="0 0 40 44" aria-hidden="true" class="ob-lock">
 <path d="M10 18V12A10 10 0 0 1 30 12${open?'':'V18'}" fill="none" stroke="currentColor" stroke-width="5"/>
 <rect x="4" y="16" width="32" height="26" rx="5" fill="currentColor"/>
 <path fill="#ffefcb" d="M18 29a4 4 0 1 1 4 0l1 6h-6Z"/></svg>`;
const meter=(value:number,max:number)=>`<div class="ob-meter" role="progressbar" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${value}">
 <i style="width:${100*value/max}%"></i><span>${value} / ${max}</span></div>`;
const title=(label:string)=>`<div class="inv-title">${label}</div>`;
const free=(b:OrbBoard,f:Family)=>b.slots.findIndex((id,i)=>!id&&i<b.open&&sockets[i]===f);
const labelOf=(o:Orb)=>orbTypes[o.kind].name+o.level+'级';
const typeLabel=(k:OrbKind)=>isRecipe(k)?isDual(k)?'双属性':'进阶':orbFamilies[orbTypes[k].family];
const ingredientName=(need:Ingredient)=>need==='anyDual'?'双属性':orbTypes[need].name;
const recipeText=(kind:RecipeKind)=>orbRecipes[kind].needs.map(ingredientName).join(' + ');
const minLevel=(k:OrbKind)=>isRecipe(k)?orbFusionStart:1;
function fusionChoices(b:OrbBoard,v:FusionDialog) {
  const [a,c]=orbRecipes[v.kind].needs;
  const pool=b.items.filter(o=>fusionReady(b,o)).sort((x,y)=>x.level-y.level||x.xp-y.xp||x.id-y.id);
  const left=pool.filter(o=>matchesIngredient(o.kind,a)&&o.id!==v.second);
  const first=v.first===undefined?left[0]:left.find(o=>o.id===v.first);
  const right=pool.filter(o=>matchesIngredient(o.kind,c)&&o.id!==first?.id);
  const second=v.second===undefined?right[0]:right.find(o=>o.id===v.second);
  return {first,second,left:left.filter(o=>o!==second),right};
}
function rewardText(source:'daily'|'quest') {
  const {count,level,drills,xp}=orbRewards[source];
  return `${count} 颗 ${level} 级宝珠、${drills} 把钻头和 ${xp} 珠尘`;
}
const dailyReady=(b:OrbBoard)=>b.day<orbDay(Date.now());
const pct=(b:OrbBoard)=>drillNeed(b)?Math.floor(100*b.progress/drillNeed(b)):100;
const inlay=(i:number)=>{
  if(i===0) return [242,187];
  if(i===1||i===5) return [i===1?182:302,289];
  const angle=(i-2-(i>5?1:0))*Math.PI*2/9;
  return [Math.round(242+191*Math.sin(angle)),Math.round(243-185*Math.cos(angle))];
};
const compass=`<svg class="ob-compass" viewBox="0 0 460 460" aria-hidden="true" fill="none" stroke="currentColor">
 <circle cx="230" cy="230" r="218" stroke-dasharray="2 7" stroke-width="3"/>
 <circle cx="230" cy="230" r="206" stroke-width="2"/>
 <circle cx="230" cy="230" r="188" stroke-width="9"/>
 <circle cx="230" cy="230" r="143" stroke-width="2"/>
 <circle cx="230" cy="230" r="108" stroke-dasharray="4 5" stroke-width="3"/>
 ${Array.from({length:9},(_,i)=>`<g transform="rotate(${i*40} 230 230)">
 <path d="M230 10 239 25 230 40 221 25Z" fill="currentColor"/>
 <path d="M230 45Q128 153 230 230Q332 153 230 45" stroke-width="2.4"/>
 <path d="M230 72Q179 148 230 193Q281 148 230 72" fill="currentColor" opacity=".42"/></g>`).join('')}
 <path d="M230 135 318 285H142Z" stroke-width="8"/>
 <path d="M230 201 238 222 260 230 238 238 230 259 222 238 200 230 222 222Z" fill="currentColor"/>
 </svg>`;

export class OrbView {
  private mode:Mode='set';
  private family:Family|'all'='all';
  private page=0;
  private target=-1;
  private select(mode:Mode, family:Family|'all'='all',target=-1) {
    this.mode=mode; this.family=family; this.page=0; this.target=target;
  }
  pageHtml(p:Profile,{button,open}:Controls) {
    if(p.level<orbUnlock) return `<section class="ob-sealed">${compass}<div>
      ${orbIcon('combo',6)}${orbIcon('damage',9)}${orbIcon('sturdy',3)}</div>
      <h2>${lock()} 角色 20 级开放宝珠</h2>
      <p>解锁 5 个初始孔位，领取 6 颗宝珠。<br>镶嵌属性宝珠提升能力，攻击和防御宝珠可在战斗中触发。</p>
      ${meter(p.level,orbUnlock)}<b>距离解锁还差 ${orbUnlock-p.level} 级</b></section>`;
    const b=p.orbs??firstBoard(), mode=this.mode, count=b.slots.filter(Boolean).length;
    const byId=new Map(b.items.map(o=>[o.id,o]));
    const ring=sockets.map((family,i)=>{
      const [x,y]=inlay(i);
      const locked=i>=b.open, next=i===b.open, o=byId.get(b.slots[i]!);
      const label=locked?(next?'开孔进度 '+pct(b)+'%':'尚未开孔'):o?labelOf(o):orbFamilies[family]+'孔';
      const mark=locked?lock():o?orbIcon(o.kind,o.level):'<i>＋</i>';
      return `<div class="ob-seat" data-family="${family}" style="left:${x}px;top:${y}px">
      ${button(`<span>${mark}</span><b>${locked&&!next?'':label}</b>`,()=>{
        if(locked) return open({page:'drill'});
        if(o) return open({page:mode==='level'?'level':'item',id:o.id});
        this.select('set',family,i); open();
      },'ob-slot'+(locked?' sealed':'')+(o?' filled':'')+(next?' next':''),label+' · 第'+(i+1)+'孔',false,i===this.target&& !o)}</div>`;
    }).join('');
    const ahead=drillNeed(b);
    const left=`<div class="ob-wheel">${compass}${ring}
      ${button(`<b>已镶嵌 ${count}/${b.open}</b> <i>›</i>`,()=>open({page:'stats'}),'ob-summary','查看宝珠加成')}
      ${button(orbIcon('burst',9)+'<b>获取</b>'+(dailyReady(b)?'<em></em>':''),()=>open({page:'daily'}),'ob-daily','获取宝珠')}
      <div class="ob-tools"><div><span>${drillIcon} 钻头 <b>${b.drills}</b></span><span>${dustIcon} 珠尘 <b>${b.essence}</b></span></div>
      ${ahead?`<div class="ob-line">第 ${b.open+1} 孔 ${meter(b.progress,ahead)}<strong>${pct(b)}%</strong></div>`:'<strong>12 个孔位已全部开启</strong>'}
      ${button(drillIcon+(ahead?'开孔':'提炼'),()=>open({page:'drill'}),'inv-action inv-orange ob-drill',ahead?'开孔':'提炼钻头')}</div>
      </div>`;
    const rail=(Object.keys(tabs) as Mode[]).map(key=>button(
      `<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="3"><path d="${tabSigns[key]}"/></svg>
        <span>${tabs[key]}</span>`,()=>{this.select(key);open();},'ob-tab',tabs[key],false,key===mode)).join('');
    if(mode==='fuse') {
      const recipe=(kind:RecipeKind)=>{
        const v={page:'fuse',kind} as const, {first,second}=fusionChoices(b,v);
        const ready=Number(!!first)+Number(!!second);
        const status=ready===2?'可进阶':ready+'/2';
        return button(`${orbIcon(kind,orbFusionStart)}<b>${orbTypes[kind].name}</b>
          <small>${recipeText(kind)}</small><em>${status}</em>`,()=>open(v),
          'ob-recipe'+(ready===2?' ready':''),orbTypes[kind].name+' · '+recipeText(kind)+' · '+status);
      };
      return left+`<div class="ob-right"><div class="ob-bag ob-recipes">
        <header>双属性宝珠<small>两颗材料均需达到 ${orbFusionLevel} 级</small></header>
        <div class="ob-pairs">${recipeKinds.filter(isDual).map(recipe).join('')}</div>
        <header>进阶宝珠<small>消耗两颗双属性宝珠</small></header>
        <div class="ob-advanced">${recipeKinds.filter(k=>!isDual(k)).map(recipe).join('')}</div>
        <small>点配方选择材料。成品从 ${orbFusionStart} 级起，可升至 ${orbMax} 级。</small>
        </div><nav>${rail}</nav></div>`;
    }
    const book=mode==='book', display=book?orbBook.map((kind,i)=>({kind,id:-i,level:orbMax,locked:false,xp:0})):
      b.items.filter(o=>mode==='level'||!b.slots.includes(o.id));
    const list=display.filter(o=>this.family==='all'||orbTypes[o.kind].family===this.family);
    const pages=Math.max(1,Math.ceil(list.length/20));
    this.page=Math.min(this.page,pages-1);
    const cells=list.slice(this.page*20,this.page*20+20).map(o=>{
      const spec=orbTypes[o.kind], equipped=b.slots.includes(o.id);
      const page=mode==='set'||mode==='book'?'item':mode;
      return button(`<i class="ob-family ${spec.family}">${typeLabel(o.kind)[0]}</i>
        ${orbIcon(o.kind,o.level)}
        ${equipped?'<em>镶</em>':o.locked?lock():''}
        <b>${book?spec.name:labelOf(o)}</b>`,()=>open(book?{page:'book',kind:o.kind,level:minLevel(o.kind)}:{page,id:o.id}),
        'ob-cell tier'+orbTier(o.level), (book?spec.name:labelOf(o))+' · '+typeLabel(o.kind)+'宝珠');
    });
    const filters=(['all','stat','offense','guard'] as const).map(k=>button(k==='all'?'全部':orbFamilies[k],
      ()=>{this.select(mode,k);open();},'ob-filter','',false,this.family===k)).join('');
    const hint={set:'选择宝珠进行镶嵌',level:'注入珠尘，最高 21 级',salvage:'分解闲置宝珠获得珠尘',book:'点击查看各等级效果'}[mode];
    return left+`<div class="ob-right"><div class="ob-bag">
      <div class="ob-filters">${filters}<b>${book?'图鉴 '+list.length:b.items.length+' / '+orbCapacity}</b></div>
      <div class="ob-grid">${cells.join('')}${'<span></span>'.repeat(20-cells.length)}
        ${cells.length?'':button('暂无可选宝珠 · 去获取 ›',()=>open({page:'daily'}),'ob-empty')}</div>
      <div class="ob-pages"><small>${hint}</small>
      ${button('◀',()=>{this.page--;open();},'ob-page','上一页',!this.page)}
        <b>${this.page+1} / ${pages}</b>
      ${button('▶',()=>{this.page++;open();},'ob-page','下一页',this.page+1>=pages)}</div>
      </div><nav>${rail}</nav></div>`;
  }

  dialog(p:Profile,v:OrbDialog,{button,open,send,visit}:Controls):string {
    const b=p.orbs??firstBoard();
    const action=(name:string,run:()=>void,tone='orange',disabled=false)=>
      button(name,run,'inv-action inv-'+tone,'',disabled);
    const actions=(...list:string[])=>'<div class="inv-actions">'+list.join('')+'</div>';
    const cancel=action('取消',()=>open(),'cream');
    const get=action('获取途径',()=>open({page:'daily'}),'teal');
    const recipes=()=>{this.select('fuse');open();};
    if(v.page==='fuse') return fusionDialog(b,v,{button,open,send},recipes);
    if(v.page==='drill') {
      const cost=drillNeed(b), n=Math.min(b.drills,cost-b.progress);
      if(!cost) return title('提炼钻头')+`<div class="ob-opening">${drillIcon}<div>已开启全部 12 个孔位<br>
        持有 <strong>${b.drills}</strong> 把钻头，每把可提炼 <strong>${drillEssence}</strong> 珠尘</div></div>
        <small>${b.drills?'全部提炼可获得 '+b.drills*drillEssence+' 珠尘。':''}提炼后钻头消失。</small>`+
        actions(get,action('提炼 1 把',()=>send({type:'orbs',op:'recycle',count:1}),'teal',!b.drills),
          b.drills>1?action('全部提炼',()=>send({type:'orbs',op:'recycle',count:b.drills})):'');
      return title('开孔')+`<div class="ob-opening">${drillIcon}<div><b>第 ${b.open+1} 孔 · ${orbFamilies[sockets[b.open]!]}孔</b>
        <div>${meter(b.progress,cost)}<strong>${pct(b)}%</strong></div></div></div>
        <p>持有 <strong>${b.drills}</strong> 把开孔钻头，还需投入 <strong>${cost-b.progress}</strong> 把。<br>进度永久保留，达到 100% 自动开孔。</p>
        <div class="ob-road">${drillCostsHtml(b)}</div>`+
        actions(get,action('投入 1 把',()=>send({type:'orbs',op:'drill',count:1}),'teal',!n),
          n===1?'':action(n?'投入 '+n+' 把':'钻头不足',()=>send({type:'orbs',op:'drill',count:n}),'orange',n<=1));
    }
    if(v.page==='daily') return title('获取途径')+`<div class="ob-sources">
        <article>${orbIcon('combo',3)}<div><b>星辉礼 · 每日活动</b>${rewardText('daily')}</div>
        ${action(dailyReady(b)?'领取':'已领取',()=>send({type:'orbs',op:'daily'}),'orange',!dailyReady(b))}</article>
        <article>${orbIcon('hp',1)}<div><b>任务完成后手动领取</b>每项奖励 ${rewardText('quest')}</div>
        ${button('任务',()=>visit?.('quests'),'inv-action inv-teal ob-quests')}</article>
        <article>${drillIcon}<div><b>正式副本通关</b>按难度获得 1～2 颗宝珠、1～3 把钻头和珠尘</div>
        ${action('冒险',()=>visit?.('adventure'),'teal')}</article>
        <article>${dustIcon}<div><b>分解与提炼</b>分解闲置宝珠。道具栏每颗赤焰宝珠可提炼 ${rubyEssence} 珠尘，开满孔后每把钻头可提炼 ${drillEssence} 珠尘。</div></article>
        <article>${orbIcon('attackDamage',orbFusionStart)}<div><b>双属性与进阶</b>两颗指定的 17 级宝珠合成 3 级成品，再用珠尘升至 21 级。</div>
        ${action('配方',recipes,'teal')}</article>
      </div><small>每日零点刷新（北京时间） · 仓库满时新获得的宝珠自动转为珠尘</small>`;
    if(v.page==='stats') {
      const worn=b.items.filter(o=>b.slots.includes(o.id)), totals=orbStats(p);
      const lines=orbKinds.map(kind=>{
        const def=orbTypes[kind], found=worn.filter(o=>o.kind===kind||orbParts(o).some(([stat])=>stat===kind));
        if(!found.length) return '';
        const value=def.family==='stat'?'+'+totals[kind as keyof typeof totals]:found.map(o=>o.level+'级').join('、');
        return `<span>${orbIcon(kind,Math.max(...found.map(o=>o.level)))}${def.name} <b>${value}</b></span>`;
      }).join('');
      return title('宝珠加成')+`<div class="ob-bonus">${lines}</div>
        <p>${!lines?'暂无镶嵌宝珠。<br>':''}9 个属性孔 · 1 个攻击孔 · 2 个防御孔<br>同名属性最多 3 颗，同名防御宝珠共用冷却。<br>
        ${p.pack.studies.jewel?'旧版赤焰宝珠保留攻击 +'+p.pack.studies.jewel+'。':''}</p>`;
    }
    if(v.page==='book') {
      const {kind,level}=v, spec=orbTypes[kind];
      const stage=orbStages.filter(n=>n>=minLevel(kind));
      return title(spec.name+' · '+typeLabel(kind)+'宝珠')+
        `<div class="ob-evolution">${stage.map(n=>button(orbIcon(kind,n)+'<b>'+n+' 级</b>',
          ()=>open({...v,level:n}),'ob-stage','查看 '+n+' 级',false,orbTier(level)===orbTier(n))).join('')}</div>
        <div class="ob-pages">${button('◀',()=>open({...v,level:level-1}),'ob-page','上一级',level===minLevel(kind))}
        <b>${level} 级</b>${button('▶',()=>open({...v,level:level+1}),'ob-page','下一级',level===orbMax)}</div>
        <p>${spec.describe(level)}</p><small>${level===orbMax?'已满级':'升至 '+(level+1)+' 级需要 '+orbNext(v)+' 珠尘'}
        ${isRecipe(kind)?'<br>进阶材料 · '+recipeText(kind)+'，各 17 级起':''}</small>`+
        actions(get,isRecipe(kind)?action('查看配方',()=>open({page:'fuse',kind})):action('进阶配方',recipes));
    }
    if(!('id' in v)) return '';
    const o=b.items.find(it=>it.id===v.id);
    if(!o) return title('宝珠已变动')+cancel;
    const spec=orbTypes[o.kind], worn=b.slots.includes(o.id), need=orbNext(o);
    const header=`<div class="ob-detail tier${orbTier(o.level)}">${orbIcon(o.kind,o.level)}
      <div><h2>${spec.name} ${o.level}级</h2><span>${typeLabel(o.kind)}宝珠 · 编号 ${o.id}${worn?' · 已镶嵌':''}</span>
      ${need?meter(o.xp,need):'<b>已满级</b>'}</div>
      ${button(lock(!o.locked)+'<small>'+(o.locked?'已锁定':'锁定')+'</small>',()=>send({type:'orbs',op:'lock',id:o.id}),'ob-key',o.locked?'解锁宝珠':'锁定宝珠',false,o.locked)}
      </div><p class="ob-effect">${spec.describe(o.level)}</p>`;
    if(v.page==='level') {
      const canFuse=recipeKinds.some(k=>orbRecipes[k].needs.some(need=>matchesIngredient(o.kind,need)));
      const toRecipe=canFuse?action('进阶配方',recipes,'cream'):'';
      if(!need) return header+actions(toRecipe,action('已满级',()=>open()));
      const spend=Math.min(need-o.xp,b.essence);
      return header+`<div class="ob-up">${orbIcon(o.kind,o.level+1)}<div><b>升至 ${o.level+1} 级</b>${spec.describe(o.level+1)}</div></div>
        <span class="ob-balance">${dustIcon} 持有珠尘 ${b.essence}　下一级还需 ${need-o.xp}</span>
        <small>升至 ${orbMax} 级还需 ${orbRemaining(o)} 珠尘。${canFuse?'17 级起可作为进阶材料。':''}</small>`+
        actions(get,toRecipe,action(!spend?'珠尘不足':spend+o.xp===need?'升级 · '+spend:'注入 '+spend+' 珠尘',
          ()=>send({type:'orbs',op:'level',id:o.id}),'orange',!spend));
    }
    if(v.page==='salvage') return header+`<p>分解可得 <strong>${orbSalvage(o)}</strong> 珠尘，此操作无法撤销。</p>`+
      actions(cancel,action(o.locked?'请先解锁':'确认分解',()=>send({type:'orbs',op:'salvage',id:o.id}),'red',o.locked||worn));
    const set=(slot:number)=>{this.target=-1;send({type:'orbs',op:'set',id:o.id,slot});};
    const fullType=spec.family==='stat' && b.items.filter(it=>it.kind===o.kind&&b.slots.includes(it.id)).length>=3;
    if(v.page==='replace') {
      const choices=b.slots.map((id,i)=>{
        if(sockets[i]!==spec.family||i>=b.open) return '';
        const piece=b.items.find(it=>it.id===id);
        return piece&&(!fullType||piece.kind===o.kind)?button(orbIcon(piece.kind,piece.level)+labelOf(piece),()=>set(i),'ob-replace','替换'+labelOf(piece)):'';
      });
      return header+'<small>请选择要替换的宝珠，原宝珠将返回仓库。</small><div class="ob-swap">'+choices.join('')+'</div>';
    }
    const chosen=this.target;
    const dest=fullType?-1:chosen>=0&&chosen<b.open&&!b.slots[chosen]&&sockets[chosen]===spec.family?chosen:free(b,spec.family);
    return header+actions(action('升级',()=>open({page:'level',id:o.id}),'teal'),
      worn?action('卸下',()=>send({type:'orbs',op:'remove',id:o.id})):
      dest>=0?action('镶嵌',()=>set(dest)):action('选择替换',()=>open({page:'replace',id:o.id})));
  }
}
function fusionDialog(b:OrbBoard,v:FusionDialog,{button,open,send}:Controls,recipes:()=>void) {
  const {kind}=v, recipe=orbRecipes[kind];
  const {first,second,left,right}=fusionChoices(b,v);
  const ready=first&&second, confirming=!!ready&&v.confirm;
  const chosen={...v,first:first?.id,second:second?.id};
  const refund=first&&second?fusionRefund(first)+fusionRefund(second):0;
  const used=new Set([first?.id,second?.id]);
  const cards=recipe.needs.map((need,i)=>{
    const o=i?second:first, options=i?right:left;
    const requirement=ingredientName(need)+' · '+orbFusionLevel+' 级起';
    if(o) {
      const index=options.indexOf(o);
      const cycle=()=>{
        const next=options[(index+1)%options.length]!;
        open(i?{...chosen,second:next.id}:{...chosen,first:next.id});
      };
      return `<article><small>${requirement}</small>
        <div>${orbIcon(o.kind,o.level)}<b>${labelOf(o)}<small>编号 ${o.id}</small></b></div>
        ${!confirming&&options.length>1?button('切换材料 '+(index+1)+'/'+options.length,cycle,'ob-choice'):
          '<small>'+orbStatText(o)+'</small>'}</article>`;
    }
    const candidate=b.items.filter(it=>!used.has(it.id)&&matchesIngredient(it.kind,need))
      .sort((x,y)=>y.level-x.level)[0];
    let go:OrbDialog={page:'daily'}, text='去获取';
    if(candidate) {
      used.add(candidate.id);
      const worn=b.slots.includes(candidate.id);
      text=worn?'去卸下':candidate.locked?'去解锁':'去升级';
      go={page:worn||candidate.locked?'item':'level',id:candidate.id};
    } else if(need==='anyDual'||isRecipe(need)) {
      if(need!=='anyDual') go={page:'fuse',kind:need};
      text='查看配方';
    }
    const sample=need==='anyDual'?'attackDamage':need;
    return `<article class="missing"><small>${requirement}</small>
      <div>${orbIcon(candidate?.kind??sample,candidate?.level??orbFusionLevel)}
        <b>${candidate?labelOf(candidate):'缺少材料'}<small>${candidate?'编号 '+candidate.id:'尚未持有'}</small></b></div>
      ${button(text,!candidate&&need==='anyDual'?recipes:()=>open(go),'ob-choice')}</article>`;
  }).join('');
  const submit=()=>{
    if(!first||!second) return;
    if(confirming) send({type:'orbs',op:'fuse',result:kind,id:first.id,partner:second.id});
    else open({...chosen,confirm:true});
  };
  const preview=(level:number)=>orbStatText({kind,level});
  return title((confirming?'确认进阶':'宝珠进阶')+' · '+recipe.name)+
    `<div class="ob-materials">${cards}</div>
    <div class="ob-up ob-result">${orbIcon(kind,orbFusionStart)}<div>
      <b>${typeLabel(kind)}宝珠 · ${recipe.name} ${orbFusionStart} 级</b>
      成品效果　${preview(orbFusionStart)}<br>升至 ${orbMax} 级　${preview(orbMax)}</div></div>
    <p class="ob-warning">${confirming?'<strong>以上两颗宝珠将被消耗，无法撤销。</strong>':'材料需解锁并卸下，成品自动锁定。'}
      <br>${refund?'退回 17 级后投入的 '+refund+' 珠尘。':'进阶后从 3 级开始，消耗珠尘可继续升级。'}</p>
    <div class="inv-actions">
      ${button(confirming?'返回选择':'取消',()=>open(confirming?{...chosen,confirm:false}:undefined),'inv-action inv-cream')}
      ${button(!ready?'材料不足':confirming?'确认消耗':'核对材料',submit,'inv-action '+(confirming?'inv-red':'inv-orange'),'',!ready)}
    </div>`;
}
function drillCostsHtml(b:OrbBoard) {
  return drillCosts.map((n,i)=>`<span class="${i+initialHoles===b.open?'current':''}"><b>${i+initialHoles+1} 孔</b>${i+initialHoles<b.open?'已开启':n+' 把'}</span>`).join('');
}
