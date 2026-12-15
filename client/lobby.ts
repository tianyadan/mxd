export {login} from './entrance';
export {lobby} from './town';
import {type Stage,ink,milk,gold} from './ui';
import type {Panel,Session} from './session';

export function wallet(u:Stage,g:Session) {
  const p=g.state!.profile;
  (['gold','pollen','diamonds'] as const).forEach((key,i)=>{
    const x=365+i*202;
    u.rect(x,24,178,50,'#192d4ad9',26,'#ffe7acbb',2);
    u.image('market/'+key,x-5,23,53,53);
    u.text(p[key],x+110,49,25,gold,106);
  });
}
export function panel(u:Stage,g:Session,title:string,back:()=>void=()=>g.show('home')){
  u.background();u.shade();wallet(u,g);
  u.frame(77,111,1126,570,title);
  u.button('返回',50,24,165,60,back,'cream');
}
export function pager(u:Stage,g:Session,total:number,size:number,x=640,y=605){
  const last=Math.max(0,Math.ceil(total/size)-1);
  const go=(i:number)=>{g.page=i;g.pick=0;};
  u.button('上一页',x-194,y,128,51,g.page?()=>go(g.page-1):undefined,'cream',22);
  u.text((g.page+1)+' / '+(last+1),x,y+26,23);
  u.button('下一页',x+66,y,128,51,g.page<last?()=>go(g.page+1):undefined,'cream',22);
}
export function gift(u:Stage,g:Session){
  panel(u,g,'冬日活动');
  u.rect(119,173,1044,468,'#a6362c',24);
  u.image('market/gift',164,228,321,325);
  u.text('礼包兑换码',334,581,37,gold);
  u.rect(523,201,605,408,'#fff6d9',22,'#ffc264',4);
  u.text('领取星轨好礼',826,291,43,'#b33328');
  u.text('输入 16 位礼包码，领取奖励',826,365,27,ink);
  u.button('输入兑换码',653,424,344,83,()=>g.keyboard('',64,value=>{if(value)g.redeem(value);}),'red',31);
  u.text('奖励直接发放至当前角色',826,558,22,'#ac7447');
}
