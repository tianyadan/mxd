import {isMeadow,type Player} from '../assets/scripts/online/arena';
import {guardArt,guards} from '../assets/scripts/online/meadow';
import {presetLook} from '../assets/scripts/online/look';
import {levelBadge} from '../web/level';
import {dungeonFor} from '../assets/scripts/online/arena-data';
import {lossConditions,windIcon,windLabel,skipIcon,hpFraction} from './hud-data';
import type {Field} from './field';
import type {Session} from './session';
import {type Stage,gold,milk} from './ui';

export function fade(u:Stage,x:number,y:number,w:number,h:number,color:string,at=.25){
  const g=u.c.createLinearGradient(x,0,x+w,0);
  g.addColorStop(0,'#00000000');g.addColorStop(at,color);g.addColorStop(1-at,color);g.addColorStop(1,'#00000000');
  u.rect(x,y,w,h,g,0);
}

// Same positions as the 1280 × 720 H5 battle stage, including the map,
// equipment badges and the hit boxes over the transparent buttons.
export class BattleHud {
  private automatic?:number;
  private expanded=false;
  private inspect='';
  menu=false;
  private tab=0;
  constructor(private u:Stage,private field:Field){}
  close(){this.menu=false;this.inspect='';this.expanded=false;}
  get modal(){return !!this.inspect||this.menu;}

