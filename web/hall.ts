import { vipInfo } from '../assets/scripts/online/vip';
import { hallLimit, hallRanks, hallSize, type HallHero, type HallPage, type HallMetric, type HallRow } from '../assets/scripts/online/hall';
import { accessories, slotKeys, slots } from '../assets/scripts/online/pack';
import { offhands, pets, weapons } from '../assets/scripts/online/progression';
import type { Snapshot } from '../assets/scripts/online/protocol';
import { levelBadge } from './level';
import { petArt } from './pet-art';
import { portrait, publicAttributes, selfHero } from './portrait';
import type { SocialView } from './social';
import { request } from './transport';
import { playerLabel, genderIcon, pic, safe } from './views';
import { weaponKey } from './weapon-forms';

const metrics=Object.entries(hallRanks) as [HallMetric,string][];
const number=(n:number)=>n.toLocaleString('en-US');
const hints:Record<HallMetric,string>={
  power:'按当前装备和养成计算战斗力',
  level:'等级相同时，当前经验更多的玩家在前',
  win:'正式赛胜场 ÷ 总场次，未参赛者不上榜。同胜率多场优先',
  vip:'按当前有效的 VIP 等级排名',
  farm:'农场等级相同时，经验更多的玩家在前',
};

function score(row:HallRow,metric:HallMetric) {
  const value=row.value;
  if(metric==='win') {
    const win=(value*100).toFixed(1)+'%';
    return `<span class="hf-result"><small>${row.wins}胜 / ${row.games}场</small> ${win}</span>`;
  }
  return metric==='power'?number(value):metric==='vip'?'VIP '+value:value+' 级';
}

function ranking(page:HallPage, self:string) {
  if(!page.total) return `<div class="hf-empty">${pic('dock/team')}<b>还没有正式赛战绩</b>
    <span>完成一场 1 对 1、2 对 2 或 4 对 4 竞技赛即可上榜</span></div>`;
  return page.rows.map(p=>{
    const f=p.fighter;
    const title=weapons.find(w=>w.id===f.weapon)?.name??'';
    return `<button class="hf-row" data-person="${safe(p.id)}" aria-label="第 ${p.rank} 名 ${safe(p.name)}" aria-pressed="false">
      <span class="hf-rank" data-rank="${p.rank}"><i>${p.rank}</i></span>
      <span class="hf-name"><i class="hf-status ${p.online?'on':''}" title="${p.online?'在线':'离线'}"></i>
        <b>${playerLabel(p.name,p.vipLevel)}</b>${self===p.id?'<em>我</em>':''}</span>
      <span class="hf-weapon">${pic('weapon/'+weaponKey(f.weapon,f.form))}${safe(title)}</span>
      <strong>${score(p,page.metric)}</strong>
    </button>`;
  }).join('');
}

function displayHero(p:HallHero) {
  const f=p.fighter;
  const gear=slotKeys.map(key=>{
    const item=accessories.find(v=>v.id===f.display?.worn[key]);
    const desc=slots[key]+' · '+(item?.name??'未装备');
    return `<button class="hf-slot" data-item="${safe(desc)}" aria-label="${safe(desc)}" title="${safe(desc)}">
      ${item?pic('pack/'+item.id):slots[key]}</button>`;
  });
  const item=(slot:string,src:string,name?:string,extra='')=>`<button data-item="${safe(slot+' · '+(name??'无')+extra)}">
    ${name?pic(src):'<i>—</i>'}<span><small>${slot}${extra}</small>${safe(name??(slot==='宠物'?'未出战':'未装备'))}</span></button>`;
  return `<div class="hf-player-title">${levelBadge(p.level)}<b>${playerLabel(p.name,p.vipLevel)}</b>
      ${p.gender?genderIcon(p.gender):''}<small>${p.online?'在线':'离线'}</small></div>
    <div class="hf-stage">
      <div class="hf-rail">${gear.slice(0,4).join('')}</div>
      <div class="hf-hero">${portrait(p.look,f,f.display?.worn.flight)}</div>
      <div class="hf-rail">${gear.slice(4).join('')}</div>
      <strong class="hf-power">战力　${number(p.power)}</strong>
    </div>
    <div class="hf-tools">
      ${item('武器','weapon/'+weaponKey(f.weapon,f.form),weapons.find(x=>x.id===f.weapon)?.name,' +'+(f.weaponLevel??0))}
      ${item('副手','offhand/'+f.offhand,offhands.find(x=>x.id===f.offhand)?.name,f.offhand?' +'+(f.display?.offhandLevel??0):'')}
      ${item('宠物',petArt(f),pets.find(x=>x.id===f.pet)?.name,f.pet?' Lv.'+(f.display?.petLevel??1):'')}
    </div>
    <div class="hf-attrs">${Object.entries(publicAttributes(f)).map(([k,v])=>`<span>${k}<b class="${(v??0)>=1e6?'hf-big':''}">${number(v??0)}</b></span>`).join('')}</div>
    <div class="hf-actions"><button data-hall="profile">查看资料</button><button data-hall="friend"></button></div>`;
}

