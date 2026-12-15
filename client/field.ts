import {dangerZone} from '../web/boss-fx';
import {inDanger} from '../assets/scripts/online/arena-enemies';
import {drawUltimate,rageAura} from './ultimate';
import {planeRoute,wallTop,walls,distanceUnit,screenWidth} from '../assets/scripts/online/arena-aim';
import {dungeonFor,ground,isMeadow,dungeons,comboAngles,centerAngleRange,aim,trajectory,type Combo,type Flight,
  type Player,type Direction,type Arena,type Target} from '../assets/scripts/online/arena';
import {presetLook} from '../assets/scripts/online/look';
import {BattleArt,type ArtCue} from '../web/battle-art';
import {BattlePlayer,playerLayout} from '../web/battle-player';
import {atProgress,nearHome,followX} from './projection';
import {drawAimFan} from '../web/aim-guide';
import {Camera,minimap,sceneBackground,visibleUnit} from './camera';
import {Playback,currentWave,clamp,crawlProgress,crawlX,type Replay} from './playback';
import type {Session} from './session';
import type {Stage} from './ui';
import {Vectors} from './vectors';
import {hpFraction} from './hud-data';

type Sight={
  angle:number;direction:Direction;power:number;pattern:Combo;flying:boolean;
  set:(angle:number,direction:Direction)=>void;
};

export class Field extends Playback {
  private cam=new Camera();
  readonly vectors:Vectors;
  get nearRight(){return this.self.x-this.cam.x>1060;}
  get flyingNow(){return !!this.playback?.actions.some(t=>t.action.flight);}
  watch(id:string){
    const next=this.cam.watch===id?'':id;
    this.cam.home();this.cam.watch=next;
  }
  get following(){return this.cam.watch;}
  note(text:string){this.message={text,until:this.u.now+1800};}
  cancelHint(){this.marker=undefined;this.target='';}
  reselect(){if(this.target&&this.mine&&!this.flying)this.choose(this.target);}

  private artboard:BattleArt;
  private playerArt:BattlePlayer;
  private prediction='';
  private predicted:Flight[]=[];
  private target='';
  private reduced=false;
  set trails(enabled:boolean){this.artboard.trails=enabled;}
  autoAim?:boolean;
  private charging=false;
  private waiting=false;
  get presenting(){return !!this.playback;}
  get selected(){return this.target;}
  get actor(){return this.active;}
  roomLevel(id:string){return this.room?.seats.find(p=>p.id===id)?.level??1;}
  restoreHint(){
    this.cancelHint();
    if(this.autoAim&&this.mine&&!this.flying&&!this.arena.duel)this.choose(this.arena.recommended,false);
  }
  override skip(){super.skip();this.cam.home();}
  private sight!:Sight;
  private get direction(){return this.sight.direction;}
  private get centerAngle(){return this.sight.angle;}
  private get power(){return this.sight.power;}
  private get pattern(){return this.sight.pattern;}
  private get flying(){return this.sight.flying;}
  private get ctx(){return this.u.c;}
  private get camera(){return this.cam.x;}
  private get art(){return dungeonFor(this.arena.dungeonId).art;}
  private get self(){return this.arena.players.find(p=>p.id===this.selfId)!;}
  private get mine(){return this.active.id===this.selfId&&this.arena.status==='playing'&&!this.playback&&!this.waiting;}
  private marker?:{low:number;high:number;power:number;angle:number;direction:Direction;seq:number};
  get band(){
    const m=this.marker;
    return m&&m.angle===this.centerAngle&&m.direction===this.direction&&m.seq===this.arena.seq?m:undefined;
  }

  constructor(private u:Stage){
    super();
    this.vectors=new Vectors(u);
    const image=(key:string)=>u.art.image(key),surface=(w:number,h:number)=>u.surface(w,h);
    this.artboard=new BattleArt(u.c,image,surface);
    this.playerArt=new BattlePlayer({image,surface,avatar:(c,look,opts)=>u.art.avatar(c,look,opts),density:()=>this.reduced?1:1.5});
  }

