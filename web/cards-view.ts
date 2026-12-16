import type { Profile, ProfileAction } from '../assets/scripts/online/progression';
import { owned } from '../assets/scripts/online/market';
import {
  cardAttributes, cardById, cardCost, cardDecks, cardEffect, cardEffects, cardGroups, cardMax,
  cardOddsText, cardPackIds, cardPacks, cardQualities, cardSouls, cardStarter, cardTitle,
  cardUnlock, equippedCards, firstCards, openingSouls,
  type CardPack, type Cards, type DeckId, type EquippedCard,
} from '../assets/scripts/online/cards';

export type CardDialog={page:'help'} | {page:'result'} | {page:'bonus'} | {page:'card';id:string;slot?:number};
export interface CardUI {
  button:(html:string,fn:()=>void,css:string,label?:string,disabled?:boolean,selected?:boolean)=>string;
  open:(view?:CardDialog)=>void;
  send:(action:ProfileAction)=>void;
  shop:()=>void;
}

const tabs={bag:'卡册',pack:'卡盒',deck:'套牌'};
const filters={all:'全部',main:'主卡',sub:'副卡'};
const cardsTotal=Object.keys(cardById).length;
const statKeys=Object.keys(cardAttributes) as (keyof typeof cardAttributes)[];
const img=(art:string)=>`<img src="/game-art/${art}.webp" alt="">`;
const souls=(n:number)=>`<span class="cd-souls">${img('pack/crystal')}卡魂 <b>${n<1000000?n.toLocaleString('zh-CN'):stockLabel.format(n)}</b></span>`;
const title=(s:string)=>`<div class="inv-title">${s}</div>`;
const stockLabel=new Intl.NumberFormat('zh-CN',{notation:'compact',maximumFractionDigits:1});
const role=(main:boolean)=>main?'主卡':'副卡';
const count=(p:Profile,pack:CardPack)=>owned(p,'cardPack:'+pack);
const deckOf=(id:DeckId)=>cardDecks.find(d=>d.id===id)!;
const compass=`<svg class="cd-star-map" viewBox="0 0 500 400" fill="none" stroke="currentColor" aria-hidden="true">
  <circle cx="250" cy="200" r="180" stroke-width="2"/>
  <circle cx="250" cy="200" r="174" stroke-width="4" stroke-dasharray="1 6.6"/>
  <circle cx="250" cy="200" r="149"/><circle cx="250" cy="200" r="138" stroke-width="3"/>
  <path d="M250 16 430 213 250 384 70 213ZM94 108 406 292M94 292 406 108M250 20V380M70 200H430"/>
  ${Array.from({length:12},(_,i)=>`<g transform="rotate(${i*30} 250 200)">
    <path d="M250 22 258 44 250 58 242 44ZM250 63Q223 108 162 99"/>
    <path d="M250 32 254 44 250 51 246 44Z" fill="currentColor"/></g>`).join('')}
</svg>`;
const filigree=`<svg class="cd-lines" viewBox="0 0 120 164" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
  <rect x="5" y="5" width="110" height="154" rx="7"/>
  <path d="M6 29Q31 6 60 6T114 29M6 116Q33 132 60 132T114 116M6 143Q18 145 27 158M114 143Q102 145 93 158"/>
  <path fill="currentColor" d="M60 2L71 7 60 12 49 7ZM60 152L71 157 60 162 49 157Z"/>
</svg>`;

// Each portrait is shared with its encounter or equipment screen. Frames and
// badges scale with the card from the small index up to the inspection panel.
function face(id:string,b:Cards,quality?:number) {
  const item=b.collection[id], spec=cardById[id]!, q=quality??item?.quality;
  const badge=q===undefined?'未得':cardQualities[q]+'卡';
  const note=quality!==undefined&&(!item||item.quality!==quality)?'':item?'Lv.'+item.level:'未收集';
  return `<span class="cd-face cd-art-${spec.deck} cd-q${q??'x'}">
    <span class="cd-portrait">${img(spec.art)}</span>${filigree}
    <span class="cd-corner${spec.main?' main':''}">${spec.main?'主':'副'}</span>
    <small>${badge}</small><b>${spec.name}</b><i>${note}</i>
  </span>`;
}
function vacant(slot:number) {
  return `<span class="cd-back">${filigree}<b>＋</b><span>${role(slot===0)}</span></span>`;
}
function summary(p:Profile) {
  const totals=cardEffects(equippedCards(p));
  return `<div class="cd-stats">${statKeys.map(k=>`<div>${cardAttributes[k]}<b>+${totals[k]}</b></div>`).join('')}</div>`;
}
function bonusLabel(b:ReturnType<typeof cardGroups>[number]['active'][number]) {
  return `${b.count} 张　${cardAttributes[b.stat]} +${b.value}`;
}
const cardLabel=(b:Cards,id:string)=>cardTitle({id,...b.collection[id]!});
const action='inv-action inv-';

