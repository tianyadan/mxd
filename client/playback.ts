import {ground,dungeons,isFinal,shotPattern,type Arena,type BattleEvent,type Shot,type Player,type Point} from '../assets/scripts/online/arena';
import type {Room} from '../assets/scripts/online/protocol';
import type {ArtCue} from '../web/battle-art';
import {impactMs,projectileStyle} from '../web/projectile';

export type Replay = { shot: Shot; player: Player; track: Point[]; sounded:number; start: number; impact: number; end: number };
type TimedEvent = { action: BattleEvent; start: number; end: number; at: number; shown: boolean };
type Presentation = { end: number; actions: TimedEvent[] };
type Bubble = { id: string; text: string; until: number; warning: boolean };
type Crawl = { duration: number; id: string; from: number; to: number; start: number };
export const crawlProgress = (move: Crawl, now: number) => clamp((now - move.start) / move.duration);
export const crawlX = (move: Crawl, t: number) => move.from + t * (move.to - move.from);
type FloatText = Point & { start: number; text: string; color: string; id: string };

export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));

export function currentWave(r:Replay,now:number){
  const bullets=r.shot.bullets;
  let index=0;
  for(let i=1;i<bullets.length;i++){
    if(bullets[i]!.delay>now-r.start) break;
    if(bullets[i]!.delay!==bullets[index]!.delay) index=i;
  }
  const first=bullets[index]!;
  let focus=first;
  for(let i=index;i<bullets.length && bullets[i]!.delay===first.delay;i++){
    const b=bullets[i]!;
    if(b.damage){focus=b;break;}
    if(focus.offMap && !b.offMap) focus=b;
  }
  return {index,focus,elapsed:now-r.start-first.delay};
}

// Keep the server snapshot immutable. All intermediate HP, poses and positions
// are projected onto this short-lived copy, using the server's event clock.
export class Playback {
  arena!:Arena;
  replay?:Replay;
  floats:FloatText[]=[];
  protected latest!:Arena;
  protected playback?:Presentation;
  protected room?:Room;
  protected selfId='';
  protected region=0;
  protected move?:Crawl;
  protected bubble?:Bubble;
  protected message?:{text:string;until:number};
  protected effects=new Map<string,{start:number;end:number;cue:ArtCue}>();
  protected get active(){return this.arena.players.find(p=>p.id===this.arena.active)??this.arena.players[0]!;}
  private now=0;
  private speech=new Map<string,number>();

  // Skipping changes presentation only. Inputs remain locked until the server
  // opens the next turn, even when the final snapshot is already visible.
  skip(){
    this.arena=this.latest;
    this.playback=this.replay=this.move=this.message=this.bubble=undefined;
    this.floats=[];
    this.effects.clear();
  }

  sync(a:Arena,remaining:number,now:number){
    if(this.latest&&this.latest.seq>a.seq)return;
    this.now=now;
    const previous=this.latest;
    this.latest=a;
    if(previous?.seq!==a.seq){
      this.region=Math.max(0,dungeons.findIndex(d=>d.id===a.dungeonId));
      const events=a.events.filter(e=>e.seq>(previous?.seq??0));
      const contiguous=previous&&events[0]?.seq===previous.seq+1&&a.turn<=previous.turn+1;
      if(remaining>0&&events.length){
        // On reconnect, walk backwards only as far as the outstanding
        // presentation. Older turns in the server log must not replay.
        if(!contiguous){
          let i=events.length,ms=0;
          while(i>0&&ms<remaining)ms+=events[--i]!.duration;
          events.splice(0,i);
        }
        this.begin(contiguous?previous:a,events,now+remaining,!contiguous);
      }else{
        this.playback=undefined;
        this.arena=a;
        if(contiguous&&previous.turn===a.turn)for(const e of events){
          if(e.kind==='move'&&e.from&&e.to&&a.players.some(p=>p.id===e.source)){
            const from=this.move?.id===e.source?crawlX(this.move,crawlProgress(this.move,now)):e.from.x;
            this.move={id:e.source,from,to:e.to.x,start:now,duration:Math.min(370,Math.max(118,Math.abs(e.to.x-from)*4))};
          }
          this.effect(e,now);
        }
        if(previous&&previous.round!==a.round)this.warn();
      }
    }
    if(this.playback){
      this.playback.end=Math.min(this.playback.end,now+Math.max(0,remaining));
      for(const t of this.playback.actions){
        if(t.shown||(now<t.at&&now<this.playback.end))continue;
        t.shown=true;
        this.effect(t.action,Math.min(now,t.at));
      }
      if(now>=this.playback.end){
        const nextRound=this.arena.round!==a.round;
        this.arena=a;
        this.playback=undefined;
        if(nextRound)this.warn();
      }
    }else this.arena=a;
    if(this.move&&crawlProgress(this.move,now)>=1)this.move=undefined;
    if(this.replay&&this.replay.end<=now)this.replay=undefined;
    this.floats=this.floats.filter(f=>now-f.start<850);
    for(const [id,e] of this.effects)if(e.end<=now)this.effects.delete(id);
  }

