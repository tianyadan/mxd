import type { FarmBoard, GachaCurrency, GachaDraw, GachaPrize } from '../assets/scripts/online/farm';
import { goods } from './catalog';
import { gameAudio } from './game-audio';
import { gachaTiming } from './game-cues';
import { pic, safe } from './views';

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
function prize(r:GachaPrize,info:string,index:number) {
  const item=goods(r.key)!;
  return `<div class="fm-prize" ${rare(r)?'data-rare="true"':''} style="--delay:${index*50}ms">
    ${pic(item.art)}<b>${rewardName(r)}</b>${info}
  </div>`;
}

function controls(h:Home,state:GachaState) {
  const {currency,confirm}=state, pool=h.gacha[currency], wallet=wallets[currency];
  const cost=(n:number)=>icon(currency)+format(pool.price*n);
  if(confirm) return `<section class="fm-pay">
    ${pic('market/diamonds')}<h3>确认使用钻石</h3>
    <p>花费 <strong>${format(pool.price*confirm)}</strong> 钻石，扭蛋 ${confirm} 次</p>
    <p>${h.diamonds<pool.price*confirm?'钻石不足':'扣款后剩余 '+format(h.diamonds-pool.price*confirm)+' 钻石'}</p>
    <p>${(h.eggDraws??0)+confirm>=10?'本次必得一枚随机四星宠物蛋':'再扭 '+(10-(h.eggDraws??0))+' 次必得四星宠物蛋'}</p>
    <div class="fm-draw-actions"><button class="fm-cta jade" data-farm="dismiss">取消</button>
    <button class="fm-cta" data-farm="confirm" ${h.diamonds<pool.price*confirm?'disabled':''}>确认扭蛋</button></div></section>`;
  const tabs=(['coins','diamonds'] as const).map(id=>`<button data-farm="currency:${id}" aria-pressed="${id===currency}">
    ${icon(id)}<span>${wallets[id]}<b>${format(h[id])}</b></span></button>`);
  const total=pool.rewards.reduce((v,r)=>v+r.weight,0);
  const slots=pool.rewards.map((r,i)=>{
    const rate=r.weight/total*100;
    const odds=rate<.001?'&lt;0.001':rate>99.999&&rate<100?'&gt;99.999':Number(rate.toFixed(3));
    return prize(r,`<small>${odds}%</small>`,i);
  });
  const buttons=[1,10].map(n=>`<button class="fm-cta ${n===1?'jade':''}" data-farm="draw:${n}"
    aria-label="扭${n===1?'一':'十'}次，花费 ${pool.price*n} ${wallet}" ${h[currency]<pool.price*n?'disabled':''}>
    扭${n===1?'一':'十'}次<span>${cost(n)}</span></button>`);
  return `<div class="fm-pools">${tabs.join('')}</div>
    <h3>${currency==='diamonds'?'普通抽取概率':'本池奖励'}</h3>
    <div class="fm-prizes ${slots.length>2?'many':''}">${slots.join('')}</div>
    <p>${h[currency]<pool.price?wallet+'不足 · ':''}${currency==='coins'?'自家每收获 1 份作物可得 1 枚农场币':'第 10 抽改为随机四星宠物蛋，六种伙伴等概率'}</p>
    <div class="fm-draw-actions">${buttons.join('')}</div>`;
}

function results(draw:GachaDraw) {
  const totals=new Map<GachaPrize['key'],number>();
  draw.rewards.forEach(({key,count})=>totals.set(key,(totals.get(key)??0)+count));
  const summary=Array.from(totals,([key,count])=>rewardName({key,count})).join('　');
  return `<section class="fm-result" role="status">
    <h3>${draw.rewards.some(rare)?'获得四星宠物蛋！':'恭喜获得'}</h3>
    <div class="fm-prizes ${draw.rewards.length>1?'ten':'one'}">${draw.rewards.map((r,i)=>prize(r,'',i)).join('')}</div>
    ${draw.rewards.length>1&&totals.size<=3?'<strong>'+summary+'</strong>':''}
    <p>${draw.mailed?'背包空间不足，溢出奖励已寄往邮箱':'绑定奖励已放入背包'+(draw.rewards.some(r=>r.key.startsWith('egg:'))?'，前往「宠物 → 孵化」使用':'')}</p>
    <button class="fm-cta" data-farm="collect">收下</button></section>`;
}

export function gachaView(h:Home,state:GachaState) {
  const {result,spinning}=state;
  const panel=spinning?`<div class="fm-rolling" role="status">正在扭蛋 · ${result!.rewards.length} 次</div>
      <button class="fm-cta jade" data-farm="skip">跳过动画</button>`:result?results(result):controls(h,state);
  return `<div class="fm-shade"><section class="fm-window fm-gacha" role="dialog" aria-modal="true" aria-label="丰收扭蛋机">
    <header><h2>丰收扭蛋机</h2>${spinning?'':`<button class="fm-close" aria-label="关闭" data-farm="dismiss">${pic('ui/close')}</button>`}</header>
    <div class="fm-lottery ${state.currency==='diamonds'?'fm-diamond-draw':''}">
      <div class="fm-booth"><div class="fm-base"></div>
        ${state.currency==='diamonds'&&!spinning?`<div class="fm-pity">
          ${pic('market/egg05-4')}<span><b>再扭 ${10-(h.eggDraws??0)} 次必得四星蛋</b>
          <i style="--done:${(h.eggDraws??0)*10}%"></i></span></div>`:''}
        <div class="fm-device">${pic('farm/machine')}${spinning?'<i></i>':''}</div></div>
      <div class="fm-offer">${result?'<i class="fm-rays" aria-hidden="true"></i>':''}${panel}</div>
      ${spinning?'<canvas width="1440" height="720" aria-hidden="true"></canvas>':''}
    </div></section></div>`;
}

