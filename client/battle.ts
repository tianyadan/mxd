import {centerAngleRange,chargePower,comboCost,shotPattern,
  type Direction,type Combo,type Player} from '../assets/scripts/online/arena';
import {expeditionPrices,type Room} from '../assets/scripts/online/protocol';
import {stride} from '../web/walk';
import {Field} from './field';
import {deck,distanceRuler,nextCombo,type Card} from './battle-deck';
import {BattleHud} from './battle-hud';
import {toolsCost,availableWalk} from '../assets/scripts/online/combat';
import {type Stage,milk,ink,gold} from './ui';
import type {Session} from './session';

function result(u:Stage,g:Session,r:Room){
  const board=r.board,won=r.result?.won;
  if(board&&g.elapsed<board.introMs){
    u.block();u.shade();
    const t=g.elapsed/1000;
    if(g.effects){
      const c=u.c;
      c.save();c.translate(640,322);c.rotate(t*.37);
      const shine=c.createRadialGradient(0,0,0,0,0,455);
      shine.addColorStop(0,'#ffea7dba');shine.addColorStop(1,'#ffc13c00');
      c.fillStyle=shine;
      for(let i=0;i<18;i++){
        c.rotate(Math.PI/9);c.beginPath();c.moveTo(0,0);c.lineTo(-38,455);c.lineTo(38,455);c.fill();
      }
      c.restore();
      for(let i=0;i<53;i++){
        c.save();
        c.translate((i*211+57*Math.sin(t*3+i)+1280)%1280,((i*57+300*t)%827)-32);
        c.rotate(i+t*3);u.rect(-6,-3,13,7,['#ffe445','#88fdff','#ff8742','#ffaac8'][i%4]!,2);
        c.restore();
      }
    }
    u.text('胜 利',640,298,g.effects?115+8*Math.sin(u.now/170):115,gold,572,'#b84317');
    u.text(r.result!.reward,640,425,31,milk,960,'#472615');
    return;
  }
  u.shade();u.block();
  u.frame(144,103,992,515,won?'胜利':'挑战结束');
  u.text(r.result?.reward||r.arena!.message,640,193,25,ink,867);
  if(board){
    const cols=Math.min(5,board.cards.length),w=860/cols,h=304/Math.ceil(board.cards.length/cols);
    board.cards.forEach((prize,index)=>{
      const x=210+index%cols*w,y=230+Math.floor(index/cols)*h;
      u.rect(x+5,y,w-10,h-11,prize?'#fffbea':'#344984',15,'#f4b638',4);
      if(prize){
        u.image(prize.art,x+8,y+6,w-16,h-65);
        u.text(prize.name+' × '+prize.count,x+w/2,y+h-38,21,ink,w-21);
      }else{
        u.text('翻牌',x+w/2,y+(h-11)/2,27,gold);
        if(!board.revealed)u.hit(x+5,y,w-10,h-11,()=>g.command({type:'flip',token:r.token,index}));
      }
    });
    u.text(board.revealed?'奖励已发放，即将返回房间':'点击卡片领取奖励',640,566,25);
    return;
  }
  u.text(won?'胜利':'本场战斗结束',640,295,42,'#be4629');
  if(!r.duel&&r.owner===g.state!.self){
    (['pollen','diamonds'] as const).forEach((currency,i)=>u.button('复活 · '+expeditionPrices.revive[currency]+
      (i?' 钻石':' 点券'),363+i*293,375,262,69,()=>g.ask('复活',
      '使用 '+expeditionPrices.revive[currency]+(i?' 钻石':' 点券')+' 回房间重新挑战本关？',
      ()=>g.command({type:'revive',currency,token:r.token})),'teal'));
    u.button('返回房间',476,491,328,69,()=>g.command({type:'return'}));
  }else u.button('回大厅',476,470,328,69,()=>g.command({type:'leave'}));
}

