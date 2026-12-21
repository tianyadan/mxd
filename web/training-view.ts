import type { Profile, ProfileAction } from '../assets/scripts/online/progression';
import { currencies, limits } from '../assets/scripts/online/progression-data';
import { boundCount } from '../assets/scripts/online/market';
import {
  trainingAfter, trainingBonus, trainingDaily, trainingDrops, trainingNames, trainingNeed,
  trainingStats, trainingStatus, trainingUnlock, trainingXp, type TrainingStat,
} from '../assets/scripts/online/training';
import { listings, goods } from './catalog';
import { trainingCircle, trainingIcon, potionIcon } from './training-art.mjs';

export type TrainingDialog={page:'help'} | {page:'bulk'|'buy'; count:number};
export interface TrainingUI {
  button:(html:string,click:()=>void,cls:string,label?:string,disabled?:boolean,selected?:boolean)=>string;
  open:(view?:TrainingDialog)=>void;
  send:(action:ProfileAction)=>void;
  now:number;
}
const fmt=(n:number)=>n.toLocaleString('zh-CN');
const desc={
  attack:'提升投射伤害',defense:'降低受到的伤害',hp:'提高生命上限',
  agility:'影响体力和出手顺序',luck:'提升暴击与破防能力',
};
const star=(s:TrainingStat,l:number)=>trainingNames[s]+' +'+trainingBonus(s,l);
const legacy=(p:Profile)=>p.pack.studies.train ? '旧版疾风步法的敏捷加成单独保留。' : '';
const title=(s:string)=>`<div class="inv-title">${s}</div>`;
const meter=(xp:number,need:number)=>`<div class="tr-meter" role="progressbar" aria-label="修炼经验" aria-valuemin="0" aria-valuenow="${need?xp:1}" aria-valuemax="${need||1}"><i style="width:${need?xp/need*100:100}%"></i><b>${need?xp+' / '+need:'满级'}</b></div>`;
const sizeLabels=[1,10,50];

export class TrainingView {
  private selected:TrainingStat='attack';

  wheel(p:Profile,ui:TrainingUI) {
    const {button,open,send,now}=ui;
    const key=this.selected, name=trainingNames[key], locked=p.level<trainingUnlock;
    const state=trainingStatus(p,key,now);
    const {stock,current,need,blocked,maximum}=state, {level,xp}=current;
    const nodes=trainingStats.map((stat,i)=>{
      const lv=p.training?.tracks[stat].level??0;
      const angle=2*Math.PI*i/5;
      const label=trainingNames[stat]+' '+lv+'级';
      return `<div class="tr-point" style="left:${50+40*Math.sin(angle)}%;top:${50-40*Math.cos(angle)}%">
        ${button(trainingIcon(stat)+'<b>'+label+'</b>',()=>{this.selected=stat;open();},
          'tr-stat',label,false,stat===key)}</div>`;
    }).join('');
    const learn=()=>open({page:'help'});
    const buy=()=>open({page:'buy',count:1});
    const batch=()=>open({page:'bulk',count:maximum});
    const center=locked ?
      `<div class="tr-lock"><img src="/game-art/ui/lock.webp" alt=""><b>25 级开放</b></div>` :
      button(potionIcon()+`<b>×${fmt(stock)}</b>`,stock?learn:buy,'tr-vial'+(stock?'':' empty'),'修炼药水，持有 '+stock+' 瓶');
    const capped=!locked && level>=state.cap;
    const hint=!locked && level<limits.level ? '下级效果　'+star(key,level+1) : desc[key];
    const controls=locked ? `<b>角色 ${p.level} 级　·　达到 25 级即可修炼</b>` :
      `${button('修炼 1 次',()=>send({type:'training',op:'train',stat:key,count:1}),'inv-action inv-teal','修炼 1 次',!!blocked)}
       ${button('一键修炼',batch,'inv-action inv-orange','一键修炼',!maximum)}`;
    return `<section class="tr-left" aria-label="属性修炼">
      <div class="tr-wheel">${trainingCircle()}${nodes}${center}</div>
      ${button('? ',learn,'tr-help','修炼说明')}
      ${!locked?button(potionIcon()+'<b>获取</b>',buy,'tr-buy','获取修炼药水'):''}
      <div class="tr-controls">${controls}</div>
      <div class="tr-detail">${trainingIcon(key)}
        <div><div class="tr-progress"><strong>${name} ${level}级</strong>${meter(xp,need)}</div>
          <div>当前效果　<b>${star(key,level)}</b></div>
          <div class="${capped?'tr-warning':''}">${capped ? blocked : hint}</div>
        </div>
      </div>
    </section>`;
  }