  private begin(previous:Arena,events:BattleEvent[],end:number,reconnected:boolean){
    const start=end-events.reduce((sum,e)=>sum+e.duration,0);
    this.arena={...previous,players:previous.players.map(p=>({...p})),targets:previous.targets.map(t=>({...t}))};
    this.bubble=this.replay=this.move=undefined;
    if(reconnected){
      for(let i=events.length-1;i>=0;i--){
        const e=events[i]!;
        const unit=this.arena.players.find(p=>p.id===e.target)??this.arena.targets.find(t=>t.id===e.target);
        if(unit&&e.before!==undefined&&(e.kind==='hit'||e.kind==='heal'))unit.hp=e.before;
        if(unit&&e.from&&(e.flight||e.kind==='move'))unit.x=e.from.x;
        if(e.kind==='shoot'||e.kind==='ultimate'||e.flight)this.arena.active=e.source;
      }
    }
    const shot = this.latest.lastShot;
    let cursor = start;
    const actions: TimedEvent[] = [];
    for (const e of events) {
      const from = cursor;
      cursor += e.duration;
      // The next turn may already have refilled stamina in the latest snapshot.
      if (e.source === this.active.id && e.staminaAfter !== undefined) this.active.stamina = e.staminaAfter;
      if (e.kind === 'ultimate' && e.source === this.active.id) this.active.rage = 0;
      if (e.kind === 'shoot' && shot && shot.turn === e.turn) {
        const shooter = previous.players.find(p => p.id === e.source);
        if (shooter) {
          // Compress only the sky above play. Preserve world x and all collision
          // points on the playable field. Never change a server snapshot.
          const bullets = shot.bullets.map(b => ({ ...b, path:b.path.map(q =>
            q.y >= 180 ? q : {x:q.x, y:180 - 120*(1-Math.exp((q.y-180)/120))}) }));
          // A fork can still land when the center branch flies out of the map.
          const focus = bullets.find(b => b.damage) ?? bullets.find(b => !b.offMap) ?? bullets[0]!;
          this.replay = { shot:{...shot,bullets}, player:shooter, track:focus.path, sounded:-1, start:from, impact:cursor,
            end:cursor + (focus.offMap ? 0 : impactMs) };
        }
      }
      let at = cursor;
      if (this.replay && this.replay.shot.turn === e.turn && e.bullet !== undefined) {
        const shots = this.replay.shot.bullets;
        const bullet = shots[e.bullet];
        if (bullet) at = this.replay.impact - shots[shots.length - 1]!.delay + bullet.delay;
      }
      actions.push({ action: e, start: from, end: cursor, at, shown: false });
    }
    this.playback = { end, actions };
  }

  private say(id:string,text:string,warning=false){
    if(!id||!text||(this.bubble?.warning&&!warning&&this.bubble.until>this.now))return;
    if((this.speech.get(text)??-20)+2>this.arena.round)return;
    this.speech.set(text,this.arena.round);
    this.bubble={id,text,until:this.now+1800,warning};
  }

  private notice(text:string){this.message={text,until:this.now+1800};}

  protected cartX(step: number) { return this.arena.origin + 379 + 223 * step; }

  protected pointFor(id: string): Point | undefined {
    const p = this.arena.players.find(p => p.id === id);
    if (p) return { x: p.x, y: ground - 55 };
    if (id === 'cart') return { x: this.cartX(this.arena.progress), y: ground - 166 };
    if (id === 'ship') return { x: this.arena.origin + 535, y: ground - 145 };
    return this.arena.targets.find(t => t.id === id) ?? this.latest.targets.find(t => t.id === id);
  }

