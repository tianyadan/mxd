import { daisyId, sorbetId } from '../assets/scripts/online/fashion';
import { dungeons, weaponTraits, petSkill } from '../assets/scripts/online/arena-data';
import { outfits, weapons, pets, offhands, qualityColors, rareDenominator, limits,
  type Quality } from '../assets/scripts/online/progression-data';
import { petStats, offhandUses, weaponStats, weaponForm, type Profile } from '../assets/scripts/online/progression';
import { genderForPart, genderForSet, starterSets, starterLook, presetLook, pieces, changePart, lookLabels,
  type LookPart, type Gender } from '../assets/scripts/online/look';
import { goods } from './catalog';
import { formName, mainArt, steps } from './weapon-forms';
import { avatarHtml } from './avatar';
import { pieceIcon } from './avatar-art';
import { petMotion } from './pet-motion';
import { safe, pic, genderIcon } from './views';

const sections={outfit:'衣服',weapon:'武器',pet:'宠物'};
const tabArt={outfit:'dock/outfit',weapon:'weapon/01-01',pet:'dock/pet'};
type Section=keyof typeof sections;
type Kind=Section|'offhand'|'starter';
interface Entry {
  kind:Kind; id:string; name:string; description:string; art:string;
  quality:Quality; owned:boolean; gender?:Gender; form?:number;
}
const categories=Object.keys(sections) as Section[];
const byId=(e:Entry)=>e.kind+'-'+e.id;
const isClothing=(e:Entry)=>e.kind==='outfit'||e.kind==='starter';
const lookOf=(e:Entry)=>e.kind==='starter'?starterLook(e.gender):presetLook(e.id);
const modes=['站姿','挥手','趴姿','头像'];
const levels=[0,5,9,limits.enhance];
const pageSize=8;

// Only read the public template and current ownership. Inspecting an entry
// never invokes purchase, activation, equip or any other profile command.
export function guideEntries(p:Profile,section:Section):Entry[] {
  if(section==='outfit'){
    const sets=outfits.map(({id,name,description}):Entry=>{
      const item=goods('outfit:'+id);
      return {id,kind:'outfit',name:item?.name??name,description:item?.description??description,
        gender:genderForSet(id),art:'costume/'+id,quality:item?.quality??'普通',owned:p.outfits.includes(id)};
    });
    const starters=(['male','female'] as const).map((gender):Entry=>({
      id:gender,kind:'starter',gender,name:starterSets[gender].name,quality:'普通',
      art:'costume/'+gender,owned:gender===p.gender,description:gender==='male'
        ? '橡果别在栗色发间，绣着金叶的披肩挡住林间晨雾。'
        : '橘花绑起卷发，花瓣裙和丝带随每一步轻轻摇曳。',
    }));
    // A spread pairs contrasting designs. Additional sets join the end.
    const first=[sorbetId,'16',daisyId,'11','24','08','21','10'];
    const featured=(e:Entry)=>first.includes(e.id)?first.indexOf(e.id):first.length;
    return sets.sort((a,b)=>featured(a)-featured(b)).concat(starters);
  }
  if(section==='weapon'){
    const result=weapons.map(({id,name,description,quality}):Entry=>{
      const item=goods('weapon:'+id), gear=p.weapons[id];
      const form=gear?weaponForm(gear):undefined;
      return {id,kind:'weapon',name:item?.name??name,description:item?.description??description,
        art:mainArt(id,form??0),quality:item?.quality??quality,owned:!!gear,form};
    });
    for(const {id,name,description} of offhands){
      const item=goods('offhand:'+id);
      result.push({id,kind:'offhand',name:item?.name??name,description:item?.description??description,
        art:'offhand/'+id,quality:item?.quality??'精良',owned:!!p.offhands[id]});
    }
    return result;
  }
  return pets.map(({id,name,description})=>({kind:'pet',id,name,description,
    art:'pet/'+id,owned:!!p.pets[id],quality:goods('egg:'+id)?.quality??'普通'}));
}

const tabs=(items:string[],current:number,key:string)=>items.map((name,i)=>
  `<button data-${key}="${i}" aria-pressed="${i===current}">${name}</button>`).join('');
const badge=(item:Entry)=>`<span class="gd-quality" style="--q:${qualityColors[item.quality]}">${item.quality}</span>`;
const stats=(values:Record<string,number>)=>Object.entries(values).map(([name,n])=>
  `<span>${name}<b>${n}</b></span>`).join('');
export function guideWeapon(id:string,step:number) {
  const index=steps[step]?step:0;
  const level=levels[index]??limits.enhance, tier=Math.max(0,index-3);
  const form=weaponForm({level,tier});
  return {art:mainArt(id,form),stats:weaponStats(id,level,tier,goods('weapon:'+id)?.weapon)};
}

