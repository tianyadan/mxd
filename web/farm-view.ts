import { care, crops, exchanges, farmLevel, fertilizerPrice, growthTime, land,
  pickable, production, thresholds, type FarmBoard, type Plot } from '../assets/scripts/online/farm';
import { petXpNeeded, petXpRoom } from '../assets/scripts/online/pet-growth';
import { pets } from '../assets/scripts/online/progression-data';
import type { Profile } from '../assets/scripts/online/progression';
import { farmAvatar } from './farm-avatar';
import { plotCenter } from './farm-layout';
import { gachaView, type GachaState } from './farm-gacha';
import { goods } from './catalog';
import { petMotion } from './pet-motion';
import { pic, safe } from './views';

export type Page = ''|'sow'|'shop'|'stock'|'seeds'|'exchange'|'pets'|'gacha'|'friends'|'diary'|'help';
export interface Selection {
  page:Page;
  plot:number;
  item:number;
  amount:number;
  pet:string;
  eating:boolean;
  gacha:GachaState;
}
type Home=NonNullable<FarmBoard['home']>;
const art=(name:string,cls='')=>pic('farm/'+name,cls);
const fruit=(id:number)=>art('produce-'+id);
const coins=(n:number)=>`<span class="fm-price">${pic('market/gold')}${n.toLocaleString('en-US')}</span>`;
const action=(cmd:string,content:string,cls='',disabled=false)=>
  `<button type="button" data-farm="${cmd}" class="${cls}" ${disabled?'disabled':''}>${content}</button>`;
const cta=(cmd:string,label:string,disabled=false,alt=false)=>action(cmd,label,'fm-cta'+(alt?' jade':''),disabled);
const icon=(cmd:string,image:string,label:string,n=0)=>action(cmd,
  `${art(image)}<b>${label}</b>${n?`<em>${n}</em>`:''}`,'fm-icon');
const dismiss=()=>action('dismiss',pic('ui/close'),'fm-close');
const duration=(ms:number)=>{
  const s=Math.max(0,Math.ceil(ms/1000)),m=Math.floor(s/60),h=Math.floor(m/60);
  return [h?h+'小时':'',m%60?m%60+'分':'',s%60?s%60+'秒':''].join('')||'已成熟';
};
export function clock(ms:number) {
  const s=Math.max(0,Math.ceil(ms/1000));
  return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].slice(s<3600?1:0).map(v=>String(v).padStart(2,'0')).join(':');
}
export function phase(field:Plot,now:number) {
  if(!field.plant) return field.soil?'empty':'wild';
  const {ready,sown}=field.plant;
  return ready<=now?'ripe':now-sown<(ready-sown)*.42?'sprout':'young';
}

// Use the committed changes so bulk actions only animate the affected plots.
export function plotFeedback(old:Plot,field:Plot) {
  const a=old.plant,b=field.plant;
  if(a&&!b) return fruit(a.crop)+' +'+(production(a.crop,old.soil)-a.picked);
  if(!a&&b) return art('seed');
  if(a&&b) {
    if(!a.mine&&b.mine) return fruit(b.crop)+' +1';
    if(!a.water&&b.water) return art('water');
    if(!a.fertilize&&b.fertilize) return art('fertilizer');
  }
  return old.soil<field.soil?art('hoe')+' '+land[field.soil]!.name:'';
}

