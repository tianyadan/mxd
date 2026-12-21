import { HornFeed } from '../server/horns';
import { catalogFor } from '../server/catalog';
import { receive } from '../server/trade';
import { owned, boundCount } from '../assets/scripts/online/market';
import { test, type TestContext } from 'node:test';
import { randomUUID, randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import { editProfile, fighter, newProfile, upgradeProfile, type ProfileAction } from '../assets/scripts/online/progression';
import { activateTrial, activateVip, claimVip, vipBattle, vipInfo, vipRewards, vipThresholds } from '../assets/scripts/online/vip';
import { CONTENT_VERSION, type Command } from '../assets/scripts/online/protocol';
import { Camp } from '../server/camp';
import { Store } from '../server/store';
import { farmRequest } from '../server/farm';
import { hallPage } from '../server/hall';
import { vipPanel } from '../web/vip-panel';
import { vipColors, vipMark } from '../web/vip-effects';
import { vipDesign } from '../web/vip-crest';
import { town } from '../web/views';

const day=86400000;
const start=Date.parse('2026-03-15T23:59:59+08:00');

test('VIP 到北京时间零点自动成长，断档只计有效天数，重开保留已领状态和对局进度',()=>{
  const p=newProfile('小花','female');
  assert.equal(vipInfo(p,start).level,0);
  assert.throws(()=>claimVip(p,start));
  activateVip(p,1,start);
  assert.equal(vipInfo(p,start).xp,0);
  assert.equal(vipInfo(p,start+1000).xp,10);
  assert.equal(vipInfo(p,start+day-1).active,true);
  vipBattle(p,'pve',start+1100);
  claimVip(p,start+1300);
  assert.equal(vipInfo(p,start+day).level,0);
  assert.equal(vipBattle(p,'pvp',start+day),false);
  activateVip(p,1,start+day);
  assert.throws(()=>claimVip(p,start+day),/已领取/);
  assert.equal(vipInfo(p,start+day).pve,1);
  assert.equal(vipInfo(p,start+day*10).xp,23);
  activateVip(p,7,start+day*10);
  activateVip(p,7,start+day*10);
  assert.equal(p.vip!.until,start+day*24);
  assert.equal(vipInfo(p,start+day*10).xp,23);
  assert.equal(vipInfo(p,start+day*10).claimed,false);
  assert.equal(vipInfo(p,start+day*10).battles,0);
  const exact=newProfile('子夜','male');
  activateVip(exact,1,start+1000);
  assert.equal(vipInfo(exact,start+1000+day).xp,0);
});

test('正式 VIP 到期立即停止特权，每满 24 小时扣 10，跨日、重读和续期均不重复结算',()=>{
  const p=newProfile('暮光','male');
  activateVip(p,1,start);
  p.vip!.xp=105;
  const expired=start+day, old=structuredClone(p);
  assert.equal(vipInfo(p,expired-1).level,3);
  assert.equal(vipInfo(p,expired-1).nextDecayAt,undefined);
  const snapshot=(now:number)=>{
    const {level,rank,xp,nextDecayAt}=vipInfo(p,now);
    return [level,rank,xp,nextDecayAt];
  };
  assert.deepEqual(snapshot(expired),[0,3,115,expired+day]);
  assert.deepEqual(snapshot(expired+day-1),[0,3,115,expired+day]);
  assert.deepEqual(snapshot(expired+day),[0,2,105,expired+2*day]);
  assert.deepEqual(snapshot(expired+7*day),[0,2,45,expired+8*day]);
  assert.deepEqual(snapshot(expired+8*day),[0,1,35,undefined]);
  assert.deepEqual(snapshot(expired+999*day),[0,1,35,undefined]);
  assert.throws(()=>claimVip(p,expired),/激活/);
  assert.deepEqual(p,old);
  activateVip(p,1,expired+day);
  assert.deepEqual(snapshot(expired+day),[2,2,105,undefined]);
  assert.deepEqual(snapshot(expired+2*day),[0,3,115,expired+3*day]);
  assert.deepEqual(snapshot(expired+3*day),[0,2,105,expired+4*day]);
});

test('纯体验卡不改变原有等级，已到期正式会员使用体验卡时暂停未满一天的扣减计时',()=>{
  const trial=upgradeProfile({...newProfile('旧月','female'),vipLevel:5});
  activateTrial(trial,'vipCard:6-3',start);
  assert.equal(vipInfo(trial,start+day).level,6);
  assert.equal(vipInfo(trial,start+30*day).xp,360);
  assert.equal(vipInfo(trial,start+30*day).nextDecayAt,undefined);
  activateVip(trial,1,start+30*day);
  assert.equal(vipInfo(trial,start+32*day).xp,360);

  const p=newProfile('夕月','female');
  activateVip(p,1,start);
  p.vip!.xp=211;
  activateTrial(p,'vipCard:2-3',start+2.5*day);
  assert.equal(vipInfo(p,start+4*day).level,2);
  assert.equal(vipInfo(p,start+4*day).xp,211);
  assert.equal(vipInfo(p,start+5.5*day).nextDecayAt,start+6*day);
  assert.equal(vipInfo(p,start+6*day-1).xp,211);
  assert.equal(vipInfo(p,start+6*day).xp,201);
  activateTrial(p,'vipCard:3-1',start+6*day);
  activateVip(p,1,start+6*day);
  assert.equal(vipInfo(p,start+7*day).xp,201);
  assert.equal(vipInfo(p,start+8*day).xp,211);
  assert.equal(vipInfo(p,start+9*day).xp,201);
});

test('离线成长先按满级封顶，再结算扣减，拒绝无效扣减时间',()=>{
  const p=newProfile('夜色','male');
  activateVip(p,365,start);
  p.vip!.xp=6019;
  assert.equal(vipInfo(p,start+365*day).rank,14);
  assert.equal(vipInfo(p,start+366*day).xp,6010);
  assert.equal(vipInfo(p,start+366*day).rank,13);
  assert.equal(vipInfo(p,start+1000*day).xp,30);
  for(const decayFrom of [-1,0.5,8.64e15+1,'123',null])
    assert.throws(()=>upgradeProfile({...p,vip:{...p.vip,decayFrom}}));
});

test('PVP、PVE 共用 1/3/5 场成长档，离线投影不动存档，所有 14 档和满级封顶',()=>{
  const p=newProfile('远航','male');
  activateVip(p,365,start);
  for(const [index,xp] of [3,3,6,6,10,10,10].entries()) {
    vipBattle(p,index%2?'pvp':'pve',start);
    assert.equal(vipInfo(p,start).xp,xp);
  }
  assert.deepEqual([p.vip?.pve,p.vip?.pvp],[3,2]);
  const first=structuredClone(p);
  assert.equal(vipInfo(p,start+day*100).xp,1010);
  assert.deepEqual(p,first);
  assert.equal(vipThresholds.length,14);
  vipThresholds.forEach((xp,i)=>{
    p.vip!.xp=xp;
    assert.equal(vipInfo(p,start).level,i+1);
    assert.equal(fighter(p,'me',start).vipLevel,i+1);
    assert.ok(Object.values(vipRewards(i+1)).every(n=>n>0));
  });
  vipBattle(p,'pvp',start+day);
  assert.equal(p.vip!.xp,vipThresholds[13]);
  assert.equal(fighter(p,'me',start+day*365).vipLevel,undefined);
  assert.equal(vipInfo(p,start+day*365).rank,14);
  assert.throws(()=>upgradeProfile({...p,vip:{...p.vip,draws:-1}}));
  const legacy=upgradeProfile({...newProfile('旧装','female'),vipLevel:99});
  assert.equal(vipInfo(legacy).level,0);
  assert.equal(vipInfo(legacy).rank,14);
  assert.equal(legacy.vipLevel,undefined);
});

function game(t:TestContext) {
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const id='vip-player', p=newProfile('星火','female');
  const camp=new Camp(store,()=>start);
  store.db.prepare('INSERT INTO users VALUES(?,?,zeroblob(16),zeroblob(32),?)').run(id,p.name,JSON.stringify(p));
  const packet=(command:Command)=>({version:CONTENT_VERSION,room:'',revision:0,nonce:randomUUID(),command});
  const edit=(action:ProfileAction)=>packet({type:'edit',profileKey:camp.state(id).profileKey,action});
  return {store,id,camp,p,packet,edit};
}

test('体验卡只经服务端扣卡，领取六项奖励，阻止重复、越权与伪造，次数可用于直达首领',t=>{
  const {store,id,camp,p,packet,edit}=game(t);
  const activate={type:'vipActivate'} as const, claim={type:'vipClaim'} as const;
  assert.throws(()=>editProfile(p,activate),/服务端/);
  assert.throws(()=>camp.execute(id,edit(activate)),/体验卡/);
  p.trade.vipCards=2;
  p.trade.bound.vipCard=1;
  store.save(id,p);
  assert.throws(()=>camp.execute(id,edit({...activate,days:999} as never)));
  const request=edit(activate);
  camp.execute(id,request);
  const a=camp.execute(id,request).profile;
  assert.equal(a.trade.vipCards,1);
  assert.equal(a.trade.bound.vipCard??0,0);
  assert.equal(a.vip!.until,start+7*day);
  assert.throws(()=>camp.execute(id,edit({...claim,rank:14} as never)));
  const gift=edit(claim);
  camp.execute(id,gift);
  const b=camp.execute(id,gift).profile, rewards=vipRewards(1);
  for(const key of ['diamonds','pollen','stones','sand'] as const) assert.equal(b[key]-a[key],rewards[key]);
  assert.equal(b.vip!.draws,rewards.draws);
  assert.equal(b.vip!.bossPasses,rewards.bossPasses);
  assert.throws(()=>camp.execute(id,edit(claim)),/已领取/);
  const room=camp.execute(id,packet({type:'create',practice:false,solo:false,dungeon:'first-seed',stage:1,password:'',boss:'vip'}));
  assert.equal(room.room!.stage,3);
  assert.equal(room.room!.seats[0]!.vipLevel,1);
  assert.equal(room.profile.vip!.bossPasses,0);
  assert.equal(room.profile.diamonds,b.diamonds);
  assert.equal(room.profile.pollen,b.pollen);
});

test('已领免费次数到期仍可用，十连只支付剩余价格并照常保底，重发不扣费',t=>{
  const {store,id,p}=game(t);
  activateVip(p,1,start);
  claimVip(p,start);
  p.diamonds=45;
  store.save(id,p);
  const now=start+day*3;
  const revision=farmRequest(store,id,{},now).revision;
  const request={revision,nonce:randomBytes(16).toString('hex'),
    action:{type:'draw',count:10,currency:'diamonds',configVersion:1}} as const;
  for(let i=0;i<2;i++) {
    const board=farmRequest(store,id,request,now);
    assert.equal(board.home!.vipDraws,0);
    assert.equal(board.home!.diamonds,0);
    assert.equal(board.draw!.cost,45);
    assert.ok(board.draw!.rewards.some(row=>row.key.endsWith('-4')));
  }
});

test('VIP 排行自动失效，面板只显示专属内容，独立展示当前等级和礼包预览',t=>{
  const {store,id,p}=game(t);
  const query=()=>hallPage(store,id,{metric:'vip',page:1}).rows[0]!.value;
  activateVip(p,7);
  store.save(id,p);
  assert.equal(query(),1);
  store.db.prepare("UPDATE users SET profile=json_set(profile,'$.vip.until',1) WHERE id=?").run(id);
  assert.equal(query(),0);
  assert.equal(vipMark(), '');
  assert.match(vipMark(14),/VIP 14/);
  assert.doesNotMatch(vipPanel(p),/商城|inv-nav|背包|宠物/);
  assert.match(vipPanel(p,14),/VIP 14 每日礼包/);
  assert.match(vipPanel(p),/data-vip="claim"/);
});

test('到期面板展示保留的正式等级和下一次扣减，降至 VIP 1 后关闭扣减提醒',()=>{
  const p=newProfile('晨光','female');
  activateVip(p,1,start);
  p.vip!.xp=37;
  const expired=vipPanel(p,undefined,start+day);
  assert.match(expired,/保留 VIP 2/);
  assert.match(expired,/24 小时.*10.*VIP 1/);
  assert.match(expired,/下次扣减.*03\/17.*23:59/);
  assert.match(expired,/data-vip="claim" disabled/);
  const floor=vipPanel(p,undefined,start+2*day);
  assert.match(floor,/保留 VIP 1/);
  assert.doesNotMatch(floor,/下次扣减/);
});

test('18 种体验卡按等级和天数独立存放、扣除和计时，使用绑定卡后仍可领取对应等级礼包',t=>{
  const {store,id,camp,p,edit}=game(t);
  const {items}=catalogFor(store).data;
  const cards=items.filter(i=>i.kind==='vipCard');
  assert.equal(cards.length,18);
  assert.equal(new Set(cards.map(i=>i.art)).size,18);
  for(const item of cards) {
    assert.equal(item.listed,false);
    assert.equal(item.sell,0);
    for(const bound of [false,true]) receive(p,items,{key:item.key,bound,count:1},[]);
  }
  for(const [idx,card] of cards.entries()) {
    store.save(id,p);
    const key=card.key;
    const action={type:'vipActivate',key} as const;
    const state=camp.execute(id,edit(action)).profile;
    const level=Math.floor(idx/3)+1, duration=[1,3,7][idx%3]!;
    assert.equal(key,level===1 && duration===7?'vipCard':`vipCard:${level}-${duration}`);
    assert.ok(card.name.includes(duration+'天'));
    assert.equal(owned(state,key),1);
    assert.equal(state.trade.trainingPotions,0);
    assert.equal(boundCount(state,key),0);
    for(const other of cards) if(other!==card) assert.equal(owned(state,other.key),2);
    assert.equal(vipInfo(state,start).level,level);
    assert.equal(fighter(state,'me',start).vipLevel,level);
    assert.match(vipPanel(state,undefined,start),new RegExp('VIP '+level+' 每日礼包'));
    assert.match(vipPanel(state,undefined,start),/data-vip="card" disabled/);
    assert.throws(()=>camp.execute(id,edit({type:'vipActivate',key:'vipCard'})),/不可使用/);
    assert.equal(owned(store.profile(id),key),1);
    assert.deepEqual(claimVip(state,start),vipRewards(level));
    assert.equal(vipInfo(state,start+duration*day-1).level,level);
    assert.equal(vipInfo(state,start+duration*day).level,0);
  }
});

test('激活码的正式会员期与体验期独立，到期立即恢复真实等级，离线跨天不补体验期成长',()=>{
  const p=newProfile('星羽','male');
  const noon=start-12*3600000;
  activateVip(p,1,noon-day);
  p.vip!.xp=108;
  const real=vipInfo(p,noon);
  assert.equal(real.rank,3);
  activateTrial(p,'vipCard:6-7',noon);
  assert.equal(vipInfo(p,noon).rank,3);
  assert.equal(vipBattle(p,'pvp',noon+day),false);
  assert.equal(vipBattle(p,'pve',noon+day),false);
  activateVip(p,3,noon+2*day);
  activateVip(p,4,noon+4*day);
  const boundary=noon+7*day;
  assert.equal(p.vip!.trial!.until,boundary);
  assert.equal(p.vip!.until,boundary+7*day);
  assert.equal(vipInfo(p,boundary-1).xp,real.xp);
  assert.equal(vipInfo(p,boundary-1).level,6);
  assert.equal(vipInfo(p,boundary).level,3);
  assert.equal(vipInfo(p,boundary).xp,real.xp);
  assert.equal(vipInfo(p,boundary+7*day).xp,real.xp+70);
  assert.equal(vipInfo(p,boundary+10*day).xp,real.xp+40);
  assert.deepEqual(claimVip(p,boundary-1),vipRewards(6));
  assert.throws(()=>claimVip(p,boundary),/已领取/);
  assert.equal(vipBattle(p,'pve',boundary),true);
  assert.equal(vipInfo(p,boundary).xp,real.xp+3);
  assert.equal(p.vip!.trial,undefined);
  assert.deepEqual(claimVip(p,boundary+day),vipRewards(3));
});

test('正式会员不可用卡，不接受伪造卡号、参数和异常体验存档',t=>{
  const {store,id,p,camp,edit}=game(t);
  p.trade.vipCards=2;
  store.save(id,p);
  for(const key of ['vipCard:1-7','vipCard:14-7','vipCard:2-1','vipCard:6-99','material:sand',null,1]) {
    assert.throws(()=>camp.execute(id,edit({type:'vipActivate',key} as never)));
  }
  assert.throws(()=>camp.execute(id,edit({type:'vipActivate',key:'vipCard',level:14} as never)));
  activateVip(p,3,start);
  store.save(id,p);
  assert.throws(()=>camp.execute(id,edit({type:'vipActivate'})),/不可使用/);
  assert.equal(store.profile(id).trade.vipCards,2);
  for(const trial of [{level:14,until:start+1},{level:3,until:start+4*day},{level:0,until:0}])
    assert.throws(()=>upgradeProfile({...p,vip:{...p.vip,trial}}));
  assert.throws(()=>upgradeProfile({...p,trade:{...p.trade,bound:{'vipCard:2-3':1}}}));
});

test('VIP 10 起各有专属称颂，仅播报有效等级，同用户短时去重且通知会过期',()=>{
  const feed=new HornFeed();
  const p=newProfile('云端','female');
  activateVip(p,7,start);
  for(let level=1;level<=14;level++) {
    p.vip!.xp=vipThresholds[level-1]!;
    const item=feed.login(String(level),p,start);
    assert.equal(item?.level,level>=10?level:undefined);
    assert.equal(feed.login(String(level),p,start+5000),undefined);
  }
  assert.equal(new Set(feed.read(start)!.map(n=>n.lead)).size,5);
  assert.equal(feed.read(start+30000),undefined);
  assert.equal(feed.login('14',p,start+60000)?.level,14);
  assert.equal(feed.login('14',p,start+7*day),undefined);
  activateTrial(p,'vipCard:6-7',start+8*day);
  assert.equal(feed.login('14',p,start+8*day),undefined);
});

test('VIP 入口独立于角色卡，体验和正式会员的徽章只在生效期间出现在昵称左侧',t=>{
  const {p,id,camp}=game(t);
  const render=(serverTime:number)=>town({...camp.state(id),profile:p,serverTime});
  const card=(html:string)=>html.match(/<button class="identity".*?<\/button>/s)![0];
  const fresh=render(start);
  assert.match(fresh,/<nav class="town-links">\s*<button [^>]*data-go="vip".*?<\/button>\s*<button data-go="events"/s);
  assert.doesNotMatch(card(fresh),/vip-mark|vip-name|data-go="vip"/);
  activateTrial(p,'vipCard:6-1',start);
  activateVip(p,1,start);
  const active=render(start);
  assert.match(card(active),/vip-mark.*VIP 6.*vip-name.*星火/s);
  assert.match(active,/VIP 特权，奖励可领取/);
  claimVip(p,start);
  assert.doesNotMatch(render(start),/VIP 特权，奖励可领取/);
  assert.match(card(render(start+day)),/vip-mark.*VIP 1.*vip-name.*星火/s);
  assert.doesNotMatch(card(render(start+day*2)),/vip-mark|vip-name/);
});

test('四种 VIP 徽章造型和三档昵称色独立切换，预览礼包不改当前徽章',()=>{
  const designs=[1,5,9,13].map(vipDesign);
  assert.equal(new Set(designs.map(d=>d.ornament)).size,4);
  assert.equal(new Set([1,10,14].map(n=>vipColors(n)[1])).size,3);
  for(let n=1;n<=14;n++) {
    assert.equal(vipDesign(n),designs[Math.floor((n-1)/4)]);
    assert.deepEqual(vipColors(n),vipColors(n===14?14:n>=10?10:1));
  }
  const p=newProfile('星火','female');
  activateVip(p,7,start);
  assert.match(vipPanel(p,13,start),/vip-sky.*aria-label="VIP 1".*vip-rewards.*aria-label="VIP 13"/s);
});
