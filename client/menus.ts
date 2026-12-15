import {WeaponPreview} from './weapon-preview';
import {catalog,currencies,offhands,weapons,qualityColors} from '../assets/scripts/online/progression-data';
import {enhanceCost,advanceCost,stats,weaponForm} from '../assets/scripts/online/progression';
import {ingredientCount,recipes,studies} from '../assets/scripts/online/pack';
import {xpNeeded} from '../assets/scripts/online/experience';
import {mainArt} from '../web/weapon-forms';
import {type Stage,ink,gold,milk} from './ui';
import type {Session} from './session';
import {panel,pager} from './lobby';

export function settings(u:Stage,g:Session){
  panel(u,g,'游戏设置');
  u.image('logo',144,189,436,152);
  u.text('浮岛营地',356,381,31);
  u.text(g.state!.profile.name+'   ·   Lv.'+g.state!.profile.level,356,432,24);
  u.text('账号进度保存在本服',356,480,22,'#996436');
  u.button('退出登录',239,529,255,72,()=>g.exit(),'red');
  const buttons:[string,()=>void][]=[
    ['动态效果  '+(g.effects?'开启':'关闭'),()=>g.configure({quality:g.effects?'low':'high'})],
    ['画面帧率  '+g.settings.fps,()=>g.configure({fps:g.settings.fps===60?30:60})],
    ['查看个人资料',()=>g.show('profile')],
    ['好友与聊天',()=>g.open('friends',3)],
  ];
  if(g.host.fullScreen)buttons.push(['切换全屏',g.host.fullScreen]);
  buttons.forEach(([label,fn],i)=>u.button(label,662,187+i*89,410,68,fn,i<2?'teal':'cream'));
}

export function profile(u:Stage,g:Session){
  const {profile:p,self}=g.state!,v=stats(p);
  panel(u,g,'个人资料');
  u.hero(p.look,338,504,294,{action:g.pose});
  u.text(p.name+' · Lv.'+p.level,339,545,28);
  u.text('角色 ID  '+self.slice(0,8),339,590,22,'#8f5744');
  const rows=[['战力',v.power],['生命',v.hp],['攻击',v.attack],['伤害',v.damage],['防御',v.defense],['敏捷',v.agility],['幸运',v.luck],['体力',v.maxStamina]];
  u.text('角色经验    '+p.xp+' / '+(xpNeeded(p.level)||'已满级'),841,201,24);
  rows.forEach(([label,value],i)=>{
    const x=557+i%2*297,y=239+Math.floor(i/2)*70;
    u.rect(x,y,273,55,'#fff8db',14,'#edbd74');u.text(label+'     '+value,x+136,y+28,23);
  });
  u.button('背包',571,551,247,65,()=>g.open('bag'),'teal');
  u.button('修炼',849,551,252,65,()=>g.show('practice'));
}

export function guide(u:Stage,g:Session){
  if(g.weaponPreview){
    panel(u,g,'武器图鉴',()=>g.weaponPreview=undefined);
    return g.weaponPreview.draw(u,g);
  }
  panel(u,g,'收藏图鉴');
  const p=g.state!.profile;
  const kind=(['weapon','offhand','pet'] as const)[g.tab]!;
  ['武器','副手','宠物'].forEach((name,i)=>u.button(name,154+i*335,172,302,55,
    ()=>{g.tab=i;g.page=0;},g.tab===i?'orange':'cream'));
  const entries=catalog[kind];
  entries.slice(g.page*4,g.page*4+4).forEach((item,i)=>{
    const x=120+264*i,id=item.id;
    const slot=kind==='pet'?p.pets[id]:kind==='weapon'?p.weapons[id]:p.offhands[id];
    const active=kind==='pet'?!!p.pets[id]&&p.pets[id]!.active===p.pets[id]!.stars:slot?.active;
    const weapon=kind==='weapon'?weapons.find(w=>w.id===id):undefined;
    const template=weapon&&g.market?.items.find(it=>it.key==='weapon:'+id);
    const name=template?.name??item.name;
    const step=p.weapons[id]?weaponForm(p.weapons[id]!):0;
    u.rect(x,249,245,332,'#fff8df',17,weapon?qualityColors[template?.quality??weapon.quality]:'#f0b260',3);
    u.image(weapon?mainArt(id,step):kind+'/'+id,x+33,259,179,151);
    if(weapon){
      u.badge('预览',x+162,380,72,34,milk,18);
      u.hit(x,249,245,248,()=>g.weaponPreview=new WeaponPreview(u,weapon,step),'预览'+name);
    }
    u.text(name,x+122,438,24,ink,219);u.text(item.bonus,x+122,478,20,'#0a8270',215);
    u.button(active?'已激活':!slot?'尚未获得':'激活 '+item.activation+currencies[item.currency].name,
      x+19,505,207,56,slot&&!active?()=>g.edit({type:'activate',kind,id}):undefined,'teal',21);
  });
  pager(u,g,entries.length,4);
}