export class CardsView {
  private page?:keyof typeof tabs;
  private pack:CardPack='any';
  private deck:DeckId='relic';
  private filter:keyof typeof filters='all';
  private index=0;
  private slot?:number;

  selectPack(id:string) {
    this.pack=cardPackIds.find(k=>k===id)??'any';
    this.page='pack';
  }
  private select(filter:keyof typeof filters,slot?:number) {
    this.page='bag';this.filter=filter;this.slot=slot;this.index=0;
  }

  pageHtml(p:Profile,ui:CardUI) {
    const {button,open}=ui, b=p.cards??firstCards();
    if(p.level<cardUnlock) return `<section class="cd-gate">${compass}
      <div>${['1-0','relic-0','5-0'].map((id,i)=>face(id,b,[0,2,1][i])).join('')}</div>
      <h2>${img('ui/lock')}角色 ${cardUnlock} 级开放卡牌</h2>
      <p>集齐套牌，装备 1 张主卡和 4 张副卡。解锁后可领取 ${cardStarter} 个星轨卡盒。</p>
      <span>当前 ${p.level} 级　·　还差 ${cardUnlock-p.level} 级</span></section>`;
    const cards=equippedCards(p), sets=cardGroups(cards).filter(g=>g.active.length);
    const total=cardPackIds.reduce((n,k)=>n+count(p,k),0);
    const current=this.page??(b.claimed&&Object.keys(b.collection).length?'bag':'pack');
    const positions=[[243,219],[86,133],[400,133],[86,303],[400,303]];
    const slots=b.slots.map((id,i)=>{
      const label=id?'查看 '+cardLabel(b,id):i?'选择副卡 '+i:'选择主卡';
      return `<div class="cd-position${i?'':' lead'}" style="left:${positions[i]![0]}px;top:${positions[i]![1]}px">
        ${button(id?face(id,b):vacant(i),()=>{
          if(id) return open({page:'card',id});
          this.select(i?'sub':'main',i); open();
        },'cd-slot',label,false,current==='bag'&&i===this.slot&&!id)}
        </div>`;
    }).join('');
    const left=`<section class="cd-table" aria-label="出战卡阵">
      ${compass}<header>${button('?',()=>open({page:'help'}),'cd-help','卡牌说明')}我的卡阵 <b>${cards.length} / 5</b></header>
      ${slots}
      <div class="cd-totals">${button(`<span>出战加成</span><b>${sets.length?'已激活 '+sets.length+' 套':'套牌未激活'}　›</b>`,
        ()=>open({page:'bonus'}),'cd-inspect','查看卡牌加成')}${summary(p)}</div>
    </section>`;
    const nav=(Object.keys(tabs) as (keyof typeof tabs)[]).map(k=>button(tabs[k]+
      (k==='pack'&&(total||!b.claimed)?'<em></em>':''),()=>{
        this.page=k;
        if(k==='bag') this.select('all');
        if(k==='pack'&&!count(p,this.pack)) this.selectPack(cardPackIds.find(id=>count(p,id))??'any');
        open();
      },'inv-nav',tabs[k],false,current===k)).join('');
    const content=current==='bag'?this.album(b,ui):current==='deck'?this.suits(p,b,ui):this.boxes(p,b,ui);
    return left+`<section class="cd-book"><nav>${nav}${souls(b.souls)}</nav>${content}</section>`;
  }

  private boxes(p:Profile,b:Cards,{button,open,send,shop}:CardUI) {
    const pack=this.pack, stock=count(p,pack);
    const icon=(id:CardPack)=>img('market/cardPack-'+id);
    const intro=b.claimed
      ? `<span>点击卡盒选择卡池</span>${button('商城购买 ›',shop,'cd-link')}`
      : `<span>初见礼 · 星轨卡盒 × ${cardStarter}</span>${button('免费领取',()=>{
        this.selectPack('any');send({type:'cards',op:'starter'});
      },action+'orange','领取初见礼')}`;
    const pool=pack==='any'?'全部 '+cardsTotal+' 张卡牌':deckOf(pack).name+' · 限定 5 张';
    const options=cardPackIds.map(k=>button(`${icon(k)}<strong>×${stockLabel.format(count(p,k))}</strong><b>${cardPacks[k]}</b>`,
      ()=>{this.selectPack(k);open();},'cd-pack',cardPacks[k],false,pack===k)).join('');
    const recall=button(img('pack/shard')+'<b>上次开盒</b>',()=>open({page:'result'}),'cd-pack cd-recall','上次开盒',!b.last.length);
    const use=(n:1|10)=>button(n===1?'开启 1 盒':'开启 10 盒',()=>send({type:'cards',op:'open',pack,count:n}),
      action+(n===1?'teal':'orange'),'开启 '+n+' 盒',stock<n);
    return `<div class="cd-intro">${intro}</div>
      <div class="cd-packs">${options}${recall}</div>
      <div class="cd-pool"><b>${cardPacks[pack]}　·　${pool}</b>
        <span>${cardOddsText}　每盒 1 张 + ${openingSouls} 卡魂</span></div>
      <div class="inv-actions">${use(1)}${use(10)}</div>`;
  }

