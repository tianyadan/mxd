import { test, type TestContext } from 'node:test';
import { randomUUID, randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import { editProfile, fighter, newProfile, upgradeProfile, type ProfileAction } from '../assets/scripts/online/progression';
import { activateVip, claimVip, vipBattle, vipInfo, vipRewards, vipThresholds } from '../assets/scripts/online/vip';
import { CONTENT_VERSION, type Command } from '../assets/scripts/online/protocol';
import { Camp } from '../server/camp';
import { Store } from '../server/store';
import { farmRequest } from '../server/farm';
import { hallPage } from '../server/hall';
import { vipPanel } from '../web/vip-panel';
import { vipMark } from '../web/vip-effects';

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
