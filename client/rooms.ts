import {dungeonFor,dungeons,requiredLevel,sceneKey} from '../assets/scripts/online/arena-data';
import {difficultyNames,expeditionPrices} from '../assets/scripts/online/protocol';
import {canEnter} from '../assets/scripts/online/progression';
import {type Stage,ink,milk,gold} from './ui';
import {pager,panel} from './lobby';
import type {Session} from './session';

export function adventure(u:Stage,g:Session){
  panel(u,g,'远征冒险');
  const difficulty=(['easy','normal','hard'] as const)[g.tab]!,p=g.state!.profile;
  const access=(d:typeof dungeons[number])=>canEnter(p,d.id,difficulty)&&p.level>=requiredLevel(d,difficulty);
  ['简单','普通','困难'].forEach((label,i)=>u.button(label,119+i*159,173,149,56,()=>g.tab=i,g.tab===i?'orange':'cream'));
  u.button('查找房间',908,173,247,56,()=>g.show('rooms'),'teal');
  dungeons.slice(g.page*4,g.page*4+4).forEach((d,i)=>{
    const x=119+i*263;
    u.rect(x,253,246,263,i===g.pick?'#fff9bc':'#fff9e9',20,i===g.pick?'#ff9711':'#d89e64',6);
    u.image(sceneKey(d,1,false),x+9,265,228,135,'cover');
    u.text(d.name,x+123,436,26,ink,219);
    u.text(access(d)?'已开放':'未解锁 · Lv.'+requiredLevel(d,difficulty),x+123,479,22,access(d)?'#12816c':'#a55e57');
    u.hit(x,253,246,263,()=>g.pick=i);
  });
  const d=dungeons[g.page*4+g.pick]!;
  u.text(d.story,638,554,23,ink,993);
  pager(u,g,dungeons.length,4,352);
  u.button('创建房间',786,591,326,67,access(d)?()=>g.command({type:'create',dungeon:d.id,stage:1,
    difficulty,practice:false,solo:false,password:''}):undefined,'red',29);
}

export function rooms(u:Stage,g:Session){
  panel(u,g,'副本房间');
  const rooms=g.state!.rooms;
  if(!rooms.length)u.text('暂无可加入的房间',640,343,31);
  rooms.slice(g.page*4,g.page*4+4).forEach((r,i)=>{
    const y=172+i*103;
    u.rect(121,y,1038,91,'#fff8e4',19,'#ebba6f',3);
    u.text(r.code+'  ·  '+r.host,312,y+45,24,ink,348);
    u.text(dungeonFor(r.dungeon).name+'  ·  '+difficultyNames[r.difficulty??'easy']+'  第 '+r.stage+' 关',686,y+45,24,ink,382);
    u.button(r.locked?'密码加入':'加入',909,y+15,217,61,()=>g.join(r.code),'teal');
  });
  u.button('输入房间号',119,593,196,65,()=>g.keyboard('',5,code=>{
    if(/^\d{5}$/.test(code))g.join(code);else g.toast('请输入五位房间号');
  }),'teal');
  pager(u,g,rooms.length,4,535);
  u.button('远征冒险',804,593,292,65,()=>g.show('adventure'));
}

export function room(u:Stage,g:Session){
  const s=g.state!,r=s.room!,d=dungeonFor(r.dungeon),owner=r.owner===s.self;
  const leave=()=>g.command({type:'leave'});
  if(r.duel){
    u.background();u.shade();
    u.frame(339,178,602,383,'竞技场');
    u.text('正在匹配对手  ·  '+Math.floor((r.duel.waitedMs+g.elapsed)/1000)+' 秒',640,313,32);
    u.button('取消匹配',503,409,274,72,leave,'cream');
    return;
  }
  u.background(sceneKey(d,r.stage,r.difficulty==='hard'));u.shade();
  u.button('离开房间',55,26,198,60,leave,'cream');
  u.badge('房间 '+r.code+'    '+difficultyNames[r.difficulty??'easy']+' · '+d.name+'    第 '+r.stage+' 关',294,24,669,62,gold,26);
  u.button('背包',989,27,157,59,()=>g.open('bag'),'teal');
  u.text(d.stages[r.stage-1]!,640,146,36,milk,702,'#361e20');
  if(g.host.shareRoom)u.button('邀请好友',976,115,195,60,()=>g.host.shareRoom!(r.code,s=>g.toast(s)),'teal');
  const me=r.seats.find(x=>x.id===s.self)!;
  r.seats.forEach((p,i)=>{
    const x=640+(i-(r.seats.length-1)/2)*270;
    u.c.save();u.c.translate(x,446);u.c.scale(1,.21);u.circle(0,0,116,'#16243792','#ffd673',5);u.c.restore();
    u.hero(p.look,x,445,237,{action:'wave'});
    u.badge((p.id===r.owner?'房主  ':p.ready?'已准备  ':'')+p.name,x-120,462,240,43,p.online?milk:'#dbbeaa');
  });
  u.badge(r.notice||'邀请好友通过副本房间加入',285,528,710,49,milk,24);
  if(owner){
    const selection={dungeon:r.dungeon,stage:r.stage,difficulty:r.difficulty,practice:false};
    if(r.stage===1){
      (['pollen','diamonds'] as const).forEach((boss,i)=>{
        const price=expeditionPrices.boss[boss]+(i?' 钻石':' 点券');
        u.button('首领战 · '+price,57+i*253,619,242,60,()=>{
          g.ask('首领战','支付 '+price+'，跳过小关直接挑战首领？',()=>g.command({type:'map',...selection,boss}));
        },'cream',22);
      });
    }
    u.button(r.locked?'取消密码':'设置密码',577,619,219,60,()=>r.locked?g.command({type:'password',password:''}):
      g.keyboard('',16,password=>g.command({type:'password',password})),'teal');
    u.button('开始冒险',845,603,346,82,()=>g.command({type:'start'}),'orange',34);
  }else u.button(me.ready?'取消准备':'准备',472,603,336,82,()=>g.command({type:'ready',ready:!me.ready}));
}