type Aid='guide'|'shield'|'heal';
const empty=():Combo=>({extra:0,fork:false,boost:0});
export class Battle {
  private turn='';
  private match='';
  private field?:Field;
  private hud?:BattleHud;
  private angle=48;
  private direction:Direction=1;
  private position=0;
  private combo=empty();
  private boostOpen=false;
  private mode:'basic'|'ultimate'|'offhand'='basic';
  private plane=false;
  private aid:Aid='guide';
  private release?:{turn:string;cancelled:boolean};
  private fps=0;
  private frames=0;
  private measured=0;
  private second=0;
  private cutIn=false;
  private wave=-1;

  reset(){
    this.field=this.hud=this.release=undefined;
    this.turn=this.match='';
  }

  key(u:Stage,g:Session,key:string,repeat:boolean){
    const r=g.state!.room!;
    const hud=this.hud;
    if(!hud||!this.field||g.confirm)return;
    if(key==='Escape'){
      if(hud.modal)return hud.close();
      if(r.chargingId===g.state!.self)return g.play({type:'cancel'});
      if(this.boostOpen){this.boostOpen=false;return;}
      hud.menu=true;
      return;
    }
    if(hud.modal)return;
    if(key==='F3'&&!repeat)g.configure({monitor:!g.settings.monitor});
    if(key===' '&&!repeat){if(this.mode==='offhand')u.invoke('确认施放');else u.pressSpace();return;}
    if(r.arena!.active!==g.state!.self||r.playbackMs>g.elapsed)return;
    const control=key.toLowerCase();
    if(['arrowup','arrowdown','w','s'].includes(control)){
      this.angle+=control==='w'||control==='arrowup'?1:-1;
      this.field.cancelHint();return;
    }
    const label:Record<string,string>={
      arrowleft:'向左移动',a:'向左移动',q:'向左移动',arrowright:'向右移动',e:'向右移动',d:'向右移动',
      z:'追加 +1',x:'追加 +2',c:'三叉',v:'增伤',backspace:'清空组合',p:'跳过本回合',r:'必杀','4':'副手',
    };
    if(repeat)return;
    if(label[control]==='向左移动'||label[control]==='向右移动')return u.pressKey(label[control]!,control);
    const n=Number(control);
    if(this.boostOpen&&n>=1&&n<=5)u.invoke('增伤 '+n*10+'%');
    else if(n>=1&&n<=3){
      const skill=r.arena!.players.find(p=>p.id===g.state!.self)!.skills[n-1];
      if(skill)u.invoke(skill==='hide'?'隐身':this.plane?'取消飞行':'纸飞机');
    }else if(label[control])u.invoke(label[control]!);
  }