  supply(p:Profile,{button,send,now}:TrainingUI) {
    const {available,limit,claimed,stock}=trainingStatus(p,this.selected,now);
    const locked=!limit;
    const note=locked ? '每瓶增加 '+trainingXp+' 点修炼经验' : !available ? '次数已用完，明日零点恢复'
      : !stock ? (claimed?'药水不足，可通关或购买':'请先领取今日修炼药水') : '每瓶 +'+trainingXp+' 经验　零点刷新';
    return `<div class="tr-supply">
      ${potionIcon()}
      <div><b>${locked?'修炼药水':'今日剩余 <strong>'+available+'</strong> / '+limit+' 次'}</b>
        <small>${note}</small>
      </div>
      ${button(locked?'25 级领取':claimed?'今日已领取':'领取 ×'+trainingDaily,()=>send({type:'training',op:'daily'}),
        'inv-action inv-orange',locked?'25 级领取':claimed?'今日已领取':'每日领取 '+trainingDaily+' 瓶修炼药水',locked||claimed)}
    </div>`;
  }

  dialog(p:Profile,view:TrainingDialog,ui:TrainingUI) {
    const {button,open,send,now}=ui;
    const key=this.selected, s=trainingStatus(p,key,now);
    const cancel=button('取消',()=>open(),'inv-action inv-cream');
    if(view.page==='help') {
      const held=boundCount(p,'trainingPotion');
      return `${title('修炼说明')}<div class="tr-help-stat">${trainingStats.map(stat=>
        `<span>${trainingIcon(stat)}${star(stat,p.training?.tracks[stat].level??0)}</span>`).join('')}</div>
        <div class="tr-notes">
        <p><b>${trainingNames[key]}</b>　${desc[key]}。${legacy(p)}</p>
        <p>25 级开放。每瓶为所选属性增加 ${trainingXp} 经验。五项每天共用角色等级 × 4 次，北京时间零点刷新。</p>
        <p>修炼等级不能超过角色等级。每隔 10 级，五项都达标后才可继续升级。</p>
        <p>每天可领 ${trainingDaily} 瓶。通关简单、普通、困难副本分别获得 ${trainingDrops.easy}、${trainingDrops.normal}、${trainingDrops.hard} 瓶。</p>
        <p>持有 ${s.stock} 瓶，优先使用其中 ${held} 瓶绑定药水。</p></div>
        <div class="inv-actions">${button('知道了',()=>open(),'inv-action inv-teal')}</div>`;
    }
    if(view.page==='buy') {
      const item=goods('trainingPotion');
      if(!item?.shop || !item.listed) return `${title('修炼药水')}<p>药水暂未上架，可领取每日补给或通过副本获取。</p>${cancel}`;
      const money=item.currency, currency=currencies[money].name, count=view.count;
      const cost=item.price*count, short=p[money]<cost;
      const revision=listings.revision;
      return `${title('购买修炼药水')}
        <div class="tr-packs">${sizeLabels.map(n=>button(
          `<span>${potionIcon()}<b>×${n}</b></span>${fmt(n*item.price)} ${currency}`,
          ()=>open({page:'buy',count:n}),'tr-pack','购买 '+n+' 瓶',false,n===count)).join('')}</div>
        <div class="tr-price"><span>持有 ${fmt(p[money])} ${currency}</span>
          <span>支付 <strong>${fmt(cost)} ${currency}</strong>
          ${item.originalPrice?`<del>${fmt(item.originalPrice*count)} ${currency}</del>`:''}</span></div>
        <div class="inv-actions">${cancel}${button(short?currency+'不足':'确认购买',
          ()=>send({type:'checkout',revision,lines:[{key:item.key,count}]}),'inv-action inv-teal','',short)}</div>`;
    }
    if(!s.maximum) return `${title('一键修炼')}<p>${s.blocked}</p>${cancel}`;
    const count=Math.min(view.count,s.maximum), after=trainingAfter(s.current,count);
    const set=(n:number)=>open({page:'bulk',count:Math.max(1,Math.min(n,s.maximum))});
    const preview=(level:number)=>`<div>${trainingIcon(key)}<b>${trainingNames[key]} ${level}级</b>
      <strong>+${trainingBonus(key,level)}</strong></div>`;
    return `${title('一键修炼')}
      <div class="tr-preview">${preview(s.current.level)}<span>➜</span>${preview(after.level)}</div>
      ${meter(after.xp,trainingNeed(after.level))}
      <div class="tr-adjust">
        ${button('−',()=>set(count-1),'inv-sub','减少一瓶',count===1)}
        <b>${count} 瓶</b>${button('＋',()=>set(count+1),'inv-sub','增加一瓶',count===s.maximum)}
        ${button('升一级',()=>set(Math.ceil((s.need-s.current.xp)/trainingXp)),'inv-sub','',s.maximum*trainingXp<s.need-s.current.xp)}
        ${button('最多',()=>set(s.maximum),'inv-sub')}
      </div>
      <div class="tr-price">消耗 ${count} 瓶　经验 +${count*trainingXp}　今日剩余 ${s.available-count} 次</div>
      <div class="inv-actions">${cancel}${button('确认修炼',
        ()=>send({type:'training',op:'train',stat:key,count}),'inv-action inv-orange')}</div>`;
  }
}
