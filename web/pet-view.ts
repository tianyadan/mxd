import { petClothes, petSkills, eggInfo, type PetAction } from '../assets/scripts/online/pets';
import { limits, pets, petStats, starCost, type PetState, type Profile, type ProfileAction } from '../assets/scripts/online/progression';
import { qualityColors, type Quality } from '../assets/scripts/online/progression-data';
import { agilityScale } from '../assets/scripts/online/combat';
import { owned, type StockRow } from '../assets/scripts/online/market';
import {
  petBase, petGear, petGearNames, petGearSlots, petQuality, petRanges, petStage, petXpNeeded,
  type PetGearSlot,
} from '../assets/scripts/online/pet-growth';
import { petMotion } from './pet-motion';
import { petArt } from './pet-art';

interface PetUI {
  button:(content:string,action:()=>void,css:string,label?:string,disabled?:boolean,selected?:boolean,grade?:{quality:Quality})=>string;
  order:(title:string,description:string,action:ProfileAction,charges:[string,number,number][])=>void;
  perform:(action:ProfileAction)=>void;
  refresh:()=>void;
}
const statNames={attack:'攻击',defense:'防御',agility:'敏捷',luck:'幸运',hp:'生命'};
const tabs={growth:'养成',star:'升星',skills:'技能',gear:'装备'};
const art=(path:string)=>`<img alt="" draggable="false" src="/game-art/${path}.webp">`;
const portrait=(id:string,level:number)=>art(petArt({pet:id,petLevel:level}));
const species=(id:string)=>pets.find(p=>p.id===id)!;
const keys=<T extends object>(dict:T)=>Object.keys(dict) as (keyof T)[];
const rank=(n:number)=>`<span class="pn-stars" aria-label="${n}星">${Array.from({length:limits.stars},(_,i)=>
  `<i class="${i<n?'':'inv-faded'}">${art('ui/star')}</i>`).join('')}</span>`;
const grade=(quality:Quality)=>`<span class="inv-grade" style="--inv-grade:${qualityColors[quality]}">${quality}</span>`;
const difference=(n:number)=>n?`<b class="${n>0?'inv-green':'inv-short'}">${n>0?'+':''}${n}</b>`:'—';
const skillIcons={heal:'market/xp1',damage:'market/smith-bird',ward:'market/smith-shell',
  rage:'market/smith-tiger',cleanse:'market/smith-spirit',ram:'market/smith-dragon'};

export class PetView {
  private id='';
  private tab:keyof typeof tabs='growth';
  private preview=0;
  private slot:PetGearSlot='hat';

  select(id:string,tab=this.tab) {
    this.id=id;
    this.tab=tab;
    this.preview=0;
  }

  success(p:Profile,before:Profile,action:PetAction) {
    switch(action.op) {
      case 'hatch': {
        const info=eggInfo(action.id), previous=before.pets[info.pet];
        this.select(info.pet,'growth');
        const name=species(info.pet).name;
        return previous?`${name} · ${p.pets[info.pet]!.stars} 星　获得碎片 × ${5*Math.min(previous.stars,info.stars)}`
          :`孵化成功 · ${name} ${info.stars} 星`;
      }
      case 'wash': return '洗髓完成，请选择保留或替换';
      case 'keep': return '已保留原属性';
      case 'accept': return '已替换基础属性';
      case 'buy': return '装备已解锁并嵌入';
      case 'wear': return '装备已嵌入';
      case 'remove': return '已取下装备';
    }
  }

  hatch(p:Profile,row:StockRow,order:PetUI['order']) {
    const id=row.key.slice(4), {pet,stars}=eggInfo(id), prev=p.pets[pet];
    const message=prev?`保留 Lv.${prev.level}、${Math.max(prev.stars,stars)} 星的${species(pet).name}及已有装备，获得 ${5*Math.min(prev.stars,stars)} 枚绑定碎片。`
      :'孵化后可在宠物背包中培养伙伴、设置出战。';
    order('确认孵化',`消耗 1 枚 ${stars} 星${species(pet).name}宠物蛋。<br>${message}`,
      {type:'petCare',op:'hatch',id,bound:row.bound},[]);
  }

