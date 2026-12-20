import { petClothes, petSkills, petSkillCost, eggInfo, type PetAction } from '../assets/scripts/online/pets';
import { limits, pets, petStats, starCost, type Profile, type ProfileAction } from '../assets/scripts/online/progression';
import { agilityScale } from '../assets/scripts/online/combat';
import type { StockRow } from '../assets/scripts/online/market';
import { petSlots, sproutForm, sproutForms, sproutPower } from '../assets/scripts/online/sprout';
import { petMotion } from './pet-motion';
import { petArt } from './pet-art';

interface PetUI {
  button:(content:string,action:()=>void,css:string,label?:string,disabled?:boolean,selected?:boolean)=>string;
  order:(title:string,description:string,action:ProfileAction,charges:[string,number,number][])=>void;
  perform:(action:ProfileAction)=>void;
  refresh:()=>void;
}
const statNames={attack:'攻击',defense:'防御',agility:'敏捷',luck:'幸运',hp:'生命'};
const tabs={growth:'养成',skills:'技能',clothes:'服饰',eggs:'孵化'};
const art=(path:string)=>`<img alt="" draggable="false" src="/game-art/${path}.webp">`;
const farm=`<button type="button" data-go="farm" class="inv-action inv-teal">宠物农场</button>`;
const portrait=(id:string,clothes='',level=1)=>art(petArt({pet:id,petClothes:clothes,petLevel:level}));
const species=(id:string)=>pets.find(p=>p.id===id)!;
const keys=<T extends object>(dict:T)=>Object.keys(dict) as (keyof T)[];
const rank=(n:number)=>`<span class="pn-stars" aria-label="${n}星">${Array.from({length:limits.stars},(_,i)=>
  `<i class="${i<n?'':'inv-faded'}">${art('ui/star')}</i>`).join('')}</span>`;
const skillIcons={heal:'market/xp1',damage:'market/smith-bird',ward:'market/smith-shell',
  rage:'market/smith-tiger',cleanse:'market/smith-spirit'};

export class PetView {
  private id='';
  private tab:keyof typeof tabs='growth';
  private preview=0;
  private formPreview=0;
  private slot=0;
  private dress?:string;
  private egg?:string;

  select(id:string) {
    this.id=id;
    this.preview=0;
    this.formPreview=0;
    this.slot=0;
    this.dress=undefined;
  }

  success(p:Profile,before:Profile,action:PetAction) {
    if(action.op==='slots') return '已保存出战技能 · 副本与竞技共用';
    if(action.op==='hatch') {
      const info=eggInfo(action.id), previous=before.pets[info.pet];
      this.select(info.pet);
      this.tab='growth';
      this.egg=undefined;
      const name=species(info.pet).name;
      return previous?`${name} · ${p.pets[info.pet]!.stars} 星　获得碎片 × ${5*Math.min(previous.stars,info.stars)}`
        :`孵化成功 · ${name} ${info.stars} 星`;
    }
    this.dress=undefined;
    return action.op==='buy'?'服饰已解锁并穿戴':action.clothes?'宠物已换装':'已卸下服饰';
  }

  hatch(p:Profile,row:StockRow,order:PetUI['order']) {
    const id=row.key.slice(4), {pet,stars}=eggInfo(id), prev=p.pets[pet];
    const message=prev?`保留 Lv.${prev.level}、${Math.max(prev.stars,stars)} 星的${species(pet).name}及已穿服饰，获得 ${5*Math.min(prev.stars,stars)} 枚绑定碎片。`
      :'孵化后可在宠物页设置出战、培养和换装。';
    order('确认孵化',`消耗 1 枚 ${stars} 星${species(pet).name}宠物蛋。<br>${message}`,
      {type:'petCare',op:'hatch',id,bound:row.bound},[]);
  }

