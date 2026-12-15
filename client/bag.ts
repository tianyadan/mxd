import {accessoryFor,slotKeys} from '../assets/scripts/online/pack';
import {changePart,type LookPart,type LookSlot,presetLook} from '../assets/scripts/online/look';
import {bagRows,bagKind,bagLimits,doses,maxSaleRows} from '../assets/scripts/online/market';
import {mainArt} from '../web/weapon-forms';
import {weaponForm} from '../assets/scripts/online/progression';
import {limits,qualityColors} from '../assets/scripts/online/progression-data';
import {orbUnlock,rubyEssence} from '../assets/scripts/online/orbs';
import {pager,panel} from './lobby';
import {type Stage,ink,milk} from './ui';
import type {Session} from './session';
import {allowedSale,Batch,description,groupStacks,rowKey,type Entry} from './batch';

const green='#107463',red='#b24027';
const itemArt=({item,row}:Entry)=>item.kind==='weapon'
  ?mainArt(item.key.slice(7),weaponForm({level:row.level??0,tier:row.tier??0})):item.art;
const binding=(e:Entry)=>e.row.bound?'已绑定':'未绑定';

export function bag(u:Stage,g:Session){
  const s=g.state!,p=s.profile,m=g.market!,ui=g.inventory;
  const {selection,review}=ui;
  if(selection&&!selection.valid(s.profileKey,m.revision)||
     review&&(review.kind==='sale'?!review.batch.valid(s.profileKey,m.revision):review.profileKey!==s.profileKey)){
    ui.review=ui.selection=undefined;ui.quantity=1;
    g.toast('背包或价格已变化，请重新选择');
    return;
  }
  panel(u,g,'我的背包',()=>{if(!ui.back())g.show('home');});
  const byKey=new Map(m.items.map(it=>[it.key,it]));
  const stock:Entry[]=[];
  for(const row of bagRows(p,m.items)){
    const item=byKey.get(row.key);
    if(item)stock.push({row,item});
  }
  const section=(['gear','items','style'] as const)[g.tab]!;
  const list=stock.filter(({row})=>bagKind(row.key)===section);
  const count=list.length,limit=bagLimits[section];
  if(section==='style'&&!selection)for(const id of p.outfits){
    const item=byKey.get('outfit:'+id);
    if(item)list.push({item,row:{key:item.key,count:1,bound:true,lock:'套装'}});
  }
  ['装备','道具','时装','宝珠','修炼','资料'].forEach((name,i)=>{
    u.button(name,115+i*176,159,166,52,selection&&i>2?undefined:()=>{
      if(i===3)return p.level<orbUnlock?g.toast('角色 20 级开放宝珠'):g.show('orbs');
      if(i===4)return g.show('practice');
      if(i===5)return g.show('profile');
      g.tab=i;g.page=g.pick=0;ui.quantity=1;
    },g.tab===i?'red':'cream',23);
  });
  const all=stock.filter(allowedSale);
  u.text('容量 '+count+' / '+limit+(count>=limit?' · 超出转邮箱':''),212,247,20,count>=limit?red:ink,200);
  g.page=Math.min(g.page,Math.max(0,Math.ceil(list.length/6)-1));
  const page=list.slice(g.page*6,g.page*6+6);
  if(!page[g.pick])g.pick=0;
  const toggle=(rows:Entry[])=>{
    if(!selection?.toggle(rows))g.toast('每次最多出售 '+maxSaleRows+' 格物品');
  };
  if(selection){
    const sellable=page.filter(allowedSale);
    const checked=sellable.length>0&&sellable.every(e=>selection.has(e));
    u.button(checked?'取消本页':'全选本页',334,222,178,49,sellable.length?()=>toggle(sellable):undefined,'teal',20);
    u.button('取消多选',526,222,185,49,()=>ui.back(),'cream',20);
  }else{
    u.button('整理背包',334,222,178,49,()=>{
      const mixed=groupStacks(stock);
      if(!mixed.length)return g.edit({type:'organize',bind:false},'已整理，同类物品按绑定状态合并');
      ui.review={kind:'organize',mixed,profileKey:s.profileKey,page:0};
    },'cream',20);
    u.button('多选',526,222,185,49,all.length?()=>ui.selection=new Batch(s.profileKey,m.revision):undefined,'teal',21);
  }
  page.forEach((entry,i)=>{
    const {item,row}=entry,x=117+i%2*307,y=282+Math.floor(i/2)*99;
    const active=selection?selection.has(entry):i===g.pick;
    const enabled=!selection||allowedSale(entry);
    u.rect(x,y,294,89,active?'#fff59c':enabled?'#fff9e6':'#eadcc2',15,active?'#ff942c':'#dea868',active?4:2);
    u.rect(x+9,y+8,71,72,'#ffefd3',12,qualityColors[item.quality],3);
    u.image(itemArt(entry),x+12,y+10,65,67);
    u.text(description(entry),x+174,y+28,22,ink,selection?168:195);
    u.text(enabled?binding(entry)+'   × '+row.count:row.lock||'不可出售',x+178,y+61,19,row.bound||!enabled?'#a66533':green,174);
    if(selection&&enabled){
      u.circle(x+269,y+23,14,active?'#139985':'#fffde9',active?'#0d7261':'#d19b58',2);
      if(active)u.text('✓',x+269,y+23,19,milk);
    }
    if(enabled)u.hit(x,y,294,89,()=>selection?toggle([entry]):g.pick=i,
      (selection?(active?'取消选择':'选择')+binding(entry):'')+description(entry));
  });
  pager(u,g,list.length,6,417,595);
  u.rect(748,225,417,425,'#fff9e7',19,'#eab772',3);
  if(selection)summary(u,g,selection);
  else if(page[g.pick])details(u,g,page[g.pick]!);
  else u.text('这个分类暂时为空',957,418);
  if(review)receipt(u,g);
}