  page(p:Profile,ui:PetUI) {
    const list=pets.filter(s=>p.pets[s.id]);
    if(!list.length) {
      return `<div class="pn-empty">${art('ui/star')}<h2>还没有宠物</h2>
        <p>获得宠物蛋后，在「背包 · 道具」中使用即可孵化。</p></div>`;
    }
    if(!p.pets[this.id]) this.select(p.pet||list[0]!.id,'growth');
    const {button,refresh}=ui, id=this.id, pet=p.pets[id]!, item=species(id), active=p.pet===id;
    const shelf=list.map(s=>{
      const buddy=p.pets[s.id]!, quality=petQuality(s.id,petBase(s.id,buddy));
      return button(`${portrait(s.id,buddy.level)}<span>${s.name}<small>Lv.${buddy.level}</small></span>
        ${s.id===p.pet?'<i>战</i>':''}${buddy.pendingBase?'<em>待选</em>':''}`,()=>{
          this.select(s.id,buddy.pendingBase?'growth':this.tab);refresh();
        },'pn-buddy',`${s.name}，${quality}，${buddy.level} 级${s.id===p.pet?'，出战中':''}${buddy.pendingBase?'，洗髓待选':''}`,false,id===s.id,{quality});
    }).join('');
    const {level,stars,xp}=pet, needed=petXpNeeded(level), stage=petStage(level);
    const join=button(active?'休息':'出战',()=>ui.perform({type:'equip',kind:'pet',id:active?'':id}),
      'inv-action '+(active?'inv-teal':'inv-orange'));
    const nav=keys(tabs).map(k=>button(tabs[k],()=>{this.tab=k;refresh()},
      'inv-sub',tabs[k],false,this.tab===k)).join('');
    const content=this.tab==='growth'?this.growth(p,ui):this.tab==='star'?this.star(p,ui):
      this.tab==='skills'?this.skills(pet):this.equipment(p,ui);
    return `<div class="pn-left"><div class="pn-shelf">${shelf}</div>
      <div class="pn-stage">
        <div class="inv-title">${grade(petQuality(id,petBase(id,pet)))}${item.name}</div>
        <strong>第 ${stage} 阶 · ${stage===3?'等级上限 Lv.'+limits.petLevel:'Lv.'+stage*20+' 进化'}</strong>
        <div class="pn-portrait">${petMotion(id,false,'',level)}</div>
        ${rank(stars)}
        <div class="pn-level"><span>Lv.${level}</span><div class="inv-meter"><i style="width:${needed?100*xp/needed:100}%"></i>
          <b>${needed?'经验 '+xp+' / '+needed:'已满级'}</b></div></div>
        <div class="inv-actions">${join}</div>
      </div></div>
      <div class="inv-panel pn-panel"><div class="inv-strip">${nav}</div>${content}</div>`;
  }

