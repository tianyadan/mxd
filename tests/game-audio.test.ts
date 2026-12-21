import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { battleMusic, townMusic } from '../web/game-audio';
import { dungeons, stageOrder } from '../assets/scripts/online/arena-data';
import { duelMaps } from '../assets/scripts/online/duel-maps';
import { weapons } from '../assets/scripts/online/progression-data';
import { GameCues } from '../web/game-cues';
import { parseSettings } from '../web/preferences';

// Record attack times, envelopes and pitch trajectories without requiring an
// audio device or real-time timers on the headless server.
function recorder() {
  const events:number[][]=[];
  const starts:number[]=[],stops:number[]=[];
  const record=(...values:number[])=>events.push(values);
  const param=()=>({value:0,setValueAtTime:record,setTargetAtTime:record,
    exponentialRampToValueAtTime:record,linearRampToValueAtTime:record});
  const node=()=>({
    connect:(x:unknown)=>x,frequency:param(),gain:param(),Q:param(),pan:param(),
    start:(t:number)=>starts.push(t),stop:(t:number)=>stops.push(t),
  });
  const ctx={
    currentTime:0,sampleRate:44100,createBuffer:()=>({getChannelData:()=>new Float32Array(44100)}),
    createGain:node,createOscillator:node,createBufferSource:node,createBiquadFilter:node,createStereoPanner:node,
  };
  const bus=node() as unknown as AudioNode;
  return {cues:new GameCues(ctx as unknown as BaseAudioContext,bus,bus),events,starts,stops,ctx};
}

test('卓越武器与窑火金砖各有独立发射与命中声部，必杀叠加声部，所有一次性音符都能结束',()=>{
  for(const action of ['launch','impact'] as const) {
    const fallback=recorder();
    fallback.cues[action]('01',false);
    const variants=new Set([JSON.stringify(fallback.events)]);
    for(const weapon of weapons.filter(w=>w.quality==='卓越'||w.id==='18')) {
      const regular=recorder(),special=recorder();
      regular.cues[action](weapon.id,false);
      special.cues[action](weapon.id,true);
      for(const clip of [regular,special]) {
        assert.ok(clip.starts.length>1);
        assert.equal(clip.starts.length,clip.stops.length);
        clip.stops.forEach((time,i)=>assert.ok(time>clip.starts[i]! && time<1.5));
      }
      assert.ok(special.starts.length>regular.starts.length);
      const signature=JSON.stringify(regular.events);
      assert.ok(!variants.has(signature),weapon.name);
      variants.add(signature);
    }
  }
});

test('整轮蓄力复用声部，力度变化只改变声音参数，释放或取消只收尾一次',()=>{
  const {cues,events,starts,stops,ctx}=recorder();
  cues.charge(0);
  const voices=starts.length,initial=events.length;
  assert.ok(voices>0);
  for(let i=1;i<=200;i++) {
    ctx.currentTime=i*.024;
    cues.charge(Math.min(i,200-i));
  }
  assert.equal(starts.length,voices);
  assert.ok(events.length>initial);
  assert.equal(stops.length,0);
  cues.charge(null);
  cues.charge(null);
  assert.equal(stops.length,voices);
  assert.ok(stops.every(t=>t>ctx.currentTime && t<ctx.currentTime+.15));
});

test('高频拖动角度盘合并提示，音乐静音和音效独立保存',()=>{
  const {cues,starts,ctx}=recorder();
  cues.angle(38);
  const first=starts.length;
  assert.ok(first>0);
  for(let i=1;i<=20;i++) {ctx.currentTime=i*.001;cues.angle(38+i)}
  assert.equal(starts.length,first);
  ctx.currentTime=.06;
  cues.angle(60);
  assert.equal(starts.length,first*2);
  const p=parseSettings('{"volume":74,"music":0,"alerts":21}');
  assert.deepEqual([p.volume,p.music,p.alerts],[74,0,21]);
  assert.equal(parseSettings('{"music":101}').music,parseSettings(null).music);
});