export function forge(u:Stage,g:Session){
  const p=g.state!.profile;
  panel(u,g,'铁匠铺');
  ['武器','副手','合成'].forEach((label,i)=>u.button(label,120+i*256,171,234,53,()=>{
    g.tab=i;g.page=g.pick=0;
  },g.tab===i?'red':'cream'));
  u.text('强化石 '+p.sand+'   进阶石 '+p.stones,1018,195,22);
  if(g.tab===2){
    recipes.slice(g.page*6,g.page*6+6).forEach((r,i)=>{
      const x=120+i%2*523,y=246+Math.floor(i/2)*114,n=ingredientCount(p,r.ingredient);
      u.rect(x,y,504,101,'#fff4d3',16,'#ebbc73');u.text(r.name,x+163,y+33,23);
      u.text('碎片 '+n+' / '+r.cost,x+163,y+70,20,'#965b2a');
      u.button('合成',x+325,y+21,148,59,n>=r.cost?()=>g.edit({type:'craft',id:r.id}):undefined,'teal');
    });
    return pager(u,g,recipes.length,6);
  }
  const kind=g.tab?'offhand':'weapon',slots=kind==='weapon'?p.weapons:p.offhands;
  const rows=(kind==='weapon'?weapons:offhands).filter(it=>slots[it.id]);
  rows.slice(g.page*4,g.page*4+4).forEach((it,i)=>{
    const y=252+82*i;
    u.rect(131,y,445,74,i===g.pick?'#fff6a9':'#fff5df',13,'#e4a95a');
    u.text(it.name+'   +'+slots[it.id]!.level,354,y+37);
    u.hit(131,y,445,74,()=>g.pick=i,it.name);
  });
  pager(u,g,rows.length,4,348);
  const it=rows[g.page*4+g.pick];
  if(!it){u.text('还没有此类装备',868,367);return;}
  const id=it.id,level=slots[id]!.level,cost=enhanceCost(level,kind);
  const stones=kind==='weapon'&&level===12?advanceCost(p.weapons[id]!.tier):0;
  u.image(kind==='weapon'?mainArt(id,weaponForm(p.weapons[id]!)):'offhand/'+id,756,226,228,224);
  u.text(it.name+'   +'+level,871,478);
  u.text(stones?'进阶石 × '+stones:cost.gold?'金币 '+cost.gold+'     强化石 × '+cost.sand:'已满级',871,519,22);
  u.button(stones?'进阶':'强化',730,560,277,71,stones?()=>g.edit({type:'advance',id}):
    cost.gold?()=>g.edit({type:'enhance',kind,id}):undefined);
}
export function practice(u:Stage,g:Session){
  const p=g.state!.profile;
  panel(u,g,'角色修炼',()=>g.open('bag'));
  u.text('星辉碎片 × '+p.pack.fragments.spirit,640,198,25);
  studies.filter(s=>s.id!=='jewel').forEach((st,i)=>{
    const n=p.pack.studies[st.id],y=235+i*98;
    u.rect(152,y,981,86,'#fff5d9',19,'#ecb56e');
    u.image('pack/'+st.art,176,y+9,68,68);
    u.text(st.name+'  ·  '+st.title+'  Lv.'+n,494,y+42,25);
    u.button(n>=5?'已满级':'修炼 · '+(n+1)+' 碎片',821,y+12,264,62,n>=5?undefined:()=>g.edit({type:'study',id:st.id}),'teal',21);
  });
}
export function versus(u:Stage,g:Session){
  panel(u,g,'星雪竞技场');
  u.rect(112,174,1055,449,'#173965',24);
  u.image('stage/05-2',121,184,1037,428,'cover');
  u.rect(121,184,1037,428,'#0d366c87',0);
  u.hero(g.state!.profile.look,355,509,266,{action:'wave'});
  u.text('VS',640,333,70,gold,168,'#145190');
  u.text('？',919,323,107,milk);u.text('等待匹配',919,426,30,milk);
  u.text('1 对 1  ·  实时对战',640,442,24,milk);
  u.button('开始匹配',479,507,322,80,()=>g.command({type:'match'}),'orange',31);
}