export class Hall {
  private root=document.createElement('section');
  private page?:HallPage;
  private selected:HallHero;
  private ticket=0;
  private listeners=new AbortController();
  private hintTimer=0;
  readonly ready:Promise<void>;

  constructor(host:HTMLElement,private snapshot:Snapshot,private social:SocialView,
    private close:()=>void,private bag:()=>void) {
    this.selected=selfHero(snapshot);
    this.root.className='hall';
    this.root.setAttribute('role','dialog');
    this.root.setAttribute('aria-label','名人堂');
    this.root.setAttribute('aria-modal','true');
    this.root.innerHTML=`<div class="hf-window">
      <span class="hf-range">本服前 ${hallLimit} 名</span>
      <header class="hf-banner"><b>名人堂</b></header>
      <button class="hf-close" aria-label="关闭名人堂" data-hall="close">${pic('ui/close')}</button>
      <section class="hf-profile" aria-live="polite"></section>
      <section class="hf-board">
        <nav class="hf-tabs" aria-label="切换榜单">${metrics.map(([key,name])=>
          `<button data-metric="${key}">${name}</button>`).join('')}</nav>
        <div class="hf-header"><span>名次</span><span>玩家昵称</span><span>武器</span><span></span></div>
        <div class="hf-list"></div>
        <footer><button class="hf-mine" data-hall="mine"></button>
          <button class="hf-nav" data-hall="prev" aria-label="上一页">‹</button>
          <span class="hf-pages"></span>
          <button class="hf-nav" data-hall="next" aria-label="下一页">›</button>
          <button class="hf-refresh" data-hall="refresh" aria-label="刷新排行">↻</button></footer>
        <div class="hf-hint"></div>
      </section>
      <output hidden></output>
    </div>`;
    host.replaceChildren(this.root);
    const {signal}=this.listeners;
    this.root.addEventListener('click',e=>this.click(e),{signal});
    this.social.addEventListener('contacts',()=>this.friendButton(),{signal});
    this.select(this.selected);
    this.ready=this.load('power',1);
  }

  private el(selector:string) { return this.root.querySelector<HTMLElement>(selector)!; }

  destroy() {
    this.ticket++;
    this.listeners.abort();
    clearTimeout(this.hintTimer);
    this.root.remove();
  }

  update(snapshot:Snapshot) {
    // Expiry, the end of a trial and midnight growth can all change a badge without a save.
    const previous=this.snapshot;
    if(previous.profileKey===snapshot.profileKey &&
       vipInfo(previous.profile,previous.serverTime).level===vipInfo(snapshot.profile,snapshot.serverTime).level) return;
    this.snapshot=snapshot;
    if(this.selected.id===snapshot.self) this.select(selfHero(snapshot));
    if(this.page) void this.load(this.page.metric,this.page.page);
  }