function plotView(field:Plot,i:number,now:number,own:boolean,selected:boolean) {
  const {x,y}=plotCenter(i), b=field.plant;
  const stage=phase(field,now);
  const canPick=own||pickable(field,now);
  const mature=stage==='ripe';
  const name=b?crops[b.crop]!.name:land[field.soil]!.name;
  const status=b?(mature?canPick?own?'收获':'偷菜':'不可摘':'生长中'):field.soil?'播种':'开垦';
  const info=b?mature
    ? `<b class="fm-ripe ${canPick?'':'done'}">${canPick?(own?'收获':'偷菜'):(b.mine?'已摘':'留给主人')}${own?' ×'+(production(b.crop,field.soil)-b.picked):''}</b>`
    : `<b class="fm-time" data-until="${b.ready}">${clock(b.ready-now)}</b>`
    : own?(field.soil?'<b class="fm-plus">＋</b>':'<b class="fm-wild">开垦</b>'):'';
  return `<button type="button" data-farm="plot:${i}" data-phase="${stage}" aria-pressed="${selected}"
    aria-label="${i+1} 号地 · ${name} · ${status}" class="fm-plot ${b?.water?'wet':''}"
    style="left:${x}px;top:${y}px;z-index:${10+i%4+Math.floor(i/4)}">
    ${art('soil-'+field.soil,'fm-soil')}<i class="fm-diamond"></i>
    ${b?art(mature?'plants-'+b.crop:stage,'fm-plant '+stage):''}
    ${b&&!mature&&b.fertilize?art('fertilizer','fm-fed'):''}
    ${field.soil>1?`<span class="fm-rank">Lv.${field.soil}</span>`:''}${info}</button>`;
}

function plotMenu(board:FarmBoard,s:Selection,now:number) {
  const f=board.plots[s.plot]!,b=f.plant,next=land[f.soil+1],h=board.home;
  const soil=land[f.soil]!;
  let title=soil.name, subtitle='', buttons='';
  if(b) {
    const ripe=b.ready<=now, amount=production(b.crop,f.soil)-b.picked;
    title=crops[b.crop]!.name+' · '+soil.name;
    subtitle=ripe?`已成熟 · 剩余 ${amount} 份`:
      `预计收获 ${amount} 份　距成熟 <b data-until="${b.ready}">${clock(b.ready-now)}</b>`;
    if(!h) {
      if(pickable(f,now)) buttons=cta('steal','偷菜 · 1 份');
      else if(ripe) subtitle+=b.mine?' · 本茬已摘':' · 留给主人';
    } else if(ripe) buttons=cta('harvest','收获 '+amount+' 份');
    else buttons=cta('water',b.water?'已浇水':'浇水 −'+care.water+'%',b.water,true)
      +cta('fertilize',b.fertilize?'已施肥':h.fertilizer?'施肥 −'+care.fertilize+'% · 余'+h.fertilizer:'购买肥料',b.fertilize);
  } else {
    subtitle=!f.soil?'开垦后就可以播种了':soil.extra?`每茬增产 ${soil.extra} 份 · 缩时 ${soil.speed}%`:'空闲 · 适合播种';
    if(h&&f.soil) buttons=cta('sow','选择种子',false,true);
    if(h&&next) {
      const locked=next.level>farmLevel(board.xp);
      if(f.soil) subtitle+=`　升级至${next.name}后增产 ${next.extra} 份 · 缩时 ${next.speed}%`;
      buttons+=cta('land',locked?'农场 '+next.level+' 级可升级':(f.soil?'升级':'开垦')+' '+coins(next.cost),locked);
    }
  }
  return `<div class="fm-context">${b?fruit(b.crop):art(f.soil?"seed":"hoe")}<div><strong>${s.plot+1} 号地 · ${title}</strong><small>${subtitle}</small></div>
    ${buttons}${dismiss()}</div>`;
}

