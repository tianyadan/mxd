import test, {type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {WebSocket} from 'ws';
import {gameServer} from '../server/http';
import {WxChannel} from '../wechat/transport';
import {GameTransport,receipt} from '../client/transport';
import type {FarmBoard} from '../assets/scripts/online/farm';

async function setup(t:TestContext, split=false) {
  const dir=mkdtempSync(join(tmpdir(),'star-dual-'));
  if(split){
    writeFileSync(join(dir,'art-manifest.json'),JSON.stringify({revision:'sample',files:{'logo.webp':'0db7c2af888501f5'}}));
    writeFileSync(join(dir,'index.html'),'<html><head><link rel="icon" href="/game-art/logo.webp"></head></html>');
    writeFileSync(join(dir,'town.css'),'body {background:url(/game-art/logo.webp)}');
  }
  const {server,stop}=gameServer(':memory:',dir,split?'http://127.0.0.1:19022':undefined);
  t.after(()=>{stop();rmSync(dir,{recursive:true,force:true});});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const address=server.address();
  assert.ok(address && typeof address==='object');
  const base='http://127.0.0.1:'+address.port;
  function call(path:string,headers:Record<string,string>,data?:object){
    return fetch(base+'/api/'+path,{headers:{'Content-Type':'application/json',...headers},method:data?'POST':'GET',body:data?JSON.stringify(data):undefined});
  }
  return {base,call};
}

test('split resources resolve to the same version in H5 templates, styles and the mini game',async t=>{
  const {base,call}=await setup(t,true);
  const manifest=await call('assets',{});
  assert.equal(manifest.status,200);
  const runtime=await manifest.json();
  assert.equal(runtime.origin,'http://127.0.0.1:19022');
  assert.equal(runtime.files['logo.webp'],'0db7c2af888501f5');
  for(const target of ['/','/town.css']){
    const page=await fetch(base+target);
    assert.ok((await page.text()).includes('http://127.0.0.1:19022/game-art/logo.0db7c2af888501f5.webp'));
    const cached=await fetch(base+target,{headers:{'If-None-Match':page.headers.get('etag')!}});
    assert.equal(cached.status,304);
  }
  assert.equal((await fetch(base+'/game-art/logo.webp')).status,404);
});

test('the mini game takes over an H5 account, persists edits and reconnects using the same SQLite identity',async t=>{
  const {call,base}=await setup(t);
  const user={name:'旅星',gender:'female',password:'sample-193'};
  const h5=await call('register',{},user);
  assert.equal(h5.status,200);
  assert.equal(h5.headers.get('x-star-session'),null);
  const cookie=h5.headers.get('set-cookie')!.split(';')[0]!;
  const first=await h5.json();
  const wx={'x-star-client':'minigame'};
  const session=await call('login',wx,user);
  const key=session.headers.get('x-star-session');
  assert.ok(key && /^[a-zA-Z0-9_-]{43}$/.test(key));
  assert.equal(session.headers.get('set-cookie'),null);
  assert.equal((await session.json()).self,first.self);
  assert.equal((await call('state',{cookie})).status,401);
  assert.equal((await call('state',{...wx,cookie})).status,401);
  const headers={...wx,Authorization:'Bearer '+key};
  const live=new WebSocket(base.replace('http','ws')+'/api/live',{headers});
  t.after(()=>live.terminate());
  await once(live,'open',{signal:AbortSignal.timeout(4000)});
  assert.equal((await call('state',{...headers,Origin:'https://forged.invalid'})).status,403);
  const s=await (await call('resume',headers,{})).json();
  assert.equal(s.self,first.self);
  const envelope={nonce:randomUUID(),revision:0,room:'',version:s.version,command:{type:'edit',profileKey:s.profileKey,
    action:{type:'checkout',revision:0,lines:[{key:'material:sand',count:1}]}}};
  const purchase=await call('command',headers,envelope);
  assert.equal(purchase.status,200);
  const updated=await purchase.json();
  assert.ok(updated.profile.gold<first.profile.gold);
  const returned=await (await call('login',{},user)).json();
  assert.equal(returned.self,s.self);
  assert.deepEqual(returned.profile,updated.profile);
  assert.equal((await call('state',headers)).status,401);
  assert.equal((await call('state',{...wx, cookie:(await call('login',{},user)).headers.get('set-cookie')!})).status,401);
});

test('H5 character layers honor immutable file names and still run standalone',async () => {
  const {textureURL} = await import('../web/avatar-art');
  const runtime=globalThis as typeof globalThis & {__starArt?:import('../shared/resources').ArtIndex};
  assert.equal(textureURL('base'),'/game-art/doll/base.webp');
  runtime.__starArt={origin:'https://art.invalid',revision:'v',files:{'doll/base.webp':'deadbeef12345678'}};
  try {
    assert.equal(textureURL('base'),'https://art.invalid/game-art/doll/base.deadbeef12345678.webp');
  } finally { delete runtime.__starArt; }
});

test('publishing one changed image keeps unrelated file URLs stable and excludes scripts',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'star-art-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const {mkdirSync,readdirSync,readFileSync}=await import('node:fs');
  const src=join(dir,'game-art');
  mkdirSync(src);
  writeFileSync(join(src,'a.webp'),'hello');
  writeFileSync(join(src,'b.json'),'{}');
  writeFileSync(join(src,'private.js'),'do not publish');
  const publisher='../tools/dual-art.mjs';
  const {publishArt}=await import(publisher);
  const one=await publishArt(src,join(dir,'one'));
  assert.equal(one.files['a.webp'],'2cf24dba5fb0a30e');
  assert.equal(readFileSync(join(dir,'one','a.2cf24dba5fb0a30e.webp'),'utf8'),'hello');
  assert.equal(readdirSync(join(dir,'one')).length,2);
  writeFileSync(join(src,'a.webp'),'changed');
  const two=await publishArt(src,join(dir,'two'));
  assert.equal(two.files['b.json'],one.files['b.json']);
  assert.notEqual(two.files['a.webp'],one.files['a.webp']);
  assert.notEqual(two.revision,one.revision);
});

