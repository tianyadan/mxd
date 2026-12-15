import {pets} from '../assets/scripts/online/progression-data';
import {firstBoard,orbTypes,orbUnlock,sockets,drillNeed,orbFamilies} from '../assets/scripts/online/orbs';
import {panel,pager} from './lobby';
import {type Stage,ink} from './ui';
import type {Session} from './session';

export function companions(u:Stage,g:Session){
  const p=g.state!.profile;
  panel(u,g,'宠物伙伴');
  pets.forEach((pet,i)=>{
    const x=161+i*503,y=190,info=p.pets[pet.id];
    u.rect(x,y,446,403,'#fff7dd',24,'#eeb775',3);
    u.image('pet/'+pet.id,x+98,y+14+Math.sin(u.now/350+i)*6,250,224);
    u.text(pet.name+(info?'  Lv.'+info.level:''),x+223,y+272,32);
    u.text(pet.description,x+223,y+310,22,'#98562d',386);
    const active=p.pet===pet.id;
    u.button(info?(active?'休息':'出战'):'去农场领养',x+103,y+332,240,64,()=>info?
      g.edit({type:'equip',kind:'pet',id:active?'':pet.id}):g.open('farm'),active?'cream':'teal');
  });
  u.text('在宠物农场收获作物，喂养伙伴获得成长经验',640,629,23,'#99542c');
}

export function orbs(u:Stage,g:Session){
  panel(u,g,'宝珠',()=>g.open('bag'));
  const b=g.state!.profile.orbs??firstBoard(),cost=drillNeed(b);
  u.text('孔位 '+b.open+'/12    钻头 '+b.drills+'    精华 '+b.essence,636,179,25);
  b.items.slice(g.page*8,g.page*8+8).forEach((o,i)=>{
    const x=126+i%4*261,y=214+Math.floor(i/4)*114,meta=orbTypes[o.kind];
    u.rect(x,y,243,98,i===g.pick?'#fff9a8':'#fff9e3',16,'#dd9f55',3);
    u.circle(x+42,y+49,27,({offense:'#ec9739',guard:'#3787ef',stat:'#ac65db'})[meta.family],'#ffcc68',4);
    u.text(o.level,x+42,y+49,24,'#ffffff');
    u.text(meta.name+(b.slots.includes(o.id)?' · 已镶嵌':''),x+153,y+32,22,ink,167);
    u.text(orbFamilies[meta.family]+'宝珠',x+150,y+68,20);u.hit(x,y,243,98,()=>g.pick=i);
  });
  const o=b.items[g.page*8+g.pick];
  if(o){
    const meta=orbTypes[o.kind],worn=b.slots.includes(o.id);
    const slot=b.slots.findIndex((v,i)=>i<b.open&&v===null&&sockets[i]===meta.family);
    u.text(meta.describe(o.level),640,473,24,ink,970);
    u.button(worn?'卸下':'镶嵌',158,512,198,58,()=>worn?g.edit({type:'orbs',op:'remove',id:o.id}):
      slot<0?g.toast('请先腾出对应孔位'):g.edit({type:'orbs',op:'set',id:o.id,slot}),'teal');
    u.button('升级',376,512,187,58,()=>g.edit({type:'orbs',op:'level',id:o.id}));
  }
  u.button('每日领取',589,512,214,58,()=>g.edit({type:'orbs',op:'daily'}));
  u.button(cost?'开孔 '+Math.floor(b.progress/cost*100)+'%':'已全开',823,512,251,58,
    cost?()=>g.edit({type:'orbs',op:'drill',count:1}):undefined);
  pager(u,g,b.items.length,8);
}