  private album(b:Cards,{button,open}:CardUI) {
    const filter=this.filter;
    const list=Object.keys(b.collection).filter(id=>filter==='all'||cardById[id]!.main===(filter==='main'))
      .sort((a,c)=>b.collection[c]!.quality-b.collection[a]!.quality || b.collection[c]!.level-b.collection[a]!.level);
    const pages=Math.max(1,Math.ceil(list.length/8));
    this.index=Math.min(this.index,pages-1);
    const nav=(Object.keys(filters) as (keyof typeof filters)[]).map(k=>button(filters[k],
      ()=>{this.select(k);open();},'cd-filter',filters[k],false,k===filter)).join('');
    const grid=list.slice(this.index*8,this.index*8+8).map(id=>button(face(id,b)+
      (b.slots.includes(id)?'<em>出战</em>':''),()=>open({page:'card',id}),'cd-tile',cardLabel(b,id))).join('');
    const flip=(step:number)=>()=>{this.index+=step;open();};
    const empty=`<div class="cd-empty">${img('market/cardPack-any')}<p>还没有${filter==='all'?'卡牌':filters[filter]}</p>
      ${button('前往开盒',()=>{this.page='pack';open();},action+'orange')}</div>`;
    return `<div class="cd-filters">${nav}<b>已收集 ${Object.keys(b.collection).length}/${cardsTotal}</b></div>
      <div class="cd-album">${grid||empty}</div>
      <div class="cd-pages">${button('◀',flip(-1),'inv-sub','上一页',!this.index)}
      ${this.index+1} / ${pages}${button('▶',flip(1),'inv-sub','下一页',this.index+1===pages)}</div>`;
  }

  private suits(p:Profile,b:Cards,{button,open}:CardUI) {
    const groups=cardGroups(equippedCards(p)), {deck,count,active}=groups.find(g=>g.deck.id===this.deck)!;
    const nav=groups.map(({deck:d})=>button(d.name,()=>{this.deck=d.id;open();},'cd-filter',d.name,false,d.id===deck.id)).join('');
    const cards=deck.cards.map(c=>button(face(c.id,b)+(b.slots.includes(c.id)?'<em>出战</em>':''),
      ()=>open({page:'card',id:c.id}),'cd-tile',c.name)).join('');
    return `<div class="cd-decks">${nav}</div>
      <div class="cd-lineup">${cards}</div>
      <div class="cd-bonds">${deck.bonuses.map(bonus=>`<span class="${active.includes(bonus)?'active':''}">
        ${bonusLabel(bonus)} <b>${active.includes(bonus)?'已激活':'未激活'}</b></span>`).join('')}</div>
      <div class="cd-intro"><span>已收集 ${deck.cards.filter(c=>b.collection[c.id]).length}/5　出战 ${count}/5</span>
      ${button('获取卡牌 ›',()=>{this.selectPack(deck.id);open();},'cd-link')}</div>`;
  }