  draw(g:Session,sight:Sight){
    const u=this.u,c=u.c,now=u.now,state=g.state!,r=state.room!,a=r.arena!;
    this.trails=g.settings.trails;
    this.room=r;
    this.selfId=state.self;
    this.sight=sight;
    this.charging=!!r.chargingId;
    this.reduced=!g.effects;
    const newTurn=this.latest?.turn!==a.turn;
    if(newTurn||this.latest?.seq!==a.seq&&r.playbackMs>0){
      this.cam.home();this.target='';this.marker=undefined;
    }
    const remaining=r.playbackMs-g.elapsed;
    this.waiting=remaining>0;
    this.sync(a,remaining,now);
    const scene=this.arena;
    if(newTurn&&this.mine&&!this.self.lastAim&&!this.self.moved&&(this.autoAim??scene.difficulty==='easy')&&!scene.duel&&scene.recommended)
      this.choose(scene.recommended,false);

    const focus=this.updateCamera(scene,now);
    const bg=sceneBackground(u,scene,this.camera,this.vectors);
    c.save();

    c.translate(-this.camera,0);
    this.environment(scene, now);
    if (this.flying || this.playback?.actions.some(e=>e.action.flight)) {
      c.save();
      for (const x of walls(this.arena)) {
        const beam=c.createLinearGradient(x-9,0,x+9,0);
        beam.addColorStop(0,'#30b9cc33'); beam.addColorStop(.5,'#ebffff'); beam.addColorStop(1,'#20bce077');
        c.fillStyle=beam;
        c.fillRect(x-9,wallTop,18,ground-wallTop);
        this.label('◆',x,wallTop,25,'#a3fcff','#11688b');
      }
      c.restore();
    }
    for (const t of scene.targets) {
      if (Math.abs(t.x-this.camera-640) < 950 || this.playback) this.drawTarget(t, now);
    }
    if (this.mine && (this.flying || this.self.guide)) this.previewLandings();
    const actor = scene.players.find(p => p.id === scene.active);
    for (const p of scene.players) if (p !== actor) this.drawPlayer(p, false, now);
    if (actor) this.drawPlayer(actor, true, now);
    for (const t of scene.targets) {
      if (t.kind === 'plate') {
        this.oval(t.x, t.y + 2, t.radius, 7, t.lit ? '#ffe86140' : '#78cbfe50', t.lit ? '#fff013' : '#92ccff', 3);
        this.label(t.name, t.x, t.y + 15, 17, t.lit ? '#fffd96' : '#adf5ff');
      }
    }
    this.supportEffects(now);
    if (this.replay) this.drawShot(this.replay, now);
    for (const f of this.floats) {
      const age = (now - f.start) / 850;
      if (age < 0) continue;
      c.save();
      c.globalAlpha = clamp(3 * (1 - age));
      this.label(f.text, f.x, f.y - age * 76, f.text.length > 5 ? 21 : 33, f.color, '#61250e', 170);
      c.restore();
    }
    c.restore();


    const dusk=c.createLinearGradient(0,510,0,720);
    dusk.addColorStop(0,'#00000000');dusk.addColorStop(.21,'#30150659');
    dusk.addColorStop(.68,'#230e06bf');dusk.addColorStop(1,'#180b06e8');
    u.rect(0,510,1280,210,dusk,0);
    const event=this.playback?.actions.find(e=>now>=e.start&&now<e.end);
    if(event?.action.kind==='ultimate'){
      const shooter=scene.players.find(p=>p.id===event.action.source);
      if(shooter){
        drawUltimate(c,shooter,(now-event.start)/(event.end-event.start),name=>u.art.image(name),this.reduced,
          (ctx,look,opts)=>u.art.avatar(ctx,look,opts));
        u.block();
        return {cutIn:true};
      }
    }
    if(r.phase!=='result'||this.playback){
      this.gestures();
      minimap(u,scene,this.cam,state.self,this.target,focus,bg);
      this.overlay(now,g.settings.warning);
    }
    return {cutIn:false,event:event?.action};
  }

  // Support is resolved at the end of its cast. Follow the arc from the
  // assisting spirit to its teammate and pulse over the destination.
  private supportEffects(now:number){
    const c=this.ctx;
    for(const {action:e,start,end} of this.playback?.actions??[]){
      if(now<start||now>=end||!e.from||!e.to||!['assist','heal','shield'].includes(e.kind))continue;
      const color=e.kind==='heal'?'#89ff9f':e.kind==='shield'?'#68e7ff':'#ffe655';
      const t=(now-start)/(end-start);
      const x=e.to.x,y=e.to.y;
      c.save();
      if(!this.reduced){
        for(let i=6;i>=0;i--){
          const k=clamp(t*1.36-i*.04);
          const dx=e.from.x+(x-e.from.x)*k;
          const dy=e.from.y+(y-e.from.y)*k-95*Math.sin(k*Math.PI);
          this.glow(dx,dy,28-i*3,color);
          this.oval(dx,dy,7-i,7-i,'#ffffee');
        }
      }
      const pulse=this.reduced ? .55 : clamp((t-.46)/.54);
      if(pulse){
        c.globalAlpha=1-pulse*.6;
        this.oval(x,y+22,71*pulse,63*pulse,color+'55',color,4);
        if(e.kind==='heal'){
          c.fillStyle='#f6ffef';c.fillRect(x-16,y-4,32,8);c.fillRect(x-4,y-16,8,32);
        }
      }
      c.restore();
    }
  }

  private overlay(now:number,bubbles:boolean){
    const a=this.arena,u=this.u,c=u.c;
    const selected=a.targets.find(t=>t.id===(this.target||a.recommended)&&visibleUnit(t,a,this.selfId));
    if(selected&&!this.playback){
      const x=selected.x-this.camera,left=x<0;
      if(left||x>1280){
        const label=(left?'◀ ':'')+selected.name+' '+(Math.abs(selected.x-this.self.x)/distanceUnit).toFixed(1)+' 距'+(left?'':' ▶');
        const bx=left?16:1082;
        u.rect(bx,234,180,42,'#433022de',21,'#ffdf79',2);
        u.text(label,bx+90,255,18,'#ffe887',165);
        u.hit(bx,234,180,42,()=>this.cam.pan(a,selected.x-640),'查看目标');
      }
    }
    if(!bubbles)return;
    const speech=this.bubble,point=speech&&this.pointFor(speech.id);
    if(!speech||!point||now>=speech.until||this.cam.watch||this.charging&&!speech.warning)return;
    const pos=point.x-this.camera;
    if(pos<0||pos>1280||!a.players.every(p=>p.id!==speech.id||visibleUnit(p,a,this.selfId)))return;
    const boss=speech.id==='boss';
    let x=clamp(pos-(pos>955?172:boss?193:62),337,1060);
    const y=boss?205:clamp(point.y-194,208,269);
    const blocks=(x:number)=>a.targets.some(t=>t.kind==='mechanism'&&Math.abs(t.x-this.camera-x)<125+t.radius&&Math.abs(t.y-y)<66+t.radius);
    if(blocks(x)){
      x=[pos-228,pos+226,808,495,347,640].find(z=>z>308&&z<1080&&!blocks(z)&&Math.abs(z-pos)>130)??0;
      if(!x)return;
    }
    const skin=this.room?.seats.find(s=>s.id===speech.id)?.bubble;
    const border=skin==='pink'?'#bb437e':skin==='blue'?'#188ac2':'#b06b29';
    const fill=skin?u.gradient(y-22,45,'#fff',skin==='pink'?'#ffb4da':'#92e8ff'):speech.id==='cart'?'#d1ffe9':'#fff9de';
    const w=Math.min(245,38+speech.text.length*17);
    u.rect(x-w/2,y-21,w,42,fill,19,border,3);
    c.beginPath();c.moveTo(x+w/2-38,y+19);c.lineTo(x+w/2-20,y+32);c.lineTo(x+w/2-19,y+19);
    c.fillStyle=fill;c.fill();c.strokeStyle=border;c.lineWidth=3;c.stroke();
    u.text(speech.text,x,y,17,'#50280f',w-32);
  }

