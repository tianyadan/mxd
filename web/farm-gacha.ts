import type { FarmBoard, GachaCurrency, GachaDraw, GachaPrize } from '../assets/scripts/online/farm';
import { goods } from './catalog';
import { pic, safe } from './views';
export { animateDraw } from './farm-gacha-fx';

export interface GachaState {
  currency:GachaCurrency;
  confirm?:1|10;
  spinning?:boolean;
  result?:GachaDraw;
}

type Home=NonNullable<FarmBoard['home']>;
const wallets={coins:'农场币',diamonds:'钻石'};
const icon=(id:GachaCurrency)=>pic(id==='coins'?'farm/token':'market/diamonds');
const format=(v:number)=>v.toLocaleString('en-US');
const rewardName=(r:GachaPrize)=>safe(goods(r.key)!.name.replace('四星宠物蛋',' 4★').replace('一星宠物蛋',' 1★'))+' × '+r.count;
const rare=(r:GachaPrize)=>r.key.startsWith('egg:') && r.key.endsWith('-4');
function prize(r:GachaPrize,info:string) {
  const item=goods(r.key)!;
  return `<div class="fm-prize" ${rare(r)?'data-rare="true"':''}>
    ${pic(item.art)}<b>${rewardName(r)}</b>${info}
  </div>`;
}

function freeDraws(h:Home,currency:GachaCurrency,n:number) {
  return currency==='diamonds'?Math.min(n,h.vipDraws??0):0;
}
export function gachaPrice(h:Home,currency:GachaCurrency,n:number) {
  return h.gacha[currency].price*(n-freeDraws(h,currency,n));
}

function controls(h:Home,state:GachaState) {
  const {currency,confirm}=state, pool=h.gacha[currency], wallet=wallets[currency];
  if(confirm) {
    const free=freeDraws(h,currency,confirm), cost=gachaPrice(h,currency,confirm);
    return `<section class="fm-pay">
      ${pic('market/diamonds')}<h3>${cost?'确认使用钻石':'确认免费扭蛋'}</h3>
      <p>扭蛋 ${confirm} 次${free?'，VIP 免费 '+free+' 次':''}</p>
      <p>${cost?`花费 <strong>${format(cost)}</strong> 钻石，${h.diamonds<cost?'钻石不足':'扣款后剩余 '+format(h.diamonds-cost)+' 钻石'}`:
        '本次不消耗钻石，扭蛋后剩余 '+format((h.vipDraws??0)-free)+' 次免费机会'}</p>
      <p>${(h.eggDraws??0)+confirm>=10?'本次必得一枚随机四星宠物蛋':'再扭 '+(10-(h.eggDraws??0))+' 次必得四星宠物蛋'}</p>
      <div class="fm-draw-actions"><button class="fm-cta jade" data-farm="dismiss">取消</button>
      <button class="fm-cta" data-farm="confirm" ${h.diamonds<cost?'disabled':''}>确认扭蛋</button></div></section>`;
  }
  const tabs=(['coins','diamonds'] as const).map(id=>`<button data-farm="currency:${id}" aria-pressed="${id===currency}">
    ${icon(id)}<span>${wallets[id]}${id==='diamonds'&&h.vipDraws!==undefined?'<small>VIP 免费 '+format(h.vipDraws)+' 次</small>':''}
      <b>${format(h[id])}</b></span></button>`);
  const total=pool.rewards.reduce((v,r)=>v+r.weight,0);
  const slots=pool.rewards.map(r=>{
    const rate=r.weight/total*100;
    const odds=rate<.001?'&lt;0.001':rate>99.999&&rate<100?'&gt;99.999':Number(rate.toFixed(3));
    return prize(r,`<small>${odds}%</small>`);
  });
  const buttons=[1,10].map(n=>{
    const label=n===1?'扭一次':'扭十次', free=freeDraws(h,currency,n), cost=gachaPrice(h,currency,n);
    const price=cost?(free?'VIP ×'+free+' + ':'')+icon(currency)+format(cost):'VIP 免费';
    return `<button class="fm-cta ${n===1?'jade':''}" data-farm="draw:${n}"
      aria-label="${label}，${free?'VIP 免费 '+free+' 次，':''}花费 ${cost} ${wallet}" ${h[currency]<cost?'disabled':''}>
      ${label}<span>${price}</span></button>`;
  });
  return `<div class="fm-pools">${tabs.join('')}</div>
    <h3>${currency==='diamonds'?'普通抽取概率':'本池奖励'}</h3>
    <div class="fm-prizes ${slots.length>2?'many':''}">${slots.join('')}</div>
    <p>${h[currency]<gachaPrice(h,currency,1)?wallet+'不足 · ':''}${currency==='coins'?'自家每收获 1 份作物可得 1 枚农场币':'第 10 抽改为随机四星宠物蛋，六种宠物等概率'}</p>
    <div class="fm-draw-actions">${buttons.join('')}</div>`;
}

function results(draw:GachaDraw,spinning=false) {
  const totals=new Map<GachaPrize['key'],number>();
  draw.rewards.forEach(({key,count})=>totals.set(key,(totals.get(key)??0)+count));
  const summary=Array.from(totals,([key,count])=>rewardName({key,count})).join('　');
  return `<section class="fm-result" ${spinning?'aria-hidden="true" inert':'role="status"'}>
    <h3>${draw.rewards.some(rare)?'获得四星宠物蛋！':'恭喜获得'}</h3>
    <div class="fm-prizes ${draw.rewards.length>1?'ten':'one'}">${draw.rewards.map(r=>prize(r,'')).join('')}</div>
    ${draw.rewards.length>1&&totals.size<=3?'<strong>'+summary+'</strong>':''}
    <p>${draw.mailed?'背包空间不足，溢出奖励已寄往邮箱':'绑定奖励已放入背包'+(draw.rewards.some(r=>r.key.startsWith('egg:'))?'，前往「背包 → 道具」使用':'')}</p>
    <button class="fm-cta" data-farm="collect">收下</button></section>`;
}

export function gachaView(h:Home,state:GachaState) {
  const {result,spinning}=state;
  const panel=spinning?`<div class="fm-show" aria-hidden="true">
      ${pic(result!.rewards.some(rare)?'vfx/halo-gold':'vfx/halo-sun')}</div>
      ${results(result!,true)}<div class="fm-rolling" role="status">正在扭蛋 · ${result!.rewards.length} 次</div>
      <button class="fm-cta jade" data-farm="skip">跳过动画</button>`:result?results(result):controls(h,state);
  return `<div class="fm-shade"><section class="fm-window fm-gacha" role="dialog" aria-modal="true" aria-label="丰收扭蛋机">
    <header><h2>丰收扭蛋机</h2>${spinning?'':`<button class="fm-close" aria-label="关闭" data-farm="dismiss">${pic('ui/close')}</button>`}</header>
    <div class="fm-lottery ${state.currency==='diamonds'?'fm-diamond-draw':''}">
      <div class="fm-booth"><div class="fm-base"></div>
        ${state.currency==='diamonds'?`<div class="fm-pity">
          ${pic('market/egg05-4')}<span><b>再扭 ${10-(h.eggDraws??0)} 次必得四星蛋</b>
          <i style="--done:${(h.eggDraws??0)*10}%"></i></span></div>`:''}
        <div class="fm-device">${pic('farm/machine')}${spinning?'<i></i>':''}</div></div>
      <div class="fm-offer">${result?'<i class="fm-rays" aria-hidden="true"></i>':''}${panel}</div>
      ${spinning?'<canvas aria-hidden="true"></canvas>':''}
    </div></section></div>`;
}
