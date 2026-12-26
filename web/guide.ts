import { armorBase, fashionBonus } from '../assets/scripts/online/smith';
import { visibleLook } from '../assets/scripts/online/suits';
import { daisyId, sorbetId, isStarSet, starShelf, summerShelf } from '../assets/scripts/online/fashion';
import { dungeons, weaponTraits } from '../assets/scripts/online/arena-data';
import { outfits, weapons, pets, offhands, offhandHeal, qualityColors, rareDenominator, limits,
  type Quality } from '../assets/scripts/online/progression-data';
import { stats as playerStats, petStats, offhandUses, weaponStats, weaponForm, type Profile } from '../assets/scripts/online/progression';
import { genderForPart, genderForSet, starterSets, starterLook, presetLook, pieces, isOutfitOnlyPart, changePart, ownsClothes, hairSlots,
  type Gender } from '../assets/scripts/online/look';
import { recipes } from '../assets/scripts/online/pack';
import { goods } from './catalog';
import { formName, mainArt, steps } from './weapon-forms';
import { palette } from './projectile';
import { avatarHtml } from './avatar';
import { hairIcon, pieceIcon } from './avatar-art';
import { petMotion } from './pet-motion';
import { petArt } from './pet-art';
import { petStage, petQuality, petBase } from '../assets/scripts/online/pet-growth';
const evolutionLevels=[1,20,40] as const;
import { previewWeapon } from './weapon-preview';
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
const previewScenes:Record<string,string>={
  '11':'09','12':'10','13':'18','14':'26','15':'15','16':'14','17':'12',
  '18':'20', '19':'01',
};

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
    const first=[...starShelf,...summerShelf,sorbetId,'16',daisyId,'11','24','08','21','10'];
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
    for(const {id,name,description,quality} of offhands){
      const item=goods('offhand:'+id);
      result.push({id,kind:'offhand',name:item?.name??name,description:item?.description??description,
        art:'offhand/'+id,quality:item?.quality??quality,owned:!!p.offhands[id]});
    }
    return result;
  }
  return pets.map(({id,name,description})=>({kind:'pet',id,name,description,
    art:petArt({pet:id,petLevel:p.pets[id]?.level}),owned:!!p.pets[id],
    form:petStage(p.pets[id]?.level??1)-1,
    quality:p.pets[id]?petQuality(id,petBase(id,p.pets[id])):'普通'}));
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
  const tune=goods('weapon:'+id)?.weapon;
  return {art:mainArt(id,form),effect:mainArt(tune?.effect??id,form,true),stats:weaponStats(id,level,tier,tune)};
}

function parts(p:Profile,e:Entry) {
  const look=lookOf(e);
  const chip=(icon:string,name:string,owned:boolean)=>
    `<div>${icon}<b>${safe(name)}</b><small class="${owned?'yes':''}">${owned?'已收集':'未收集'}</small></div>`;
  const starter=e.kind==='starter';
  const clothes=chip(pieceIcon('clothes',look),'衣服',starter?e.owned:ownsClothes(p.wardrobe,look));
  const hair=chip(hairIcon(look),'发型',starter?e.owned:hairSlots.every(slot=>
    look[slot]==='00' || p.wardrobe.includes(slot+':'+look[slot])));
  const extra=starter ? '' : pieces.filter(x=>x.id===e.id && !isOutfitOnlyPart(x.part) && genderForPart(x.part,x.id)===e.gender)
    .map(x=>chip(pieceIcon(x.part,changePart(look,x.part,x.id)),goods('piece:'+x.key)?.name??x.name,p.wardrobe.includes(x.key)))
    .join('');
  return `<div class="gd-parts">${clothes}${hair}${extra}</div>`;
}