  private growth(p:Profile,ui:PetUI) {
    const id=this.id, pet=p.pets[id]!, base=petBase(id,pet), next=pet.pendingBase;
    if(next) {
      const ranges=petRanges(id);
      return `<div class="pn-rank"><b>洗髓预览</b>${grade(petQuality(id,base))} → ${grade(petQuality(id,next))}</div>
        <div class="pn-stats"><div><b>属性</b><b>初始范围</b><b>原属性</b><b>新属性</b><b>变化</b></div>
        ${keys(statNames).map(key=>`<div><span>${statNames[key]}</span><span>${ranges[key].join('～')}</span>
          <b>${base[key]}</b><b>${next[key]}</b>${difference(next[key]-base[key])}</div>`).join('')}</div>
        <div class="inv-info">替换后新属性和品质生效，保留原属性会放弃本次结果。</div>
        <div class="inv-actions">
          ${ui.button('保留原属性',()=>ui.perform({type:'petCare',op:'keep',id}),'inv-action inv-teal')}
          ${ui.button('替换为新属性',()=>ui.perform({type:'petCare',op:'accept',id}),'inv-action inv-orange')}</div>`;
    }
    const totals=petStats(id,pet), gear=petGear(pet);
    const equipped=petClothes.filter(c=>gear[c.slot]===c.id);
    const pills=owned(p,'petPill');
    const wash=ui.button('洗髓',()=>ui.order('确认洗髓',
      `为${species(id).name}重新随机初始属性。可对比新旧属性后决定是否替换，保留原属性也会消耗洗髓丹。`,
      {type:'petCare',op:'wash',id},[['洗髓丹',pills,1]]),'inv-action inv-orange','洗髓',!pills);
    return `<div class="pn-rank"><b>当前属性</b>${species(id).description}</div>
      <div class="pn-stats"><div><b>属性</b><b>初始</b><b>当前</b><b>装备</b><b>出战加成</b></div>
      ${keys(statNames).map(key=>{
        const bonus=equipped.reduce((n,c)=>n+(c.stats[key]??0),0);
        return `<div><span>${statNames[key]}</span><span>${base[key]}</span><b>${totals[key]}</b>
          <span>+${bonus}</span><strong>+${(Math.floor(totals[key]/5)+bonus)*(key==='agility'?agilityScale:1)}</strong></div>`;
      }).join('')}</div>
      <div class="inv-info">出战加成 = 当前属性 × 20%（向下取整）+ 装备加成。<br>敏捷按角色面板数值显示。</div>
      <div class="pn-row">${art('market/pet-pill')}<span><b>洗髓丹 × ${pills}</b>
        <small>${pills?'每次消耗 1 颗，可预览新属性再决定':'可在农场兑换或商城购买'}</small></span>${wash}</div>`;
  }

  private star(p:Profile,ui:PetUI) {
    const id=this.id, pet=p.pets[id]!, item=species(id);
    const stars=pet.stars, n=this.preview||Math.min(stars+1,limits.stars);
    const totals=petStats(id,pet), preview=petStats(id,{...pet,stars:n});
    const cost=starCost(stars), held=p.shards[id]??0, active=pet.active===stars;
    const craft=ui.button(!cost.shards?'已满星':'升至 '+(stars+1)+' 星',()=>ui.order('确认升星',
      item.name+'　'+stars+' 星 → '+(stars+1)+' 星。升星后可激活新的图鉴加成。',
      {type:'star',id},[[item.name+'碎片',held,cost.shards],['金币',p.gold,cost.gold]]),
      'inv-action inv-orange','',!cost.shards||p.gold<cost.gold||held<cost.shards);
    const activate=ui.button(active?'已激活':'激活图鉴',()=>ui.perform({type:'activate',kind:'pet',id}),
      'inv-action inv-teal','',active);
    return `<div class="pn-rank"><b>星级预览</b>${Array.from({length:limits.stars},(_,i)=>ui.button((i+1)+' 星',()=>{
      this.preview=i+1;ui.refresh();
    },'inv-sub','预览'+(i+1)+'星',false,i+1===n)).join('')}</div>
      <div class="pn-stats"><div><b>属性</b><b>当前值</b><b>${n} 星预览</b><b>变化</b><b>每级成长</b></div>
        ${keys(statNames).map(key=>`<div><span>${statNames[key]}</span><span>${totals[key]}</span><b>${preview[key]}</b>
          ${difference(preview[key]-totals[key])}<span>${(item.growth[key]*(9+n)/10).toFixed(2)}</span></div>`).join('')}</div>
      <div class="pn-row"><span><b>图鉴 · 已激活 ${pet.active} 星</b><small>${item.bonus}</small></span>${activate}</div>
      <div class="pn-row"><span><b>${item.name}碎片　${held}${cost.shards?' / '+cost.shards:''}</b>
        <small>${!cost.shards?'已达到最高星级':'升星消耗 '+cost.gold+' 金币 · 重复孵化可得碎片'}</small></span>${craft}</div>`;
  }

