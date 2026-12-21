import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test, type TestContext } from 'node:test';
import { createCanvas } from '@napi-rs/canvas';
import { newProfile } from '../assets/scripts/online/progression';
import { CONTENT_VERSION, type Command } from '../assets/scripts/online/protocol';
import { activateVip, vipThresholds } from '../assets/scripts/online/vip';
import { Camp } from '../server/camp';
import { hallPage, recordDuel } from '../server/hall';
import { social } from '../server/relations';
import { Store } from '../server/store';
import { BattleView } from '../web/battle';
import { contestRoom } from '../web/contest';
import { EquipmentDialog } from '../web/inventory';
import { selfHero } from '../web/portrait';
import { playerLabel, team, town } from '../web/views';
import { battleName, vipNameStyle } from '../web/vip-effects';

function setup(t:TestContext) {
  const store=new Store(':memory:');
  t.after(()=>store.close());
  const host=randomUUID(), visitor=randomUUID();
  // Camp and the social endpoints must observe the same clock during expiry.
  let now=Date.parse('2026-03-03T12:00:00+08:00');
  t.mock.method(Date,'now',()=>now);
  const camp=new Camp(store);
  for (const [id,name] of [[host,'清晨星光'],[visitor,'薄荷月']] as const) {
    const profile=newProfile(name,'female');
    if(id===host) {
      activateVip(profile,1,now);
      profile.vip!.xp=vipThresholds[9];
    }
    store.db.prepare('INSERT INTO users VALUES(?,?,zeroblob(16),zeroblob(32),?)')
      .run(id,name,JSON.stringify(profile));
  }
  const request=(id:string,input:unknown={})=>store.transaction(()=>social(store,id,input,'',false));
  const send=(command:Command)=>{
    const room=camp.state(host).room;
    return camp.execute(host,{version:CONTENT_VERSION,nonce:randomUUID(),room:room?.code??'',revision:room?.revision??0,command});
  };
  return {store,camp,host,visitor,request,send,expire:()=>{now+=86400000;}};
}

test('世界、私聊、资料与所有榜单都从服务端读取实时 VIP 等级，历史发言不会保留过期标识',t=>{
  const {store,host,visitor,request}=setup(t);
  request(host,{action:'request',target:visitor});
  assert.equal(request(visitor).requests[0]!.vipLevel,10);
  request(visitor,{action:'accept',target:host});
  request(host,{action:'send',channel:'world',text:'去冒险',vipLevel:14});
  request(visitor,{action:'send',channel:'world',text:'我也去',vipLevel:14});
  request(host,{action:'send',channel:'private',target:visitor,text:'收到'});
  recordDuel(store,randomUUID(),host,true);
  for (const level of [10,14,undefined]) {
    const d=request(visitor,{action:'inspect',target:host});
    const fromHost=d.chat.filter(m=>m.from===host);
    assert.equal(fromHost.length,2);
    assert.ok(fromHost.every(m=>m.vipLevel===level));
    assert.equal(d.chat.find(m=>m.from===visitor)!.vipLevel,undefined);
    assert.equal(d.inspected!.vipLevel,level);
    assert.equal(d.inspected!.fighter.vipLevel,level);
    assert.equal(d.friends[0]!.vipLevel,level);
    assert.doesNotMatch(JSON.stringify(d),/"vip":|decayFrom|claimedDay|bossPasses/);
    for(const metric of ['power','level','win','vip','farm']) {
      const row=hallPage(store,visitor,{metric,page:1}).rows.find(p=>p.id===host)!;
      assert.equal(row.vipLevel,level,metric);
      if(metric==='vip') assert.equal(row.value,level??0);
    }
    const p=store.profile(host);
    if(level===10) p.vip!.xp=vipThresholds[13];
    else p.vip!.until=Date.now()-1;
    store.save(host,p);
  }
});