function facts(p:Profile,e:Entry,step:number,scene:number) {
  const {id,kind}=e;
  if(isClothing(e)) {
    return `<p>${e.gender===p.gender?'可穿戴此款':'仅限'+starterSets[e.gender!].label+'角色穿戴'}
      · ${kind==='starter'?'初始装扮':'搭配部件'}</p><p>每个部位四项属性各 +${fashionBonus} · 衣帽基础护甲各 +${armorBase}</p>${parts(p,e)}`;
  }
  if(kind==='weapon') {
    const w=weapons.find(x=>x.id===id)!;
    const drops=dungeons.filter(d=>d.rare===id);
    const entry=guideWeapon(id,step);
    const s=entry.stats;
    const chance='翻卡 '+(100/rareDenominator)+'%';
    const craft=recipes.find(r=>r.kind==='weapon' && r.output===id);
    const source=id==='19'?'第一颗种子 · 首领翻卡':drops.length ? drops[0]!.name+' · '+chance :
      [id==='01'||id==='16'?'新手赠送':'',goods('weapon:'+id)?.listed?'商城':'',
        craft?craft.cost+' 枚武器碎片合成':''].filter(Boolean).join(' · ');
    const locations=drops.length>1 ? `<div class="gd-locations" role="group" aria-label="切换掉落副本场景">
        <span>掉落副本</span>
        ${drops.map((d,i)=>`<button data-scene="${i}" aria-pressed="${i===scene}">
          ${pic('stage/'+d.art+'-1')}${safe(d.name)}</button>`).join('')}
        <span>${chance}</span>
      </div>` : source?`<p>${safe(source)}</p>`:'';
    return `<div class="gd-scene">
      ${pic('stage/'+(drops[scene]?.art??previewScenes[id]??'04')+'-1','gd-landscape')}
      <div class="gd-fighter">${pic(entry.art,'gd-held')}${avatarHtml(visibleLook(p),'prone','gd-fit')}</div>
      <span>${steps[step]} · ${formName(id,step)}</span>
      </div>
      <p>${w.style}型 · ${weaponTraits(id).angles.join('°～')}° · ${w.ultimate}（${w.fork?'三叉':'单发'}）</p>
      <div class="gd-values">${stats({伤害:s.damage,攻击:s.attack,防御:s.defense,敏捷:s.agility,幸运:s.luck})}</div>
      <p>图鉴加成　${w.bonus}　${p.weapons[id]?.active?'已激活':'未激活'}</p>
      ${locations}`;
  }
  if(kind==='offhand'){
    const item=offhands.find(x=>x.id===id)!;
    const gear=p.offhands[id];
    const level=gear?.level??0;
    const maxHp=playerStats(p).hp;
    return `<p>副手 · ${gear?'当前':'初始'}强化 +${level}</p>
      <div class="gd-values">${stats({'每场可用次数':offhandUses(level),'强化上限':limits.offhand})}</div>
      ${offhandHeal(id,maxHp)?`<p>当前生命上限 ${maxHp} · 每次最多恢复 ${offhandHeal(id,maxHp)} 点生命</p>`:''}
      ${goods('offhand:'+id)?.listed?'<p>获取途径　商城</p>':''}
      <p>图鉴加成　${item.bonus}　${gear?.active?'已激活':'未激活'}</p>`;
  }
  const entry=pets.find(x=>x.id===id)!;
  const level=evolutionLevels[step]??1;
  const s=petStats(id,{level,stars:1,base:p.pets[id]?.base});
  return `<p>一星 · Lv.${level}　${entry.description}</p>
    <div class="gd-values">${stats({生命:s.hp,攻击:s.attack,防御:s.defense,敏捷:s.agility,幸运:s.luck})}</div>
    <p>每级成长</p><div class="gd-values">${stats({生命:entry.growth.hp,攻击:entry.growth.attack,
    防御:entry.growth.defense,敏捷:entry.growth.agility,幸运:entry.growth.luck})}</div>
    <p>${entry.bonus}　·　${p.pets[id]?'已拥有':'暂未获得'}</p>`;
}