  protected effect(e: BattleEvent, now: number) {
    const p = this.arena.players.find(p => p.id === e.target);
    const t = this.arena.targets.find(t => t.id === e.target);
    if (this.playback && t && e.kind === 'move' && e.to) {
      t.x = e.to.x;
    }
    if(this.playback&&p){
      if(e.kind==='shield'){
        if(e.text==='微光护佑')p.barrier=e.after??12;
        else if(e.text==='叶脉护符')p.ward=true;
        else if(e.after!==undefined)p.shield=e.after;
      }
      if(e.kind==='assist'&&e.text==='引路')p.guide=true;
    }
    if (e.flight && e.text) this.notice(e.text);
    if (this.playback && p && e.flight && e.to && e.flight.hit) p.x=e.to.x;
    const pos = e.target === 'cart' ? this.pointFor('cart') : e.to ?? this.pointFor(e.target) ?? e.from;
    if (e.bubble) this.say(e.kind === 'block' ? e.target : e.source, e.bubble);
    else if (this.room?.seats.some(s => s.id === e.source && s.bubble)) {
      if (e.kind === 'assist') this.say(e.source, '加油，我来帮你！');
      if (e.kind === 'shield') this.say(e.source, '交给我守护！');
      if (e.kind === 'heal') this.say(e.source, '恢复一下！');
      if (e.kind === 'shoot' && !this.replay?.shot.bullets.every(b => b.offMap)) this.say(e.source, '看我的！');
    }
    const interrupt = e.kind === 'block' && !!e.duration && !!t;
    if (interrupt) {
      this.effects.set(e.target, { start: now, end: now + 380, cue: { kind: 'interrupt', t: 0 } });
      if (!e.bubble) this.say(e.target, this.line('interrupt'));
      if (e.text) this.notice(e.text);
      return;
    }
    if (e.kind === 'phase' || e.kind === 'summon') {
      if (e.kind === 'summon' && this.playback && !t) {
        const unit = this.latest.targets.find(q => q.id === e.target);
        if (unit) this.arena.targets.push({ ...unit });
      }
      this.effects.set(e.kind === 'summon' ? e.target : e.source,
        { start: now, end: now + 530, cue: { kind: e.kind, t: 0 } });
      if (e.text) this.notice(e.text);
    }
    if (e.kind === 'death') {
      this.effects.delete(e.target);
      if (p && e.text) this.notice(e.text);
      if (t) this.say(e.target, this.line('flee'));
    }
    if (e.kind === 'mechanism' || e.kind === 'item' || e.kind === 'skip') {
      if (e.text) this.notice(e.text);
      if (e.kind === 'mechanism' && !e.bubble && /(打断|驱赶|压制|破裂|解除|获救|止风|封住)/.test(e.text ?? '')) {
        const id = this.arena.stage === 1 ? 'mob0' : 'boss';
        this.effects.set(id, { start: now, end: now + 380, cue: { kind: 'interrupt', t: 0 } });
        this.say(id, this.line('interrupt'));
      }
    }
    const hit = e.kind === 'hit', heal = e.kind === 'heal', blocked = e.kind === 'block';
    if (blocked && p) this.effects.set(e.target, { start: now, end: now + 340, cue: { kind: 'hit', t: 0 } });
    if (hit || heal) {
      if (e.after !== undefined && this.playback) {
        if (p) p.hp = e.after;
        if (t && t.maxHp) t.hp = e.after;
        if (e.target === 'cart' || e.target === 'ship') this.arena.durability = e.after;
      }
      this.effects.set(e.target, { start: now, end: now + 295, cue: { kind: heal ? 'heal' : 'hit', t: 0 } });
      if (hit && p) {
        if (!this.bubble || this.bubble.until < now) this.say(e.source, this.line('hit'));
      }
    }
    // Instant feedback belongs in the HUD, clear of the angle readout.
    if (!this.playback && e.kind === 'skill' && e.target === this.selfId && e.text) return this.notice(e.text);
    if (pos && (hit || heal || blocked || e.kind === 'shield' || e.kind === 'skill' || e.kind === 'assist')) {
      const volley = e.bullet !== undefined && this.replay?.shot.turn === e.turn ? this.replay : undefined;
      const n = e.amount ?? Math.abs((e.after ?? 0) - (e.before ?? 0));
      const text = hit ? (e.source==='poison'?'毒 −':'−') + n : heal ? (e.text==='吸血'?'吸血 +':'+') + n :
        blocked ? '抵挡' + (n || '') : e.text || '护盾';
      const color = e.source==='poison'?'#e6a8ff':hit ? p || e.target === 'cart' || e.target === 'ship' ? '#ff8064' : '#ffe94e' :
        heal ? '#c5ff76' : '#b3faff';
      if (e.bullet !== undefined) {
        const simultaneous = this.floats.find(f => f.id === e.target && f.start === now && f.color === color);
        if (simultaneous) {
          if (hit) simultaneous.text = '−' + (Number(simultaneous.text.slice(1)) + n);
          return;
        }
      }
      const near = this.floats.filter(f => Math.abs(f.x - pos.x) < 60 && now - f.start < 440).length;
      const clearance = volley ? projectileStyle(volley.player, !!shotPattern(volley.player.weapon,volley.shot.skill,volley.shot.combo)?.fork).bloom + 16 : 35;
      this.floats.push({ id: e.target, start: now, text, color,
        x: clamp(pos.x + (near % 3 - 1) * 18, 70, this.arena.width - 90),
        y: clamp(pos.y - clearance - (near % 3) * 38, 185, 466) });
    }
  }

