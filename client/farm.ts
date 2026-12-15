import {fieldPoint} from '../web/farm-walk';
import {adoptionCost,crops,farmLevel,land,pickable,fertilizerPrice,exchanges} from '../assets/scripts/online/farm';
import {pets} from '../assets/scripts/online/progression-data';
import type {Session} from './session';
import {type Stage,ink,milk,gold} from './ui';
import {wallet} from './lobby';

// The panorama uses a 1408 × 880 source. Its centre 1280 × 720 is visible.
export class Walker {
  private foot={x:206,y:320};
  private target=this.foot;
  private last=0;
  private distance=0;
  private right=true;
  go(x:number,y:number){
    const point=fieldPoint(Math.min(724,x)*1.1,y*1.1+44);
    this.target={x:point.x/1.1,y:Math.min(574,(point.y-44)/1.1)};
  }
  step(key:string){
    const d:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]};
    const v=d[key];if(v)this.go(this.target.x+48*v[0],this.target.y+48*v[1]);
  }
  draw(u:Stage,g:Session){
    const {foot,target}=this,dx=target.x-foot.x,dy=target.y-foot.y;
    const remaining=Math.hypot(dx,dy),step=Math.min(remaining,.24*Math.min(80,u.now-this.last));
    this.last=u.now;
    if(remaining>0){
      foot.x+=step*dx/remaining;foot.y+=step*dy/remaining;
      if(Math.abs(dx)>1)this.right=dx>0;
      this.distance+=step;
      if(remaining<=step)this.foot=target;
      if(remaining>20)u.circle(target.x,target.y,11+Math.sin(u.now/120)*3,'#ffff8266','#fffbd5',3);
    }
    u.c.save();u.c.translate(foot.x,foot.y);u.c.scale(1,.24);u.circle(0,0,32,'#39411d64');u.c.restore();
    u.hero(g.state!.profile.look,foot.x,foot.y,106,{right:this.right,walk:remaining?(this.distance/76)%1:undefined});
  }
}

export function farm(u:Stage,g:Session){
  const b=g.board!,h=b.home,now=b.now+u.now-g.farmAt;
  u.background('farm/meadow');wallet(u,g);
  const walk=g.walk;
  u.hit(0,145,763,446,()=>{if(u.pointer)walk.go(u.pointer.x,u.pointer.y);},'走到这里');
  u.button('返回',57,27,174,59,()=>h?g.show('home'):g.farm(undefined,g.state!.self),'cream');
  u.badge(b.name+' 的农场   Lv.'+farmLevel(b.xp),180,102,371,52,gold,25);
  b.plots.forEach(({soil,plant},i)=>{
    const col=i%4,row=Math.floor(i/4),x=411+(col-row)*96,y=242+(col+row)*50;
    if(i===g.pick){
      u.c.save();u.c.translate(x,y);u.c.scale(1,.52);u.c.rotate(Math.PI/4);
      u.rect(-75,-75,150,150,'#fff380c9',13,'#ffffac',7);u.c.restore();
    }
    u.image('farm/soil-'+soil,x-99,y-56,198,110,'fill');
    if(plant){
      const ripe=plant.ready<=now,young=now-plant.sown<(plant.ready-plant.sown)/2;
      u.image('farm/'+(ripe?'plants-'+plant.crop:young?'sprout':'young'),x-69,y-79,138,101);
      if(ripe)u.badge('成熟',x-42,y-65,84,33,gold,19);
    }
    u.hit(x-49,y-28,98,56,()=>{g.pick=i;walk.go(x-60,y+39);},'地块 '+(i+1));
  });
  walk.draw(u,g);
  const plot=b.plots[g.pick]!,p=plot.plant;
  u.badge((g.pick+1)+' 号'+land[plot.soil]!.name+'  ·  '+(p?crops[p.crop]!.name+
    (p.ready<=now?'  已成熟':'  '+Math.ceil((p.ready-now)/1000)+'秒'):'待播种'),192,594,434);
  u.button('刷新',635,602,122,51,()=>g.farm(),'teal');
  if(!h){
    u.frame(793,179,393,336,'好友农场');
    u.text('选中成熟的地块采摘',990,282,26);
    u.button('采摘',864,339,253,79,pickable(plot,now)?()=>g.farm({type:'steal',plot:g.pick}):undefined);
    return;
  }
  u.frame(777,110,426,563,'田园小铺');
  const crop=g.tab,c=crops[crop]!,i=g.pick,next=land[plot.soil+1];
  const cycle=(delta:number)=>()=>g.tab=(crop+delta+crops.length)%crops.length;
  u.button('上一种',807,183,91,55,cycle(-1),'cream',22);
  u.button('下一种',1082,183,91,55,cycle(1),'cream',22);
  u.image('farm/produce-'+crop,912,164,64,63);
  u.text(c.name,1024,197,25,ink,99);
  u.text('种子 '+h.seeds[crop]+'    库存 '+h.stock[crop]+'    '+c.minutes+' 分钟成熟',990,266,22,ink,360);
  const action=(name:string,x:number,y:number,fn?:()=>void)=>
    u.button(name,807+187*x,294+65*y,177,57,fn,x?'orange':'teal',22);
  action('买种 '+c.price+' 金',0,0,()=>g.farm({type:'buy',item:crop,count:1}));
  action('播种',1,0,!p&&plot.soil?()=>g.farm({type:'sow',crop,plot:i}):undefined);
  action('浇水',0,1,p&&!p.water?()=>g.farm({type:'water',plot:i}):undefined);
  action('收获全部',1,1,()=>g.farm({type:'harvest',plot:'all'}));
  action(h.fertilizer?'施肥 × '+h.fertilizer:'购肥 '+fertilizerPrice+' 金',0,2,()=>g.farm(h.fertilizer?
    {type:'fertilize',plot:i}:{type:'buy',item:'fertilizer',count:1}));
  action(next?'升地 '+next.cost+' 金':'最高级',1,2,next?()=>g.farm({type:'land',plot:i}):undefined);
  action('卖出 1 份',0,3,()=>g.farm({type:'sell',crop,count:1}));
  const recipe=exchanges.findIndex(e=>e.crop===crop);
  action(recipe<0?'暂无兑换':exchanges[recipe]!.count+' 份换道具',1,3,recipe<0?undefined:()=>g.farm({type:'exchange',recipe,count:1}));
  pets.forEach((pet,n)=>action((h.pets[pet.id]?'喂养 ':'领养 ×'+adoptionCost+' ')+pet.name,n,4,()=>g.farm(h.pets[pet.id]?
    {type:'feed',pet:pet.id,crop,count:1}:{type:'adopt',pet:pet.id,crop})));
  u.text('点草地移动 · 点地块耕作',992,637,20,'#996035');
  if(h.friends.length){
    const f=h.friends[g.page%h.friends.length]!;
    u.button('访问 '+f.name,197,651,251,54,()=>g.farm(undefined,f.id),'cream',22);
    u.button('换好友',460,651,139,54,()=>g.page++,'teal',22);
  }
}