  dialog(p:Profile,view:CardDialog,ui:CardUI) {
    const {button,open,send}=ui,b=p.cards??firstCards();
    const done=button('知道了',()=>open(),action+'teal');
    const legacy=p.pack.studies.card?'旧版守林者卡的防御 +'+p.pack.studies.card+' 单独保留。':'';
    if(view.page==='help') return `${title('卡牌说明')}
      <div class="cd-rules">
      <p>15 级开放。商城道具、通关和邮件可得卡盒。前五关各掉本套卡盒，之后掉星轨卡盒。优先开启绑定卡盒，通用盒在全部 ${cardsTotal} 张中等概率抽取，主题盒在本套 5 张中等概率抽取。</p>
      <p>每盒获得 1 张牌和 ${openingSouls} 卡魂。品质概率为${cardOddsText}。同名牌保留最高品质和原等级，另一张自动化为卡魂，铜 / 银 / 金分别为 ${cardSouls.join(' / ')} 点。</p>
      <p>出战 1 张主卡和 4 张副卡。同套出战 2、4、5 张时逐档叠加效果，替换和卸下都保留卡牌。只有出战卡提供加成。${legacy}</p>
      <p>卡魂可将卡牌升至 ${cardMax} 级。每级生命 +1，每 5 级还会提高专属属性。铜、银、金卡升级消耗相同。</p></div>
      <div class="inv-actions">${done}</div>`;
    if(view.page==='bonus') {
      const groups=cardGroups(equippedCards(p)).filter(g=>g.count);
      return `${title('出战加成')}${summary(p)}
        <div class="cd-bonds">${groups.map(g=>`<b>${g.deck.name}　${g.count} / 5</b>${g.active.map(x=>
          `<span class="active">${bonusLabel(x)}<b>已计入</b></span>`).join('')}`).join('')||'选择主卡与副卡加入卡阵'}</div>
        <p>套牌加成已计入上方合计。${legacy}</p>
        <div class="inv-actions">${button('查看套牌',()=>{this.page='deck';open();},action+'orange')}${done}</div>`;
    }
    if(view.page==='result') {
      const results=b.last.map(({id,quality,kind,souls},i)=>{
        const flag=kind==='new'?'新卡':kind==='promote'?'升品':'重复';
        return `<div style="animation-delay:${i*75}ms">${face(id,b,quality)}
          <b class="cd-${kind}">${flag} +${souls}</b></div>`;
      }).join('');
      return `${title('开盒结果')}<div class="cd-results${b.last.length===1?' single':''}">${results}</div>
        <p>获得卡魂 +${b.last.reduce((n,r)=>n+r.souls,0)}　同名卡保留最高品质</p>
        <div class="inv-actions">${button('返回卡盒',()=>open(),action+'cream')}
          ${button('查看卡册',()=>{this.select('all');open();},action+'teal')}</div>`;
    }
    const {id,slot}=view, spec=cardById[id]!, deck=deckOf(spec.deck), held=b.collection[id];
    const from=role(spec.main)+'　·　'+deck.name;
    const seek=()=>{this.selectPack(deck.id);open();};
    if(!held) return `${title(spec.name)}<div class="cd-detail">${face(id,b)}
      <div><b>${from}</b><p>尚未收集 · ${cardAttributes[spec.stat]}加成</p>
      <p>开启${cardPacks[spec.deck]}，每盒有 20% 概率抽到这张牌。</p></div></div>
      <div class="inv-actions">${button('前往开盒',seek,action+'orange')}${done}</div>`;
    const selected:EquippedCard={id,...held}, cost=cardCost(held.level);
    const stats=(lv:number)=>{
      const value=cardEffect({...selected,level:lv});
      return statKeys.filter(k=>value[k]).map(k=>cardAttributes[k]+' +'+value[k]).join('　');
    };
    const equipped=b.slots.indexOf(id);
    const preferred=this.slot!==undefined&&!b.slots[this.slot]&&this.slot>0?this.slot:undefined;
    const target=spec.main?0:slot??preferred??b.slots.findIndex((ref,i)=>!ref&&i>0);
    const previous=target<0?null:b.slots[target];
    const slots=equipped<0&&!spec.main&&(target<0||slot!==undefined)
      ? `<div class="cd-swap">${b.slots.slice(1).map((other,i)=>button(other?cardById[other]!.name:'空位',
        ()=>open({page:'card',id,slot:i+1}),'cd-filter','替换副卡 '+(i+1),false,slot===i+1)).join('')}</div>`:'';
    const equip=equipped>=0
      ? button('卸下',()=>send({type:'cards',op:'remove',slot:equipped}),action+'cream')
      : button(target<0?'请选择替换卡':previous?'替换 '+cardById[previous]!.name:'装备',
        ()=>{this.slot=undefined;send({type:'cards',op:'equip',id,slot:target});},action+'orange','',target<0);
    const upgrade=button(!cost?'已满级':b.souls<cost?'卡魂不足':'升级 · '+cost+' 卡魂',
      ()=>send({type:'cards',op:'upgrade',id}),action+'teal','卡魂升级',!cost||b.souls<cost);
    return `${title(spec.name)}<div class="cd-detail">${face(id,b)}
      <div><b>${from}　·　${cardQualities[held.quality]}卡</b>
        <p>当前　${stats(held.level)}</p><p>${cost?'下级　'+stats(held.level+1):'已达满级'}</p>
        ${souls(b.souls)}${cost?`<small>升级需 ${cost} 卡魂</small>`:''}
      </div></div>
      ${slots}<div class="inv-actions">${button('查看套牌',()=>{this.page='deck';this.deck=spec.deck;open();},action+'cream')}
      ${upgrade}${equip}</div>`;
  }
}
