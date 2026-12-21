import { dungeonFor, bossStage, isMeadow, twilight, type Encounter } from '../assets/scripts/online/arena-data';
import { duelMaps } from '../assets/scripts/online/duel-maps';
import { GameCues } from './game-cues';
import { changes, prefs } from './preferences';

// A single mixer survives scene changes. Creating its context in the first
// pointer/key event also works when the initial screen restores a saved game.
function mixer(ctx:AudioContext) {
  const master=ctx.createDynamicsCompressor();
  master.threshold.value=-6;
  master.knee.value=5;
  master.ratio.value=8;
  master.attack.value=.002;
  master.release.value=.1;
  master.connect(ctx.destination);
  const fx=ctx.createGain(), alerts=ctx.createGain(), music=ctx.createGain(), duck=ctx.createGain();
  fx.connect(master);
  alerts.connect(master);
  music.connect(duck).connect(master);
  fx.gain.value=prefs.volume/100;
  alerts.gain.value=prefs.alerts/100;
  music.gain.value=prefs.music/200;
  return {ctx,fx,alerts,music,duck,cues:new GameCues(ctx,fx,alerts)};
}

export const townMusic='/audio/town.mp3';
type Scene=Encounter & {duel?:unknown;terrain?:{mapId:string}};

export function battleMusic(a:Scene) {
  if(a.duel) {
    const id=a.terrain?.mapId;
    return duelMaps.some(map=>map.id===id) ? '/audio/duel-'+id+'.mp3' : '';
  }
  if(isMeadow(a)) return '/audio/meadow.mp3';
  const branch=twilight(a);
  return '/audio/'+(bossStage(a)?'boss-':'stage-')+dungeonFor(a.dungeonId).art+(branch?'-'+branch:'')+'.mp3';
}

const menuButtons='.mb-gear,.mb-overlay,.mb-quest,.mb-conditions,.mb-dropdown,.bp-backdrop,.mb-team,.mb-skip,.mb-offscreen,.mb-lock,.mb-clear';
class GameAudio {
  private installed=false;
  private active=true;
  private engine?:ReturnType<typeof mixer>;
  private trackUrl='';
  private fieldId='';
  private fieldTimer?:number;
  private loading?:AbortController;
  private track?:{source:AudioBufferSourceNode;fade:GainNode};

