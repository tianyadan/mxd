import {dungeons} from '../assets/scripts/online/arena-data';
import {weaponForm,stats,canEnter} from '../assets/scripts/online/progression';
import {xpNeeded} from '../assets/scripts/online/experience';
import {gestures,type Stance} from '../web/expressions';
import {mainArt} from '../web/weapon-forms';
import {type Stage,milk,gold} from './ui';
import type {Panel,Session} from './session';

const backdrops=[
  ['浮岛营地','town',509],['云上花园','sky-garden',568],['溪谷','stage/01-1',555],
  ['月下长桥','stage/02-night',486],['星夜台','stage/05-2',565],
] as const;
const tones=[['原色',''],['暖阳','#ffb05d'],['薄荷','#62e4c4'],['樱粉','#ff8aae'],['黑白','#777777']] as const;

function snow(u:Stage){
  for(let i=0;i<85;i++){
    const x=i*971%1280+Math.sin(i+u.animation/1500)*17,y=(i*313+u.animation/(14+i%21))%760-20;
    u.circle(x,y,1.5+i%4*.58,i%5?'#ffffffa5':'#ffffffed');
  }
}
function cast(u:Stage,g:Session,y:number,photo=false){
  const p=g.state!.profile,t=u.animation;
  u.c.save();u.c.translate(641,y);u.c.scale(1,.19);u.circle(0,0,78,'#59233748');u.c.restore();
  u.hero(p.look,640,y+11,289,{action:g.pose});
  u.image(mainArt(p.weapon,weaponForm(p.weapons[p.weapon]!)),390,y-165+Math.sin(t/530)*6,136,148);
  if(p.pet)u.image('pet/'+p.pet,756,y-131+Math.sin(t/390)*5,143,134);
  else if(!photo){
    u.circle(838,y-46,35,'#fff0c2a5','#fff6db',3);
    for(const [a,b] of [[-17,-4],[-7,-14],[6,-15],[17,-4],[0,8]] as [number,number][]){
      u.circle(838+a,y-46+b,b===8?13:5,'#c47724');
    }
    u.circle(858,y-28,13,'#4cc377','#fff',2);u.text('+',858,y-28,21,milk);
  }
}
export function photo(u:Stage,g:Session){
  const [,scene,y]=backdrops[g.scene]!;
  u.background(scene);cast(u,g,y,true);
  const tint=tones[g.grade]![1],c=u.c;
  if(tint){
    c.save();c.globalCompositeOperation=g.grade===4?'saturation':'soft-light';
    c.globalAlpha=g.grade===4?1:.55;c.fillStyle=tint;c.fillRect(0,0,1280,720);c.restore();
  }
  if(g.pendingPhoto){
    g.pendingPhoto=false;
    if(!u.art.image(scene))g.toast('背景加载中，请稍后再试');
    else u.savePhoto(message=>g.toast(message));
  }
  u.hit(0,0,1280,720,()=>g.tab=g.tab?0:1,'显示或隐藏拍照选项');
  u.button('退出拍照',46,30,184,62,()=>g.show('home'),'cream',23);
  if(g.tab)return;
  u.rect(71,561,1142,145,'#102543ce',25,'#ffeab2',2);
  backdrops.forEach(([name],i)=>u.button(name,99+i*173,578,163,51,()=>g.scene=i,g.scene===i?'orange':'cream',21));
  tones.forEach(([name],i)=>u.button(name,99+i*173,641,163,51,()=>g.grade=i,g.grade===i?'teal':'cream',21));
  u.button('拍照保存',973,586,209,103,()=>g.pendingPhoto=true,'red',26);
}
export function lobby(u:Stage,g:Session){
  const s=g.state!,p=s.profile,t=u.animation;
  u.background();if(g.effects&&g.settings.petals)snow(u);
  const open=(panel:Panel)=>()=>g.open(panel);
  u.rect(47,17,289,80,'#10294bcc',25,'#ecc271',2);
  u.circle(60,55,43,'#fff3ba','#9c3a25',4);
  u.c.save();u.c.beginPath();u.c.arc(60,55,40,0,Math.PI*2);u.c.clip();
  u.hero(p.look,60,103,88,{pose:'face'});u.c.restore();
  u.circle(32,83,19,'#355778','#fff7d8',3);u.text(p.level,32,83,19,milk);
  u.text(p.name,185,35,20,milk,154);
  const need=xpNeeded(p.level),xp=need?Math.min(1,p.xp/need):1;
  u.rect(113,49,174,19,'#282315',10,'#f3c56d',2);
  u.rect(113,50,174*xp,17,'#72d33a');
  u.text(need?p.xp+' / '+need+'   '+Math.floor(xp*100)+'%':'已满级',200,58,15,milk,156);
  u.text('战力 '+stats(p).power,184,81,20,gold,149,'#864211');
  u.circle(307,54,18,'#ec690c','#ffd565',2);u.text('VIP',307,53,13,milk);
  u.hit(15,11,324,94,open('profile'),'个人资料');
  (['gold','pollen','diamonds'] as const).forEach((key,i)=>{
    const x=382+i*195;
    u.rect(x,20,164,36,'#08263dd1',18,'#fff1b47f',2);u.image('market/'+key,x-13,12,52,49);
    u.text(String(p[key]).replace(/\B(?=(\d{3})+(?!\d))/g,','),x+86,39,20,milk,102);
    u.text('+',x+146,37,23,milk);
    u.hit(x,14,164,48,open('market'),['金币','点券','钻石'][i]!);
  });
  (['活动','邮箱'] as const).forEach((name,i)=>{
    const x=1067+i*79;
    u.image(i?'market/mail':'market/gift',x-31,2,62,59);
    u.text(name,x,63,18,milk,64,'#682813');u.hit(x-34,0,69,78,open(i?'mail':'gifts'),name);
  });
  u.image('ui/settings',1207,11,57,58);u.hit(1200,7,70,73,open('settings'),'设置');
  const marker=(title:string,x:number,y:number,where:Panel)=>{
    if(where==='adventure')u.image('ui/pointer',x-25,y-73+6*Math.sin(t/360),50,53);
    u.rect(x-54,y-13,108,27,'#7b3319ad',14);
    u.text(title,x,y,where==='adventure'?26:23,'#fffcce',148,'#793816');
    u.hit(x-82,y-37,164,74,open(where),title);
  };
  marker('商城',259,156,'market');marker('铁匠铺',176,305,'forge');marker('冒险大厅',640,179,'adventure');
  marker('竞技场',966,135,'versus');marker('宠物农场',959,271,'farm');
  cast(u,g,509);
  u.hit(533,232,214,293,()=>g.heroMenu=g.heroMenu?0:1,'角色互动');
  u.hit(774,380,154,145,open('pets'),'查看宠物');
  const next=dungeons.find(d=>canEnter(p,d.id)&&!p.cleared[d.id]);
  u.rect(12,647,227,61,'#14213ac9',14,'#e8ce8a',1);
  u.text('冒险进度   '+Object.keys(p.cleared).length+' / '+dungeons.length,125,664,17,gold);
  u.text(next?'下一站   '+next.name+'   ›':'查看冒险进度  ›',125,689,16,milk,211);
  u.hit(12,647,227,61,open('adventure'),'冒险进度');
  u.rect(16,539,385,94,'#0a1c31c5',13,'#ffe9a288',1);
  u.text('系统',54,567,17,gold);
  u.text('欢迎来到星轨序章！可按昵称或角色 ID',200,565,16,milk,254);
  u.text('搜索好友。请勿在聊天中透露密码或个人信息。',185,600,16,milk,306);
  u.image('market/chat',334,547,59,55);u.text('Enter',364,612,16,gold);
  u.hit(16,539,385,94,()=>void g.open('friends',3),'聊天');
  const dock:[string,string,Panel][]=[['商城','market/shop','market'],['背包','dock/bag','bag'],
    ['宠物','dock/pet','pets'],['图鉴','dock/collection','guide'],['强化','dock/forge','forge'],
    ['好友','market/friends','friends'],['任务','ui/bell','quests']];
  u.rect(640,655,653,68,'#142749aa',27);
  dock.forEach(([name,icon,panel],i)=>{
    const x=682+i*91;
    u.image(icon,x-37,623+Math.sin(i+t/600)*2,74,71);
    u.text(name,x,699,22,milk,81,'#672a11');u.hit(x-40,620,82,98,open(panel),name);
  });
  if(g.heroMenu){
    u.button('动作',743,255,119,53,()=>g.heroMenu=g.heroMenu===2?1:2,'teal',22);
    u.button('拍照',743,315,119,53,()=>g.show('photo'),'orange',22);
    u.button('背包',743,375,119,53,open('bag'),'cream',22);
    if(g.heroMenu===2)Object.entries(gestures(p.gender)).forEach(([action,label],i)=>{
      u.button(label,872,206+i*59,129,52,()=>{g.pose=action as Stance;g.heroMenu=1;},g.pose===action?'orange':'cream',22);
    });
  }
}
