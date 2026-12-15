// Executes the shipped mini game without DOM globals. Only the wx boundary is
// simulated. Authentication, HTTP, image files, SQLite and WebSocket are real.
import {createCanvas,Image,GlobalFonts} from '@napi-rs/canvas';
import {WebSocket} from 'ws';
import {createRequire} from 'node:module';
import {once} from 'node:events';
import {tmpdir} from 'node:os';
import {randomBytes,createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {setTimeout as pause} from 'node:timers/promises';

function latest(){
  return fs.readdirSync('build').filter(dir=>dir.startsWith('Dual-') && fs.existsSync(path.join('build',dir,'README.md')))
    .map(dir=>path.join('build',dir)).sort((a,b)=>fs.statSync(b).mtimeMs-fs.statSync(a).mtimeMs)[0];
}
const release=path.resolve(process.argv[2]||latest()||'build/latest-dual');
const file=(...parts)=>path.join(release,...parts);
assert.ok(fs.existsSync(file('wechat','game.js')),'没有可运行的微信小游戏包');
assert.ok(!fs.existsSync(file('game','dist','game-art')));
assert.ok(!fs.existsSync(file('game','dist','game.css')));
assert.equal(JSON.parse(fs.readFileSync(file('wechat','project.config.json'))).compileType,'game');
const local=createRequire(import.meta.url);
const sharedFile=file('wechat','game-ui.js');
assert.ok(fs.existsSync(sharedFile),'小游戏需要加载共享界面');
const uiSource=fs.readFileSync(sharedFile,'utf8');
assert.ok(fs.readFileSync(file('game','dist','game-ui.js')).equals(fs.readFileSync(sharedFile)),'两个平台的界面包应完全相同');
console.log('H5 与微信共用 game-ui.js，SHA-256',createHash('sha256').update(uiSource).digest('hex'));
assert.match(fs.readFileSync(file('game','dist','index.html'),'utf8'),/src="\/game-ui\.js"/);
assert.ok(!/\b(?:document\.|window\.|wx\.|eval\(|import\()/.test(uiSource),'共享界面依赖了平台全局对象');
const {gameServer}=local('../server/http.ts');
const {defaultCatalog}=local('../assets/scripts/online/market.ts');
const {presetLook}=local('../assets/scripts/online/look.ts');
const {Artwork}=local('../client/art.ts');
const manifest=JSON.parse(fs.readFileSync(file('game','dist','art-manifest.json'),'utf8'));
for(const dirname of ['game','wechat']){
  const payload=fs.readdirSync(file(dirname),{recursive:true});
  assert.ok(!payload.some(name=>/\.(webp|png|jpe?g|sqlite|map)$/i.test(name)),dirname+' 含有美术、数据库或调试文件');
}
const getHash=data=>createHash('sha256').update(data).digest('hex').slice(0,16);
assert.equal(manifest.revision,getHash(JSON.stringify(manifest.files)));
for(const [name,hash] of Object.entries(manifest.files)){
  const expected=name.replace(/\.(webp|json)$/,'.'+hash+'.$1');
  assert.equal(getHash(fs.readFileSync(file('art','public','game-art',expected))),hash,name);
}
const images=new Artwork({},manifest);
for(const item of defaultCatalog().items){
  assert.ok(manifest.files[item.art+'.webp'],item.art);
  if(item.kind==='weapon') {
    for(const folder of ['weapon','vfx'])for(let n=1;n<=6;n++){
      const key=folder+'/'+item.key.slice(7)+'-0'+n+'.webp';
      assert.ok(manifest.files[key],key);
    }
  }
  if(item.kind!=='outfit')continue;
  const look=presetLook(item.key.split(':')[1]);
  for(const pose of ['stand','prone'])for(const name of images.avatarFiles(look,pose))
    assert.ok(manifest.files[name.endsWith('.json')?name:name+'.webp'],name);
}
console.log('已核验发布清单、文件哈希、商品图和套装图层，共',Object.keys(manifest.files).length,'个美术文件');
const {artServer}=await import('./serve-art.mjs');
const cache=fs.mkdtempSync(path.join(tmpdir(),'star-wx-'));
const unrelated=path.join(cache,'settings.json');
fs.writeFileSync(unrelated,'{"music":true}');
const art=artServer(file('art','public'));
async function start(s){
  s.listen(0,'127.0.0.1');
  await once(s,'listening');
  return 'http://127.0.0.1:'+s.address().port;
}
const host=await start(art);
const {server,stop}=gameServer(':memory:',file('game','dist'),host);
const origin=await start(server);
// NAPI Canvas has no Android/iOS font fallback in a headless Linux environment.
const font='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc';
if(fs.existsSync(font))GlobalFonts.registerFromPath(font,'sans-serif');
const canvas=createCanvas(1280,720);
const ctx=canvas.getContext('2d');
const labels=new Map(),ticks=new Map(),baseText=ctx.fillText.bind(ctx);
ctx.fillText=(text,x,y,...rest)=>{labels.set(String(text),[x,y]);if(y===637)ticks.set(String(text),[x,y]);baseText(text,x,y,...rest);};
const timers=new Set();
const wrap=fn=>(f,ms)=>{const timer=fn(f,ms);timers.add(timer);return timer;};
const events={},failed=[],downloads=[],sockets=[],calls=[];
let next,connected=false;
const storage=new Map();
let sharedRoom='';
const wx={
  getStorageSync:key=>storage.get(key),
  setStorageSync:(key,value)=>storage.set(key,value),
  removeStorageSync:key=>storage.delete(key),
  shareAppMessage:({query})=>sharedRoom=query,
  createCanvas:()=>canvas,createImage:()=>new Image(),
  createOffscreenCanvas:({width,height})=>createCanvas(width,height),
  getWindowInfo:()=>({windowWidth:1280,windowHeight:720,pixelRatio:1}),
  env:{USER_DATA_PATH:cache},getFileSystemManager:()=>fs,
  request:async o=>{
    assert.ok(o.url.startsWith(origin+'/api/') || o.url.startsWith(host+'/game-art/'));
    const r=await fetch(o.url,{method:o.method,headers:o.header,body:o.data?JSON.stringify(o.data):undefined});
    const data=await r.json();
    calls.push([o.url.split('/api/').at(-1),o.data?.command?.type,r.status,o.data?.command?.action]);
    if(!r.ok) failed.push([r.status,data.error]);
    o.success({header:Object.fromEntries(r.headers),statusCode:r.status,data});
  },
  downloadFile:async o=>{
    assert.ok(o.url.startsWith(host+'/game-art/'));
    assert.ok(!o.header?.Authorization);
    const r=await fetch(o.url);
    if(!r.ok)failed.push([o.url,r.status]);
    downloads.push(o.url);
    fs.writeFileSync(o.filePath,new Uint8Array(await r.arrayBuffer()));
    o.success({statusCode:r.status,filePath:o.filePath});
  },
  connectSocket(o){
    const ws=new WebSocket(o.url,{headers:o.header});sockets.push(ws);
    return {
      onOpen:f=>ws.on('open',()=>{connected=true;f();}),
      onMessage:f=>ws.on('message',d=>f({data:d.toString()})),
      onClose:f=>ws.on('close',code=>f({code})),onError:f=>ws.on('error',f),close:()=>ws.close(),
    };
  },
  showKeyboard:()=>{},hideKeyboard:()=>{},
};
for(const evt of ['Show','Hide','WindowResize','MemoryWarning','KeyboardComplete','KeyboardConfirm','KeyboardInput','TouchStart','TouchMove','TouchEnd','TouchCancel'])
  wx['on'+evt]=f=>{events[evt]=f;};
const frame=()=>{labels.clear();ticks.clear();assert.ok(next);next(Date.now());};
async function until(check,why) {
  for(let i=0;i<100;i++){
    await pause(45);frame();
    if(check())return;
  }
  throw Error(why+' | '+[...labels.keys()].slice(0,32).join(' ')+' | '+JSON.stringify(failed));
}
async function click(text) {
  await until(()=>labels.has(text),'missing button '+text);
  const [clientX,clientY]=labels.get(text);
  const e={changedTouches:[{clientX,clientY,identifier:1}]};
  events.TouchStart(e);events.TouchEnd?.(e);
}
const capture=name=>{if(process.env.STAR_SCREEN_DIR)fs.writeFileSync(path.join(process.env.STAR_SCREEN_DIR,name+'.png'),canvas.toBuffer('image/png'));};
try {
  const name='云桥'+randomBytes(2).toString('hex'),password=randomBytes(8).toString('hex');
  async function browser(action){
    const r=await fetch(origin+'/api/'+action,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify({name,password,gender:'female'})});
    assert.equal(r.status,200);
    return r.json();
  }
  const h5=await browser('register');
  const code=fs.readFileSync(file('wechat','game.js'),'utf8');
  assert.ok(!/\b(?:document\.|window\.|eval\(|import\()/.test(code),'小游戏包包含浏览器或动态脚本依赖');
  const boot=()=>{
    const sandbox=vm.createContext({
    wx,console,requestAnimationFrame:f=>{next=f;},setTimeout:wrap(setTimeout),clearTimeout,
    setInterval:wrap(setInterval),clearInterval,
    require:id=>{
      if(id==='./game-ui.js')return sandbox.StarGame;
      assert.equal(id,'./config.js');return {apiOrigin:origin,artOrigin:''};
    }
    });
    vm.runInContext(uiSource,sandbox);
    vm.runInContext(code,sandbox);
  };
  boot();
  await until(()=>labels.has('输入角色名'),'login screen');
  const cold=downloads.length;
  assert.ok(cold>0 && cold<15);
  events.Hide();
  boot();
  await until(()=>labels.has('输入角色名'),'cached login');
  assert.equal(downloads.length,cold,'opening the same release fetched cached artwork');
  assert.equal(fs.readFileSync(unrelated,'utf8'),'{"music":true}');
  assert.ok(['账号登录','创建角色','浮 岛 营 地','记住密码','进入游戏'].every(label=>labels.has(label)));
  await pause(650);frame();capture('login');
  await click('输入角色名');events.KeyboardConfirm({value:name});
  await click('输入密码');events.KeyboardConfirm({value:password});
  await click('记住密码');
  await click('进入游戏');
  await until(()=>labels.has('商城') && connected,'account and socket');
  assert.equal(storage.size,1);
  const savedKey='star.remember.1.'+origin;
  const credential=storage.get(savedKey);
  assert.match(credential,/^[\w-]{43}$/);
  assert.notEqual(credential,password);
  // A cold start uses the device credential, and exchanges it for a fresh one.
  events.Hide();
  connected=false;boot();
  await until(()=>labels.has(name)&&labels.has('进入游戏'),'remembered account');
  await click('进入游戏');
  await until(()=>labels.has('商城') && connected,'re-entry with saved credential');
  assert.ok(storage.get(savedKey)&&storage.get(savedKey)!==credential);
  await pause(800);frame();capture('town');
  // A new account can view each upgrade and both attack types before owning the drop.
  await click('图鉴');await click('下一页');await click('下一页');await click('祥云火炬');
  await until(()=>labels.has('伤害 140') && labels.has('武器图鉴'),'initial torch');
  await click('必杀 · 虹焰流云');await click('进阶三');
  await until(()=>labels.has('伤害 519') && labels.has('金焰') &&
    ['weapon','vfx'].every(folder=>downloads.some(url=>url.includes('/'+folder+'/11-06.'))),'gold torch');
  await pause(450);frame();capture('torch');
  await click('返回');await until(()=>labels.has('3 / 3') && labels.has('祥云火炬'),'return to same page');
  await click('返回');
  await click('商城');await until(()=>labels.has('服饰')&&(labels.has('购买')||labels.has('性别不符')),'outfit preview');
  await pause(380);frame();capture('outfits');
  const sand=defaultCatalog().items.find(i=>i.key==='material:sand');
  const potion=defaultCatalog().items.find(i=>i.key==='potion:1');
  const edited=kind=>calls.filter(([,type,code,a])=>type==='edit'&&code===200&&a?.type===kind);
  await click('道具');await click('强化石');await click('＋');await click('＋');await click('购买');
  await until(()=>edited('checkout').length===1,'shop transaction');
  await click('药水');await click(potion.name);await click('购买');
  await until(()=>edited('checkout').length===2,'second stack');
  await click('返回');await click('背包');await click('道具');
  await click('强化石');await click('＋');await click('出售 · '+2*sand.sell+' 金');
  await click('确认出售');
  await until(()=>edited('sell').length===1,'partial sale');
  assert.equal(edited('sell')[0][3].count,2);
  await click('多选');await click('全选本页');
  await until(()=>labels.has('合计  '+(sand.sell+potion.sell)+'  金币'),'selection total');
  capture('bag');
  await click('批量出售');
  await until(()=>labels.has('确认批量出售'),'receipt');
  capture('receipt');
  await click('取消');
  assert.equal(edited('sellMany').length,0,'cancelling must not sell anything');
  await click('批量出售');await click('确认出售');
  await until(()=>edited('sellMany').length===1,'one atomic sale');
  assert.equal(edited('sellMany')[0][3].lines.length,2);
  await click('返回');await click('商城');await click('道具');await click('强化石');await click('购买');
  await until(()=>edited('checkout').length===3,'purchase for gifting');
  await click('返回'); await click('宠物农场');await until(()=>labels.has('浇水'),'farm');
  await pause(400);frame();capture('farm');
  await click('收获全部');
  await until(()=>calls.filter(([key])=>key==='farm').length>=2,'farm harvest');
  await click('返回');
  const friend='星桥'+randomBytes(2).toString('hex');
  const guest=await fetch(origin+'/api/register',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},
    body:JSON.stringify({name:friend,password:randomBytes(12).toString('hex'),gender:'male'})});
  const cookie=guest.headers.get('set-cookie').split(';')[0];
  const guestSocial=async data=>{
    const res=await fetch(origin+'/api/social',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,cookie},
      body:JSON.stringify(data)});
    assert.equal(res.status,200);
    return res.json();
  };
  await guestSocial({action:'request',target:h5.self});
  await click('好友');await click('申请');await click('接受');
  await until(()=>labels.has('暂无好友申请'),'friend accepted');
  await click('返回');await click('邮箱');await click('写信');
  await click('选择好友');await until(()=>labels.has(friend),'address book');
  await click('填写主题');events.KeyboardConfirm({value:'星轨来信'});
  await click('填写正文');events.KeyboardConfirm({value:'今晚一起冒险'});
  await click('强化石');
  await until(()=>labels.has('已选 ×1'),'mail attachment');
  await click('寄出');await click('确定');
  await until(()=>labels.has('已寄出'),'send letter');
  assert.ok((await guestSocial({})).mail.some(l=>l.body==='今晚一起冒险'&&l.senderId===h5.self&&
    l.attachments[0]?.key==='material:sand'&&l.attachments[0].count===1));
  await click('返回');await click('冒险大厅');await click('创建房间');
  await until(()=>labels.has('开始冒险'),'room created');
  await click('邀请好友');
  assert.match(sharedRoom,/^room=\d{5}$/);
  const skip=[...labels.keys()].find(text=>text.startsWith('首领战 · '));
  await click(skip);await click('取消');
  assert.ok(!calls.some(([,type])=>type==='map'));
  // A browser player and a mini-game player can occupy the same room.
  const guestCommand=async (state,command)=>{
    const res=await fetch(origin+'/api/command',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,cookie},
      body:JSON.stringify({nonce:randomBytes(16).toString('hex'),command,version:state.version,room:state.room?.code??'',revision:state.room?.revision??0})});
    assert.equal(res.status,200);
    return res.json();
  };
  const fresh=await (await fetch(origin+'/api/state',{headers:{cookie}})).json();
  assert.equal(sharedRoom,'room='+fresh.rooms[0].code);
  const joined=await guestCommand(fresh,{type:'join',code:fresh.rooms[0].code,password:''});
  assert.ok(joined.room.seats.some(seat=>seat.id===h5.self));
  await until(()=>labels.has(friend),'WebSocket update after H5 joins');
  await pause(450);frame();capture('party');
  await guestCommand(joined,{type:'leave'});
  await until(()=>!labels.has(friend),'guest left');
  await click('开始冒险');
  await until(()=>labels.has('按住蓄力'),'playable battle');
  await pause(400);frame();capture('battle');
  assert.deepEqual(labels.get('0'),[8,712],'screen distance starts at bottom left');
  for(let n=10;n<=100;n+=10){
    const [x,y]=ticks.get(String(n));
    assert.ok(Math.abs(x-(248+7.04*n))<1&&Math.abs(y-637)<2,'persistent power scale '+n);
  }
  assert.ok(!labels.has('组合体力 0')&&!labels.has('连击 +0'));
  for(const [i,hotkey] of ['Z','X','C','V'].entries()){
    const [x,y]=labels.get(hotkey);
    assert.ok(x>=1208&&Math.abs(y-(280+66*i))<=2,'right action rail '+hotkey);
  }
  const touch=x=>({changedTouches:[{clientX:x,clientY:316,identifier:7}]});
  const playCount=()=>calls.filter(([,type])=>type==='play').length;
  const before=playCount();
  events.TouchStart(touch(954));events.TouchMove(touch(300));events.TouchEnd(touch(260));
  await until(()=>labels.has('归位'),'manual camera');
  capture('pan');await click('归位');
  await until(()=>!labels.has('归位'),'return to actor');
  assert.equal(playCount(),before,'drag cannot move the player');
  const tap=(clientX,clientY,identifier=9)=>{
    const e={changedTouches:[{clientX,clientY,identifier}]};
    events.TouchStart(e);events.TouchEnd(e);
  };
  tap(1240,302);await until(()=>labels.has('清空'),'queued +1');
  tap(1240,434);await until(()=>[...labels.keys()].some(s=>s.startsWith('6 枚')),'queued fork');
  capture('combo');
  const [clientX,clientY]=labels.get('按住蓄力');
  const finger={changedTouches:[{clientX,clientY,identifier:4}]};
  events.TouchStart(finger);
  await until(()=>labels.has('松开发射'),'charging');
  tap(119,588,2);
  await pause(180);frame();
  assert.ok(labels.has('36°'),'dragging dial during charge');
  capture('hold');
  events.TouchEnd(finger);
  await until(()=>calls.filter(([,type,code])=>type==='play' && code===200).length>=2,'server charging and shot');
  await until(()=>labels.has('跳过演出'),'volley playback');
  await pause(315);frame();capture('volley');
  events.Hide();
  const returned=await browser('login');
  assert.ok(calls.some(([path])=>path==='farm'));
  assert.equal(returned.self,h5.self);
  assert.equal(returned.profile.gold,h5.profile.gold-sand.price*4-potion.price+sand.sell*3+potion.sell,'shop purchases and both sales persisted');
  assert.equal(returned.profile.sand,h5.profile.sand,'purchased gift mailed once');
  assert.equal(returned.room?.arena?.lastShot?.angle,36);
  assert.equal(returned.room?.arena?.lastShot?.bullets.length,6,'two three-way waves');
  assert.ok(downloads.length>10);
  assert.ok(downloads.every(url=>/\.[\da-f]{16}\.(json|webp)$/.test(url)));
  assert.deepEqual(failed,[]);
  console.log('通过：H5 注册 → 微信登录、凭证轮换、火炬图鉴、商城、部分及批量出售、农场、好友寄赠、双端组队、拖动镜头、蓄力调角和三叉连击 → H5 恢复同一存档和战局。冷启动资源',cold,'二次启动新增 0，累计资源请求',downloads.length);
} finally {
  for(const timer of timers)clearTimeout(timer);
  for(const sock of sockets)sock.terminate();
  stop();art.close();fs.rmSync(cache,{recursive:true,force:true});
}