function summary(u:Stage,g:Session,selection:Batch){
  u.text('已选 '+selection.size+' / '+maxSaleRows+' 格',956,268,28,red);
  u.text('切换分类或翻页会保留选择',956,312,20,ink);
  const picked=selection.entries;
  if(!picked.length)u.text('勾选可出售的物品',956,409,24,green);
  picked.slice(-4).forEach((e,i)=>{
    const y=359+i*37;
    u.text(description(e),859,y,19,ink,170);
    u.text(binding(e)+' ×'+e.row.count,1059,y,18,green,155);
  });
  u.text('合计  '+selection.total+'  金币',956,533,26,red,348);
  u.button('批量出售',799,570,310,60,selection.size?()=>{
    g.inventory.review={kind:'sale',batch:selection,multi:true,page:0};
  }:undefined,'orange',26);
}

function receipt(u:Stage,g:Session){
  const ui=g.inventory,v=ui.review!;
  const sale=v.kind==='sale',entries=sale?v.batch.entries:[];
  const count=sale?entries.length:v.mixed.length;
  const pageSize=5,pages=Math.ceil(count/pageSize);
  u.shade();u.block();u.frame(188,93,904,572,sale?v.multi?'确认批量出售':'确认出售':'整理背包');
  u.text(sale?'共 '+count+' 格  ·  可获得 '+v.batch.total+' 金币':'混合堆叠预览  ·  '+count+' 种',640,151,27,red);
  const first=v.page*pageSize;
  for(let i=0;i<Math.min(count-first,pageSize);i++){
    const y=184+i*55;
    u.rect(224,y,832,50,i%2?'#fff4cd':'#fff9ec',11,'#f5d09a');
    if(sale){
      const e=entries[first+i]!;
      u.text(description(e),411,y+25,21,ink,343);
      u.text(binding(e),662,y+25,19,e.row.bound?red:green);
      u.text('× '+e.row.count,787,y+25,20,ink,112);
      u.text('+'+e.row.count*e.item.sell+' 金',949,y+25,20,green,177);
    }else{
      const {item,bound,free}=v.mixed[first+i]!;
      u.text(item.name,377,y+25,21,ink,255);
      u.text('已绑定 '+bound+'  +  未绑定 '+free+'   →   '+(bound+free),767,y+25,20,green,492);
    }
  }
  if(pages>1){
    u.button('上一页',416,466,142,44,v.page?()=>v.page--:undefined,'cream',19);
    u.text(v.page+1+' / '+pages,640,487,22);
    u.button('下一页',720,466,142,44,v.page+1<pages?()=>v.page++:undefined,'cream',19);
  }
  u.text(sale?'出售后无法找回，请核对物品和数量。':'绑定后将不能赠送，且无法撤销。仅整理可保留两组。',640,537,21,red);
  u.button('取消',247,574,180,61,()=>ui.back(),'cream',23);
  const finish=(message:string)=>{ui.review=ui.selection=undefined;ui.quantity=1;g.pick=0;g.toast(message);};
  if(sale){
    u.button('确认出售',683,574,325,61,()=>{
      const lines=v.batch.lines(),revision=v.batch.revision;
      const action=v.multi?{type:'sellMany' as const,lines,revision}:{type:'sell' as const,...lines[0]!,revision};
      g.command({type:'edit',profileKey:v.batch.profileKey,action},()=>finish('已出售，获得 '+v.batch.total+' 金币'));
    },'red',23);
  }else{
    const merge=(bind:boolean)=>()=>g.command({type:'edit',profileKey:v.profileKey,action:{type:'organize',bind}},
      ()=>finish(bind?'已绑定并合并清单中的物品':'已整理，保留绑定分组'));
    u.button('仅整理，保留分组',444,574,301,61,merge(false),'teal',22);
    u.button('确认全部绑定',763,574,267,61,merge(true),'red',22);
  }
}

