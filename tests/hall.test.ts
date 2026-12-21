import { activateVip, vipThresholds } from '../assets/scripts/online/vip';
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../server/store';
import { hallPage, recordDuel } from '../server/hall';
import { editProfile, newProfile, stats } from '../assets/scripts/online/progression';
import { manage } from '../server/post';
import { Camp } from '../server/camp';
import { farmLevel } from '../assets/scripts/online/farm';

function fixture(t:TestContext,count=3) {
  const s=new Store(':memory:');
  t.after(()=>s.close());
  const insert=s.db.prepare('INSERT INTO users VALUES(?,?,zeroblob(16),zeroblob(32),?)');
  for(let i=1;i<=count;i++) {
    const p=newProfile('冒险家'+i,'male');
    p.level=1+Math.floor((i-1)/2);
    insert.run('user'+i,p.name,JSON.stringify(p));
  }
  return s;
}

test('名人堂使用同服实名次，稳定分页到第 100 名，单页不泄露账号与背包',t=>{
  const s=fixture(t,103);
  const pages=Array.from({length:10},(_,i)=>hallPage(s,'user1',{metric:'level',page:i+1}));
  assert.equal(pages[0]!.total,100);
  assert.equal(pages[0]!.mine,null);
  assert.equal(pages[0]!.rows[0]!.name,'冒险家103');
  assert.equal(pages[0]!.rows[1]!.name,'冒险家101');
  assert.equal(pages[9]!.rows[9]!.rank,100);
  assert.equal(new Set(pages.flatMap(x=>x.rows.map(p=>p.id))).size,100);
  for(const page of pages) {
    assert.equal(page.rows.length,10);
    assert.doesNotMatch(JSON.stringify(page),/password|wallet|token|pollen|wardrobe|login_accounts|diamonds/);
  }
  for(const page of [0,11,1.2,'2',null]) assert.throws(()=>hallPage(s,'user1',{metric:'level',page}));
  for(const metric of ['__proto__','constructor','name','win;']) assert.throws(()=>hallPage(s,'user1',{metric,page:1}));
});

test('战力跟随装备和运营数值，农场按经验，VIP 按有效期内的等级排名',t=>{
  const s=fixture(t);
  const list=(metric:string)=>hallPage(s,'user1',{metric,page:1});
  assert.equal(list('power').rows[0]!.id,'user3');
  const p=s.profile('user1');p.weapons[p.weapon]!.level=12;s.save('user1',p);
  assert.equal(list('power').rows[0]!.value,stats(p).power);
  assert.equal(list('power').mine,1);
  s.db.prepare("INSERT INTO market_edits(code,revision,patch,created) VALUES('weapon:16',1,?,0)").run(JSON.stringify({weapon:{damage:474}}));
  assert.equal(list('power').rows[0]!.value,stats(s.profile('user1')).power);
  assert.equal(list('vip').rows[0]!.value,0);
  const camp=new Camp(s);
  assert.throws(()=>manage(s,camp,{type:'vip',id:'user2',level:6} as never));
  const member=s.profile('user2');
  activateVip(member,7);
  member.vip!.xp=vipThresholds[5];
  s.save('user2',member);
  assert.throws(()=>manage(s,camp,{type:'vip',id:'user2',level:-1} as never));
  assert.equal(list('vip').rows[0]!.value,6);
  s.db.prepare('INSERT INTO farms VALUES(?,?)').run('user3',JSON.stringify({xp:2048}));
  assert.equal(list('farm').rows[0]!.value,farmLevel(2048));
  assert.equal(list('farm').rows[0]!.id,'user3');
});

test('胜率只统计参赛玩家，同胜率多场优先，重复结算不重复记分',t=>{
  const s=fixture(t);
  const ranks=()=>hallPage(s,'user2',{metric:'win',page:1});
  assert.equal(ranks().total,0);
  recordDuel(s,'m1','user1',true);
  recordDuel(s,'m1','user1',false);
  recordDuel(s,'m1','user2',true);
  recordDuel(s,'m2','user2',true);
  assert.equal(ranks().mine,1);
  recordDuel(s,'m3','user2',false);
  const page=ranks();
  assert.equal(page.mine,2);
  assert.equal(page.total,2);
  const empty=hallPage(s,'user1',{metric:'win',page:2});
  assert.equal(empty.mine,1);
  assert.equal(empty.total,2);
  assert.deepEqual(empty.rows,[]);
  assert.equal(page.rows[0]!.games,1);
  assert.equal(page.rows[1]!.wins,2);
  assert.equal(page.rows[1]!.games,3);
  assert.ok(Math.abs(page.rows[1]!.value-2/3)<1e-8);
});

test('名人堂与个人资料共用当前展示形象，套装隐藏后原穿戴和属性照常同步',t=>{
  const s=fixture(t);
  const card=()=>hallPage(s,'user2',{metric:'power',page:1}).rows.find(r=>r.id==='user1')!;
  const p=s.profile('user1');
  p.offhands['03']={level:4,active:true,bound:true};
  p.offhand='03';
  editProfile(p,{type:'suit',id:'scholar',hidden:false});
  s.save('user1',p);
  const dressed=card();
  assert.notDeepEqual(dressed.look,p.look);
  assert.deepEqual(dressed.look,dressed.fighter.look);
  assert.equal(dressed.fighter.display?.offhandLevel,4);
  assert.equal(dressed.fighter.display?.baseDamage,stats(p).damage);
  editProfile(p,{type:'suit',id:'scholar',hidden:true});
  s.save('user1',p);
  const hidden=card();
  assert.equal(hidden.power,dressed.power);
  assert.deepEqual(hidden.look,p.look);
  assert.deepEqual(hidden.fighter.look,p.look);
});
