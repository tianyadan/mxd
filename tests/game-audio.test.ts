import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dungeonMusic } from '../web/game-audio';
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

test('卓越武器各自有独立发射与命中声部，必杀叠加声部，所有一次性音符都能结束',()=>{
  for(const action of ['launch','impact'] as const) {
    const fallback=recorder();
    fallback.cues[action]('01',false);
    const variants=new Set([JSON.stringify(fallback.events)]);
    for(const weapon of weapons.filter(w=>w.quality==='卓越')) {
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

test('前五个副本加载各自的音乐，竞技场及后续关卡不沿用上个副本的配乐',async()=>{
  const tracks=new Set<string>();
  for(let i=1;i<=5;i++) {
    const track=await readFile(new URL('../assets/resources'+dungeonMusic(i),import.meta.url));
    // Skip title tags when comparing the actual encoded tracks.
    const digest=createHash('sha256').update(track.subarray(8192)).digest('hex');
    assert.ok(!tracks.has(digest));
    tracks.add(digest);
  }
  assert.equal(dungeonMusic(0),'');
  assert.equal(dungeonMusic(6),'');
});