  feedback(){
    const u=this.u;
    if(!this.message||u.now>=this.message.until)return;
    const w=clamp(38+this.message.text.length*19,150,708);
    u.rect(640-w/2,204,w,40,u.gradient(204,40,'#6c3719fa','#371c0cfa'),20,'#ffedbb',1);
    u.text(this.message.text,640,224,19,'#fff697',w-24);
  }

  // A tap dismisses the notice, but a drag over it still belongs to the field.
  gestures(notice?:{height:number;dismiss:()=>void}){
    const a=this.arena,cam=this.cam,canAim=this.mine;
    const area:[number,number,number,number,string]=notice
      ?[262,222,756,notice.height,'收起失败条件']:[0,0,1280,530,'拖动画面或点选目标'];
    this.u.drag(...area,(sx,sy)=>{
      const start=cam.x;
      let mode:'pan'|'aim'|undefined;
      return (x,y,done)=>{
        if(a.turn!==this.arena.turn||this.room?.phase!=='battle')return;
        const dx=x-sx,dy=y-sy;
        if(!mode&&Math.hypot(dx,dy)>8)mode=Math.abs(dx)>Math.abs(dy)||!canAim?'pan':'aim';
        if(mode==='pan'){
          cam.pan(a,start-dx);
          if(done&&nearHome(a.width,cam.x,followX(a,this.active.x)))cam.home();
          return;
        }
        if(notice&&!mode&&done)return notice.dismiss();
        if(!canAim||!this.mine||(!mode&&!done))return;
        const px=x+this.camera;
        if(!mode&&!this.flying){
          const near=a.targets.filter(t=>visibleUnit(t,a,this.selfId))
            .map(t=>({t,dist:Math.hypot(t.x-px,t.y-y)}))
            .filter(({t,dist})=>dist<=Math.max(52,t.radius+12)||Math.abs(t.x-px)<55&&
              Math.abs(y-(t.kind==='boss'||t.kind==='enemy'?ground+28:this.tagY(t)))<22)
            .sort((v,w)=>v.dist-w.dist)[0];
          if(near){this.choose(near.t.id);return;}
        }
        const horizontal=px-this.self.x;
        this.target='';this.marker=undefined;
        this.sight.set(Math.round(Math.atan2(Math.max(0,ground-42-y),Math.abs(horizontal))*180/Math.PI),horizontal>0?1:-1);
      };
    },notice?.dismiss??(()=>cam.home()));
  }

  private choose(id:string,clicked=true){
    const a=this.arena;
    const target = a.targets.find(t => t.id === id);
    let predicted = aim(a, id);
    if (predicted && this.pattern.fork && comboAngles(this.self.weapon, predicted.angle, this.pattern)[0] !== predicted.angle) {
      const angle = comboAngles(this.self.weapon, predicted.angle, this.pattern)[0]!;
      const direction = predicted.direction;
      let power = -1;
      for (let i = 0; i <= 100; i++) {
        if (trajectory(a, angle, i, direction).hit === id && (power === -1 || Math.abs(i - predicted.power) < Math.abs(power - predicted.power))) power = i;
      }
      if (power === -1) predicted = null;
      else predicted = { angle, direction, power };
    }
    this.target = id;

    if(!predicted){
      this.marker=undefined;
      if(clicked)this.message={text:target?.kind==='plate'?'请用左右移动键踏上光板':'无法直接瞄准，尝试先移动',until:this.u.now+1800};
      return;
    }
    this.sight.set(predicted.angle,predicted.direction);
    this.sight.angle=predicted.angle;this.sight.direction=predicted.direction;
    const valid=(power:number)=>trajectory(a,predicted.angle,power,predicted.direction).hit===id;
    let low=predicted.power,high=low;
    while(low>0&&valid(low-1))low--;
    while(high<100&&valid(high+1))high++;
    this.marker={low,high,power:predicted.power,seq:a.seq,angle:predicted.angle,direction:predicted.direction};
  }