export class Guide {
  private section:Section='outfit';
  private profile!:Profile;
  private filter=0;
  private owned=false;
  private page=0;
  private selected='';
  private step?:number;
  private scene=0;
  private showEffect=false;
  private shot=0;
  private stopPreview?:()=>void;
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
        if(this.selected!==d.item) this.select(d.item);
        this.expanded=true;
      } else if(d.mode!==undefined) this.step=Number(d.mode);
      else if(d.scene!==undefined) this.scene=Number(d.scene);
      else if(d.effect!==undefined) this.showEffect=!this.showEffect;
      else if(d.shot!==undefined) this.shot=Number(d.shot);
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
  destroy(){this.stopPreview?.();this.events.abort();this.panel.replaceChildren();}
  update(profile:Profile){this.profile=profile;this.render();}
  private select(id:string) {
    this.selected=id;
    this.step=undefined;
    this.scene=0;
    this.showEffect=false;
    this.shot=0;
    this.expanded=false;
  }
  private reset(){
    this.select('');this.page=0;
  }
  private preview(e:Entry,step:number){
    let stage,toggle='',shots='',choices:string[]=[];
    const bamboo=e.kind==='weapon' && e.id==='08';
    const angel=e.kind==='offhand' && e.id==='03';
    const scene=e.kind==='weapon'?previewScenes[e.id]:angel?'07':undefined;
    if(isClothing(e)){
      choices=isStarSet(e.id)?['舞台',...modes.slice(1)]:modes;
      stage=avatarHtml(lookOf(e),step===2?'prone':step===3?'face':'stand','gd-model',step===1?'wave':'idle');
    } else if(e.kind==='pet') {
      const levels=evolutionLevels;
      choices=levels.map((level,i)=>['初始','中级','高级'][i]+' Lv.'+level);
      stage=petMotion(e.id,false,'',levels[step]);
    } else if(e.kind==='weapon') {
      const {art,effect,stats}=guideWeapon(e.id,step);
      const label=this.showEffect ? (step===5?'双环特效':'特效预览') : '伤害 '+stats.damage;
      const breeze=bamboo ? `<i class="gd-breeze" aria-hidden="true" style="color:${palette(e.id,step)[2]}"></i>` : '';
      if(scene && this.showEffect){
        const ultimate=weapons.find(w=>w.id===e.id)!.ultimate;
        const labels=['普攻','必杀 · '+ultimate,'三叉'];
        stage=`<canvas class="gd-throw" aria-label="${formName(e.id,step)} · ${labels[this.shot]}"></canvas>`;
        shots=`<div class="gd-mode gd-shots" role="group" aria-label="切换投射特效">
          ${tabs(labels,this.shot,'shot')}</div>`;
      } else {
        stage=breeze+pic(this.showEffect?effect:art,'gd-gear')+
          `<span class="gd-damage">${formName(e.id,step)}　·　${label}</span>`;
      }
      toggle=`<button class="gd-switch" data-effect>${pic(this.showEffect?art:effect)}
        ${this.showEffect?'装备外观':'特效预览'}</button>`;
    } else if(angel) {
      stage=this.showEffect?'<canvas class="gd-throw" aria-label="星羽天使 · 回血预览"></canvas>':pic(e.art,'gd-gear');
      toggle=`<button class="gd-switch" data-effect>${pic(e.art)}${this.showEffect?'装备外观':'回血预览'}</button>`;
    } else stage=pic(e.art,'gd-gear');
    return `<div class="gd-picture${bamboo?' gd-bamboo':scene?' gd-live':''}" data-kind="${e.kind}" data-id="${e.id}"
      ${scene?`style="--gd-sky:url(/game-art/stage/${scene}-1.webp)"`:''}>
       <h2>${e.gender?genderIcon(e.gender):''}${safe(e.name)} ${badge(e)}</h2>
       <button class="gd-stage" data-fx="${this.showEffect}" data-echo="${step===5}" data-expand aria-label="切换详情">${stage}</button>
       ${shots}
       ${e.kind==='weapon'?`<div class="gd-forms" role="group" aria-label="外观预览">
          ${steps.map((label,i)=>`<button data-mode="${i}" aria-pressed="${step===i}"
            aria-current="${e.form===i}" title="${label} · ${formName(e.id,i)}">${pic(mainArt(e.id,i))}${label}</button>`).join('')}
        </div>`:`<div class="gd-mode">${tabs(choices,step,'mode')}</div>`}
      </div>
      <div class="gd-caption">${safe(e.description)}</div>
      <div class="gd-actions">${toggle}
        <button data-expand class="gd-detail">${this.expanded?'返回目录':isClothing(e)?'查看部件':'查看详情'} <span>›</span></button>
      </div>`;
  }

  private render(){
    this.stopPreview?.();
    const all=guideEntries(this.profile,this.section);
    const groups=this.section==='outfit'?['全部',genderIcon('male'),genderIcon('female')]:
      this.section==='weapon'?['全部','武器','副手']:['全部'];
    const filtered=all.filter(e=>(!this.owned||e.owned) && (!this.filter ||
      (e.gender??e.kind)===(this.section==='outfit'?['','male','female']:['','weapon','offhand'])[this.filter]));
    const count=Math.max(1,Math.ceil(filtered.length/pageSize));
    this.page=Math.min(this.page,count-1);
    const list=filtered.slice(this.page*pageSize,(this.page+1)*pageSize);
    const entry=list.find(e=>byId(e)===this.selected)??list[0];
    if(!entry || byId(entry)!==this.selected) {
      this.select(entry?byId(entry):'');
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
            ${facts(this.profile,entry,step,this.scene)}
          </div>`:spread}</div>
      </section></div>`;
    const canvas=this.panel.querySelector<HTMLCanvasElement>('.gd-throw');
    this.stopPreview=canvas && entry?previewWeapon(canvas,entry.kind==='offhand'
      ? {heal:offhandHeal(entry.id,playerStats(this.profile).hp)}
      : {weapon:entry.id,form:step,mode:this.shot===1?'ultimate':this.shot===2?'fork':'basic',
         effect:goods('weapon:'+entry.id)?.weapon?.effect}):undefined;
  }
}
