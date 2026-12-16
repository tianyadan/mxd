import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createArena, act, aim } from '../assets/scripts/online/arena';
import { duelMultiplier, duelStats } from '../assets/scripts/online/duel';
import { newProfile, upgradeProfile, stats, fighter, type Profile } from '../assets/scripts/online/progression';
import { editOrbs, orbMax, orbNext, orbReward, orbSalvage, orbTypes, orbKinds, orbBook, orbRecipes, orbStages,
  orbStats, orbCapacity, drillEssence, validateOrbs, type OrbAction, type OrbKind, type RecipeKind } from '../assets/scripts/online/orbs';
import { CONTENT_VERSION } from '../assets/scripts/online/protocol';
import { Store } from '../server/store';
import { Camp } from '../server/camp';
import { profileMarkup } from '../web/battle-profile';
import { orbIcon } from '../web/orb-art';
import { OrbView, type OrbDialog } from '../web/orb-view';

const now=Date.UTC(2026,11,16);
const hero=()=>upgradeProfile({...newProfile('星芽','female'),level:20});
function give(p:Profile,kind:OrbKind,level=17,xp=0) {
  const b=p.orbs!, o={kind,id:b.next++,level,xp,locked:false};
  b.items.push(o);
  return o;
}
function edit(p:Profile,a:OrbAction) { editOrbs(p,a,now); }
function fuse(p:Profile,id:number,partner:number,result:RecipeKind) {
  edit(p,{type:'orbs',op:'fuse',id,partner,result});
  return p.orbs!.items.at(-1)!;
}

test('旧档 9、12 级和原经验无损载入，全部宝珠可逐级升至 21，满级和异常快照不越界',()=>{
  assert.equal(orbMax,21);
  const p=hero(), b=p.orbs!;
  b.items[0]!.level=9; b.items[0]!.xp=3799;
  b.items[1]!.level=12; b.items[1]!.locked=true; b.slots[2]=2;
  assert.deepEqual(upgradeProfile(JSON.parse(JSON.stringify(p))),p);
  edit(p,{type:'orbs',op:'level',id:1});
  assert.equal(b.essence,299);
  assert.equal(b.items[0]!.level,10);
  assert.equal(orbKinds.length,20);
  assert.equal(orbBook.length,31);
  assert.equal(new Set(orbBook.flatMap(k=>orbStages.map(l=>orbIcon(k,l)))).size,orbBook.length*orbStages.length);
  for(const kind of orbBook) {
    const o=give(p,kind,orbKinds.includes(kind)?1:3);
    b.essence=500000;
    while(o.level<orbMax) {
      const need=orbNext(o), before=b.essence, level=o.level;
      assert.ok(need>0);
      edit(p,{type:'orbs',op:'level',id:o.id});
      assert.deepEqual([o.level,o.xp,b.essence],[level+1,0,before-need]);
    }
    if(kind==='attack') assert.equal(500000-b.essence,98810);
    assert.equal(orbNext(o),0);
    const snapshot=structuredClone(b);
    assert.throws(()=>edit(p,{type:'orbs',op:'level',id:o.id}),/最高/);
    assert.deepEqual(b,snapshot);
    for(const bad of [{level:22},{level:20.5},{xp:1},{kind:'attackDamage',level:2},{kind:'__proto__'}])
      assert.throws(()=>validateOrbs({...b,items:[...b.items.slice(0,-1),{...o,...bad} as typeof o]}),/宝珠/);
  }
  assert.equal(orbTypes.breach.value(12),92);
  assert.equal(orbTypes.breach.value(21),100);
});

test('双属性限定八种配方，固定产出 3 级，保留其他宝珠和槽位，超出 17 级经验退还',()=>{
  const p=hero(), b=p.orbs!;
  const inputs=['attack','defense','agility','luck'] as const;
  for(const a of inputs) for(const c of ['damage','armor'] as const) {
    const first=give(p,a,18,50),second=give(p,c,17,70);
    const before=b.essence, len=b.items.length, id=b.next;
    const result=(a+(c==='damage'?'Damage':'Armor')) as RecipeKind;
    const product=fuse(p,second.id,first.id,result);
    assert.deepEqual(product,{kind:result,id,level:3,xp:0,locked:true});
    assert.equal(b.items.length,len-1);
    assert.equal(b.items.some(o=>o.id===first.id||o.id===second.id),false);
    assert.equal(b.essence,before+orbNext({kind:a,level:17})+120);
    assert.match(orbTypes[result].describe(3),new RegExp(orbTypes[a].name+'.*'+orbTypes[c].name));
    assert.equal(orbNext(product),orbNext({kind:'attack',level:3}));
  }
  assert.equal(Object.keys(orbRecipes).length,11);
  assert.deepEqual(upgradeProfile(JSON.parse(JSON.stringify(p))),p);
  for(let i=0;i<40;i++) orbReward(p,'easy');
  assert.ok(b.items.slice(-40).every(o=>orbKinds.includes(o.kind)));
});