  private sprite(path: string, x: number, y: number, w: number, h: number, flip = false, anchor = 1) {
    const img = this.u.art.image(path);
    if (!img?.width) return;
    const scale = Math.min(w / img.width, h / img.height);
    const width = img.width * scale, height = img.height * scale;
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    if (flip) c.scale(-1, 1);
    c.drawImage(img, -width / 2, -height * anchor, width, height);
    c.restore();
  }

  private oval(x: number, y: number, w: number, h: number, fill: string | CanvasGradient, stroke = '', width = 2) {
    const c = this.ctx;
    c.beginPath(); c.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
    c.fillStyle = fill;
    c.fill();
    if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
  }

  private label(value: string, x: number, y: number, size: number, fill = '#fff9dd', outline = '#41200d', max = 268) {
    const c = this.ctx;
    c.font = '900 ' + size + 'px "PingFang SC", "Microsoft YaHei", system-ui, "DejaVu Sans", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = Math.max(3.5, size * .2);
    c.strokeStyle = outline;
    c.strokeText(value, x, y, max);
    c.fillStyle = fill;
    c.fillText(value, x, y, max);
  }

  private glow(x: number, y: number, width: number, color: string) {
    const g = this.ctx.createRadialGradient(x, y, 0, x, y, width);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    this.oval(x, y, width, width, g);
  }

  private environment(a: Arena, now: number) {
    const c = this.ctx;
    const pulse = this.reduced ? 0 : Math.sin(now / 480);
    const boss=a.targets.find(t=>t.kind==='boss'&&t.hp>0);
    if(boss){
      const urgent=!!this.self.hp && inDanger(a,this.self.x);
      dangerZone(c,boss.x,pulse,urgent);
      if(urgent && !this.playback){
        const x=clamp(this.self.x,113,a.width-113),y=ground-236;
        c.save();
        c.fillStyle='#b21d15ed';
        c.beginPath();this.u.rounded(x-105,y-15,210,30,12);c.fill();
        this.label('近身绝击！立即撤出红圈',x,y,19,'#fff0ba','#821912');
        c.restore();
      }
    }
    // Region attacks are locked to the telegraphed world coordinate. The
    // character can leave the zone without moving its warning marker.
    for (const intent of a.intents) {
      if (!intent.radius && !intent.all) continue;
      if (isMeadow(a)) {
        // The bell hits the party wherever they stand. Only the dew pool can be dodged.
        if (intent.all) continue;
        const x=intent.x, r=intent.radius;
        c.save();
        c.beginPath();
        c.ellipse(x, ground-3, r, 12+2*pulse, 0, 0, Math.PI*2);
        c.fillStyle='#039cd870'; c.fill();
        c.strokeStyle='#075c8a'; c.lineWidth=5; c.stroke();
        c.strokeStyle='#a5ffff'; c.lineWidth=2; c.stroke();
        for(const edge of [x-r,x+r]) {
          const y=ground-20-3*pulse;
          c.beginPath(); c.moveTo(edge,y-15);
          c.bezierCurveTo(edge-25,y+14,edge+25,y+14,edge,y-15);
          c.fillStyle='#008ddd'; c.fill(); c.strokeStyle='#d9ffff'; c.stroke();
        }
        c.restore();
        continue;
      }
      const width = intent.all ? 1280 : intent.radius * 2;
      const x = intent.all ? this.camera : intent.x - intent.radius;
      const g = c.createLinearGradient(0, 386, 0, ground + 6);
      g.addColorStop(0, '#ff310000');
      g.addColorStop(1, '#fa31069a');
      c.fillStyle = g;
      c.fillRect(x, 386, width, ground - 380);
      c.fillStyle = '#ff5030';
      c.fillRect(x, ground - 2, width, 6);
      for (let dx = 0; dx < width - 8; dx += 15) c.fillRect(x + dx, ground + 4, 8, 4);
      c.strokeStyle = '#ff4d22'; c.lineWidth = 3;
      c.beginPath();
      for (const edge of [x, x + width]) {
        c.moveTo(edge, ground); c.lineTo(edge, ground - 66);
        c.lineTo(edge - 7, ground - 55); c.moveTo(edge, ground - 66); c.lineTo(edge + 7, ground - 55);
      }
      c.stroke();
    }
    if (a.stage === 1 && this.art === '01' && a.progress) this.sprite('skill/03', a.origin + 525, ground, 58, 58);
    const route = dungeons[this.region]!.route;
    if (a.stage===2 && route?.guest && a.round%3===1) {
      const guest=dungeons.find(d=>d.art===route.guest)!;
      this.glow(a.origin+100,198,54,'#6ddfffbf');
      this.sprite(guest.art==='02'?'boss/02-night':'boss/'+guest.art,a.origin+100,221,80,80,true);
      this.label(guest.boss+'援护',a.origin+100,235,16,'#99fffe');
    }
    if (a.stage===1 && route?.trial==='relay') {
      this.sprite('offhand/02',a.origin+350,ground-60,90,90);
      this.label('星舟 '+a.durability,a.origin+350,ground-48,18,'#a2f8ff');
    }
    if (a.stage === 2 && this.art === '02' && a.progress<3) {
      const cart: Target = { id: 'cart', name: '蒸汽车长', x: this.cartX(a.progress), y: ground - 68,
        kind: 'enemy', hp: a.durability, maxHp: 90, lit: false, radius: 55, burn: 0 };
      const moving = this.playback?.actions.find(t => t.action.kind === 'mechanism' && t.action.source === 'cart' && now >= t.start && now < t.end);
      if (moving) cart.x += 223 * clamp((now - moving.start) / moving.action.duration);
      // The rails are on the raised rear platform. Separate the cart and the
      // first seat visually even when their world x coordinates coincide.
      c.save();
      c.lineWidth = 8; c.lineCap = 'round';
      c.beginPath(); c.moveTo(cart.x - 80, ground - 94); c.lineTo(cart.x + 80, ground - 94);
      c.strokeStyle = '#512407'; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#fed470'; c.stroke();
      c.translate(0, -95);
      this.artboard.enemy(a, cart, this.art, this.cue('cart', now), now, this.reduced);
      c.restore();
      this.label('耐久 ' + a.durability, cart.x, ground - 248, 18, '#fff6a4');
    }
    if (a.stage === 2 && this.art === '06' && a.round<=6) {
      const hit = this.cue('ship', now).kind === 'hit';
      this.label('船体 ' + a.durability, a.origin + 544, ground - 28, hit ? 26 : 19, hit ? '#ff9968' : '#fffcac');
    }
    if (this.reduced) return;
    // Faint drifting motes keep the foreground legible even over a dark stage.
    for (let i = 1; i <= 18; i++) {
      const x = this.camera + (i * 307 + now / 64) % 1280;
      const y = 124 + (i * 79 + now / 109) % 350;
      this.oval(x, y, 2, 2, i % 2 ? '#fff9bb8a' : '#bcffffaa');
    }
  }