  page(p:Profile,rows:StockRow[],ui:PetUI) {
    const {button,refresh}=ui;
    const eggs=rows.filter(r=>r.key.startsWith('egg:')).sort((a,b)=>Number(b.bound)-Number(a.bound));
    if(!this.id) {
      this.select(p.pet || Object.keys(p.pets)[0] || eggs[0]?.key.slice(4,6) || '01');
      if(eggs.length&&!Object.keys(p.pets).length) this.tab='eggs';
    }
    const id=this.id, pet=p.pets[id], item=species(id), active=p.pet===id;
    const level=pet?.level??1, stars=pet?.stars??1;
    const shelf=pets.map(s=>{
      const owned=p.pets[s.id], ready=eggs.some(r=>r.key.slice(4,6)===s.id);
      return button(`${portrait(s.id,owned?.clothes,owned?.level)}<span>${s.name}<small>${owned?'Lv.'+owned.level:ready?'可孵化':'未获得'}</small></span>
        ${s.id===p.pet?'<i>战</i>':''}`,()=>{
          this.select(s.id);
          if(this.tab==='eggs' || !owned&&ready) {
            this.tab='eggs';
            this.egg=eggs.find(r=>r.key.slice(4,6)===s.id)?.key;
          }
          refresh();
        },'pn-buddy',s.name,false,id===s.id);
    }).join('');
    const clothes=this.tab==='clothes'?this.dress??pet?.clothes:pet?.clothes;
    const bar=level>=limits.petLevel?100:100*(pet?.xp??0)/limits.petXp;
    const join=button(active?'休息':'出战',()=>ui.perform({type:'equip',kind:'pet',id:active?'':id}),
      'inv-action inv-orange',active?'休息':'出战',!pet);
    const total=eggs.reduce((n,r)=>n+r.count,0);
    const nav=keys(tabs).map(k=>button(tabs[k]+(k==='eggs'&&total?' · '+total:''),()=>{
      this.tab=k;this.preview=0;this.formPreview=0;this.dress=undefined;
      if(k==='eggs' && eggs.length) {
        const chosen=eggs.find(r=>r.key.slice(4,6)===id)??eggs[0]!;
        this.egg=chosen.key;
        this.select(chosen.key.slice(4,6));
      }
      refresh();
    },'inv-sub',tabs[k],false,this.tab===k)).join('');
    const content=this.tab==='growth'?this.growth(p,ui):
      this.tab==='skills'?this.skills(p,ui):this.tab==='clothes'?this.clothing(p,ui):this.hatchery(p,ui,eggs);
    const form=sproutForm(this.formPreview||level);
    const preview=id==='03' && form!==sproutForm(level);
    const heading=id==='03' ? `<div class="pn-forms" aria-label="形态预览">${sproutForms.map(stage=>
      button(stage.form+' Lv.'+stage.level,()=>{this.formPreview=stage.level;refresh()},
        'inv-sub','预览'+stage.form+'形态',false,stage===form)).join('')}</div>` : `<strong>${item.description}</strong>`;
    return `<div class="pn-left"><div class="pn-shelf">${shelf}</div>
      <div class="pn-stage">
        <div class="inv-title">${item.name}${preview?' · 预览':''}</div>
        ${heading}
        <div class="pn-portrait">${petMotion(id,false,clothes,this.formPreview||level)}</div>
        ${rank(stars)}
        <div class="pn-level"><span>Lv.${level}</span><div class="inv-meter"><i style="width:${bar}%"></i>
          <b>${!pet?'属性预览':level===limits.petLevel?'已满级':'经验 '+pet.xp+' / '+limits.petXp}</b></div></div>
        <div class="inv-actions">${join}${farm}</div>
      </div></div>
      <div class="inv-panel pn-panel"><div class="inv-strip">${nav}</div>${content}</div>`;
  }