export function fieldView(board:FarmBoard,s:Selection,now:number,profile:Profile) {
  const h=board.home, level=farmLevel(board.xp),goal=thresholds[level],base=thresholds[level-1]!;
  const owned=!!h, title=h?'宠物农场':safe(board.name)+'的农场';
  const ripe=board.plots.filter(f=>f.plant&&f.plant.ready<=now).length;
  const buddy=pets.find(p=>p.id===board.buddy);
  const field=board.plots.map((plot,i)=>plotView(plot,i,now,owned,s.plot===i)).join('');
  return `<div class="fm-world">
    <div class="fm-canvas"></div>
    <i class="fm-waterlight"></i>
    ${art('field','fm-ground')}${field}
    <i class="fm-destination" hidden></i>
    <div class="fm-player">${farmAvatar(profile)}<b>${safe(profile.name)}</b></div>
    ${h?action('shop','种子商店','fm-place fm-stall')+action('stock','农场仓库','fm-place fm-house'):''}
    ${h?action('gacha',art('machine')+'<b>丰收扭蛋机</b>','fm-machine'):''}
    ${buddy?`<button class="fm-animal" ${h?'data-farm="pets"':'inert'}>
      ${petMotion(buddy.id,false,'',board.buddyLevel??h?.pets[buddy.id]?.level)}<b>${buddy.name}</b></button>`:''}
    </div>
    <div class="fm-top">
      ${action('help',`${art('sprout')}<span>农场 Lv.${level}<i><u style="width:${goal?100*(board.xp-base)/(goal-base):100}%"></u>
        <b>${goal?(board.xp-base)+' / '+(goal-base):'已满级'}</b></i></span>`,'fm-xp')}
      <h1>${title}</h1>
      <div>${h?action('gacha',art('token')+h.coins.toLocaleString('en-US'),'fm-price fm-wallet')+coins(h.gold):''}${action('help','?','fm-round')+action(h?'exit':'home',h?'返回':'回家','fm-return')}</div>
    </div>
    <div class="fm-zoom">${action('in','＋','fm-round')+action('reset','定位','fm-round')+action('out','−','fm-round')}</div>
    ${s.plot>=0?plotMenu(board,s,now):!h?`<div class="fm-guest">选中成熟作物后可偷菜 · 每茬每人限摘 1 份 ${cta('home','返回我的农场')}</div>`:
      `<nav class="fm-dock"><div>${icon('sowAll','seed','一键播种')+icon('waterAll','water','一键浇水')+icon('harvestAll','basket','一键收获',ripe)}</div>
       <div>${icon('shop','shop','商店')+icon('stock','barn','仓库')+icon('gacha','machine','扭蛋')+(Object.keys(h.pets).length?icon('pets','pet','伙伴'):'')+icon('friends','friends','好友',h.friends.filter(f=>f.ripe>0).length)+icon('diary','log','动态')}</div></nav>`}`;
}

const picker=(id:number,image:string,name:string,info:string,current:number,locked=false)=>
  `<button class="fm-card ${locked?'locked':''}" data-farm="select:${id}" aria-pressed="${current===id}">
    ${image}<div><strong>${name}</strong><small>${info}</small></div></button>`;
const steps=(s:Selection,max:number,unit:string)=>{
  const limit=Math.min(99,max);
  const count=Math.min(s.amount,limit);
  return `<div class="fm-quantity">${action('minus','−','',count<2)}<b>${count} ${unit}</b>${action('plus','＋','',count>=limit)}
    ${action('max:'+limit,'最大','',count>=limit)}</div>`;
};
const bar=(text:string)=>`<p class="fm-tip">${text}</p>`;
const empty=(label:string)=>`<div class="fm-empty">${art('basket')}<b>${label}</b></div>`;

