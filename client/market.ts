import {currencies,qualityColors} from '../assets/scripts/online/progression-data';
import {owned,quote,qualities,type Goods,type LineItem} from '../assets/scripts/online/market';
import {presetLook,starterLook,changePart,type LookPart} from '../assets/scripts/online/look';
import type {Session} from './session';
import {type Stage,ink,gold,milk} from './ui';

const red='#a72420';
function decoration(u:Stage){
  u.rect(0,0,1280,720,u.gradient(0,720,'#c72725','#761422'),0);
  u.rect(0,0,1280,81,u.gradient(0,82,'#ff6941','#960b23'),0,'#ffd075',6);
  for(let i=0;i<11;i++){
    const x=7+i*122;
    u.c.beginPath();u.c.moveTo(x,73);u.c.quadraticCurveTo(x+61,97,x+122,73);
    u.c.strokeStyle='#ffcb68';u.c.lineWidth=3;u.c.stroke();u.circle(x,74,6,gold);
  }
  for(const [x,w] of [[109,459],[582,685]] as [number,number][]){
    u.rect(x,98,w,607,u.gradient(98,607,'#ffe2a4','#fff3d8'),23,'#9b461b',8);
    u.rect(x+4,102,w-8,599,'#00000000',20,'#fff5ba',4);
  }
  u.rect(166,153,344,402,u.gradient(153,402,'#95dcde','#fff6c7'),162,'#dc9038',6);
  u.rect(241,117,196,45,u.gradient(117,45,'#ff6e38','#bd0313'),23,'#eba02d',4);
  u.text('试 衣 间',339,139,23,milk,157,'#8f1c1a');
  ['瑞雪迎祥万户福','春风送暖千家喜'].forEach((line,i)=>{
    const x=i?525:152;
    u.rect(x-20,165,40,362,u.gradient(165,362,'#b00c17','#ff492c'),8,'#ffbf50',4);
    u.image('ui/lantern',x-37,102,74,107);
    [...line].forEach((v,n)=>u.text(v,x,227+n*42,24,gold));
  });
  u.c.save();u.c.translate(337,517);u.c.scale(1,.19);
  u.circle(0,0,138,'#973525','#edb754',6);u.circle(0,-34,134,'#d73627','#ffe092',5);u.c.restore();
}
export class Market {
  private query='';
  private quality='';
  private gender='';
  private cart=new Map<string,number>();
  private showing=false;
  private quantity=1;
  private filter=0;
  private sub=0;
  private reset(g:Session){g.page=g.pick=0;this.quantity=1;}
  private buy(g:Session,lines:LineItem[]){
    g.command({type:'edit',profileKey:g.state!.profileKey,action:{type:'checkout',revision:g.market!.revision,lines}},()=>{
      for(const l of lines)this.cart.delete(l.key);
      this.quantity=1;this.showing=false;g.toast('购买成功，物品已发放');
    });
  }
  draw(u:Stage,g:Session){
    const p=g.state!.profile,m=g.market!;
    decoration(u);
    u.button('返回',13,16,88,47,()=>g.show('home'),'cream',21);
    u.text('新春商城',217,39,37,gold,198,'#9f2316');
    u.rect(306,18,224,43,'#fff4d6',22,'#853518',3);
    u.text(this.query||'搜索商品名称',418,39,19,ink,194);
    u.hit(306,18,224,43,()=>g.keyboard(this.query,24,v=>{this.query=v.trim();this.reset(g);this.sub=0;}),'搜索商品名称');
    (['gold','pollen','diamonds'] as const).forEach((id,i)=>{
      const x=557+i*174;
      u.rect(x,20,151,39,'#6f171e',20,'#f9cc82');u.image('market/'+id,x-11,13,50,53);
      u.text(p[id],x+93,39,21,milk,99);
    });
    u.button('购物车'+(this.cart.size?' '+this.cart.size:''),1087,16,150,47,()=>{this.showing=true;this.filter=0;},'cream',21);
    ['服饰','道具','装备'].forEach((label,i)=>{
      const y=101+i*93;
      u.rect(11,y,87,82,u.gradient(y,82,i===g.tab?'#ff6464':'#ffdf6e',i===g.tab?'#d10b28':'#f5942a'),14,'#fff398',3);
      u.image(['dock/outfit','market/gift','dock/forge'][i]!,27,y+2,55,47);
      u.text(label,54,y+63,22,i===g.tab?milk:'#7f3015');
      u.hit(10,y,89,84,()=>{g.tab=i;this.reset(g);this.sub=0;this.quality=this.gender=this.query='';},label);
    });
    u.c.save();u.c.translate(54,441);u.c.rotate(.7854);u.rect(-27,-27,54,54,'#d22724',9,'#ffdb76',3);u.c.restore();
    u.text('福',54,441,32,gold);
    u.image('market/shopkeeper',5,557,103,143);
    ['全部品质',...qualities].forEach((name,i)=>{
      const x=602+i*92,selected=i===0?!this.quality:this.quality===name;
      u.button(name,x,115,87,42,()=>{this.quality=i?name:'';this.reset(g);},selected?'red':'cream',18);
    });
    const categories=[['全部','套装','衣服','帽饰','鞋子','发型'],['全部','药水','材料','其他'],['全部','武器','副手','饰品']][g.tab]!;
    const group=(v:Goods)=>{
      const [,part]=v.key.split(':');
      if(v.kind==='piece')return part==='hat'?3:part==='shoes'?4:part?.includes('Hair')?5:2;
      return v.kind==='outfit'||v.kind==='potion'||v.kind==='weapon'?1:v.kind==='material'||v.kind==='offhand'?2:3;
    };
    categories.forEach((name,i)=>{
      const x=601+i*81;
      u.text(name,x+36,184,20,this.sub===i?red:ink);
      if(i===this.sub)u.rect(x+14,199,44,4,red);
      u.hit(x,162,75,43,()=>{this.sub=i;this.reset(g);},name);
    });
    u.button(this.gender==='female'?'女款':this.gender==='male'?'男款':'男女',1120,164,118,40,()=>{
      this.gender=this.gender===''?'female':this.gender==='female'?'male':'';this.reset(g);
    },'cream',19);
    const all=m.items.filter(v=>v.shop&&v.listed&&!(v.kind==='weapon'&&v.quality==='传说')&&
      (!this.quality||v.quality===this.quality)&&(!this.gender||!v.gender||v.gender===this.gender)&&
      (!this.query||v.name.includes(this.query))&&(!this.sub||group(v)===this.sub)&&
      (['piece','outfit'].includes(v.kind)?0:['weapon','offhand','accessory'].includes(v.kind)?2:1)===g.tab)
      .sort((a,b)=>Number(b.key==='material:sand')-Number(a.key==='material:sand')||
        Number(b.kind==='outfit')-Number(a.kind==='outfit'));
    const last=Math.max(0,Math.ceil(all.length/6)-1);
    g.page=Math.min(last,g.page);
    const page=all.slice(g.page*6,g.page*6+6);
    page.forEach((v,i)=>{
      const x=602+i%2*326,y=216+Math.floor(i/2)*130;
      u.rect(x,y,312,119,i===g.pick?'#fff6c2':'#fff8e9',18,i===g.pick?'#ff820e':'#e39554',i===g.pick?5:2);
      u.rect(x+10,y+10,97,99,'#fff8ef',14,qualityColors[v.quality],4);
      u.image(v.art,x+13,y+13,91,94);
      u.text(v.name,x+205,y+31,23,ink,185);
      u.text(v.quality+(v.gender==='male'?' · 男':v.gender==='female'?' · 女':''),x+203,y+62,17,'#925329');
      u.image('market/'+v.currency,x+127,y+74,31,33);
      u.text(quote(p,v),x+205,y+91,22,red,99);
      u.hit(x,y,312,119,()=>{g.pick=i;this.quantity=1;},v.name);
    });
    if(!page.length)u.text('没有找到商品',910,403,25);
    u.button('上一页',655,622,143,54,g.page?()=>{g.page--;g.pick=0;this.quantity=1;}:undefined,'cream',21);
    u.text((g.page+1)+' / '+(last+1),922,650,22);
    u.button('下一页',1040,622,143,54,g.page<last?()=>{g.page++;g.pick=0;this.quantity=1;}:undefined,'cream',21);
    const item=page[g.pick];
    const model=item?.gender&&p.gender!==item.gender?starterLook(item.gender):p.look;
    if(item){
      const [,id='',value='']=item.key.split(':');
      if(item.kind==='piece'||item.kind==='outfit'){
        const look=item.kind==='outfit'?presetLook(id):changePart(model,id as LookPart,value);
        u.hero(look,337,515,304,{action:'wave'});
      }else u.image(item.art,215,207,249,268);
      u.text(item.description.slice(0,22),336,561,18,ink,390);
      const count=this.quantity,key=item.key;
      const disabled=item.gender&&p.gender!==item.gender?'性别不符':owned(p,key)&&!item.stack&&item.kind!=='weapon'?'已拥有':'';
      if(item.stack){
        u.button('−',202,582,61,40,()=>this.quantity=Math.max(1,count-1),'cream');
        u.text('数量 '+count,337,603,20);
        u.button('＋',411,582,61,40,()=>this.quantity=Math.min(9999,count+1),'cream');
      }else u.text('共 '+quote(p,item)+' '+currencies[item.currency].name,338,601,21,red);
      u.button('加入购物车',149,634,186,54,disabled?undefined:()=>{
        if(this.cart.size>=20&&!this.cart.has(key))return g.toast('购物车最多 20 种商品');
        this.cart.set(key,item.stack?Math.min(9999,(this.cart.get(key)??0)+count):1);g.toast('已加入购物车');
      },'cream',22);
      u.button(disabled||'购买',353,634,175,54,disabled?undefined:()=>this.buy(g,[{key,count}]),'red',23);
    }
    if(this.showing)this.basket(u,g);
  }
  private basket(u:Stage,g:Session){
    const list=Array.from(this.cart,([key,count])=>({key,count}));
    u.shade();u.block();u.frame(286,113,708,515,'购物车');
    const totals=new Map<string,number>();
    const rows=list.map(({key,count})=>{
      const item=g.market!.items.find(v=>v.key===key)!,cost=count*quote(g.state!.profile,item);
      totals.set(item.currency,cost+(totals.get(item.currency)??0));
      return {item,count,cost};
    });
    const last=Math.max(0,Math.ceil(rows.length/4)-1);this.filter=Math.min(last,this.filter);
    rows.slice(this.filter*4,this.filter*4+4).forEach(({item,count,cost},i)=>{
      const y=169+i*73;
      u.image(item.art,318,y,61,61);
      u.text(item.name+' ×'+count,523,y+30,21,ink,260);
      u.text(cost+currencies[item.currency].name,734,y+30,19,red,123);
      u.button('移除',820,y+4,133,53,()=>this.cart.delete(item.key),'cream',20);
    });
    if(!list.length)u.text('购物车还是空的',640,308);
    u.text([...totals].map(([c,n])=>n+' '+currencies[c as Goods['currency']].name).join('   '),640,480,24);
    if(last){
      u.button('上页',319,509,112,41,this.filter?()=>this.filter--:undefined,'cream',19);
      u.button('下页',838,509,112,41,this.filter<last?()=>this.filter++:undefined,'cream',19);
    }
    u.button('继续逛',410,535,209,64,()=>this.showing=false,'teal');
    u.button('结算',653,535,209,64,list.length?()=>this.buy(g,list):undefined,'red');
  }
}