function parts(p:Profile,e:Entry) {
  const look=lookOf(e);
  const base=['top','bottom','shoes'] as LookPart[];
  const list=e.kind==='starter' ? base.map(part=>({part,name:lookLabels[part],id:look[part],owned:e.owned})) :
    pieces.filter(x=>x.id===e.id && genderForPart(x.part,x.id)===e.gender).map(x=>({
      ...x,owned:p.wardrobe.includes(x.key),name:goods('piece:'+x.key)?.name??x.name,
    }));
  return `<div class="gd-parts">${list.map(row=>
    `<div>${pieceIcon(row.part,changePart(look,row.part,row.id))}
       <b>${safe(row.name)}</b><small class="${row.owned?'yes':''}">${row.owned?'已收集':'未收集'}</small></div>`).join('')}</div>`;
}

function facts(p:Profile,e:Entry,step:number) {
  const {id,kind}=e;
  if(isClothing(e)) {
    return `<p>${e.gender===p.gender?'可穿戴此款':'仅限'+starterSets[e.gender!].label+'角色穿戴'}
      · ${kind==='starter'?'初始装扮':'套装部件'}</p>${parts(p,e)}`;
  }
  if(kind==='weapon') {
    const w=weapons.find(x=>x.id===id)!;
    const drops=dungeons.filter(d=>d.rare===id);
    const entry=guideWeapon(id,step);
    const s=entry.stats;
    const source=drops.length ? drops.map(d=>d.name).join('、')+' · 翻卡 '+(100/rareDenominator)+'%' :
      id==='01'?'新手装备':goods('weapon:'+id)?.listed?'商城':'';
    return `<div class="gd-scene">
      ${pic('stage/'+(drops[0]?.art??'04')+'-1','gd-landscape')}
      <div class="gd-fighter">${pic(entry.art,'gd-held')}${avatarHtml(p.look,'prone','gd-fit')}</div>
      <span>${steps[step]} · ${formName(id,step)}</span>
      </div>
      <p>${w.style}型 · ${weaponTraits(id).angles.join('°～')}° · ${w.ultimate}</p>
      <div class="gd-values">${stats({伤害:s.damage,攻击:s.attack,防御:s.defense,敏捷:s.agility,幸运:s.luck})}</div>
      <p>图鉴加成　${w.bonus}　${p.weapons[id]?.active?'已激活':'未激活'}</p>
      ${source?`<p>${safe(source)}</p>`:''}`;
  }
  if(kind==='offhand'){
    const item=offhands.find(x=>x.id===id)!;
    const gear=p.offhands[id];
    const level=gear?.level??0;
    return `<p>副手 · ${gear?'当前':'初始'}强化 +${level}</p>
      <div class="gd-values">${stats({'每关可用次数':offhandUses(level),'强化上限':limits.offhand})}</div>
      <p>图鉴加成　${item.bonus}　${gear?.active?'已激活':'未激活'}</p>`;
  }
  const entry=pets.find(x=>x.id===id)!;
  const level=step?limits.petLevel:1;
  const s=petStats(id,{level,stars:1});
  return `<p>一星 · Lv.${level}　${petSkill(id)==='root'?'扎根 · 降低受到的伤害':'流光 · 为自己恢复生命'}</p>
    <div class="gd-values">${stats({生命:s.hp,攻击:s.attack,防御:s.defense,敏捷:s.agility,幸运:s.luck})}</div>
    <p>每级成长</p><div class="gd-values">${stats({生命:entry.growth.hp,攻击:entry.growth.attack,
    防御:entry.growth.defense,敏捷:entry.growth.agility,幸运:entry.growth.luck})}</div>
    <p>${entry.bonus}　·　暂未开放获取</p>`;
}

export class Guide {
  private section:Section='outfit';
  private profile!:Profile;
  private filter=0;
  private owned=false;
  private page=0;
  private selected='';
  private step?:number;
  private expanded=false;
  private readonly events=new AbortController();