function cropPanel(b:FarmBoard,s:Selection) {
  const h=b.home!,lv=farmLevel(b.xp);
  const shop=s.page==='shop',sowing=s.page==='sow',selling=s.page==='stock';
  const available=b.plots.filter(f=>f.soil&&!f.plant).length;
  const cards=crops.map(c=>{
    const lock=lv<c.level;
    const n=selling?h.stock[c.id]:h.seeds[c.id];
    const caption=shop?lock?'农场 '+c.level+' 级解锁':coins(c.price):selling?'库存 '+n:lock?'Lv.'+c.level+' 解锁':'种子 × '+n;
    return picker(c.id,fruit(c.id),c.name,caption,s.item,(!selling&&lock)||(!shop&&!n));
  });
  if(!selling&&!sowing) cards.unshift(picker(-1,art('fertilizer'),'肥料',shop?coins(fertilizerPrice):'库存 '+h.fertilizer,s.item));
  let detail='';
  if(s.item===-1) {
    detail=art('fertilizer')+'<h3>有机肥料</h3>'+bar('每茬可施肥一次，缩短 25% 生长时间。库存 '+h.fertilizer)
      +(shop?steps(s,99,'袋')+cta('buy','购买 '+coins(s.amount*fertilizerPrice)):cta('fertilizerShop','购买肥料'));
  } else {
    const c=crops[s.item]!,count=h.stock[c.id]!,seed=h.seeds[c.id]!,locked=c.level>lv;
    const soil=sowing&&s.plot>=0?b.plots[s.plot]!.soil:1;
    const stats=`<div class="fm-stat">成熟用时<b>${duration(growthTime(c.id,soil))}</b>每块产量<b>${production(c.id,soil)} 份</b>
      农场经验<b>+${c.xp}</b>喂养经验<b>+${c.food} / 份</b>单份售价<b>${coins(c.sell)}</b></div>`;
    detail=art('plants-'+c.id)+`<h3>${c.name} · ${selling?'库存 '+count:'种子 '+seed}</h3>`+stats;
    if(selling) detail+=count?steps(s,count,'份')+cta('sell','出售 '+coins(Math.min(s.amount,count)*c.sell))
      :bar('收获或从好友农场摘取后可售卖');
    else if(locked) detail+=bar('农场达到 '+c.level+' 级解锁');
    else if(shop) detail+=steps(s,99,'袋')+cta('buy','购买 '+coins(s.amount*c.price));
    else if(!seed) detail+=cta('buySeed','去商店购买');
    else detail+=cta('plant',s.plot>=0?'播种到 '+(s.plot+1)+' 号地':available?'播种 '+Math.min(seed,available)+' 块空地':'暂无空地',!available);
  }
  return `<div class="fm-grid">${cards.join('')}</div><aside class="fm-detail">${detail}</aside>`;
}

function exchangePanel(h:Home,s:Selection) {
  const recipe=exchanges[s.item]!, reward=goods(recipe.key)!;
  const max=Math.floor(h.stock[recipe.crop]!/recipe.count);
  const cards=exchanges.map((r,i)=>{
    const g=goods(r.key)!;
    return picker(i,pic(g.art),g.name,fruit(r.crop)+' × '+r.count,s.item,h.stock[r.crop]!<r.count);
  });
  return `<div class="fm-grid">${cards.join('')}</div><aside class="fm-detail">
    ${pic(reward.art)}<h3>${reward.name}</h3>${bar('每件需要 '+crops[recipe.crop]!.name+' × '+recipe.count+'，现有 '+h.stock[recipe.crop]+' 份')}
    ${bar('兑换后存入背包，物品绑定')}
    ${steps(s,max,'件')+cta('trade',max?'确认兑换':'作物不足',!max)}</aside>`;
}


function petsPanel(b:FarmBoard,s:Selection) {
  const h=b.home!,pet=h.pets[s.pet], active=h.active===s.pet;
  if(!pet) return empty('还没有伙伴');
  const c=crops[s.item]!,n=h.stock[c.id]!;
  const left=petXpRoom(pet);
  const max=Math.min(n,Math.ceil(left/c.food));
  const portrait=`<aside class="fm-companion">
    <div class="fm-tabs">${pets.filter(p=>h.pets[p.id]).map(p=>action('pet:'+p.id,p.name,p.id===s.pet?'on':'')).join('')}</div>
    ${petMotion(s.pet,s.eating,'',pet.level)}
    <b>Lv.${pet.level}　${left?'经验 '+pet.xp+' / '+petXpNeeded(pet.level):'已满级'}</b>
    ${cta('follow',active?'休息':'设为出战',false,true)}</aside>`;
  const food=crops.filter(k=>h.stock[k.id]).map(k=>picker(k.id,fruit(k.id),k.name+' × '+h.stock[k.id],
    '经验 +'+k.food,s.item));
  if(!food.length) return portrait+`<div class="fm-food">${empty('仓库里还没有果蔬')+cta('dismiss','去田里收获')}</div>`;
  const feed=steps(s,max,'份')+cta('feed',left?'喂养 · 经验 +'+Math.min(left,c.food*Math.min(max,s.amount)):'已满级',!max);
  return portrait+`<div class="fm-food"><div class="fm-grid">${food.join('')}</div>
    <div>${feed}</div></div>`;
}

