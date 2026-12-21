import { regularPrices } from './market-fixture';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { bagLimits, bagSize } from '../assets/scripts/online/market';
import { fighter, type ProfileAction } from '../assets/scripts/online/progression';
import { CONTENT_VERSION, type Command, type Envelope } from '../assets/scripts/online/protocol';
import { Camp } from '../server/camp';
import { catalogFor, patchItem } from '../server/catalog';
import { socialRequest } from '../server/post';
import { Store } from '../server/store';
import { haloPath, profileHalo } from '../web/weapon-halo';

function actions(store:Store,id:string) {
  const camp=new Camp(store);
  const send=(command:Command)=>{
    const r=camp.state(id).room;
    const e:Envelope={version:CONTENT_VERSION,room:r?.code??'',revision:r?.revision??0,nonce:randomUUID(),command};
    return ()=>camp.execute(id,e);
  };
  const edit=(action:ProfileAction)=>send({type:'edit',profileKey:camp.state(id).profileKey,action});
  return {send,edit};
}

test('v16 升级保留账号、角色和凭证，补一张绑定卡，满包的赠礼不设过期时间',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'identity-')), path=join(dir,'roles.sqlite');
  let store=new Store(path);
  t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
  const first=store.authenticate(await store.register('OldUser','123456','male'));
  const full=store.authenticate(await store.register('满背包','123456','female'));
  const token=store.remember(first);
  const bag=store.profile(full), items=catalogFor(store).data.items;
  while(bagSize(bag,items).items<bagLimits.items) bag.trade.reserve.push({key:'orb',count:1,bound:false});
  store.save(full,bag);
  store.db.exec(`DROP TABLE journeys; DROP TABLE quest_pending; DROP TABLE login_accounts;
    UPDATE users SET profile=json_remove(profile,'$.trade.renameCards');
    PRAGMA user_version=16;`);
  store.close();
  store=new Store(path);
  const old=store.profile(first);
  assert.equal(old.name,'OldUser');
  assert.equal(old.trade.renameCards,1);
  assert.equal(old.trade.bound.renameCard,1);
  assert.equal(store.profile(full).trade.renameCards??0,0);
  const mail=()=>store.db.prepare('SELECT attachments,expires FROM letters LEFT JOIN letter_expiry ON letter=id WHERE recipient=?').all(full);
  assert.equal(mail().length,1);
  assert.equal(mail()[0]!.expires,null);
  assert.deepEqual(JSON.parse(String(mail()[0]!.attachments)),[{key:'renameCard',count:1,bound:true}]);
  const {send,edit}=actions(store,first);
  send({type:'create',dungeon:'first-seed',practice:false,stage:1,password:'',solo:false})();
  assert.throws(edit({type:'rename',nickname:'满背包'}),/已被使用/);
  assert.throws(edit({type:'rename',nickname:'olduser'}),/相同/);
  assert.equal(store.profile(first).trade.renameCards,1);
  const rename=edit({type:'rename',nickname:' 夏夜 '});
  const changed=rename();
  assert.equal(changed.journey,undefined);
  assert.equal(changed.room!.seats[0]!.name,'夏夜');
  assert.equal(changed.profile.name,'夏夜');
  assert.equal(changed.profile.diamonds,old.diamonds);
  assert.equal(changed.profile.trade.renameCards,0);
  assert.equal(changed.profile.trade.bound.renameCard,undefined);
  assert.equal(rename().profileKey,changed.profileKey);
  assert.equal(socialRequest(store,full,{action:'inspect',target:first}).response.inspected?.name,'夏夜');
  store.close();
  store=new Store(path);
  assert.equal(store.profile(first).trade.renameCards,0);
  assert.equal(mail().length,1);
  assert.equal(store.remembered(token)?.name,'OldUser');
  assert.equal(store.authenticate(store.loginRemembered(token,'olduser')),first);
  assert.equal(store.authenticate(await store.login('OldUser','123456')),first);
  await assert.rejects(store.login('夏夜','123456'),/密码/);
  await assert.rejects(store.register('olduser','123456','male','新朋友'),/账号已存在/);
});

test('商城购买与改名分开结算，有卡优先消耗绑定卡，快捷购买须确认实时价格',async t=>{
  const store=new Store(':memory:');
  regularPrices(store);
  t.after(()=>store.close());
  const id=store.authenticate(await store.register('account','123456','female','映月'));
  const {edit}=actions(store,id);
  const p=store.profile(id);
  assert.equal(p.trade.renameCards,0);
  p.diamonds=300;
  store.save(id,p);
  const order=edit({type:'checkout',lines:[{key:'renameCard',count:1}],revision:0})();
  assert.equal(order.profile.diamonds,202);
  assert.equal(order.profile.trade.renameCards,1);
  const both=store.profile(id);
  both.trade.renameCards=2;
  both.trade.bound.renameCard=1;
  store.save(id,both);
  const action={type:'rename',nickname:'风铃'} as const;
  const buy={...action,purchase:{revision:0,price:98}};
  assert.throws(edit(buy),/已持有/);
  const used=edit(action)().profile;
  assert.equal(used.trade.renameCards,1);
  assert.equal(used.trade.bound.renameCard,undefined);
  assert.equal(used.diamonds,202);
  edit({...action,nickname:'清晨'})();
  assert.throws(edit(action),/先购买/);
  assert.throws(edit({...buy,nickname:'  '}),/昵称/);
  assert.throws(edit({...buy,nickname:'<img>'}),/昵称/);
  assert.throws(edit({...buy,purchase:{revision:0,price:1}}),/价格/);
  assert.throws(()=>patchItem(store,'renameCard',0,{currency:'gold'}),/钻石/);
  patchItem(store,'renameCard',0,{price:80});
  assert.throws(edit(buy),/价格/);
  const current={...action,purchase:{revision:1,price:80}};
  const confirm=edit(current);
  assert.equal(confirm().profile.diamonds,122);
  assert.equal(confirm().profile.diamonds,122);
  assert.equal(store.profile(id).trade.renameCards,0);
  patchItem(store,'renameCard',1,{price:123});
  assert.throws(edit({...action,nickname:'明月',purchase:{revision:2,price:123}}),/钻石不足/);
  patchItem(store,'renameCard',2,{listed:false});
  assert.throws(edit({...action,nickname:'明月',purchase:{revision:3,price:123}}),/未上架/);
  assert.equal(store.profile(id).diamonds,122);
  assert.equal(store.profile(id).name,'风铃');
});

test('个人资料和战斗按实际武器强化、进阶取相同光环，+7 和 +8 共用模型但光环不同',async t=>{
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const id=store.authenticate(await store.register('流星','123456','male'));
  const p=store.profile(id);
  for(const [level,tier,color] of [[0,0,''],[4,0,''],[5,0,'sun'],[7,0,'sun'],[8,0,'purple'],[11,0,'purple'],
    [12,0,'red'],[12,2,'red'],[12,3,'gold']] as const) {
    Object.assign(p.weapons[p.weapon]!,{level,tier});
    const f=fighter(p,id);
    assert.equal(haloPath(f),color?'vfx/halo-'+color:'');
    assert.ok(color?profileHalo(f).includes(haloPath(f)+'.webp'):!profileHalo(f));
  }
});