  install() {
    if(this.installed || typeof window==='undefined') return;
    const Context=window.AudioContext ?? (window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    if(!Context) return;
    this.installed=true;
    const unlock=()=>{
      if(document.hidden) return;
      try {
        const init=!this.engine || this.engine.ctx.state==='closed';
        if(init) this.engine=mixer(new Context());
        this.wake();
        if(init) void this.playMusic();
      } catch { /* An embedded browser can disable audio entirely. */ }
    };
    for(const event of ['pointerdown','touchend','keydown']) {
      window.addEventListener(event,unlock,{capture:true,passive:true});
    }
    window.addEventListener('click',event=>{
      const target=event.target instanceof Element && event.target.closest('button,[role="button"]');
      if(!target || target.closest(':disabled,[aria-disabled="true"],[data-audio="off"],[inert]')) return;
      // The battle controls play their own cue only after validation succeeds.
      if(target.closest('.mb') && !target.closest(menuButtons)) return;
      unlock();
      this.ui();
    },true);
    window.addEventListener('blur',this.sleep);
    window.addEventListener('pagehide',this.sleep);
    window.addEventListener('focus',this.wake);
    window.addEventListener('pageshow',this.wake);
    document.addEventListener('visibilitychange',()=>document.hidden?this.sleep():this.wake());
    changes.addEventListener('change',()=>{
      const e=this.engine;
      if(!e) return;
      const t=e.ctx.currentTime;
      e.fx.gain.setTargetAtTime(prefs.volume/100,t,.015);
      e.alerts.gain.setTargetAtTime(prefs.alerts/100,t,.015);
      e.music.gain.setTargetAtTime(prefs.music/200,t,.035);
      if(!prefs.volume) e.cues.charge(null);
      if(prefs.music) void this.playMusic();
    });
  }

  private sleep=()=>{
    this.active=false;
    const e=this.engine;
    if(!e) return;
    e.cues.stop();
    if(e.ctx.state==='running') void e.ctx.suspend().catch(()=>{});
  };
  private wake=()=>{
    if(document.hidden) return;
    this.active=true;
    const ctx=this.engine?.ctx;
    this.playField();
    if(ctx && ctx.state!=='running' && ctx.state!=='closed') void ctx.resume().catch(()=>{});
  };

  town(visible:boolean) {
    if(visible) this.scene(townMusic);
    else if(this.trackUrl===townMusic) this.scene('');
  }

  battle(a:Scene) {
    const url=battleMusic(a);
    this.scene(url,url && a.duel ? a.terrain?.mapId : undefined);
  }

  // Keep a single sparse ambient cue per arena, even when the music is muted.
  private playField() {
    if(!this.active || !this.engine || !this.fieldId || this.fieldTimer!==undefined) return;
    this.fx?.field(this.fieldId);
    this.fieldTimer=window.setTimeout(()=>{
      this.fieldTimer=undefined;
      this.playField();
    },18000+(Number(this.fieldId)%5)*1300);
  }

  private scene(url:string,fieldId='') {
    if(this.trackUrl===url) return;
    clearTimeout(this.fieldTimer);
    this.fieldTimer=undefined;
    this.fieldId=fieldId;
    this.playField();
    this.trackUrl=url;
    this.loading?.abort();
    this.loading=undefined;
    const track=this.track;
    if(track) {
      const t=track.source.context.currentTime;
      track.fade.gain.setTargetAtTime(0,t,.038);
      track.source.stop(t+(this.active ? .21 : 0));
      this.track=undefined;
    }
    void this.playMusic();
  }

  private async playMusic() {
    const e=this.engine;
    if(!e || !this.trackUrl || !prefs.music || this.track || this.loading) return;
    const request=this.loading=new AbortController();
    try {
      const response=await fetch(this.trackUrl,{signal:request.signal});
      if(!response.ok) return;
      const buffer=await e.ctx.decodeAudioData(await response.arrayBuffer());
      // Decoding itself cannot be aborted. Never revive the previous scene.
      if(request.signal.aborted || e!==this.engine) return;
      const source=e.ctx.createBufferSource(), fade=e.ctx.createGain();
      source.buffer=buffer;
      source.loop=true;
      fade.gain.value=0;
      fade.gain.setTargetAtTime(1,e.ctx.currentTime,.12);
      source.connect(fade).connect(e.music);
      source.start();
      this.track={source,fade};
    } catch { /* Music must never block entry into a dungeon. */ }
    finally { if(request===this.loading) this.loading=undefined; }
  }

  leaveBattle() {
    this.engine?.cues.stop();
    this.scene('');
  }

  private duck(hold=.41) {
    const e=this.engine;
    if(!e || !this.track || !this.active || !prefs.volume) return;
    const gain=e.duck.gain, t=e.ctx.currentTime;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(.43,t,.025);
    gain.setTargetAtTime(1,t+hold,.15);
  }

  private get fx() {return this.active && prefs.volume ? this.engine?.cues : undefined}
  ui() { this.fx?.ui(); }
  item() { this.fx?.item(); }
  gacha(count:number,short=false) {
    // Leave space for the quieter crank before the capsules pop.
    this.duck(short ? .28 : .85);
    return this.fx?.gacha(count,short);
  }
  levelUp() { this.duck(1.2); return this.fx?.levelUp(); }
  ultimate() { this.duck(.98); this.fx?.ultimate(); }
  victory() { this.duck(1.68); this.fx?.victory(); }
  angle(degrees:number) { this.fx?.angle(degrees); }
  charge(power:number|null) { this.fx?.charge(power); }
  launch(weapon:string,ultimate=false) {
    if(ultimate) this.duck();
    this.fx?.launch(weapon,ultimate);
  }
  impact(weapon:string,ultimate=false,nuke=false) {
    if(nuke || ultimate) this.duck(nuke?.68:undefined);
    this.fx?.impact(weapon,ultimate,nuke);
  }
  chime(from:number,to:number,duration:number,alert=false) {
    if(!this.active || !(alert?prefs.alerts:prefs.volume)) return;
    if(!alert && duration>.4) this.duck();
    this.engine?.cues.chime(from,to,duration,alert);
  }
}

export const gameAudio=new GameAudio();