const headers={sow:'选择种子',shop:'农场商店',seeds:'农场仓库',stock:'农场仓库',exchange:'农场仓库',
  pets:'宠物小屋',friends:'好友农场',diary:'农场动态',help:'农场手册'};
function instructions(b:FarmBoard) {
  return `<div class="fm-help">
    <article><h3>耕作与丰收</h3>
    <p>点击草地自动绕田行走，也能用方向键或 WASD 移动。点田块查看信息，再选择开垦、播种或收获。先去商店买种子，或用一键播种把同种作物种满空地，种子不足时只种剩余数量。</p>
    <p>每茬可免费浇水一次、用肥料一次，分别减去地块生长时间的 15% 和 25%。离线照常生长，最长 24 小时。</p>
    <p>空闲的沃土可以升为红土或黑土。红土每茬多 2 份、缩时 10%，黑土多 5 份、缩时 20%。</p>
    <h3>丰收扭蛋机</h3><p>自家每收获 1 份作物得 1 枚农场币。可用农场币或钻石扭蛋。钻石每抽 10 次必得一枚四星宠物蛋，可在「背包 → 道具」中孵化。果蔬可喂养伙伴。</p>
    <p>拜访好友时可偷菜，每人每块地每茬 1 份，合计不超过产量的三分之一。拖动地图可查看四周。</p></article>
    <aside><h3>等级与解锁 · 累计 ${b.xp} 经验</h3>
    ${thresholds.map((goal,i)=>`<div class="${b.xp>=goal?'met':''}"><b>Lv.${i+1}</b><span>${goal}</span>
      ${crops.filter(c=>c.level===i+1).map(c=>fruit(c.id)).join('')}</div>`).join('')}</aside></div>`;
}

export function dialogView(b:FarmBoard,s:Selection) {
  const h=b.home,page=s.page;
  if(!page) return '';
  let content='',tabs='';
  if(page==='help') content=instructions(b);
  else if(!h) return '';
  else if(page==='gacha') return gachaView(h,s.gacha);
  else if(page==='friends') {
    content=`<section class="fm-list">${h.friends.map(f=>`<article>${art('friends')}<strong>${safe(f.name)}</strong>
      <span>${!f.open?'还未开通农场':f.ripe?'可偷菜 '+f.ripe+' 块':'暂无可摘作物'}</span>
      ${cta('visit:'+f.id,'拜访',!f.open,true)}</article>`).join('')||empty('添加好友后，就能来往偷菜啦')}
      <footer>${cta('social','前往好友列表')}</footer></section>`;
  } else if(page==='diary') {
    content=`<section class="fm-list">${h.log.map(row=>`<article><time>${new Date(row.at).toLocaleString('zh-CN',{hour12:false})}</time>
      <strong>${safe(row.text)}</strong></article>`).join('')}</section>`;
  } else if(page==='pets') content=petsPanel(b,s);
  else {
    if(page==='shop'||page==='sow') tabs=page==='shop'?bar('购买种子和肥料，收成可在仓库出售或兑换。') :
      bar(s.plot>=0?'为 '+(s.plot+1)+' 号地选择种子':'用选中的种子依次播种所有空地');
    else tabs=`<div class="fm-tabs">${[['stock','果蔬出售'],['exchange','道具兑换'],['seeds','种子与肥料']].map(([k,label])=>
      action(k!,label!,page===k?'on':'')).join('')}</div>`;
    content=page==='exchange'?exchangePanel(h,s):cropPanel(b,s);
  }
  return `<div class="fm-shade"><section class="fm-window" role="dialog" aria-label="${headers[page]}">
    <header>${h?coins(h.gold):''}<h2>${headers[page]}</h2>${dismiss()}</header>
    ${tabs}<div class="fm-body">${content}</div></section></div>`;
}