  private growth(p:Profile,ui:PetUI) {
    const id=this.id, b=p.pets[id], item=species(id);
    const stars=b?.stars??1, n=this.preview||stars;
    const totals=petStats(id,{level:b?.level??1,stars:n});
    const cost=starCost(stars), held=p.shards[id]??0, active=b?.active===stars;
    const craft=ui.button(!cost.shards?'已满星':'升至 '+(stars+1)+' 星',()=>ui.order('确认升星',
      item.name+'　'+stars+' 星 → '+(stars+1)+' 星。升星后可激活新的图鉴加成。',
      {type:'star',id},[[item.name+'碎片',held,cost.shards],['金币',p.gold,cost.gold]]),
      'inv-action inv-orange','升星',!b||!cost.shards||p.gold<cost.gold||held<cost.shards);
    const activate=ui.button(active?'已激活':'激活图鉴',()=>ui.perform({type:'activate',kind:'pet',id}),
      'inv-action inv-teal','激活图鉴',!b||active);
    return `<div class="pn-rank"><b>星级预览</b>${Array.from({length:limits.stars},(_,i)=>ui.button((i+1)+' 星',()=>{
      this.preview=i+1;ui.refresh();
    },'inv-sub','预览'+(i+1)+'星',false,i+1===n)).join('')}</div>
      <div class="pn-stats"><div><b>属性</b><b>总值</b><b>资质</b><b>出战带入</b></div>
        ${keys(totals).map(key=>`<div><span>${statNames[key]}</span><b>${totals[key]}</b>
        <span>${(item.growth[key]*(9+n)/10).toFixed(2)}</span>
        <strong>+${Math.floor(totals[key]/5)*(key==='agility'?agilityScale:1)}</strong></div>`).join('')}</div>
      <div class="pn-row"><span><b>图鉴 · 已激活 ${b?.active??0} 星</b><small>${item.bonus}</small></span>${activate}</div>
      <div class="pn-row"><span><b>${item.name}碎片　${held}${cost.shards?' / '+cost.shards:''}</b>
        <small>${!b?'钻石扭蛋可获得宠物蛋':!cost.shards?'已达到最高星级':'升星消耗 '+cost.gold+' 金币 · 重复孵化可得碎片'}</small></span>${craft}</div>`;
  }

  private skills(p:Profile,ui:PetUI) {
    const b=p.pets[this.id],level=b?.level??1;
    const talents=petSkills(this.id,level,b?.stars??1);
    if(this.id==='03') {
      const slots=b?petSlots(level,b.slots):[];
      const count=level>=sproutForms[1].level?2:1;
      const selected=Math.min(this.slot,slots.length,count-1);
      const buttons=[0,1].map(index=>{
        const skill=sproutForms.find(s=>s.skill===slots[index]);
        const label=index>=count?'Lv.5 开启':skill?.name??'空槽';
        return ui.button(`<b>${index+1}</b>${skill?art(skill.art):''}${label}`,
          ()=>{this.slot=index;ui.refresh()},'pn-slot','技能槽 '+(index+1)+' '+label,
          !b||index>=count||index>slots.length,index===selected);
      }).join('');
      const rows=sproutForms.map((skill,i)=>{
        const unlocked=b && level>=skill.level;
        const equipped=slots.indexOf(skill.skill);
        const choice=equipped>=0?'卸下':(slots[selected]?'替换':'装入')+'槽 '+(selected+1);
        const power=sproutPower(skill,Math.max(skill.level,level),b?.stars??1);
        const change=()=>{
          const next=slots.slice();
          if(equipped>=0) next.splice(equipped,1);
          else next[selected]=skill.skill;
          this.slot=Math.min(next.length,count-1);
          ui.perform({type:'petCare',op:'slots',id:this.id,slots:next});
        };
        return `<div class="pn-row pn-skill pn-attack ${unlocked?'':'sealed'}">${art(skill.art)}
          <span><b>${skill.name}</b> <em>Lv.${skill.level} · 冷却 ${skill.cooldown} 回合</em>
          <small>${skill.target} · 普攻伤害的 ${power}%</small>
          <small>被动 · ${talents[i]!.description}</small></span>
          ${ui.button(unlocked?choice:b?'Lv.'+skill.level+' 解锁':'未孵化',change,
            'inv-action '+(equipped>=0?'inv-teal':'inv-orange'),choice+' '+skill.name,!unlocked)}</div>`;
      }).join('');
      return `<div class="pn-slots"><b>出战技能</b>${buttons}</div>${rows}
        <div class="inv-info pn-rules">选槽更换技能。副本与竞技每回合可主动攻击一次，之后仍可投射。每回合回复 10 点能量，携带的被动技能共耗 ${petSkillCost} 点能量自动释放。</div>`;
    }
    return talents.map(skill=>{
      const unlocked=b&&level>=skill.level;
      return `<div class="pn-row pn-skill ${unlocked?'':'sealed'}">${art(skillIcons[skill.effect])}
        <span><b>${skill.name}</b><small>${skill.description}</small></span>
        <em>${unlocked?'已解锁':'Lv.'+skill.level+' 解锁'}</em></div>`;
    }).join('')+`<div class="inv-info">出战后，每次轮到你行动时，伙伴有 ${petSkillCost} 点能量即可自动释放已解锁的技能。前往农场喂食果蔬提升伙伴等级。</div>`;
  }