  draw(g:Session,ready:boolean,charging:boolean){
    const u=this.u,c=u.c,field=this.field,a=field.arena,r=g.state!.room!;
    if(this.automatic===undefined){
      this.automatic=u.now+3000;
      this.expanded=!a.duel&&!isMeadow(a);
    }
    if((this.automatic&&u.now>=this.automatic)||charging||field.presenting||(field.selected&&field.selected!==a.recommended))
      this.expanded=false;
    u.image('ui/settings',235,14,49,49);
    u.hit(235,14,49,49,()=>{this.menu=true;this.inspect='';this.expanded=false;},'战斗菜单');
    const self=g.state!.self;
    a.players.forEach((p,i)=>{
      const x=512-66*(a.players.length-1-i),own=p.id===self;
      const level=p.display?.level??r.seats.find(s=>s.id===p.id)?.level??1;
      const marked=p.hp&&!p.hidden&&!field.presenting&&a.intents.some(t=>t.target===p.id&&!t.radius&&!t.all);
      c.save();
      const current=p.id===a.active||p.id===field.following;
      c.shadowBlur=current?10:3;c.shadowColor=current?'#ffe75a':'#3e160c';
      u.rect(x,13,56,56,u.gradient(13,56,'#fcb25b','#fffad2'),6,current?'#ff7620':'#47200f',3);
      c.shadowBlur=0;
      u.rect(x+1,14,54,54,'#00000000',5,'#ffeb99',2);
      if(!p.hp){if('filter' in c)c.filter='grayscale(100%)';else (c as CanvasRenderingContext2D).globalAlpha=.55;}
      c.save();c.translate(x+2,15);c.beginPath();c.rect(0,0,52,52);c.clip();
      u.art.avatar(c,p.look??presetLook(p.outfit),{x:26,y:52,height:52,pose:'face',time:0});
      c.restore();
      u.rect(x-7,24,53,46,u.gradient(24,46,'#ff7738','#b52108'),11,'#ffcd45',2);
      field.vectors.draw('lv'+level,()=>levelBadge(level),x-4,23,48,48);
      u.rect(x-1,72,58,10,'#471d09',0);
      u.rect(x+1,74,54*hpFraction(p),6,u.gradient(74,6,own?'#d3ff98':a.duel?'#ffcf92':'#93fcff',own?'#149325':a.duel?'#c41336':'#0557c8'),0);
      if(marked)u.text('!',x+53,14,22,'#ff4228',32,'#fff');
      c.restore();
      if(!p.id.startsWith('bot:'))u.hit(x,13,56,69,()=>{
        this.inspect=this.inspect===p.id?'':p.id;this.expanded=false;
      },p.name+' 的资料');
    });
    const wind=windLabel(a.wind),last=windLabel(a.prevWind);
    c.save();
    c.shadowColor='#281d12aa';c.shadowOffsetY=2;c.shadowBlur=3;
    field.vectors.draw('wind'+Math.sign(a.wind),()=>a.wind===0?windIcon.replace(/<path class="mb-wind-arrow"[^>]*\/>/,''):
      a.wind<0?windIcon.replace('class="mb-wind-arrow"','transform="translate(112 0) scale(-1 1)"'):windIcon,584,0,112,76);
    c.restore();
    u.text(wind.magnitude,640,a.wind?52:39,25,'#fa581b',112,'white');
    fade(u,561,72,158,23,'#201409a8',.3);
    u.text('上回合',619,84,17,'white',58,'#281912');
    u.text(last.arrow,660,84,20,'#60eaff',24,'#281912');
    u.text(last.magnitude,685,84,17,'#ffe45c',38,'#281912');
    const leader=a.targets.find(t=>t.kind==='boss')??a.targets.find(t=>t.guard&&t.id===(field.selected||a.recommended));
    if(leader){
      const role=leader.guard,art=dungeonFor(a.dungeonId).art;
      const ratio=hpFraction(leader);
      const title=role?leader.name+' · '+guards[role].kit:leader.name;
      c.save();c.textAlign='left';
      u.text(title,780,26,19,'#ff7464',200,'#331309');c.restore();
      u.rect(763,41,171,29,'#471d09',12);
      u.rect(765,43,167*ratio,25,u.gradient(43,25,'#ffaf66','#de1a0d'),11);
      u.text(role?leader.hp+' / '+leader.maxHp:leader.maxHp?Math.ceil(100*ratio)+'%':leader.stance?'架势':'已压制',
        853,55,17,'white',155,'#7b1e04');
      u.circle(745.5,43.5,36,'#541807','#71e4ff',2);
      u.circle(745.5,43.5,32,role?'#81b825':'#a01614','#ffde88',3);
      c.save();c.clip();
      u.image(role?guardArt(role):'boss/'+art+(art==='02'?'-night':''),714,12,63,63);
      c.restore();
      if(role)u.text(guards[role].tip,841,87,14,'#fff8c9',256,'#442717');
    }
    const seconds=Math.ceil(g.remaining/1000);
    if(!field.presenting&&r.playbackMs<=g.elapsed&&seconds>0){
      const urgent=seconds<=3;
      c.save();
      if(urgent&&!charging&&g.effects){
        const beat=Math.max(0,1-(seconds*1000-g.remaining)/400);
        const amount=1+.22*beat*beat;
        c.translate(640,126);c.scale(amount,amount);c.translate(-640,-126);
      }
      c.font='italic 900 56px system-ui,sans-serif';
      c.strokeStyle=urgent?'#fff391':'#8b3405';c.lineWidth=7;c.shadowColor='#823508';c.shadowOffsetY=5;
      c.strokeText(String(seconds),640,126);
      c.shadowOffsetY=0;c.fillStyle=urgent?'#ff2813':'#ffda35';c.fillText(String(seconds),640,126);
      c.lineWidth=1.4;c.strokeStyle=c.fillStyle;c.strokeText(String(seconds),640,126);
      c.restore();
      if(charging)u.text('Ⅱ',675,110,21,'#fff',32,'#78391b');
    }
    if(ready){
      c.save();c.shadowBlur=7;c.shadowColor='#0086de';
      u.text('跳过',622,181,26,'white',64,'#229eff');
      field.vectors.draw('skip',()=>skipIcon,652,170,31,22);
      c.restore();
      u.hit(579,159,122,44,()=>{this.expanded=false;g.play({type:'skip'});},'跳过本回合');
    }
    u.rect(992,13,274,75,u.gradient(13,75,'#211524b8','#211305aa'),10,'#ffe7a788',1);
    c.save();c.textAlign='left';
    u.text('⚑',1005,35,18,'#ff8f3e',22);
    u.text('回合 '+(a.round+a.roundOffset)+' / '+(a.limit+a.roundOffset),1029,35,21,'white',142,'#28140b');
    u.text(a.duel?'1 对 1':'第 '+a.stage+' 关',1169,35,19,'#ffde70',68,'#392514');
    u.text(this.expanded?'⌃':'⌄',1239,35,19,'#ffde70');
    u.rect(1005,51,248,1,'#fff5bb70',0);
    u.text(leader?.maxHp&&a.objective.startsWith(leader.name)?'击败'+leader.name:a.objective,1005,68,17,'#d4ffa0',247,'#28140b');
    c.restore();
    u.hit(992,13,274,75,()=>{this.automatic=0;this.expanded=!this.expanded;},'回合与失败条件');
    if(this.expanded){
      const rules=a.duel?['生命耗尽或中途退出',a.limit+' 回合后剩余生命比例较低']:lossConditions(a);
      const h=62+48.5*rules.length;
      c.save();
      if(this.automatic&&g.effects){
        const left=this.automatic-u.now;
        const entry=Math.max(0,(left-2790)/210),collapse=Math.max(0,1-left/300)**1.7;
        c.globalAlpha*=1-entry-collapse;
        c.translate(640+490*collapse,222+h/2+12*entry-255*collapse);
        c.scale(1-.84*collapse,1-.84*collapse);
        c.translate(-640,-222-h/2);
      }
      fade(u,262,222,756,h,'#102025cf');
      fade(u,262,222,756,52,'#096553de',.22);
      u.rect(262,222,756,1,'#b4ffdf69',0);u.rect(262,273,756,1,'#b4ffdf69',0);
      u.text('失 败 条 件',640,248,26,'white',156,'#001f22');
      c.save();c.textAlign='left';c.font='900 21px sans-serif';
      const left=640-Math.max(...rules.map(text=>c.measureText(text).width))/2-16;
      rules.forEach((line,i)=>{
        u.text('➜',left,298+48.5*i,21,'#bdff17');
        u.text(line,left+29,298+48.5*i,21,'white',589,'#001f22');
      });
      c.restore();
      c.restore();
      field.gestures({height:h,dismiss:()=>{this.automatic=0;this.expanded=false;}});
    }
  }