test('未达级、锁定、镶嵌、重复编号、类型不匹配、非法配方或材料时，拒绝且不消耗',()=>{
  const p=hero(), b=p.orbs!, a=give(p,'attack'), d=give(p,'damage');
  const reject=(id=a.id,partner=d.id,result='attackDamage')=>{
    const before=structuredClone(p);
    assert.throws(()=>fuse(p,id,partner,result as RecipeKind));
    assert.deepEqual(p,before);
  };
  p.level=19; reject(); p.level=20;
  for(const piece of [a,d]) {
    piece.locked=true; reject(); piece.locked=false;
    b.slots[2]=piece.id; reject(); b.slots[2]=null;
    piece.level=16; reject(); piece.level=17;
  }
  reject(a.id,a.id); reject(a.id,12345); reject(a.id,NaN);
  for(const kind of ['defenseDamage','attackArmor','superDamage','toString','__proto__']) reject(a.id,d.id,kind);
  reject(give(p,'combo').id); reject(give(p,'shred').id);
  const first=give(p,'agilityArmor'),second=give(p,'luckDamage');
  reject(first.id,first.id,'damageArmor');
  reject(first.id,second.id,'superDamage'); reject(first.id,second.id,'superArmor');
  reject(first.id,d.id,'damageArmor');
  while(b.items.length<orbCapacity) orbReward(p,'easy');
  const product=fuse(p,a.id,d.id,'attackDamage');
  assert.equal(b.items.length,orbCapacity-1);
  assert.throws(()=>edit(p,{type:'orbs',op:'salvage',id:product.id}),/解锁/);
});

test('两颗 17 级双属性能合成三种进阶宝珠，再升级到 21，按名称限制，伤害和护甲均进入实际战斗',()=>{
  for(const [kind,first] of [['superDamage','attackDamage'],['superArmor','defenseArmor'],['damageArmor','agilityDamage']] as const) {
    const p=hero(), b=p.orbs!, base=stats(p), plain=fighter(p,'v');
    const o=fuse(p,give(p,first).id,give(p,'agilityDamage').id,kind);
    assert.equal(o.level,3);
    b.essence=100000;
    while(o.level<21) edit(p,{type:'orbs',op:'level',id:o.id});
    const other=give(p,'defenseDamage');
    assert.throws(()=>fuse(p,o.id,other.id,'damageArmor'));
    assert.throws(()=>edit(p,{type:'orbs',op:'set',id:o.id,slot:0}));
    edit(p,{type:'orbs',op:'set',id:o.id,slot:2});
    const sheet=stats(p), values=orbStats(p);
    assert.equal(sheet.damage,base.damage+values.damage);
    assert.equal(sheet.armor,(base.armor??0)+values.armor);
    assert.ok(values.damage>0 && values.armor>0);
    const f=fighter(p,'u');
    assert.equal(f.armor,sheet.armor);
    assert.equal(f.damage,sheet.shot);
    assert.ok(duelStats(f).damage>duelStats(plain).damage);
    assert.ok(duelMultiplier({},f,0,false)<duelMultiplier({},plain,0,false));
    assert.deepEqual(f.orbs,[{kind,level:21}]);
    const markup=profileMarkup(createArena('first-seed',1,[f]).players[0]!,1);
    assert.match(markup,new RegExp(orbTypes[kind].name+' 21级'));
    assert.match(markup,/伤害 \+\d+.*护甲 \+\d+/s);
    b.open=12;
    for(const slot of [3,4]) edit(p,{type:'orbs',op:'set',id:give(p,kind).id,slot});
    assert.throws(()=>edit(p,{type:'orbs',op:'set',id:give(p,kind).id,slot:6}),/3 颗/);
    const before=orbStats(p);
    edit(p,{type:'orbs',op:'remove',id:o.id});
    assert.equal(orbStats(p).armor,before.armor-values.armor);
    assert.equal(orbStats(p).damage,before.damage-values.damage);
  }
});

test('双属性战斗快照同时增加攻击和伤害，实测普通命中伤害增加，升级和卸下同步',()=>{
  const p=hero(), base=stats(p);
  const shoot=()=>{
    const a=createArena('twilight-warden',2,[fighter(p,'u')]);
    a.critSeed=1234; // Compare identical noncritical hits.
    act(a,'u',{type:'shoot',...aim(a,'boss')!});
    return a.lastShot!.damage;
  };
  const old=shoot();
  const o=fuse(p,give(p,'attack').id,give(p,'damage').id,'attackDamage');
  edit(p,{type:'orbs',op:'set',id:o.id,slot:2});
  assert.ok(stats(p).attack>base.attack && stats(p).damage>base.damage);
  const after=shoot();
  assert.ok(after>old);
  p.orbs!.essence=100000;
  while(o.level<21) edit(p,{type:'orbs',op:'level',id:o.id});
  assert.ok(shoot()>after);
  edit(p,{type:'orbs',op:'remove',id:o.id});
  assert.deepEqual(stats(p),base); assert.equal(shoot(),old);
  edit(p,{type:'orbs',op:'lock',id:o.id});
  const expected=p.orbs!.essence+orbSalvage(o);
  edit(p,{type:'orbs',op:'salvage',id:o.id});
  assert.equal(p.orbs!.essence,expected);
});