  private skills(pet:PetState) {
    const {level,stars}=pet;
    return petSkills(this.id,level,stars).map(skill=>{
      const {effect}=skill, unlocked=level>=skill.level, active=effect==='shell';
      return `<div class="pn-row pn-skill ${unlocked?'':'sealed'}">
        ${active?portrait(this.id,level):art(skillIcons[effect])}
        <span><b>${skill.name}</b><em>${active?'主动':'被动'}</em>
          <small>${skill.description}</small></span>
        <em>${unlocked?'已解锁':'Lv.'+skill.level+' 解锁'}</em></div>`;
    }).join('');
  }

  private equipment(p:Profile,ui:PetUI) {
    const id=this.id, gear=petGear(p.pets[id]!);
    const slots=petGearSlots.map(slot=>{
      const worn=petClothes.find(c=>c.id===gear[slot]);
      return ui.button(`${gearIcon(slot)}<span><b>${petGearNames[slot]}</b>
        <small>${worn?.name??'未嵌入'}</small>${worn?`<strong>${worn.bonus}</strong>`:''}</span>`,
        ()=>{this.slot=slot;ui.refresh()},'pn-fit',petGearNames[slot],false,this.slot===slot);
    }).join('');
    const choices=petClothes.filter(c=>c.slot===this.slot).map(c=>{
      const worn=gear[this.slot]===c.id, unlocked=p.petClothes?.includes(c.id);
      const fit=()=> {
        if(worn) return ui.perform({type:'petCare',op:'remove',id,slot:c.slot});
        if(unlocked) return ui.perform({type:'petCare',op:'wear',id,clothes:c.id});
        ui.order('购买并嵌入',c.name+' · '+c.bonus+'。所有宠物共享，永久有效。',
          {type:'petCare',op:'buy',id,clothes:c.id},[['金币',p.gold,c.price]]);
      };
      const label=worn?'取下':!unlocked?'购买并嵌入':gear[c.slot]?'替换':'嵌入';
      return `<div class="pn-row"><span><b>${c.name}</b>　${c.bonus}</span>
        <small>${worn?'已嵌入':unlocked?'已拥有':c.price+' 金币'}</small>
        ${ui.button(label,fit,'inv-action '+(worn?'inv-teal':'inv-orange'),label+c.name)}</div>`;
    }).join('');
    return `<div class="pn-wardrobe">${slots}</div>${choices}
      <div class="inv-info">装备永久共享，出战时提供属性加成，不改变宠物外观。</div>`;
  }
}

// Slot emblems stay the same when replacing equipment, just like the pet's portrait.
function gearIcon(slot:PetGearSlot) {
  const paths={
    hat:`<path fill="#f7ac35" d="M11 48 5 18l16 12 11-20 11 20 16-12-6 30Z"/>
      <path fill="#ffea7e" d="M10 43h44v9H10z"/><path fill="#5ae6e1" d="m32 23 7 8-7 9-7-9Z"/>`,
    clothes:`<path fill="#48c2b6" d="M20 9q12 15 24 0l15 12-8 13-6-4v24H19V30l-6 4-8-13Z"/>
      <path d="M20 9q12 28 24 0M19 46h26" fill="none"/><circle cx="32" cy="32" r="5" fill="#ffdd77"/>`,
    weapon:`<g transform="rotate(45 32 32)"><rect x="26" y="4" width="12" height="56" rx="4" fill="#f3663a"/>
      <path fill="#ffdf70" d="M24 2h16v13H24zM24 49h16v13H24z"/><path d="M26 21h12M26 43h12"/></g>`,
    necklace:`<path d="M7 12q3 28 25 28t25-28" fill="none" stroke-width="6"/>
      <path d="M7 12q3 28 25 28t25-28" fill="none" stroke="#ffd24a" stroke-width="3"/>
      <path fill="#ffe183" d="m32 28 14 14-14 16-14-16Z"/><path fill="#ff6886" d="m32 36 6 6-6 7-6-7Z"/>`,
  };
  return `<svg aria-hidden="true" viewBox="0 0 64 64" stroke="#773f20" stroke-width="3" stroke-linejoin="round">${paths[slot]}</svg>`;
}