function details(u:Stage,g:Session,selected:Entry){
  const {item,row}=selected,{key,kind}=item,[,id='',value='']=key.split(':');
  const s=g.state!,p=s.profile,ui=g.inventory,m=g.market!;
  const preview=kind==='outfit'?presetLook(id):kind==='piece'?changePart(p.look,id as LookPart,value):null;
  const identity=rowKey(selected);
  if(ui.focused!==identity){ui.focused=identity;ui.quantity=1;}
  const stack=item.stack&&row.slot===undefined;
  const n=ui.quantity=stack?Math.max(1,Math.min(row.count,ui.quantity)):1;
  u.text(description(selected),957,256,25,red,364);
  if(preview)u.hero(preview,957,424,140);
  else u.image(itemArt(selected),860,282,194,115);
  u.text(row.lock||item.description.slice(0,20),957,421,20,ink,376);
  if(stack){
    u.button('−',772,450,56,47,n>1?()=>ui.quantity--:undefined,'cream',22);
    u.button(String(n),835,450,105,47,()=>g.keyboard(String(n),10,v=>{
      if(!/^\d+$/.test(v)||Number(v)<=0)return g.toast('请输入正整数数量');
      ui.quantity=Math.min(row.count,Number(v));
    }),'cream',21);
    u.button('＋',947,450,56,47,n<row.count?()=>ui.quantity++:undefined,'cream',22);
    u.button('全部',1012,450,130,47,()=>ui.quantity=row.count,'teal',21);
  }else u.text(item.description.slice(row.lock?0:20,row.lock?20:40),957,466,19,ink,371);
  const act=(label:string,i:number,fn?:()=>void)=>u.button(label,771+i%2*191,510+Math.floor(i/2)*64,181,55,fn,i===0?'teal':'cream',21);
  if(allowedSale(selected))act('出售 · '+item.sell*n+' 金',3,()=>{
    const batch=new Batch(s.profileKey,m.revision);
    batch.toggle([{item,row:{...row,count:n}}]);
    ui.review={kind:'sale',batch,multi:false,page:0};
  });
  if(row.slot!==undefined&&row.slot>=0){
    act('取出备用物品',0,()=>g.edit({type:'selectCopy',slot:row.slot!}));return;
  }
  if(kind==='weapon'||kind==='offhand'){
    const spare=(kind==='weapon'?p.weapons[id]:p.offhands[id])?.spare;
    if(row.slot!==-1){
      const active=p[kind]===id;
      act(active?(kind==='offhand'?'卸下':'已装备'):'装备',0,active&&kind==='weapon'?undefined:()=>g.edit({type:'equip',kind,id:active?'':id}));
      act('前往强化',1,()=>{g.show('forge');g.tab=Number(kind==='offhand');});
    }
    if(spare)act('切换异纹',2,()=>g.edit({type:'swapGear',kind,id}));
  }else if(kind==='accessory'){
    const uid=row.slot===-1?id+'-2':id;
    const worn=slotKeys.find(k=>p.pack.worn[k]===uid),fits=accessoryFor(p.pack,uid)!.fits;
    const slot=worn??fits.find(k=>!p.pack.worn[k])??fits[0]!;
    act(worn?'卸下':'穿戴',0,()=>g.edit({type:'wear',slot,id:worn?'':uid}));
    act('强化',1,()=>g.edit({type:'temper',id:uid}));
  }else if(preview){
    act('保存搭配',0,()=>g.edit({type:'saveLook',look:preview,slot:p.activeLook}));
    act('搭配 '+(p.activeLook+1)+' · 切换',1,()=>{
      const slot=(p.activeLook+1)%3 as LookSlot;
      g.edit({type:'saveLook',slot,look:p.looks[slot]??p.look});
    });
    if(kind==='outfit')act('整套换装',2,()=>g.edit({type:'equip',kind:'outfit',id}));
  }else if(kind==='potion'){
    const full=p.level>=limits.level;
    act(full?'已满级':'使用 ×'+n,0,full?undefined:()=>n>9999?g.toast('每次最多使用 9999 瓶'):
      g.edit({type:'potion',id:Number(id),count:n,bound:row.bound}));
    u.text('经验 +'+doses[Number(id)-1]!*n,1049,537,20,green,163);
  }
  else if(kind==='gift')act('打开礼包',0,()=>g.edit({type:'use',id:'gift'}));
  else if(kind==='legacy')act('使用',0,()=>g.edit({type:'drinkXp',bound:row.bound}));
  else if(kind==='orb'){
    const open=p.level>=orbUnlock;
    act(open?'提炼珠尘':'20 级开放',0,open?()=>n>9999?g.toast('每次最多提炼 9999 颗'):
      g.ask('提炼珠尘','消耗 '+n+' 颗赤焰宝珠，获得 '+n*rubyEssence+' 点珠尘？',
        ()=>g.edit({type:'orb',count:n,bound:row.bound,refine:true})):undefined);
  }
  else if(kind==='genderCard')act('使用变性卡',0,()=>g.ask('使用变性卡','更换性别后所有设备都会下线，需要重新登录。确定使用？',()=>g.changeGender(row.bound)));
  else if(kind==='fragment'||kind==='material')act('前往铁匠铺',0,()=>{g.show('forge');g.tab=kind==='fragment'?2:0;});
}