  draw(u:Stage,g:Session){
    const s=g.state!,r=s.room!,a=r.arena!;
    const me=a.players.find(p=>p.id===s.self)!;
    const match=[s.self,r.code,r.match,a.dungeonId,a.stage].join('/');
    if(!this.field||!this.hud||this.match!==match){
      this.reset();
      this.field=new Field(u);
      this.field.autoAim=g.settings.assist??undefined;
      this.hud=new BattleHud(u,this.field);
      this.match=match;this.aid='guide';
    }
    const field=this.field,hud=this.hud,key=match+'/'+a.turn;
    if(this.turn!==key){
      this.turn=key;
      this.combo=empty();this.plane=this.boostOpen=false;this.mode='basic';
      this.angle=me.lastAim?.angle??48;
      this.direction=me.facing;this.wave=-1;
    }
    if(this.position!==me.x){this.position=me.x;this.direction=me.facing;field.cancelHint();}
    const left=r.playbackMs-g.elapsed,charging=!!r.chargingId,holding=r.chargingId===s.self;
    const mine=left<=0&&r.phase==='battle'&&a.active===s.self&&me.hp>0;
    const plane=!!(charging?r.chargingPlane:this.plane);
    const skill=charging?r.chargingSkill:this.mode==='ultimate'?'ultimate':'basic';
    const combo=charging?r.chargingCombo??empty():this.combo;
    const pattern=shotPattern(me.weapon,plane?'basic':skill??'basic',plane?undefined:combo)??empty();
    const range=centerAngleRange(me.weapon,pattern);
    const clamp=(value:number)=>Math.min(range[1],Math.max(range[0],value));
    this.angle=clamp(this.angle);
    const power=charging?chargePower((r.chargeMs??0)+g.elapsed):0;
    const {cutIn}=field.draw(g,{angle:this.angle,direction:this.direction,power:charging?power:me.lastAim?.power??50,
      pattern,flying:plane,set:(angle,direction)=>{
        if(this.turn!==key)return;
        this.angle=clamp(angle);this.direction=direction;this.boostOpen=false;
      }});
    if(cutIn&&!this.cutIn)g.chime(144,820,.56);
    this.cutIn=cutIn;
    if(cutIn){hud.recap();return;}
    if(r.phase==='result'&&left<=0)return result(u,g,r);
    const second=Math.ceil(g.remaining/1000);
    if(mine&&!charging&&second!==this.second&&g.settings.countdown&&second>0&&second<=3)
      g.chime(1320-second*150,640,.24,true);
    this.second=second;
    if(field.replay&&field.replay.sounded!==this.wave){
      this.wave=field.replay.sounded;
      if(this.wave>=0)g.chime(420,970,.24);
    }
    const change=(card:Card,boost?:number)=>{
      if(card==='fork'&&this.mode==='ultimate')return field.note('必杀不可叠加三叉');
      if(card==='boost'&&boost===undefined){this.boostOpen=!this.boostOpen;return;}
      this.boostOpen=this.plane=false;
      const candidate=nextCombo(this.combo,card,boost),cost=comboCost(candidate);
      if(cost>me.stamina&&cost>=comboCost(this.combo))return field.note('体力还差 '+(cost-me.stamina)+' 点，已保留原组合');
      this.combo=candidate;
      if(this.mode==='offhand')this.mode='basic';
      field.reselect();g.chime(490,740,.09);
    };
    const choose=(id:'fly'|'hide'|'ultimate'|'offhand')=>{
      this.boostOpen=false;
      if(id==='hide')return g.play({type:'hide'});
      if(id==='fly'){
        if(this.mode!=='basic'||comboCost(this.combo))return field.note('请先选择普通投射并清空组合');
        this.plane=!this.plane;field.cancelHint();
      }else{
        if(id==='ultimate'&&me.rage<100)return field.note('怒气不足');
        if(id==='offhand'&&!me.uses)return field.note('副手次数已用完');
        if(id==='offhand'&&me.offhand==='01'&&me.hp===me.maxHp)return field.note('生命已满');
        this.plane=false;
        this.mode=this.mode===id?'basic':id;
        if(id==='offhand')this.combo=empty();
        if(id==='ultimate'&&this.combo.fork){
          this.combo={...this.combo,fork:false};
          field.note('已取消三叉 · 必杀使用专属弹道');
        }
        field.reselect();
      }
      g.chime(440,770,.13);
    };
    const fire=()=>{
      const aim={angle:this.angle,power:0,direction:this.direction};
      g.play(plane?{type:'fly',...aim}:{type:'shoot',...aim,combo,skill});
    };
    const shown=field.arena.players.find(p=>p.id===s.self)??me;
    if(shown.hp){
      deck(u,field,g,{player:shown,combo,angle:this.angle,range,power:holding?power:0,
        charging:holding,mine,plane,ultimate:skill==='ultimate',offhand:this.mode==='offhand',boostOpen:this.boostOpen,
        change,choose,
        aim:angle=>{
          if(this.turn!==key||!mine)return;
          this.angle=clamp(angle);field.cancelHint();
        },
        step:dir=>{
          const available=availableWalk(me,plane?toolsCost.fly:comboCost(combo));
          this.direction=dir;field.cancelHint();this.boostOpen=false;
          if(available)g.play({type:'move',dx:dir*Math.min(stride,available)});
        },
        charge:()=>{
          this.boostOpen=false;
          if(this.mode==='offhand'){this.mode='basic';return g.play({type:'skill',skill:'offhand'});}
          g.play(plane?{type:'charge',plane:true}:{type:'charge',combo,skill});
        },
        release:cancelled=>this.release={turn:key,cancelled},
      });
    }else if(!a.duel)this.support(u,g,field,shown);
    hud.draw(g,mine&&!charging,charging);
    if(field.presenting)hud.recap();
    distanceRuler(u);
    field.feedback();
    hud.panels(g);
    if(g.settings.monitor){
      if(u.now-this.measured>=1000){
        this.fps=Math.round(this.frames*1000/(u.now-this.measured));this.frames=0;this.measured=u.now;
      }
      this.frames++;u.badge(this.fps+' FPS',16,180,114,33,milk,17);
    }
    // A release can arrive before the server acknowledges the charge.
    if(this.release&&!g.busy){
      const pending=this.release;this.release=undefined;
      if(pending.turn===key&&holding&&mine){
        if(pending.cancelled)g.play({type:'cancel'});else fire();
      }
    }
  }

