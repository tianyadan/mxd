import type {Session} from './session';
import {type Stage,ink} from './ui';
import {panel,pager} from './lobby';

export function quests(u:Stage,g:Session){
  panel(u,g,'冒险任务');
  const list=g.quests!.quests;
  if(!list.length)u.text('暂无任务',640,353);
  list.slice(g.page*4,g.page*4+4).forEach((q,i)=>{
    const y=172+i*104;
    u.rect(115,y,1050,93,'#fff7e4',17,'#ecba75',2);
    u.text(q.title,315,y+27,27,ink,374);
    u.text(q.description,315,y+66,20,'#936345',371);
    u.text('经验 +'+q.xp+'   金币 +'+q.gold,670,y+45,21,'#c15626',304);
    u.text(({done:'已完成',locked:'未解锁',active:'进行中',upcoming:'未开始',expired:'已结束'})[q.status]+
      '   '+q.progress+' / '+q.target,994,y+45,24,'#067574',291);
  });
  pager(u,g,list.length,4);
}

export function friends(u:Stage,g:Session){
  const s=g.social!;
  panel(u,g,'好友与聊天');
  ['好友','申请','搜索','聊天'].forEach((tab,i)=>{
    u.button(tab,130+i*256,174,234,56,()=>{
      g.tab=i;g.page=0;
      if(i===2)g.keyboard('',32,query=>{if(query)g.friends({action:'search',query});});
    },g.tab===i?'orange':'cream');
  });
  if(g.tab===3){
    s.chat.slice(-6).forEach((m,i)=>{
      u.rect(130,243+55*i,1004,49,'#fff6db');
      u.text(m.name+'  ·  '+m.text,632,267+55*i,22,ink,962);
    });
    u.button('发送世界消息',488,597,307,59,()=>g.keyboard('',80,text=>{
      if(text)g.friends({action:'send',channel:'world',text});
    }),'teal');
    return;
  }
  const rows=[s.friends,s.requests,s.search??[]][g.tab]!;
  if(!rows.length)u.text(['暂时没有好友，点击搜索添加','暂无好友申请','点击搜索，输入角色名或 ID'][g.tab]!,640,397);
  rows.slice(g.page*4,g.page*4+4).forEach((p,i)=>{
    const y=250+86*i,target=p.id;
    u.rect(130,y,1019,74,'#fff7e4');
    u.text(p.name,313,y+37,26,ink,307);
    u.text('Lv.'+p.level+'  战力 '+p.power,608,y+37,22);
    if(g.tab===0){
      u.text(p.online?'在线':'离线',805,y+37,23,p.online?'#018779':'#915639');
      u.button('私聊',904,y+9,210,57,()=>g.keyboard('',80,text=>{
        if(text){g.tab=3;g.friends({action:'send',channel:'private',target,text});}
      }),'teal');
    }else if(g.tab===1){
      u.button('接受',784,y+9,150,57,()=>g.friends({action:'accept',target}),'teal');
      u.button('拒绝',950,y+9,150,57,()=>g.friends({action:'decline',target}),'cream');
    }else u.button('申请好友',867,y+9,231,57,()=>g.friends({action:'request',target}));
  });
  pager(u,g,rows.length,4);
}