  private clothing(p:Profile,ui:PetUI) {
    const id=this.id, b=p.pets[id], selected=this.dress??b?.clothes??'';
    const outfit=petClothes.find(c=>c.id===selected), owned=!!p.petClothes?.includes(selected);
    const current=(b?.clothes??'')===selected;
    const fit=()=> {
      if(!outfit||owned) return ui.perform({type:'petCare',op:'wear',id,clothes:selected});
      ui.order('购买并穿戴',outfit.name+' · '+outfit.bonus+'。所有伙伴共享，永久有效。',
        {type:'petCare',op:'buy',id,clothes:selected},[['金币',p.gold,outfit.price]]);
    };
    const label=!b?'请先孵化':current?'已穿戴':!outfit?'卸下':owned?'穿戴':'购买并穿戴';
    const list=[{id:'',name:'原本模样',bonus:'无加成',price:0},...petClothes].map(c=>
      ui.button(`${portrait(id,c.id,b?.level)}<span><b>${c.name}</b><small>${c.bonus}</small>
      <em>${(b?.clothes??'')===c.id&&b?'穿戴中':!c.id||p.petClothes?.includes(c.id)?'已拥有':c.price+' 金币'}</em></span>`,
      ()=>{this.dress=c.id;ui.refresh()},'pn-fit',c.name,false,selected===c.id)).join('');
    return `<div class="pn-wardrobe">${list}</div>
      <div class="pn-row"><span><b>${outfit?.name??'原本模样'}　${!current?'试穿':''}</b>
      <small>服饰永久共享，仅出战伙伴提供加成。</small></span>
      ${ui.button(label,fit,'inv-action inv-orange',label,!b||current)}</div>`;
  }

  private hatchery(p:Profile,ui:PetUI,rows:StockRow[]) {
    const inventory=new Map<string,number>();
    for(const r of rows) inventory.set(r.key,(inventory.get(r.key)??0)+r.count);
    const tiles=pets.flatMap(s=>['-4',''].map(suffix=>{
      const key='egg:'+s.id+suffix, n=inventory.get(key)??0;
      return ui.button(`${art('market/egg'+s.id+suffix)}${s.name} · ${suffix?4:1} 星<b>×${n}</b>`,
        ()=>{this.select(s.id);this.egg=key;ui.refresh()},'pn-egg',s.name+(suffix?'四星':'一星')+'宠物蛋',!n,key===this.egg);
    })).join('');
    const row=rows.find(r=>r.key===this.egg);
    return `<div class="pn-eggs">${tiles}</div>
      <div class="pn-row"><span><b>钻石扭蛋每 10 次必得一枚四星蛋</b><small>重复孵化保留较高星级，较低星级转为碎片。</small></span>
      ${ui.button('孵化 1 枚',()=>this.hatch(p,row!,ui.order),'inv-action inv-orange','孵化 1 枚',!row)}</div>`;
  }
}