  private support(u:Stage,g:Session,f:Field,p:Player){
    const ally=f.actor,r=g.state!.room!;
    const actions=[
      ['guide','引路','05',1,ally.guide,'显示预计落点'],
      ['shield','微光护佑','04',1,ally.barrier>0,'增加 12 点护盾'],
      ['heal','暖芽','03',2,ally.warmed||ally.hp>=ally.maxHp,'恢复 18 点生命'],
    ] as const;
    const ready=(cost:number,blocked:boolean)=>!blocked&&!p.assisted&&p.spirit>=cost&&r.playbackMs<=g.elapsed&&!r.chargingId&&ally.hp>0;
    const selected=actions.find(action=>action[0]===this.aid)!;
    u.rect(15,553,1250,151,u.gradient(553,151,'#0c1647','#004786'),44,'#ffda80',6);
    u.text('精灵助战',179,598,26,'#b9ffff',240,'#031549');
    u.text('助力能量 '+p.spirit+' / 3',179,635,21,milk);
    u.text(p.assisted?'本轮已助力':p.spirit<selected[3]?'助力能量不足':selected[5],179,664,18,gold);
    actions.forEach(([key,title,id,cost,blocked],i)=>{
      const x=369+i*194;
      u.c.save();
      if(!ready(cost,blocked)){
        if('filter' in u.c)u.c.filter='grayscale(95%) brightness(80%)';
        u.c.globalAlpha=.75;
      }
      u.image('ui/skill-03',x,579,134,103,'fill');
      u.image('skill/'+id,x+36,586,62,62);
      if(key===this.aid)u.rect(x,579,134,103,'#00000000',24,'#fff793',5);
      u.text(title+' · '+cost,x+67,661,18,'white',129,'#291108');u.c.restore();
      u.hit(x,579,134,103,()=>this.aid=key,title);
    });
    const button=(title:string,y:number,h:number,fn?:()=>void)=>{
      u.rect(961,y,270,h,u.gradient(y,h,'#5ad8ff','#0052cd'),21,'#ffdf78',2);
      u.text(title,1096,y+h/2,21,fn?'#fff':'#abbbe1',242,'#002777');
      if(fn)u.hit(961,y,270,h,fn,title);
    };
    button(f.following?'取消锁定 · '+ally.name:'锁定视角',576,40,()=>f.watch(ally.id));
    button('助力 '+ally.name,624,58,ready(selected[3],selected[4])?()=>g.play({type:'assist',skill:this.aid,target:ally.id}):undefined);
  }
}