  private tagY(t: Target) {
    if (t.kind === 'ground' || t.kind === 'plate') return ground - 72;
    if (t.kind === 'boss') return ground - (t.stance === undefined ? 298 : 257);
    return t.y - t.radius - 23;
  }

  private healthBar(unit: Player | Target, x: number, y: number) {
    const c = this.ctx;
    const enemy = 'kind' in unit;
    const color = enemy || (this.arena.duel && unit.id!==this.selfId) ? '#ff3926' : unit.id === this.selfId ? '#52ed46' : '#29a5ff';
    const width = enemy && unit.kind === 'boss' ? 94 : 68;
    const left = x-width/2, top = y+5;
    c.save();
    c.fillStyle = '#351709';
    c.fillRect(left-3,top-3,width+6,13);
    c.strokeStyle = '#ffd499';
    c.lineWidth = 1;
    c.strokeRect(left-1.5,top-1.5,width+3,10);
    c.fillStyle = color;
    c.fillRect(left,top,width*hpFraction(unit),7);
    c.fillStyle = '#ffffff77';
    c.fillRect(left,top,width*hpFraction(unit),2);
    c.restore();
  }

  private drawTarget(t: Target, now: number) {
    const walk = this.playback?.actions.find(e=>e.action.kind==='move' && e.action.source===t.id && now>=e.start && now<e.end);
    if (walk?.action.from && walk.action.to) {
      const {from,to} = walk.action;
      t = {...t, x:from.x+(to.x-from.x)*clamp((now-walk.start)/(walk.end-walk.start))};
    }
    const c = this.ctx;
    const selected = t.id === this.target;
    const pulse = this.reduced ? 0 : Math.sin(now / 220);
    const r = t.radius, x = t.x, y = t.y;
    const boss = t.kind === 'boss';
    const unit = boss || t.kind === 'enemy';
    const tag = this.tagY(t);
    c.save();
    if(t.id==='ridge') {
      this.oval(x,ground,r*1.24,11,'#2b172476');
      c.save(); c.translate(x,y); c.scale(r,r);
      for(const side of [-1,1,0]){
        c.save(); c.translate(side*.55,.97); c.rotate(side*.32); c.scale(side?.68:1,side?.68:1);
        c.beginPath(); c.moveTo(-.52,0); c.lineTo(-.65,-1.37); c.lineTo(.06,-2.03);
        c.lineTo(.62,-1.42); c.lineTo(.53,0); c.closePath();
        const ice=c.createLinearGradient(0,-2.03,0,0);
        ice.addColorStop(0,'#eeffff'); ice.addColorStop(.3,'#43c6e8'); ice.addColorStop(1,'#423496');
        c.fillStyle=ice; c.fill(); c.lineWidth=.08; c.strokeStyle='#302567'; c.stroke();
        c.beginPath(); c.moveTo(-.6,-1.36); c.lineTo(.06,-1.04); c.lineTo(.06,-.09);
        c.fillStyle='#80fff673'; c.fill(); c.lineWidth=.05; c.strokeStyle='#e1fffe'; c.stroke();
        c.restore();
      }
      c.restore();
    } else if (unit) {
      const cue = this.cue(t.id, now);
      if(t.poison && t.hp>0) this.label('毒 −'+t.poison.amount+' ×'+t.poison.left,t.x,this.tagY(t)+28,17,'#ffd4ff','#481061');
      if (!t.hp && t.maxHp > 0 && cue.kind !== 'dead' && cue.kind !== 'hit') { c.restore(); return; }
      this.artboard.enemy(this.arena, t, this.art, cue, now, this.reduced);
      const guarded = boss && t.guarded;
      if (guarded) {
        this.oval(x, ground - 128, 144, 133, '#57c7fd31', '#8cf6ff', 4);
        this.sprite('skill/04', x, ground - 34, 50, 50);
      }
      if(boss && !this.playback){
        c.fillStyle='#73190ce6';
        c.beginPath();this.u.rounded(x-74,ground-29,148,26,11);c.fill();
        this.label('近身绝击 · 1.5 距',x,ground-16,16,'#fff6bb','#791610');
      }
      this.healthBar(t,x,ground);
      if (t.stance === 0) this.label('已压制', x, tag + 22, 16, '#91fbff');
      if (t.burn) this.label('灼烧 ' + t.burn, x, tag + 25, 17, '#ff9340');
    } else if (t.kind === 'ground' || t.kind === 'plate') {
      const plate = t.kind === 'plate';
      const highlight = t.lit ? '#fff130' : '#91e4ff';
      const beam = c.createLinearGradient(0, y - 70, 0, y + 8);
      beam.addColorStop(0, 'transparent');
      beam.addColorStop(1, highlight + 'c9');
      c.fillStyle = beam;
      c.fillRect(x - r, y - 70, r * 2, 76);
      this.oval(x, y, r, plate ? 8 : 13, plate ? '#457ab0' : '#65311c', highlight, 4);
      this.oval(x, y, r * .8, 6, t.lit ? '#fbd51a' : '#75dbfc', '#fffbc1');
      if (!plate) {
        c.save();
        c.translate(x, y - 11);
        for (const sign of [-1, 1]) {
          c.save(); c.scale(sign, 1); c.rotate(-.63);
          this.oval(16, 0, 20, 9, t.id === 'left' ? '#9dd613' : '#ffbf17', '#6c4401');
          c.restore();
        }
        c.restore();
      }
    } else {
      const cy = y + 2 * pulse;
      if (t.lit) this.glow(x, cy, r * 1.65, '#ffde35e6');
      const g = c.createLinearGradient(x, y - r, x, y + r);
      g.addColorStop(0, '#fffcc6'); g.addColorStop(.17, '#f8b827');
      g.addColorStop(.7, '#9b500e'); g.addColorStop(1, '#ffd754');
      this.oval(x, cy, r * .88, r * .88, g, '#854508', 3);
      this.oval(x, cy, r * .74, r * .74, t.lit ? '#93184d' : '#21518a', '#fff3bc');
      if (t.name.includes('方边')) {
        c.lineWidth = 4; c.strokeStyle = '#ffe492';
        c.strokeRect(x - r * .62, cy - r * .62, r * 1.24, r * 1.24);
      }
      const icon = this.mechanism(t);
      if (icon.length > 1) {
        c.save();
        c.beginPath(); c.arc(x, cy, r * .725, 0, 7); c.clip();
        this.sprite(icon, x, cy, r * 1.55, r * 1.55, false, .5);
        c.restore();
      } else this.label(icon, x, cy, 43, '#fff5a2');
    }
    if (selected || t.lit) {
      const radius = r + (boss ? 7 : 1);
      if (t.kind !== 'ground' && t.kind !== 'plate') {
        c.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          c.beginPath(); c.arc(x, y, radius + pulse * 2, i * Math.PI / 2 + .4, i * Math.PI / 2 + 1.12);
          c.lineWidth = 7; c.strokeStyle = '#694411b0'; c.stroke();
          c.lineWidth = 4; c.strokeStyle = selected ? '#7affff' : '#fff549'; c.stroke();
        }
      }
      if (tag > 197) this.label('▼', x, tag - 28 + pulse * 4, 25, selected ? '#7affff' : '#fff14d', '#633813');
    }
    if (unit) this.label(t.name, x, ground + 28, 18, t.guard?'#fff4b2':'#ff5441', '#2b0804', 128);
    else if (t.kind !== 'plate') this.label(t.name, clamp(x, 72, this.arena.width - 72), tag < 170 ? y + r + 21 : tag, 21, t.lit ? '#fff66b' : '#fff', '#41200d', 130);
    c.restore();
  }

  private mechanism(t: Target) {
    if (t.name.includes('月牙')) return '☾';
    if (t.name.includes('根')) return t.name.includes('花') ? '✿' : 'offhand/02';
    if (t.name.includes('羽')) return t.name.includes('收拢') ? '✧' : '≋';
    if (t.name.includes('鳍')) return t.name.includes('缺口') ? '◓' : '◉';
    if (t.name.includes('锁') || t.name.includes('笼')) return 'ui/lock';
    if (t.name.includes('铃')) return 'ui/bell';
    if (t.name.includes('灯')) return 'ui/lantern';
    if (t.name.includes('罐')) return 'ui/hourglass';
    if (t.name.includes('修理')) return 'skill/03';
    if (t.name.includes('夹')) return 'mob/06';
    if (t.name.includes('叶')) return 'offhand/02';
    if (t.name.includes('筐')) return t.id === 'left' ? '●' : '▲';
    if (t.name.includes('台')) return t.id === 'left' ? '♪' : '♫';
    if (t.name.includes('扣')) return 'ui/lock';
    return ['☾', '◆', '✶'][Number(t.id.slice(-1))] ?? '✦';
  }

  private drawPlayer(p: Player, actor: boolean, now: number) {
    const rival=!!this.arena.duel && p.id!==this.selfId;
    if(rival && p.hidden) return;
    const crawling = this.move?.id === p.id ? this.move : undefined;
    const step = crawling ? crawlProgress(crawling, now) : 1;
    const walking = !this.reduced && crawling && step<1 && crawling.to!==crawling.from;
    let x = crawling ? crawlX(crawling, step) : p.x;
    // Cull before saving state. Otherwise the frame's restore pops the player
    // state instead of undoing the camera translation. Flights own their path.
    if (!this.playback && Math.abs(x - this.camera - 640) > 960) return;
    const c = this.ctx;
    const bob = this.reduced ? 0 : Math.sin(now / 390);
    const cue = this.cue(p.id, now);
    c.save();
    if (cue.kind === 'dead') {
      c.globalAlpha = 1 - cue.t;
      this.u.art.avatar(c, p.look ?? presetLook(p.outfit), { x: clamp(p.x - 40, 55, this.arena.width - 90), y: ground,
        pose: 'prone', height: 60, hurt: 1, right: p.facing === 1 });
      c.restore();
      return;
    }
    if (!p.hp) {
      const y = 345 + bob * 9;
      this.glow(p.x, y, 60, '#8bfcff');
      c.globalAlpha = .67;
      this.u.art.avatar(c, p.look ?? presetLook(p.outfit), { x: p.x, y: y + 44, height: 70.4, pose: 'stand', time: this.reduced ? 0 : now, spirit: true });
      if (p.pet) this.artboard.pet(p, p.x + 40, y + 10, 1, 34, { kind: 'idle', t: 0 }, now, this.reduced);
      c.restore();
      this.label(p.name, p.x, y + 50, 16, '#a7f6ff', '#09284e', 94);
      return;
    }
    const flight=this.playback?.actions.find(e=>e.action.source===p.id && e.action.flight);
    const route=flight?.action.flight;
    const u=flight ? clamp((now-flight.start)/(flight.end-flight.start)) : 0;
    let lift=0;
    if (route && flight) {
      const path=route.path, pos=u*(path.length-1);
      const index=Math.min(path.length-2,Math.floor(pos)), from=path[index]!, to=path[index+1]!;
      const xx=from.x+(to.x-from.x)*(pos-index), yy=from.y+(to.y-from.y)*(pos-index);
      if (u<1 && u>0) {
        c.save();
        c.translate(xx,yy);
        c.rotate(Math.atan2(to.y-from.y,to.x-from.x));
        c.shadowBlur=11; c.shadowColor='#58ddff';
        c.fillStyle='#fffef1'; c.strokeStyle='#1c669c'; c.lineWidth=2;
        c.beginPath(); c.moveTo(25,0); c.lineTo(-20,-15); c.lineTo(-11,0); c.lineTo(-20,15); c.closePath(); c.fill(); c.stroke();
        c.fillStyle='#6fd6ff'; c.beginPath(); c.moveTo(-11,0); c.lineTo(22,0); c.lineTo(-13,8); c.fill();
        c.restore();
      }
      // The character follows only a confirmed landing. On wall contact slide vertically.
      if (route.hit && (u===1 || (route.wallIndex !== undefined && pos>=route.wallIndex))) {
        x=flight.action.to!.x;
        lift=ground-yy;
      }
    }
    const shot = this.replay?.shot;
    const currentShot = this.replay && shot?.playerId === p.id && now >= this.replay.start && now < this.replay.impact;
    const wave=this.replay && currentShot ? currentWave(this.replay,now) : undefined;
    const dir = currentShot ? shot!.direction : actor && this.mine ? this.direction : p.facing;
    const angle=currentShot?shot!.angle:actor&&this.mine?this.centerAngle:p.lastAim?.angle??38;
    const group = this.arena.players.filter(o => o.hp && Math.abs(p.x - o.x) < 150 && o.id !== this.active.id);
    const nearby = Math.abs(this.active.x - p.x) < 104;
    const offset = actor ? 0 : (nearby ? 37 : 0) + Math.max(0, group.findIndex(o => o.id === p.id)) * 13;
    const y = ground - offset - lift;
    // Keep the face anchored to the hit point even at the arena edges.
    const aiming = actor && this.mine;
    if (aiming) drawAimFan(c, { x, y: y - 42 }, dir, centerAngleRange(this.self.weapon, this.pattern), this.centerAngle, this.arena.width);
    c.save();
    if (p.hidden) c.globalAlpha *= .52;
    const charge = actor && this.charging;
    if (p.shield || p.ward || p.barrier || p.rooted || p.protection) {
      this.oval(x + playerLayout(x, dir, this.arena.width).center, y - 35, 68, 46, '#38affc54', '#bdffff', 3);
    }
    const strength=this.power/100;
    if (!actor && this.arena.players.some(o => o.id === this.active.id && Math.abs(o.x - x) < 35)) c.globalAlpha *= .62;
    if (p.rage>=100) rageAura(c,x+playerLayout(x,dir,this.arena.width).center,y,this.reduced?0:now);
    if (p.pet) {
      const petCue: ArtCue = cue.kind === 'hit' || cue.kind === 'heal' ? cue :
        step < 1 ? { kind: 'move', t: step } : { kind: 'idle', t: 0 };
      this.artboard.pet(p, clamp(x - dir * 83, 34, this.arena.width - 34), y - 115,
        dir, actor ? 60 : 39, petCue, now, this.reduced);
    }
    const weapon: ArtCue = charge ? { kind: 'charge', t: strength } : {...cue};
    weapon.angle=angle;
    this.playerArt.draw(c, p, x, y, dir, actor, weapon, {
      time: this.reduced ? 0 : now, charge: charge ? strength : 0, walk: walking ? step : undefined,
      hurt: cue.kind === 'hit' ? 1 - cue.t : 0,
      fire: wave && !this.reduced ? clamp(1 - wave.elapsed / 260) : 0,
      aim: actor ? angle / 90 : 0, guard: p.shield || p.protection || p.barrier || p.ward ? 1 : 0,
      victory: this.arena.status === 'won' && (!this.arena.duel || this.arena.duel.winner===p.id) ? 1 : 0,
    }, now, this.reduced, this.arena.width);
    c.restore();
    this.healthBar(p,x,y);
    if(this.arena.duel && !actor) this.label(p.name,clamp(x,76,this.arena.width-76),y-128,19,
      rival?'#ffd2ae':'#dbffef',rival?'#911b20':'#003858',150);
    if (actor) {
      const liftTag = aiming ? 46 : 0;
      this.label('▼', x, y - 124 - liftTag + bob * 4, 24, rival?'#ff7d78':'#32ceff', rival?'#8c092a':'#083f8a');
      this.label(p.name + (p.guide ? ' ✧' : ''), clamp(x, 73, this.arena.width - 90), y - 146 - liftTag, 20, rival?'#ffd2ae':'#eaffff', rival?'#911b20':'#003858', 150);
      if (aiming) {
        const cx = clamp(x-dir*27,48,this.arena.width-48);
        this.label('上回合 ' + (p.lastAim?.angle ?? 0) + '°', cx, y - 142, 16, '#fff', '#1d1518');
        c.beginPath();
        this.u.rounded(cx - 35, y - 129, 70, 37, 8);
        c.fillStyle = '#18141bd6'; c.fill();
        this.label(this.centerAngle + '°', cx, y - 111, 27, '#fff', '#100e0e');
      }
      if (p.poison) this.label('毒 −'+p.poison.amount+' ×'+p.poison.left,clamp(x + dir * 100, 50, this.arena.width - 122),y-164,17,'#f4c6ff','#4a1869');
      if (p.protection) this.label('反击盾 +' + p.protection + (this.arena.round > this.arena.phaseRound ? ' · 本轮' : ' · 下轮'), clamp(x + 128, 84, this.arena.width - 120), y - 191, 17, '#a5ffff', '#17416a');
    }
    c.restore();
  }

  // Optional assistance marks destinations separately from the straight angle indicator.
  private previewLandings() {
    const a = this.arena;
    const power = !this.charging&&this.band?this.band.power:this.power;
    const {centerAngle:angle,direction}=this;
    const key = [a.turn, a.seq, this.self.x, angle, power, direction, this.pattern.fork, this.flying].join('-');
    if (this.prediction !== key) {
      this.prediction = key;
      this.predicted = this.flying ? [planeRoute(a, angle, power, direction)]
        : comboAngles(this.self.weapon, angle, this.pattern).map(value => trajectory(a, value, power, direction));
    }
    for (const { path, hit, offMap } of this.predicted) {
      const end = path[path.length - 1];
      if (!end || offMap) continue;
      this.oval(end.x, end.y, 12, 12, '#fff4', hit ? '#acff29' : '#ffc24e', 4);
      if (this.flying) {
        const danger=hit && inDanger(a,end.x);
        this.label(danger?'危险 · 近身绝击':hit === 'wall' ? '沿墙落地' : hit ? '可落地' : '无法落地',
          clamp(end.x, 84, this.arena.width - 90), clamp(end.y - 26, 215, 475), 19, danger?'#ff8064':hit ? '#acff8b' : '#ffbe81');
      }
    }
  }

  private drawShot(replay: Replay, now: number) {
    const { shot, player, start, impact } = replay;
    if (now < start) return;
    if (now >= replay.end) { this.replay = undefined; return; }
    const bullets = shot.bullets;
    const flight = impact - start - bullets[bullets.length - 1]!.delay;
    this.artboard.volley(player, bullets, now - start, flight, this.reduced, shot.skill);
    const wave=currentWave(replay,now);
    if(wave.elapsed>=flight&&!wave.focus.offMap)replay.sounded=wave.index;
    if (now < impact) return;
    if (shot.critical && shot.damage) {
      const p = replay.track[replay.track.length - 1]!;
      this.label('暴击', clamp(p.x + 46, 75, this.arena.width - 120), clamp(p.y - 126, 182, 378), 31, '#ffee52', '#9e250a');
    }
  }

  private updateCamera(a: Arena, now: number) {
    const watched=a.players.find(p=>p.id===this.cam.watch);
    if(!watched||!watched.hp||!visibleUnit(watched,a,this.selfId))this.cam.watch='';
    const focus=this.cam.watch&&watched?watched:visibleUnit(this.active,a,this.selfId)?this.active:this.self;
    const move = this.move;
    let x = move?.id === focus.id ? crawlX(move,crawlProgress(move,now)) : focus.x;
    const replay = this.replay;
    const flight = this.playback?.actions.find(t => t.action.flight && t.start <= now && t.end >= now);
    let tracking = false;
    if (replay && replay.start <= now && replay.end > now && replay.track.length) {
      const duration = replay.impact - replay.start - replay.shot.bullets[replay.shot.bullets.length-1]!.delay;
      const wave=currentWave(replay,now);
      x=atProgress(wave.focus.path,wave.elapsed/duration);
      tracking = true;
    } else if (flight) {
      x = atProgress(flight.action.flight!.path,(now-flight.start)/(flight.end-flight.start));
      tracking = true;
    }

    const home=move?.id===focus.id?crawlX(move,crawlProgress(move,now)):focus.x;
    this.cam.update(a,home,now,tracking?x:undefined);
    return home;
  }
}
