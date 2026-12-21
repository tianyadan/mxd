import { crops, exchanges, farmLevel, pickable, type FarmAction, type FarmBoard, type FarmRequest } from '../assets/scripts/online/farm';
import type { Profile } from '../assets/scripts/online/progression';
import { clock, dialogView, fieldView, phase, plotFeedback, type Page, type Selection } from './farm-view';
import { animateDraw, gachaPrice } from './farm-gacha';
import { gameAudio } from './game-audio';
import { plotAt } from './farm-layout';
import { FarmWalk } from './farm-walk';
import { request, requestId, ServiceError } from './transport';

const clamp=(n:number,max:number)=>Math.max(0,Math.min(n,max));
export class FarmView {
  readonly ready:Promise<void>;
  private root=document.createElement('section');
  private events=new AbortController();
  private board?:FarmBoard;
  private stamp=0;
  private checkAt=0;
  private timer:number;
  private busy=false;
  private dirty=false;
  private resumeSow=false;
  private state:Selection={page:'',plot:-1,item:0,amount:1,pet:'01',eating:false,gacha:{currency:'coins'}};
  private cancelDraw?:()=>void;
  private walker:FarmWalk;
  private camera={x:64,y:80,zoom:1};

  constructor(host:HTMLElement,private player:Profile,private close:()=>void,private toast:(msg:string)=>void,
    private refresh:()=>void,private failure:(e:unknown)=>void,private social:()=>void) {
    const {signal}=this.events;
    this.root.className='fm';
    this.root.innerHTML='<div class="fm-field">正在打开农场…</div><div class="fm-overlay"></div>';
    host.replaceChildren(this.root);
    this.walker=new FarmWalk(()=>!!this.board && !this.state.page && this.state.plot<0 && !this.root.hidden,foot=>{
      const c=this.camera, x=foot.x*c.zoom-c.x, y=foot.y*c.zoom-c.y;
      c.x+=x-Math.max(126,Math.min(1154,x));
      c.y+=y-Math.max(173*c.zoom+69,Math.min(580-30*c.zoom,y));
      this.moveMap();
    },signal);
    this.panMap();
    this.root.addEventListener('click',event=>{
      if(this.busy || !(event.target instanceof Element)) return;
      const button=event.target.closest<HTMLButtonElement>('[data-farm]');
      if(button) this.click(button.dataset.farm!);
      else if(event.target.matches('.fm-shade')) this.dismiss();
      else if (this.board && !this.state.page && event.target.closest('.fm-world')) {
        const rect=event.target.closest('.fm-world')!.getBoundingClientRect();
        const x=(event.clientX-rect.left)*1408/rect.width,y=(event.clientY-rect.top)*880/rect.height;
        const index=plotAt(x,y);
        if(index>=0) return this.click('plot:'+index);
        this.dismiss();
        this.walker.go(x,y);
      }
    },{signal});
    window.addEventListener('keydown',e=>{
      if(e.key!=='Escape') return;
      e.stopPropagation();
      if(this.busy && this.board) return;
      if(this.state.page || this.state.plot>=0) this.dismiss();
      else if(this.board&&!this.board.home) void this.load();
      else this.close();
    },{capture:true,signal});
    const reload=()=>{
      if(this.busy) this.dirty=true;
      else if(this.board) void this.load(this.board.owner,undefined,true);
    };
    window.addEventListener('moss-farm',reload,{signal});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden) reload()},{signal});
    this.timer=window.setInterval(()=>this.tick(),500);
    this.ready=this.load();
  }
  destroy() {
    clearInterval(this.timer);
    this.cancelDraw?.();
    this.events.abort();
    this.root.remove();
  }
  private now() {return this.board!.now+performance.now()-this.stamp}
  private tick() {
    if(!this.board || document.hidden) return;
    const now=this.now();
    if(!this.busy && performance.now()>this.checkAt) {
      void this.load(this.board.owner,undefined,true);
    }
    const fields=Array.from(this.root.querySelectorAll<HTMLElement>('[data-phase]'));
    if(fields.some((el,i)=>el.dataset.phase!==phase(this.board!.plots[i]!,now))) this.renderField();
    else this.root.querySelectorAll<HTMLElement>('[data-until]').forEach(el=>{
      el.textContent=clock(Number(el.dataset.until)-now);
    });
  }
  private async load(owner?:string,action?:FarmAction,quiet=false) {
    if(this.busy) return;
    this.busy=true;
    if(action?.type==='draw') this.root.querySelector('.fm-gacha')?.setAttribute('aria-busy','true');
    const previous=this.board;
    this.checkAt=performance.now()+(previous?.home&&this.state.page!=='friends'?45000:15000);
    let returnHome=false;
    const input:FarmRequest=action?{owner,action,nonce:requestId(),revision:previous!.revision}:{owner};
    try {
      // A lost response may already have debited the wallet. Replay the exact nonce once.
      const data=await request<FarmBoard>('farm',input).catch(e=>{
        if(action?.type==='draw' && !this.events.signal.aborted && e instanceof ServiceError && !e.status)
          return request<FarmBoard>('farm',input);
        throw e;
      });
      if(action) this.refresh();
      if(this.events.signal.aborted) return;
      this.stamp=performance.now();
      this.board=data;
      if(quiet && previous?.revision===data.revision && previous.home?.gold===data.home?.gold &&
        previous.home?.coins===data.home?.coins && previous.home?.diamonds===data.home?.diamonds && previous.home?.vipDraws===data.home?.vipDraws &&
        previous.home?.gacha.version===data.home?.gacha.version && previous.buddy===data.buddy && JSON.stringify(previous.home?.friends)===JSON.stringify(data.home?.friends)) return;
      const s=this.state;
      if(s.gacha.confirm && previous?.home?.gacha.version!==data.home?.gacha.version) {
        s.gacha.confirm=undefined;
        this.toast('奖池已更新，请重新查看价格和奖励');
      }
      if(previous?.owner!==data.owner) {
        this.walker.stop();
        s.gacha={currency:'coins'};
        s.plot=-1;s.page='';s.item=0;s.pet=data.buddy||'01';s.eating=false;
        this.resumeSow=false;
        this.camera={x:64,y:80,zoom:1};
      }
      if(action) {
        s.amount=1;s.eating=action.type==='feed';
        if('plot' in action) {s.plot=-1;s.page=''}
        if(action.type==='buy' && this.resumeSow && action.item!=='fertilizer') {
          this.resumeSow=false;
          s.page='sow';
        }
        if(data.home && s.page==='pets' && !data.home.stock[s.item]) s.item=this.firstFood();
        if(action.type==='draw' && data.draw) {
          s.gacha={currency:data.draw.currency,result:data.draw,spinning:!matchMedia('(prefers-reduced-motion: reduce)').matches};
          if(!s.gacha.spinning) gameAudio.gacha(data.draw.rewards.length,true);
        } else if(data.message) this.toast(data.message);
      }
      this.renderField();
      // Background sync must not restart a reveal or discard its rewards.
      if(!this.cancelDraw) this.renderDialog();
      if(s.gacha.spinning && !this.cancelDraw) {
        this.cancelDraw=animateDraw(this.root,s.gacha.result!,()=>this.finishDraw());
      }
      if(previous && action && 'plot' in action) this.showChanges(previous,action.type);
    } catch(e) {
      if(this.events.signal.aborted) return;
      if(action?.type==='draw') {
        this.state.gacha.confirm=undefined;
        this.renderDialog();
      }
      if(!previous) this.close();
      else if(action) this.dirty=true;
      else if(!previous.home && quiet) returnHome=true;
      this.failure(e);
    } finally {
      this.busy=false;
      if((returnHome||this.dirty) && !this.events.signal.aborted) {
        this.dirty=false;
        void this.load(returnHome?undefined:this.board?.owner,undefined,!returnHome);
      }
    }
  }
  private run(action:FarmAction) {void this.load(this.board!.owner,action)}
  private showChanges(previous:FarmBoard,type:string) {
    const world=this.root.querySelector('.fm-world')!;
    world.querySelectorAll<HTMLElement>('.fm-plot').forEach((tile,i)=>{
      const text=plotFeedback(previous.plots[i]!,this.board!.plots[i]!);
      if(!text) return;
      const effect=document.createElement('div');
      effect.className='fm-pop '+type;
      effect.style.left=tile.style.left;
      effect.style.top=tile.style.top;
      effect.innerHTML=text;
      world.append(effect);
      setTimeout(()=>effect.remove(),1250);
    });
  }
  private renderField() {
    const field=this.root.querySelector<HTMLElement>('.fm-field')!;
    field.innerHTML=fieldView(this.board!,this.state,this.now(),this.player);
    this.walker.attach(this.root);
    this.moveMap();
  }
  private renderDialog() {
    this.root.querySelector<HTMLElement>('.fm-field')!.inert=!!this.state.page;
    const target=this.root.querySelector('.fm-overlay')!;
    const scroll=target.querySelector('.fm-grid,.fm-list')?.scrollTop??0;
    target.innerHTML=dialogView(this.board!,this.state);
    const grid=target.querySelector('.fm-grid,.fm-list');
    if(grid) grid.scrollTop=scroll;
  }
  private finishDraw() {
    this.cancelDraw?.();
    this.cancelDraw=undefined;
    this.state.gacha.spinning=false;
    this.renderDialog();
  }
  private dismiss() {
    const s=this.state;
    if(s.page==='gacha') {
      if(s.gacha.spinning) return this.finishDraw();
      if(s.gacha.confirm) {s.gacha.confirm=undefined;this.renderDialog();return}
      s.gacha={currency:s.gacha.currency};
    }
    if(s.page) {s.page='';s.eating=false;this.resumeSow=false;this.renderDialog()}
    else if(s.plot>=0) {s.plot=-1;this.renderField()}
  }
  private firstFood() {
    const stock=this.board!.home!.stock;
    return Math.max(0,stock.findIndex(x=>x>0));
  }
  private open(page:Page,item=0) {
    this.walker.stop();
    this.resumeSow=page==='shop'&&this.state.page==='sow';
    Object.assign(this.state,{page,item,amount:1,eating:false});
    this.root.querySelector('.fm-overlay')!.replaceChildren();
    this.renderDialog();
    const grid=this.root.querySelector('.fm-grid');
    const selected=grid?.querySelector<HTMLElement>('[aria-pressed=true]');
    if(grid&&selected) grid.scrollTop=selected.offsetTop-(grid as HTMLElement).offsetTop-12;
  }
  private click(key:string) {
    const [cmd,arg]=key.split(':'),index=Number(arg);
    const b=this.board!,s=this.state,h=b.home;
    const count=s.amount,crop=s.item,plot=s.plot,pet=s.pet;
    switch(cmd) {
      case 'in': case 'out': case 'reset':
        this.zoom(cmd==='reset'?0:cmd==='in'?.2:-.2);return;
      case 'exit': this.close();return;
      case 'dismiss': this.dismiss();return;
      case 'help': this.open('help');return;
      case 'home': void this.load();return;
      case 'visit': void this.load(arg);return;
      case 'social': this.close();this.social();return;
      case 'plot':
        this.walker.stop();
        s.plot=index;
        this.renderField();
        return;
      case 'steal':
        if(!h && plot>=0 && pickable(b.plots[plot]!,this.now())) this.run({type:'steal',plot});
        return;
    }
    if(!h) return;
    if(plot>=0 && (cmd==='pets'||cmd==='shop'||cmd==='stock'||cmd==='gacha')) {
      s.plot=-1;
      this.renderField();
    }
    switch(cmd) {
      case 'select': s.item=index;s.amount=1;s.eating=false;break;
      case 'minus': s.amount--;break;
      case 'plus': s.amount++;break;
      case 'max': s.amount=index;break;
      case 'land': this.run({type:'land',plot});return;
      case 'harvest': this.run({type:'harvest',plot});return;
      case 'harvestAll': this.run({type:'harvest',plot:'all'});return;
      case 'water': this.run({type:'water',plot});return;
      case 'waterAll': this.run({type:'water',plot:'all'});return;
      case 'fertilize':
        if(h.fertilizer) this.run({type:'fertilize',plot});
        else this.open('shop',-1);
        return;
      case 'sowAll': case 'sow': case 'seeds': {
        if(cmd==='sowAll') s.plot=-1;
        const first=crops.find(c=>c.level<=farmLevel(b.xp)&&h.seeds[c.id]);
        this.open(cmd==='seeds'?'seeds':'sow',first?.id??0);
        return;
      }
      case 'plant': this.run({type:'sow',crop,plot:plot<0?'all':plot});return;
      case 'shop': case 'diary': this.open(cmd);return;
      case 'friends': this.open(cmd);void this.load(b.owner,undefined,true);return;
      case 'stock': this.open('stock',this.firstFood());return;
      case 'pets':
        if(!h.pets[s.pet]) s.pet=Object.keys(h.pets)[0]||'';
        this.open('pets',this.firstFood());return;
      case 'gacha': this.open('gacha');return;
      case 'currency':
        if(arg==='coins'||arg==='diamonds') s.gacha={currency:arg};
        break;
      case 'collect': s.gacha={currency:s.gacha.currency};break;
      case 'skip': this.finishDraw();return;
      case 'draw': case 'confirm': {
        const {currency,confirm,result}=s.gacha;
        const n=cmd==='confirm'?confirm:index;
        if(s.page!=='gacha'||result||(n!==1&&n!==10)||h[currency]<gachaPrice(h,currency,n)) return;
        if(currency==='diamonds'&&cmd!=='confirm') {s.gacha.confirm=n;break}
        this.run({type:'draw',currency,count:n,configVersion:h.gacha.version});
        return;
      }
      case 'pet': s.pet=arg!;s.amount=1;s.eating=false;break;
      case 'exchange': this.open('exchange',Math.max(0,exchanges.findIndex(r=>h.stock[r.crop]!>=r.count)));return;
      case 'feed': this.run({type:'feed',crop,pet,count});return;
      case 'follow': this.run({type:'follow',pet:h.active===pet?'':pet});return;
      case 'fertilizerShop': this.open('shop',-1);return;
      case 'buySeed': this.open('shop',crop);return;
      case 'buy': this.run({type:'buy',item:crop<0?'fertilizer':crop,count});return;
      case 'sell': this.run({type:'sell',crop,count});return;
      case 'trade': this.run({type:'exchange',recipe:crop,count});return;
    }
    this.renderDialog();
  }

  private moveMap() {
    const c=this.camera;
    c.x=clamp(c.x,1408*c.zoom-1280);
    c.y=clamp(c.y,880*c.zoom-720);
    const world=this.root.querySelector<HTMLElement>('.fm-world')!;
    world.style.transform=`translate(${-c.x}px,${-c.y}px) scale(${c.zoom})`;
    const foot=this.walker.foot;
    // Fade the sign at the river bank, where the camera cannot pan up any farther.
    this.root.classList.toggle('fm-under-sign', Math.abs(foot.x*c.zoom-c.x-640)<210 && (foot.y-173)*c.zoom-c.y<62);
  }
  private zoom(by:number) {
    const c=this.camera;
    const next=Math.max(1,Math.min(1.6,c.zoom+by));
    if(by===0) this.camera={x:64,y:80,zoom:1};
    else {
      c.x=(c.x+640)*next/c.zoom-640;
      c.y=(c.y+360)*next/c.zoom-360;
      c.zoom=next;
    }
    this.moveMap();
  }
  private panMap() {
    const {signal}=this.events;
    let drag:{id:number;x:number;y:number;cx:number;cy:number}|undefined,moved=false;
    this.root.addEventListener('pointerdown',e=>{
      moved=false;
      if(!e.isPrimary || e.button!==0 || !(e.target instanceof Element) || !e.target.closest('.fm-world')) return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx:this.camera.x,cy:this.camera.y};
    },{signal});
    this.root.addEventListener('pointermove',e=>{
      if(!drag||e.pointerId!==drag.id) return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!moved && Math.hypot(dx,dy)<6) return;
      if(!moved) {this.walker.stop();this.root.setPointerCapture(e.pointerId);}
      moved=true;
      const scale=1280/this.root.getBoundingClientRect().width;
      this.camera.x=drag.cx-dx*scale;
      this.camera.y=drag.cy-dy*scale;
      this.moveMap();
    },{signal});
    const stop=(e:PointerEvent)=>{if(drag?.id===e.pointerId) drag=undefined};
    window.addEventListener('pointerup',stop,{signal});
    window.addEventListener('pointercancel',stop,{signal});
    this.root.addEventListener('click',e=>{if(moved && e.detail) e.stopImmediatePropagation();moved=false},{capture:true,signal});
    this.root.addEventListener('wheel',e=>{
      if(e.target instanceof Element && e.target.closest('.fm-world')) {
        e.preventDefault();this.zoom(e.deltaY<0?.1:-.1);
      }
    },{signal,passive:false});
  }
}