  private async load(metric:HallMetric,page:number,first=false) {
    const token=++this.ticket;
    const board=this.el('.hf-board');
    board.setAttribute('aria-busy','true');
    for(const tab of Array.from(board.querySelectorAll('button[data-metric]')))
      tab.setAttribute('aria-pressed',String(tab.getAttribute('data-metric')===metric));
    this.el('.hf-header span:last-child').textContent=hallRanks[metric];
    this.el('.hf-hint').textContent=hints[metric];
    this.el('.hf-list').innerHTML='<div class="hf-empty">正在读取榜单…</div>';
    this.el('footer').hidden=true;
    try {
      const data=await request<HallPage>('hall',{metric,page});
      if(token!==this.ticket) return;
      const pages=Math.max(1,Math.ceil(data.total/hallSize));
      if(page>pages) return void this.load(metric,pages,first);
      this.page=data;
      this.el('.hf-list').innerHTML=ranking(data,this.snapshot.self);
      this.el('.hf-mine').textContent='我的排名　'+(data.mine?'第 '+data.mine+' 名':'未上榜');
      this.el('.hf-pages').textContent=page+' / '+pages;
      this.root.querySelector<HTMLButtonElement>('[data-hall=prev]')!.disabled=page===1;
      this.root.querySelector<HTMLButtonElement>('[data-hall=next]')!.disabled=page===pages;
      this.el('footer').hidden=false;
      const target=first?data.rows[0]:data.rows.find(r=>r.id===this.selected.id);
      this.select(target??selfHero(this.snapshot));
    } catch(err) {
      if(token!==this.ticket) return;
      this.el('.hf-list').innerHTML=`<div class="hf-empty">${safe(err instanceof Error?err.message:'读取失败')}
        <button data-metric="${metric}">重新读取</button></div>`;
    } finally {
      if(token===this.ticket) board.removeAttribute('aria-busy');
    }
  }

  private select(p:HallHero) {
    this.selected=p;
    this.el('.hf-profile').innerHTML=displayHero(p);
    this.el('output').hidden=true;
    for(const row of Array.from(this.root.querySelectorAll<HTMLElement>('[data-person]')))
      row.setAttribute('aria-pressed',String(row.dataset.person===p.id));
    this.friendButton();
  }

  private friendButton() {
    const button=this.root.querySelector<HTMLButtonElement>('[data-hall=friend]')!;
    const state=this.social.friendship(this.selected.id);
    button.textContent={self:'我的背包',friend:'已是好友',incoming:'同意申请',pending:'已申请',new:'添加好友'}[state];
    button.disabled=state==='friend'||state==='pending';
  }

  private click(e:MouseEvent) {
    const b=(e.target as Element).closest('button');
    if(!b || b.disabled) return;
    const {person,hall,metric,item}=b.dataset;
    if(hall==='close') return this.close();
    if(item) {
      const label=this.el('output');
      label.textContent=item;label.hidden=false;
      clearTimeout(this.hintTimer);
      this.hintTimer=window.setTimeout(()=>{label.hidden=true;},1850);
      return;
    }
    const id=this.selected.id;
    if(hall==='profile') return id===this.snapshot.self?this.social.openProfile():this.social.inspect(id);
    if(hall==='friend') return id===this.snapshot.self?this.bag():this.social.befriend(id);
    if(metric) return void this.load(metric as HallMetric,1);
    const p=this.page;
    if(!p) return;
    if(person) {
      const hero=p.rows.find(r=>r.id===person);
      if(hero) this.select(hero);
    } else if(hall==='mine') {
      this.select(selfHero(this.snapshot));
      if(p.mine && Math.ceil(p.mine/hallSize)!==p.page) void this.load(p.metric,Math.ceil(p.mine/hallSize));
    } else if(hall==='refresh') void this.load(p.metric,p.page);
    else if(hall==='prev'||hall==='next') void this.load(p.metric,p.page+(hall==='prev'?-1:1),true);
  }
}