  protected cue(id: string, now: number): ArtCue {
    const t = this.playback?.actions.find(t => {
      const e = t.action;
      const actor = e.kind === 'death' || e.kind === 'block' || e.kind === 'summon' ? e.target : e.source;
      return actor === id && now >= t.start && now < t.end;
    });
    if (t) {
      const e = t.action;
      const kind = e.kind === 'attack' || e.kind === 'shoot' ? 'attack' : e.kind === 'death' ? 'dead' :
        e.kind === 'phase' || e.kind === 'summon' ? e.kind : e.kind === 'block' ? 'interrupt' : e.kind === 'move' ? 'move' : 'cast';
      // An immediate counterattack must not hide the final impact.
      const reaction=this.effects.get(id);
      if(id==='boss' && kind==='attack' && reaction?.cue.kind==='hit' && now-reaction.start<150)
        return {kind:'hit',t:(now-reaction.start)/160};
      return { kind, proximity:e.cast==='proximity', party:e.target==='all', t: clamp((now - t.start) / (t.end - t.start)), to: e.target === 'cart' ? this.pointFor('cart') : e.to ?? this.pointFor(e.target) };
    }
    const fx = this.effects.get(id);
    if (fx && now < fx.end) return { ...fx.cue, t: clamp((now - fx.start) / (fx.end - fx.start)) };
    const intent = this.arena.intents.find(i => i.source === id);
    if (intent && !this.playback) return { kind: 'warn', t: (now % 1800) / 1800,
      to: intent.target === 'cart' ? this.pointFor('cart') : { x: intent.x, y: ground - 48 } };
    return { kind: 'idle', t: 0 };
  }

  protected line(kind: 'interrupt' | 'lock' | 'hit' | 'flee') {
    const a = this.arena;
    const interrupt = ['我的花苞……开了？', '牙都震麻了！', '谁把月铃敲响了？', '齿轮怎么空转了？', '谁融了我的星幕？', '风向变了？', '又少了一面镜子！', '钟声……断了。'];
    if (kind === 'interrupt' && isFinal(a)) return interrupt[this.region] ?? '击破星印';
    return ({
      interrupt: ['咦？刚还在那儿！', '这下得缓一缓了。'], lock: ['我看见你啦！', '这次可要躲好！'],
      hit: ['接住啦！', '这招够快吧？'], flee: ['我先撤啦！', '下次再会！'],
    })[kind][a.round % 2]!;
  }

  protected warn() {
    const a = this.arena;
    if (a.status !== 'playing') return;
    const intent = a.intents.find(i => i.all || i.radius > 0) ?? a.intents[0];
    if (intent) {
      const lines: Record<string, string> = {
        落露: '水滴要落下啦！', 金铃回响: '听，整个草甸都响了！',
        酸莓飞星: '这颗莓果送给你！', 盾叶冲撞: '小心我的橡壳盾！',
        啃车: '车轮交给我！', 啃船: '木板脆脆的！', 吐籽: '我瞄准那片叶子啦！', 落枝: '树冠要摇起来了！',
        逆潮: '潮水要漫过' + (a.threat === 'left' ? '左' : '右') + '岸了！',
        卷浪: '抓紧船舷！', 结霜: '冰晶要凝结了！', 回波: '脚下的光会回来的！',
      };
      this.say(intent.source, lines[intent.text] ?? (intent.radius ? this.line('lock') : intent.text + '！'), true);
    }
  }

}