test('wx.request adapter persists a farm change, retries the same purchase receipt and clears a superseded session',async t=>{
  const {base,call}=await setup(t);
  const username={name:'小果',password:'starseed58',gender:'male'};
  const h5=await call('register',{},username);
  const initial=await h5.json();
  let drop=true;
  const wx=new GameTransport(new WxChannel({connectSocket(){throw Error('poll-only test');},request:async o=>{
    const response=await fetch(o.url,{headers:o.header,method:o.method,body:JSON.stringify(o.data)});
    const data=await response.json();
    if(drop&&o.url.endsWith('/command')){drop=false;o.fail();return;}
    const header:Record<string,string>={};
    response.headers.forEach((v,k)=>header[k]=v);
    o.success({statusCode:response.status,data,header});
  }},base));
  const s=await wx.enter('login',username.name,username.password);
  assert.equal(s.self,initial.self);
  const f=await wx.request<FarmBoard>('farm',{});
  const revised=await wx.request<FarmBoard>('farm',{nonce:receipt(),revision:f.revision,action:{type:'buy',item:0,count:1}});
  assert.equal(revised.home!.seeds[0],f.home!.seeds[0]!+1);
  const current=await wx.state();
  const next=await wx.command({version:s.version,room:'',revision:0,nonce:receipt(),command:{type:'edit',profileKey:current.profileKey,
    action:{type:'checkout',revision:0,lines:[{key:'material:sand',count:1}]}}});
  assert.equal(next.profile.sand,current.profile.sand+1);
  const ret=await call('login',{},username);
  assert.deepEqual((await ret.json()).profile,next.profile);
  const cookie=ret.headers.get('set-cookie')!.split(';')[0]!;
  const view=await (await call('farm',{cookie},{})).json();
  assert.equal(view.home.seeds[0],revised.home!.seeds[0]);
  await assert.rejects(wx.state(),{status:401});
  assert.equal((await wx.status()).authenticated,false);
});

test('remembered mini-game credentials rotate, are optional and stay separate from web cookies',async t=>{
  const {call}=await setup(t);
  const user={name:'流萤',gender:'female',password:'test-sprout9'};
  const created=await call('register',{},user);
  assert.equal(created.status,200);
  const native={'X-Star-Client':'minigame'};
  const first=await call('login',native,{...user,remember:true});
  const saved=first.headers.get('X-Star-Remember');
  assert.ok(saved && /^[\w-]{43}$/.test(saved),'missing opaque remember token');
  assert.equal(first.headers.get('Set-Cookie'),null);
  const using={...native,'X-Star-Remember':saved};
  const status=await (await call('status',using)).json();
  assert.equal(status.remembered,user.name);
  assert.equal(status.authenticated,false);
  assert.equal((await (await call('status',{cookie:'moss_remember='+saved})).json()).remembered,undefined);
  const attempt={name:user.name,password:'',remember:true,useSaved:true};
  const again=await call('login',using,attempt);
  assert.equal(again.status,200);
  const updated=again.headers.get('X-Star-Remember')!;
  assert.ok(updated&&updated!==saved);
  assert.equal((await call('login',using,attempt)).status,401);
  const fresh={...native,'X-Star-Remember':updated};
  assert.equal((await call('forget',fresh,{})).status,200);
  assert.equal((await call('login',fresh,attempt)).status,401);
});


test('shared transport rejects incompatible content and stops forwarding notifications after teardown',async()=>{
  let fire=()=>{};
  let closed=0,updates=0;
  const api=new GameTransport({
    origin:'https://camp.example',
    request:async()=>({version:'incompatible'}),
    connect(url){
      assert.equal(url,'wss://camp.example/api/live');
      return {
        onOpen(){},onMessage(cb){fire=()=>cb({data:'social'});},onClose(){},onError(){},close(){closed++;},
      };
    },
  });
  await assert.rejects(api.state(),{status:409});
  const stop=api.subscribe(()=>updates++);
  try{
    fire();
    await new Promise(resolve=>setTimeout(resolve,65));
    assert.equal(updates,1);
  }finally{stop();}
  stop();fire();
  await new Promise(resolve=>setTimeout(resolve,65));
  assert.equal(closed,1);
  assert.equal(updates,1);
});