const colors=['#f45150','#22caba','#ffa921','#925df1','#fa70ab','#3ca9fa'];
const unit=(v:number)=>Math.max(0,Math.min(1,v));
function capsule(c:CanvasRenderingContext2D,x:number,y:number,r:number,angle:number,color:string,open=0) {
  c.save();
  c.translate(x,y);c.rotate(angle);
  c.shadowColor='#59233766';c.shadowBlur=r*.18;c.shadowOffsetY=r*.12;
  for(const side of [-1,1]) {
    c.save();
    c.translate(0,side*open*r*1.35);
    c.rotate(side*open*.28);
    const shine=c.createRadialGradient(-.4*r,-.5*r,0,0,0,1.12*r);
    shine.addColorStop(0,'#fffde3');shine.addColorStop(.32,side<0?color:'#fff2ac');
    shine.addColorStop(.85,side<0?color:'#f39735');shine.addColorStop(1,'#9e3747');
    c.fillStyle=shine;c.beginPath();
    c.arc(0,0,r,0,Math.PI,side<0);c.closePath();c.fill();
    c.shadowColor='transparent';c.strokeStyle='#fff5b6';c.lineWidth=r*.065;c.stroke();
    if(side<0) {c.fillStyle='white';c.beginPath();c.ellipse(-.4*r,-.55*r,.24*r,.1*r,-.55,0,Math.PI*2);c.fill()}
    c.restore();
  }
  c.restore();
}

// Match the painted model's dome, knob and outlet. Motion is local to this
// dialog, so moving the camera or scaling the game for mobile has no effect.
export function animateDraw(root:HTMLElement,draw:GachaDraw,done:()=>void) {
  const canvas=root.querySelector<HTMLCanvasElement>('.fm-lottery canvas')!;
  const ctx=canvas.getContext('2d');
  const device=root.querySelector<HTMLElement>('.fm-device')!;
  const box=canvas.getBoundingClientRect(), rect=device.getBoundingClientRect();
  const scale=canvas.width/box.width,w=rect.width*scale,h=rect.height*scale;
  const x=(rect.left-box.left)*scale+w*.5, y=(rect.top-box.top)*scale;
  const output=y+h*.838, dome=y+h*.39;
  const count=draw.rewards.length;
  const stopSound=gameAudio.gacha(count);
  let frame=0;
  const start=performance.now();
  const update=(now:number)=>{
    const t=now-start;
    if(!ctx||t>gachaTiming.end) return done();
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.save();
    ctx.beginPath();ctx.ellipse(x,dome,w*.415,h*.198,0,0,Math.PI*2);ctx.clip();
    ctx.globalAlpha=unit(t/165)*unit((1050-t)/230);
    for(let i=0;i<18;i++) {
      const a=t*.006+i*2.4, d=w*(.08+.24*((i*7)%17)/16);
      capsule(ctx,x+Math.cos(a)*d,dome+Math.sin(a)*d*.93+Math.sin(3*a)*12,w*(.083+.012*(i%3)),a,colors[i%6]!);
    }
    ctx.restore();
    for(let i=0;i<count;i++) {
      const flight=unit((t-gachaTiming.eject-i*gachaTiming.step)/675);
      if(!flight) continue;
      const targetX=count===1?1015:712+i%5*148,targetY=count===1?334:243+Math.floor(i/5)*164;
      const u=flight*(2-flight),open=unit((t-gachaTiming.open-i*20)/260);
      const px=x+(targetX-x)*u,py=output+(targetY-output)*u-Math.sin(flight*Math.PI)*157;
      const r=w*.102*(count===1?1+1.55*u:1+.24*u)*unit(flight*8);
      ctx.save();ctx.globalAlpha=unit((gachaTiming.end-t)/280);
      const glow=ctx.createRadialGradient(px,py,0,px,py,2.5*r);
      glow.addColorStop(0,'white');glow.addColorStop(.36,'#ffe260d9');glow.addColorStop(1,'#ffb71800');
      ctx.fillStyle=glow;ctx.fillRect(px-r*2.5,py-r*2.5,5*r,5*r);
      capsule(ctx,px,py,r,Math.PI*2*flight,rare(draw.rewards[i]!)?'#ffb722':colors[i%6]!,open);
      if(open) {
        ctx.fillStyle='white';
        for(let j=0;j<12;j++) {
          const a=j*Math.PI/6+open*.35;
          ctx.beginPath();ctx.arc(px+Math.cos(a)*open*r*1.85,py+Math.sin(a)*open*r*1.85,4,0,2*Math.PI);ctx.fill();
        }
      }
      ctx.restore();
    }
    frame=requestAnimationFrame(update);
  };
  frame=requestAnimationFrame(update);
  return ()=>{cancelAnimationFrame(frame);stopSound?.()};
}