test('开满后闲置钻头可定量转珠尘，拒绝超额或非法数量，任务和通关仍可补充',()=>{
  const p=hero(), b=p.orbs!;
  const recycle=(count:number)=>edit(p,{type:'orbs',op:'recycle',count});
  assert.throws(()=>recycle(1));
  b.open=12;
  const before=structuredClone(b);
  for(const n of [4,0,-1,1.5,NaN,Infinity]) assert.throws(()=>recycle(n));
  assert.deepEqual(b,before);
  recycle(3);
  assert.equal(b.drills,0);
  assert.equal(b.essence,300+3*drillEssence);
  orbReward(p,'quest'); orbReward(p,'hard');
  assert.equal(b.drills,5);
  recycle(5);
  assert.equal(b.essence,300+180+320+8*drillEssence);
});

test('服务器只按一次进阶请求扣两颗，保留锁定产物且存档可重载',async t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const camp=new Camp(store,()=>now);
  const id=store.authenticate(await store.register('星芽','123456','female'));
  const p=hero(), first=give(p,'agility'), second=give(p,'damage');
  store.save(id,p);
  const request={version:CONTENT_VERSION,nonce:randomUUID(),room:'',revision:0,
    command:{type:'edit',profileKey:camp.state(id).profileKey,action:{type:'orbs',op:'fuse',id:first.id,partner:second.id,result:'agilityDamage'}}} as const;
  const result=camp.execute(id,request).profile;
  assert.equal(result.orbs!.items.at(-1)!.kind,'agilityDamage');
  assert.deepEqual(camp.execute(id,request).profile,result);
  assert.deepEqual(camp.state(id).profile.orbs,result.orbs);
});

function browser(p:Profile) {
  const view=new OrbView();
  let popup:OrbDialog|undefined;
  const sent:OrbAction[]=[];
  const clicks=new Map<string,()=>void>();
  const controls={
    open:(v?:OrbDialog)=>{ popup=v; },
    send:(a:OrbAction)=>{ sent.push(a); },
    button:(html:string,fn:()=>void,css:string,label='',disabled=false)=>{
      if(!disabled) clicks.set(label||html,fn);
      return '<button class="'+css+'">'+html+'</button>';
    },
  };
  function render(v?:OrbDialog) {
    clicks.clear();
    popup=v;
    return v?view.dialog(p,v,controls):view.pageHtml(p,controls);
  }
  function click(name:string) {
    const fn=clicks.get(name);
    assert.ok(fn,name+' 应当可用');
    fn();
    return render(popup);
  }
  return {render,click,clicks,sent};
}

test('配方面板预览成品、切换库存并二次确认，提交所见编号，取消和材料不足不发送',()=>{
  const p=hero(), ui=browser(p);
  const before=structuredClone(p);
  ui.render();
  assert.match(ui.click('进阶'),/双属性宝珠.*17 级.*进阶宝珠.*21 级/s);
  assert.match(ui.click('攻伤 · 攻击 + 伤害 · 0/2'),/缺少材料.*材料不足/s);
  assert.equal(ui.clicks.has('材料不足'),false);
  ui.click('取消');
  assert.deepEqual(p,before);
  const a=give(p,'attack'), second=give(p,'attack',18,10), d=give(p,'damage');
  const prior=structuredClone(p);
  ui.render();
  const preview=ui.click('攻伤 · 攻击 + 伤害 · 可进阶');
  assert.match(preview,new RegExp('编号 '+a.id));
  assert.match(preview,/成品效果.*攻击 \+5、伤害 \+3.*升至 21 级.*攻击 \+32、伤害 \+25/s);
  assert.match(ui.click('切换材料 1/2'),new RegExp('编号 '+second.id));
  assert.match(ui.click('核对材料'),/无法撤销.*9110 珠尘/s);
  ui.click('返回选择');
  ui.click('核对材料');
  assert.deepEqual(ui.sent,[]);
  ui.click('确认消耗');
  assert.deepEqual(ui.sent,[{type:'orbs',op:'fuse',id:second.id,partner:d.id,result:'attackDamage'}]);
  assert.deepEqual(p,prior);
});

test('图鉴仅展示可达等级，升级页展示下一级和总成本，双属性正确累计至加成页',()=>{
  const p=hero(),ui=browser(p);
  ui.render();
  assert.match(ui.click('图鉴'),/图鉴 31/);
  ui.click('下一页'); ui.click('攻伤 · 双属性宝珠');
  assert.equal(ui.clicks.has('上一级'),false);
  assert.match(ui.click('查看 21 级'),/已满级/);
  assert.equal(ui.clicks.has('下一级'),false);
  const o=give(p,'attackDamage',17,100);
  edit(p,{type:'orbs',op:'set',id:o.id,slot:2});
  edit(p,{type:'orbs',op:'set',id:1,slot:3});
  assert.match(ui.render({page:'stats'}),/攻击 <b>\+28.*伤害 <b>\+20/s);
  const level=ui.render({page:'level',id:o.id});
  assert.match(level,/升至 18 级.*攻击 \+27、伤害 \+21.*下一级还需 9000.*升至 21 级还需 38100/s);
});