  constructor(private panel:HTMLElement,private close:()=>void){
    const {signal}=this.events;
    panel.addEventListener('click',e=>{
      const b=(e.target as Element).closest('button');
      if(!b || b.disabled) return;
      const d=b.dataset;
      if(d.exit!==undefined) return close();
      if(d.section) {
        this.section=d.section as Section;
        this.filter=0; this.owned=false; this.reset();
      } else if(d.filter!==undefined) {this.filter=Number(d.filter);this.reset();}
      else if(d.owned!==undefined) {this.owned=!this.owned;this.reset();}
      else if(d.page!==undefined) {this.reset();this.page=Number(d.page);}
      else if(d.item) {
        if(this.selected!==d.item) this.step=undefined;
        this.selected=d.item;
        this.expanded=true;
      } else if(d.mode!==undefined) this.step=Number(d.mode);
      else if(d.expand!==undefined) this.expanded=!this.expanded;
      else return;
      this.render();
    },{signal});
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'){
        if(this.expanded){this.expanded=false;this.render();}
        else close();
      }
    },{signal});
  }
  destroy(){this.events.abort();this.panel.replaceChildren();}
  update(profile:Profile){this.profile=profile;this.render();}
  private reset(){
    this.selected='';this.page=0;this.step=undefined;this.expanded=false;
  }
  private preview(e:Entry,step:number){
    let stage,choices:string[]=[];
    if(isClothing(e)){
      choices=modes;
      stage=avatarHtml(lookOf(e),step===2?'prone':step===3?'face':'stand','gd-model',step===1?'wave':'idle');
    } else if(e.kind==='pet') {
      choices=['Lv.1','Lv.'+limits.petLevel];
      stage=petMotion(e.id);
    } else if(e.kind==='weapon') {
      const {art,stats}=guideWeapon(e.id,step);
      stage=pic(art,'gd-gear')+`<span class="gd-damage">${formName(e.id,step)}　·　伤害 ${stats.damage}</span>`;
    } else stage=pic(e.art,'gd-gear');
    return `<div class="gd-picture" data-kind="${e.kind}">
       <h2>${e.gender?genderIcon(e.gender):''}${safe(e.name)} ${badge(e)}</h2>
       <button class="gd-stage" data-expand aria-label="切换详情">${stage}</button>
       ${e.kind==='weapon'?`<div class="gd-forms" role="group" aria-label="外观预览">
          ${steps.map((label,i)=>`<button data-mode="${i}" aria-pressed="${step===i}"
            aria-current="${e.form===i}" title="${label} · ${formName(e.id,i)}">${pic(mainArt(e.id,i))}${label}</button>`).join('')}
        </div>`:`<div class="gd-mode">${tabs(choices,step,'mode')}</div>`}
      </div>
      <div class="gd-caption">${safe(e.description)}</div>
      <button data-expand class="gd-detail">${this.expanded?'返回目录':isClothing(e)?'查看部件':'查看详情'} <span>›</span></button>`;
  }

  private render(){
    const all=guideEntries(this.profile,this.section);
    const groups=this.section==='outfit'?['全部',genderIcon('male'),genderIcon('female')]:
      this.section==='weapon'?['全部','主手','副手']:['全部'];
    const filtered=all.filter(e=>(!this.owned||e.owned) && (!this.filter ||
      (e.gender??e.kind)===(this.section==='outfit'?['','male','female']:['','weapon','offhand'])[this.filter]));
    const count=Math.max(1,Math.ceil(filtered.length/pageSize));
    this.page=Math.min(this.page,count-1);
    const list=filtered.slice(this.page*pageSize,(this.page+1)*pageSize);
    const entry=list.find(e=>byId(e)===this.selected)??list[0];
    if(!entry || byId(entry)!==this.selected) {
      this.selected=entry?byId(entry):'';this.step=undefined;this.expanded=false;
    }
    const step=this.step??entry?.form??0;
    const thumbnail=(e:Entry)=>`<button class="gd-tile" data-item="${byId(e)}" style="--q:${qualityColors[e.quality]}"
      aria-pressed="${this.selected===byId(e)}" aria-label="${safe(e.name)}，${e.quality}，${e.owned?'已收集':'未收集'}">
      ${e.gender?genderIcon(e.gender):''}${e.owned?pic('ui/check','gd-check'):''}
      ${pic(e.art,'gd-thumb')}<b>${safe(e.name)}</b></button>`;
    const spread=`<div class="gd-filters">${tabs(groups,this.filter,'filter')}
      <button data-owned aria-pressed="${this.owned}"><i>${this.owned?'✓':''}</i>已收集</button></div>
      ${list.length?`<div class="gd-grid ${this.section}">${list.map(thumbnail).join('')}</div>`:
      `<div class="gd-empty">${pic('dock/sketch')}暂未收集${sections[this.section]}</div>`}
      <nav aria-label="图鉴翻页">
       <button data-page="${this.page-1}" aria-label="上一页" ${!this.page?'disabled':''}>‹</button>
       <b>${this.page+1} / ${count}</b>
       <button data-page="${this.page+1}" aria-label="下一页" ${this.page+1===count?'disabled':''}>›</button></nav>`;
    this.panel.innerHTML=`<div class="guide" role="dialog" aria-modal="true" aria-label="冒险图鉴">
      <section class="gd-book">
        <header><h1>${pic('dock/collection')}冒险图鉴</h1>
          ${categories.map(k=>`<button data-section="${k}" aria-pressed="${k===this.section}">${pic(tabArt[k])}${sections[k]}</button>`).join('')}
          <strong>已收集　${all.filter(e=>e.owned).length} / ${all.length}</strong>
          <button data-exit aria-label="关闭图鉴">${pic('ui/close')}</button>
        </header>
        <div class="gd-leaf left">${entry?this.preview(entry,step):`<div class="gd-empty">${pic('dock/collection')}冒险图鉴</div>`}</div>
        <div class="gd-spine" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        <div class="gd-leaf right">${this.expanded && entry?`
          <div class="gd-facts">
            <div class="gd-heading"><button data-expand aria-label="返回目录">‹ 目录</button><h2>${safe(entry.name)}</h2>
              <span class="${entry.owned?'yes':''}">${entry.owned?'已收集':'未收集'}</span></div>
            ${facts(this.profile,entry,step)}
          </div>`:spread}</div>
      </section></div>`;
  }
}
