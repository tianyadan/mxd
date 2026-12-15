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

export function dungeonMusic(index:number) {
  return Number.isInteger(index) && index>=1 && index<=5 ? '/audio/stage-0'+index+'.mp3' : '';
}

const menuButtons='.mb-gear,.mb-overlay,.mb-quest,.mb-conditions,.mb-dropdown,.bp-backdrop,.mb-team,.mb-recap,.mb-skip,.mb-location,.mb-offscreen,.mb-lock,.mb-clear';
class GameAudio {
  private installed=false;
  private active=true;
  private engine?:ReturnType<typeof mixer>;
  private trackUrl='';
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
    if(ctx && ctx.state!=='running' && ctx.state!=='closed') void ctx.resume().catch(()=>{});
  };

  stage(index:number) {
    const url=dungeonMusic(index);
    if(this.trackUrl===url) return;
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
    this.stage(0);
  }

  private duck() {
    const e=this.engine;
    if(!e || !this.track || !this.active || !prefs.volume) return;
    const gain=e.duck.gain, t=e.ctx.currentTime;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(.43,t,.025);
    gain.setTargetAtTime(1,t+.41,.15);
  }

  private get fx() {return this.active && prefs.volume ? this.engine?.cues : undefined}
  ui() { this.fx?.ui(); }
  item() { this.fx?.item(); }
  angle(degrees:number) { this.fx?.angle(degrees); }
  charge(power:number|null) { this.fx?.charge(power); }
  launch(weapon:string,ultimate=false) {
    if(ultimate) this.duck();
    this.fx?.launch(weapon,ultimate);
  }
  impact(weapon:string,ultimate=false) {
    if(ultimate) this.duck();
    this.fx?.impact(weapon,ultimate);
  }
  chime(from:number,to:number,duration:number,alert=false) {
    if(!this.active || !(alert?prefs.alerts:prefs.volume)) return;
    if(!alert && duration>.4) this.duck();
    this.engine?.cues.chime(from,to,duration,alert);
  }
}

export const gameAudio=new GameAudio();