for(const duel of [false,true]) test((duel?'竞技':'副本')+'大厅房主、席位和本人的昵称以服务器时间同步到期',t=>{
  const {camp,host,visitor,expire,send}=setup(t);
  assert.equal(selfHero(camp.state(host)).vipLevel,10);
  assert.match(town(camp.state(host)),/VIP 10/);
  const state=send(duel?{type:'duelCreate'}:
    {type:'create',dungeon:'first-seed',stage:1,password:'',solo:false,practice:false});
  const listing=()=>duel?camp.duelHall(visitor).rooms:camp.state(visitor).rooms;
  const render=duel?contestRoom:team;
  assert.equal(listing()[0]!.hostVipLevel,10);
  assert.match(render(state),/VIP 10[\s\S]+vip-name[\s\S]+清晨星光/);
  expire();
  assert.equal(listing()[0]!.hostVipLevel,undefined);
  assert.equal(selfHero(camp.state(host)).vipLevel,undefined);
  assert.doesNotMatch(render(camp.state(host)),/vip-name/);
});

test('装备和时装页面都使用有效昵称，过期后恢复普通名字',t=>{
  const {store,host,expire}=setup(t);
  const dialog=Object.assign(Object.create(EquipmentDialog.prototype),{
    player:store.profile(host),now:Date.now,clicks:[],rows:[],render(){},
  });
  for (const section of ['gear','style']) {
    dialog.bag=section;
    assert.match(dialog.hero(),/inv-id[\s\S]*VIP 10[\s\S]*vip-name[\s\S]*清晨星光/);
  }
  expire();
  assert.doesNotMatch(dialog.hero(),/vip-mark|vip-name/);
});

test('战斗中的赠送与到期只更新徽章，不能重置行动和生命',t=>{
  const {store,camp,host,send,expire}=setup(t);
  const room=send({type:'create',dungeon:'first-seed',stage:1,password:'',solo:true,practice:false}).room!;
  store.transaction(()=>social(store,host,{action:'send',channel:'room',text:'准备好了'},room.code,false));
  const log=()=>social(store,host,{},room.code,false).chat.find(m=>m.channel==='room');
  assert.equal(log()?.vipLevel,10);
  const loading=send({type:'start'}).room!;
  const original=send({type:'loaded',token:loading.token}).room!.arena!;
  const hero=original.players[0]!;
  assert.equal(hero.vipLevel,10);
  let badge='VIP 10';
  const button={
    querySelector:()=>({remove(){badge='';}}),
    insertAdjacentHTML(_where:string,markup:string){badge=markup;},
  };
  const view=Object.assign(Object.create(BattleView.prototype),{
    latest:original,portraits:new Map([[host,button]]),present(){},
  });
  const p=store.profile(host);
  p.vip!.xp=vipThresholds[13];
  store.save(host,p);
  const updated=camp.state(host).room!.arena!;
  view.update(updated,host,1000,'');
  assert.match(badge,/VIP 14/);
  expire();
  const after=camp.state(host).room!.arena!;
  view.update(after,host,1000,'');
  assert.equal(badge,'');
  assert.equal(after.players[0]!.vipLevel,undefined);
  assert.equal(log()?.vipLevel,undefined);
  assert.deepEqual([after.seq,after.turn,after.players[0]!.hp],[original.seq,original.turn,hero.hp]);
});

test('昵称转义、逐级扫光与战斗减少动态效果模式',()=>{
  assert.equal(playerLabel('<新手>'),'&lt;新手&gt;');
  assert.doesNotMatch(playerLabel('<玩家>',9),/<玩家>/);
  const cycles=Array.from({length:14},(_,i)=>Number(/--vip-cycle:(\d+)ms/.exec(vipNameStyle(i+1))![1]));
  assert.ok(cycles.every((c,i)=>c>0 && (!i || c<cycles[i-1]!)));
  const draw=(ms:number,reduced=false)=>{
    const canvas=createCanvas(220,64);
    battleName(canvas.getContext('2d') as unknown as CanvasRenderingContext2D,14,'SUMMER',110,32,23,'#112233',ms,reduced);
    // Exclude the crest's own sparkle when comparing the name.
    return canvas.getContext('2d').getImageData(85,0,135,64).data;
  };
  const peak=cycles[13]!*.22;
  assert.notDeepEqual(draw(peak),draw(0));
  assert.deepEqual(draw(peak,true),draw(0,true));
});