test('每个小关、首领、竞技地图与春节大厅都有独立配乐，首领不沿用小关',async()=>{
  const tracks=[townMusic];
  for(const d of dungeons) {
    for(const stage of stageOrder(d)) {
      const url=battleMusic({dungeonId:d.id,stage});
      assert.equal(url.startsWith('/audio/boss-'),stage===d.stages.length,d.id);
      tracks.push(url);
    }
  }
  const dungeonId='twilight-warden';
  for(const [difficulty,stage,expected] of [
    ['normal',2,'stage-03-firefly'],['hard',2,'stage-03-briar'],
    ['normal',3,'boss-03-owl'],['hard',4,'boss-03-dragon'],
  ] as const) {
    const url=battleMusic({dungeonId,difficulty,stage});
    assert.equal(url,'/audio/'+expected+'.mp3');
    tracks.push(url);
  }
  assert.equal(battleMusic({dungeonId,difficulty:'hard',stage:3}),'/audio/boss-03-owl.mp3');
  const duel={dungeonId:'first-seed',stage:1,duel:{}} as const;
  for(const map of duelMaps) {
    const url=battleMusic({...duel,terrain:{mapId:map.id}});
    assert.equal(url,'/audio/duel-'+map.id+'.mp3');
    tracks.push(url);
  }
  assert.equal(battleMusic(duel),'');
  assert.equal(new Set(tracks).size,tracks.length);
  const audio=new Set<string>();
  for(const url of tracks) {
    const bytes=await readFile(new URL('../assets/resources'+url,import.meta.url));
    assert.ok(bytes.length>65536,url);
    // Skip titles and metadata to compare the actual encoded music.
    const digest=createHash('sha256').update(bytes.subarray(8192)).digest('hex');
    assert.ok(!audio.has(digest),url);
    audio.add(digest);
  }
});

test('各竞技地图环境声、必杀开场和胜利终曲独立，短音符按期收尾',()=>{
  const signatures=new Set<string>();
  for(const id of [...duelMaps.map(m=>m.id),'ultimate','victory']) {
    const {cues,events,starts,stops}=recorder();
    if(id==='victory') cues.victory();
    else if(id==='ultimate') cues.ultimate();
    else cues.field(id);
    assert.ok(starts.length>1,id);
    assert.equal(starts.length,stops.length);
    const limit=id==='ultimate'?1.55:3;
    stops.forEach((end,i)=>assert.ok(end>starts[i]! && end<limit,id));
    const signature=JSON.stringify(events);
    assert.ok(!signatures.has(signature),id);
    signatures.add(signature);
  }
});

test('单抽与十连均有转动、出球和开壳声，十连在每颗蛋飞出时响应',()=>{
  for(const count of [1,10]) {
    const {cues,starts,stops}=recorder();
    cues.gacha(count);
    assert.ok(starts.some(t=>t<.1));
    const launches=starts.filter(t=>t>=.725 && t<1.14);
    for(let i=0;i<count;i++) {
      assert.ok(launches.some(t=>Math.abs(t-(.725+i*.044))<.01));
    }
    if(count===1) assert.ok(launches.every(t=>t<.769));
    assert.ok(starts.some(t=>Math.abs(t-1.62)<.01));
    assert.equal(starts.length,stops.length);
    stops.forEach((end,i)=>assert.ok(end>starts[i]! && end<=2.16));
  }
});

test('减少动态效果直接开奖，保留短音，后续没有延迟出球声',()=>{
  const {cues,starts,stops}=recorder();
  cues.gacha(10,true);
  assert.ok(starts.length>1);
  assert.ok(stops.every(end=>end<.725));
});

test('跳过扭蛋或退出升级只停止对应声部，重复取消和切后台不重放',()=>{
  for(const action of ['gacha','levelUp']) {
    const {cues,starts,stops}=recorder();
    cues.ui();
    const otherVoices=starts.length;
    const cancel=action==='gacha'?cues.gacha(10):cues.levelUp();
    const total=starts.length;
    assert.ok(total>otherVoices);
    cancel();
    cancel();
    assert.equal(stops.length-total,total-otherVoices);
    cues.stop();
    cancel();
    assert.equal(stops.length,total*2);
  }
});

test('角色升级与战斗胜利音型不同，升调短句在徽章退场前收尾',()=>{
  const level=recorder(),win=recorder();
  level.cues.levelUp();
  win.cues.victory();
  assert.notDeepEqual(level.events,win.events);
  assert.ok(level.starts.length>1);
  assert.equal(level.starts.length,level.stops.length);
  assert.ok(level.starts.some(t=>t<.1));
  assert.ok(level.starts.some(t=>t>.45));
  level.stops.forEach((end,i)=>assert.ok(end>level.starts[i]! && end<2.5));
});

test('核弹独立于武器音色，近同时命中共用低频余震，间隔较大的命中重新起爆',()=>{
  const {cues,events,starts,stops,ctx}=recorder();
  cues.impact('16',false,true);
  const count=starts.length;
  assert.ok(count>1 && starts.some(t=>t>.1));
  for(const w of weapons) {
    const normal=recorder();
    normal.cues.impact(w.id,false);
    assert.notDeepEqual(events,normal.events);
  }
  ctx.currentTime=.014;
  cues.impact('16',false,true);
  assert.equal(starts.length,count);
  ctx.currentTime=.12;
  cues.impact('16',false,true);
  assert.ok(starts.length>count && starts.length<2*count);
  const previous=starts.length;
  ctx.currentTime=.75;
  cues.impact('16',false,true);
  assert.equal(starts.length,previous+count);
  assert.equal(stops.length,starts.length);
  stops.forEach((time,i)=>assert.ok(time>starts[i]! && time-starts[i]!<1.5));
});