  recap(){
    const u=this.u;
    u.rect(17,120,128,39,u.gradient(119,41,'#2eaabc','#186084'),20,'#ffedb1',2);
    u.text('跳过演出',81,139,18,'#fff8d7',124,'#4e210b');
    u.hit(16,119,130,41,()=>this.field.skip(),'跳过演出');
  }

  panels(g:Session){
    const u=this.u,f=this.field;
    const p=f.arena.players.find(p=>p.id===this.inspect);
    if(p){this.profile(g,p);return;}
    if(!this.menu)return;
    u.rect(0,0,1280,720,'#160e078c',0);u.block();
    u.rect(260,85,760,547,'#b46a3c',25,'#532407',4);
    u.rect(269,135,742,487,'#ffeabb',18,'#fff6d6',3);
    u.rect(278,136,652,403,'#fff4d7',14,'#d9944c');
    u.rect(274,71,231,59,u.gradient(71,59,'#ffe685','#ffa834'),12,'#fff6c0');
    u.image('ui/settings',288,78,45,45);
    u.text('战斗设置',406,101,29);
    ['战斗','画面','提醒'].forEach((t,i)=>{
      const y=164+i*129;
      u.rect(942,y,61,118,this.tab===i?'#ffd548':'#edc884',12,'#d77e33');
      u.text(t[0]!,973,y+42,24);u.text(t[1]!,973,y+77,24);
      u.hit(942,y,61,118,()=>this.tab=i,t+'设置');
    });
    const button=(x:number,y:number,w:number,h:number,label:string,fn:()=>void,go=false)=>{
      u.rect(x,y+4,w,h,go?'#00544b':'#862507',12,'#903911',2);
      u.rect(x,y,w,h,u.gradient(y,h,go?'#3fedca':'#ffab58',go?'#009183':'#db3d11'),12,'#fffbcc',2);
      u.text(label==='关闭'?'×':label,x+w/2,y+h/2,label==='关闭'?44:25,'white',w-9,go?'#008074':'#c7440c');
      u.hit(x,y,w,h,fn,label);
    };
    button(950,81,56,60,'关闭',()=>this.close());
    const toggle=(text:string,at:number,on:boolean,fn:()=>void)=>{
      const x=316+at%2*297,y=182+Math.floor(at/2)*76;
      u.rect(x,y,33,33,on?'#ffae19':'#e6c28d',7,'#b16b2c');
      if(on)u.text('✓',x+16,y+16,25,milk,30,'#c87012');
      u.c.save();u.c.textAlign='left';
      u.text(text,x+48,y+17,21,'#73360f',206);
      if(text==='性能监控')u.text('F3',x+156,y+17,21,'#73360f');
      u.c.restore();
      u.hit(x,y-8,264,52,fn,text);
    };
    const assist=f.autoAim??f.arena.difficulty==='easy';
    if(this.tab===0){
      toggle('自动预选目标',0,assist,()=>{f.autoAim=!assist;g.configure({assist:!assist});f.restoreHint();});
      toggle('投射拖尾',1,g.settings.trails,()=>g.configure({trails:!g.settings.trails}));
      toggle('大厅飘雪特效',2,g.settings.petals,()=>g.configure({petals:!g.settings.petals}));
      toggle('性能监控',3,g.settings.monitor,()=>g.configure({monitor:!g.settings.monitor}));
      u.rect(314,332,581,1,'#d9944c',0);
      (['volume','alerts'] as const).forEach((key,i)=>{
        const y=380+i*71;
        u.text(i?'提醒音量':'战斗音效',363,y,22);
        u.rect(435,y-8,395,17,'#e2c8a1',9,'#af7337');
        u.rect(435,y-8,395*g.settings[key]/100,17,'#ffac11',9);
        u.rect(419+395*g.settings[key]/100,y-17,32,34,u.gradient(y-17,34,'#ffef9d','#ff9803'),9,'#ad5a18');
        u.text(g.settings[key],875,y,21);
        const set=(x:number)=>{g.settings[key]=Math.round(Math.max(0,Math.min(100,(x-435)/3.95)));};
        u.drag(416,y-25,425,51,i?'提醒音量':'战斗音效',x=>{
          set(x);
          return (x,_y,end)=>{set(x);if(end)g.configure({[key]:g.settings[key]});};
        },()=>g.configure({[key]:g.settings[key]>=100?0:Math.min(100,g.settings[key]+10)}));
      });
    }else if(this.tab===1){
      toggle('动态效果',0,g.effects,()=>g.configure({quality:g.effects?'low':'high'}));
      toggle('投射拖尾',1,g.settings.trails,()=>g.configure({trails:!g.settings.trails}));
      toggle('性能监控',2,g.settings.monitor,()=>g.configure({monitor:!g.settings.monitor}));
      u.button('帧率  '+g.settings.fps,613,249,233,53,()=>g.configure({fps:g.settings.fps===30?60:30}),'teal',22);
    }else{
      toggle('倒计时提示音',0,g.settings.countdown,()=>g.configure({countdown:!g.settings.countdown}));
      toggle('战斗气泡',1,g.settings.warning,()=>g.configure({warning:!g.settings.warning}));
    }
    button(302,555,212,58,'退出战斗',()=>{this.close();g.ask('离开战斗','确定要离开当前战斗吗？',()=>g.command({type:'leave'}));});
    u.text('回合计时继续',605,584,19,'#a4441b');
    button(695,555,212,58,'继续战斗',()=>this.close(),true);
  }

  private profile(g:Session,p:Player){
    const u=this.u;
    u.shade();u.block();u.hit(0,0,1280,720,()=>this.close(),'关闭资料');
    u.frame(367,135,546,463,'战斗资料');
    u.hero(p.look??presetLook(p.outfit),640,343,145);
    u.text(p.name+'   ·   等级 '+(p.display?.level??this.field.roomLevel(p.id)),640,376,24);
    u.text('生命 '+p.hp+'/'+p.maxHp+'    体力 '+p.stamina+'/'+p.maxStamina,640,430,22);
    u.text('攻击 '+p.attack+'    防御 '+p.defense+'    幸运 '+p.luck,640,472,22);
    u.button(this.field.following===p.id?'取消锁定':'锁定视角',407,507,218,58,()=>{this.field.watch(p.id);this.close();},'teal');
    u.button('返回',652,507,210,58,()=>this.close(),'cream');
  }
}
