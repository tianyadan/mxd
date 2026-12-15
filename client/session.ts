import {parseSettings,preferencesKey,type Preferences} from '../shared/preferences';
import {BagState} from './batch';
import type {WeaponPreview} from './weapon-preview';
import {Walker} from './farm';
import {bossFrames} from '../web/boss-fx';
import {mainArt} from '../web/weapon-forms';
import {Market} from './market';
import {MailDraft,type Delivery} from './mail';
import {CONTENT_VERSION,type Snapshot,type Command,type Input} from '../assets/scripts/online/protocol';
import {guardSprites} from '../assets/scripts/online/meadow';
import {dungeonFor,sceneKey,isMeadow,isFinal} from '../assets/scripts/online/arena-data';
import type {CatalogData,Letter} from '../assets/scripts/online/market';
import type {FarmBoard,FarmAction} from '../assets/scripts/online/farm';
import type {SocialData,SocialInput} from '../assets/scripts/online/social';
import type {ProfileAction} from '../assets/scripts/online/progression';
import type {QuestBoard} from '../assets/scripts/online/quests';
import type {Gender} from '../assets/scripts/online/look';
import type {ArtIndex} from '../shared/resources';
import type {GameHost,Transport} from './platform';
import {Artwork} from './art';
import type {AvatarExpression} from '../web/avatar-render';
import {receipt} from './transport';
const unauthorized=(e:unknown)=>!!e && (e as {status?:number}).status===401;


export type Panel='home'|'adventure'|'rooms'|'market'|'bag'|'farm'|'quests'|'friends'|'gifts'|'pets'|'orbs'|'settings'|'guide'|'photo'|'mail'|'forge'|'versus'|'profile'|'practice';
export class Session {
  state?:Snapshot;
  panel:Panel='home';
  market?:CatalogData;
  shop=new Market();
  inventory=new BagState();
  weaponPreview?:WeaponPreview;
  draft=new MailDraft();
  board?:FarmBoard;
  walk=new Walker();
  social?:SocialData & {mail?:Letter[]};
  quests?:QuestBoard;
  art?:Artwork;
  account='';
  password='';
  creating=false;
  remembered='';
  remember=false;
  pose:AvatarExpression='idle';
  heroMenu=0;
  pendingPhoto=false;
  readonly settings:Preferences;
  get effects(){return this.settings.quality!=='low';}
  configure(patch:Partial<Preferences>){
    Object.assign(this.settings,patch);
    try{this.host.setStorageSync?.(preferencesKey,JSON.stringify(this.settings));}catch{/* Session only. */}
  }
  private audio?:AudioContext;
  chime(from:number,to:number,duration:number,alert=false){
    const volume=alert?this.settings.alerts:this.settings.volume;
    if(!volume||this.hidden)return;
    try{
      const audio=this.audio??=this.host.audioContext?.();
      if(!audio)return;
      if(audio.state==='suspended')void audio.resume();
      const sound=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
      sound.frequency.setValueAtTime(from,t);
      sound.frequency.exponentialRampToValueAtTime(to,t+duration);
      gain.gain.setValueAtTime(.05*volume/100,t);
      gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
      sound.connect(gain);gain.connect(audio.destination);
      sound.start(t);sound.stop(t+duration);
    }catch{/* Device has no audio output. */}
  }
  scene=0;
  grade=0;
  invite='';
  confirm?:{title:string;message:string;ok:()=>void};
  ask(title:string,message:string,ok:()=>void){this.confirm={title,message,ok};}
  get useSaved(){return this.remember&&!this.creating&&this.account===this.remembered&&!!this.remembered&&!this.password;}
  toggleRemember(){
    this.remember=!this.remember;
    if(!this.remember&&this.remembered){
      this.remembered='';
      this.run(async()=>{await this.net.forget();});
    }
  }
  gender:Gender='female';
  busy=false;
  hidden=false;
  stamp=0;
  farmAt=0;
  percent=0;
  loading='';
  error='';
  notice='';
  until=0;
  page=0;
  pick=0;
  tab=0;
  private editing?:{value:string;save:(s:string)=>void};
  private unwatch?:()=>void;
  private generation=0;
  private syncing=false;
  private refreshTimer?:ReturnType<typeof setTimeout>;
  private scheduled=false;
  private pendingResume=false;
  constructor(readonly host:GameHost,readonly net:Transport,private artOverride:string) {
    let saved:unknown;
    try{saved=host.getStorageSync?.(preferencesKey);}catch{/* Storage disabled. */}
    this.settings=typeof saved==='string'?parseSettings(saved):{...parseSettings(null),fps:30};
    this.invite=host.invitation??'';
    const finish=({value}:{value:string})=>{
      const active=this.editing;this.editing=undefined;
      if(active)active.save(value??active.value);
    };
    host.onKeyboardInput(({value})=>{if(this.editing)this.editing.value=value;});
    host.onKeyboardConfirm(finish);host.onKeyboardComplete(finish);
    host.onHide(()=>{this.hidden=true;this.unwatch?.();this.art?.trim(2_000_000);});
    host.onShow(()=>{
      this.hidden=false;
      if(this.state){this.watch();this.sync(true);}
    });
    host.onMemoryWarning?.(()=>this.art?.trim(4_000_000));
  }
  keyboard(value:string,maxLength:number,save:(s:string)=>void){
    this.editing={value,save};
    this.host.showKeyboard({defaultValue:value,maxLength,multiple:false,confirmType:'done',confirmHold:false,
      fail:()=>{this.editing=undefined;this.toast('无法打开键盘，请重试');}});
  }
  toast(message:string){this.notice=message;this.until=Date.now()+2600;}
  async boot(){
    this.error='';this.loading='正在连接星轨';this.percent=.12;
    try{
      const [release,status]=await Promise.all([this.net.request<ArtIndex>('assets'),this.net.status()]);
      this.remembered=status.remembered??'';
      this.account=this.remembered;this.remember=!!this.remembered;
      const origin=this.artOverride||release.origin||this.net.origin;
      if(!/^https?:\/\/[a-z0-9.:[\]-]+$/i.test(origin))throw Error('美术服务地址无效');
      this.art=new Artwork(this.host,{...release,origin});
      if(status.authenticated){
        try{
          await this.accept(await this.net.resume());this.watch();this.checkInvite();return;
        }catch(e){if(!unauthorized(e))throw e;}
      }
      this.loading='准备登录画面';
      await this.art.prepare(['sky-garden','logo','summer-friends','ui/orange','ui/teal','ui/cream','pet/01'],
        (n,total)=>this.percent=.15+.85*n/total);
      if(!this.art.image('sky-garden'))throw Error('未能加载美术资源，请检查资源地址');
    }catch(e){this.error=e instanceof Error?e.message:'游戏连接失败';this.art=undefined;}
    finally{this.loading='';}
  }
  checkInvite(){
    const code=this.invite;this.invite='';
    if(code&&!this.state?.room)this.ask('房间邀请','加入房间 '+code+' ？',()=>this.join(code));
  }
  join(code:string){
    const send=(password:string)=>this.command({type:'join',code,password});
    if(this.state?.rooms.find(v=>v.code===code)?.locked)this.keyboard('',16,send);
    else send('');
  }
  login(){
    if(!this.account.trim()||(!this.password&&!this.useSaved))return this.toast('请填写角色名和密码');
    this.run(async()=>{
      const save=this.remember&&!this.creating;
      const s=await this.net.enter(this.creating?'register':'login',this.account.trim(),this.password,this.gender,save,this.useSaved);
      this.remembered=save?s.profile.name:'';this.remember=save;
      this.password='';this.creating=false;
      this.show('home');
      await this.accept(s);
      this.watch();this.checkInvite();
    });
  }
  changeGender(bound:boolean){
    const s=this.state!,target=s.profile.gender==='female'?'male':'female';
    this.run(async()=>{
      await this.net.command(this.envelope({type:'edit',action:{type:'changeGender',bound,target},profileKey:s.profileKey}));
      this.remembered='';this.reset();this.toast('性别已更新，请重新登录');
    });
  }
  exit(){
    this.run(async()=>{try{await this.net.logout();}finally{this.reset();}});
  }
  private reset(){
    clearTimeout(this.refreshTimer);
    this.generation++;this.unwatch?.();this.state=undefined;this.board=undefined;
    this.social=undefined;this.quests=undefined;this.market=undefined;this.password='';
    this.loading='';this.scheduled=false;this.pendingResume=false;
    this.draft=new MailDraft();
    this.shop=new Market();this.pose='idle';this.heroMenu=0;this.confirm=undefined;this.grade=this.scene=0;
    this.account=this.remembered;this.remember=!!this.remembered;
    this.editing=undefined;this.show('home');
  }
  private watch(){
    this.unwatch?.();
    if(!this.hidden)this.unwatch=this.net.subscribe(()=>this.sync());
  }
  private fail(e:unknown) {
    if(unauthorized(e)){
      if(!this.state&&this.useSaved){this.remembered='';this.remember=false;}
      if(this.state)this.reset();
    }
    this.toast(e instanceof Error?e.message:'连接异常，请重试');
  }
  get elapsed(){return Math.max(0,Date.now()-this.stamp);}
  get remaining(){
    const room=this.state?.room;
    return room?Math.max(0,room.remainingMs-(room.chargingId?0:Math.max(0,this.elapsed-room.playbackMs))):0;
  }
  private async accept(s:Snapshot){
    const previous=this.state?.room;
    this.state=s;this.stamp=Date.now();
    const r=s.room;
    if(r?.code!==previous?.code||r?.phase!==previous?.phase){this.confirm=undefined;this.show('home');}
    if(!r)return;
    if(r.phase==='loading' && !r.seats.find(seat=>seat.id===s.self)?.loaded){
      const token=r.token;
      const d=dungeonFor(r.dungeon),stage={dungeonId:r.dungeon,stage:r.stage};
      const units=r.duel?[]:isMeadow(stage)?guardSprites:isFinal(stage)
        ?['boss/'+d.art+(d.art==='02'?'-night':''),...bossFrames(d.art)]:['mob/'+d.art];
      const names=[sceneKey(d,r.stage,r.difficulty==='hard'),...units,
        'ui/fire','ui/fire-down','ui/ultimate','ui/settings',
        ...r.seats.flatMap(seat=>[...this.art!.avatarFiles(seat.look,'prone'),
          mainArt(seat.weapon,seat.form),mainArt(seat.weapon,seat.form,true),...(seat.pet?['pet/'+seat.pet]:[])])];
      this.loading='正在进入战场';this.percent=0;
      try{
        await this.art!.prepare(names,(n,total)=>this.percent=n/total);
        if(this.state?.room?.token!==token)return;
        if(!this.art!.image(names[0]!))throw Error('地图读取失败，正在重试');
        await this.accept(await this.net.command(this.envelope({type:'loaded',token})));
        this.art?.image('stage/fury-dawn');
      } finally {this.loading='';}
    }
    if(r.phase==='battle'||r.phase==='result'){
      clearTimeout(this.refreshTimer);
      const wait=r.playbackMs||r.board?.introMs||r.remainingMs;
      if(wait>0)this.refreshTimer=setTimeout(()=>this.sync(),wait+120);
    }
  }
  private envelope(command:Command){
    const room=this.state?.room;
    return {nonce:receipt(),command,version:CONTENT_VERSION,room:room?.code??'',revision:room?.revision??0};
  }
  // Ignore delayed poll results when a user command has started in the meantime.
  async sync(resume=false){
    if(!this.state||this.hidden)return;
    if(this.busy||this.syncing){
      this.pendingResume ||= resume;this.scheduled=true;return;
    }
    this.syncing=true;
    const generation=this.generation;
    try{
      const s=await (resume?this.net.resume():this.net.state());
      if(this.generation===generation)await this.accept(s);
      if(this.generation===generation && (this.panel==='friends'||this.panel==='mail')){
        const social=await this.net.request<SocialData>('social',{});
        if(generation===this.generation)this.social={...social,search:this.social?.search};
      }
    }catch(e){if(generation===this.generation)this.fail(e);}
    finally{this.syncing=false;this.drain();}
  }
  private drain(){
    if(this.scheduled&&!this.busy&&!this.syncing){
      this.scheduled=false;const resume=this.pendingResume;this.pendingResume=false;
      void this.sync(resume);
    }
  }
  async run(fn:()=>Promise<void>){
    if(this.busy||this.loading)return;
    this.busy=true;this.generation++;
    try{await fn();}
    catch(e){this.fail(e);if(this.state)this.scheduled=true;}
    finally{this.busy=false;this.drain();}
  }
  command(command:Command,done?:()=>void){
    return this.run(async()=>{
      await this.accept(await this.net.command(this.envelope(command)));
      done?.();
    });
  }
  play(input:Input){
    const r=this.state?.room;
    if(r)this.command({type:'play',token:r.token,input});
  }
  edit(action:ProfileAction,message='已保存'){
    this.command({type:'edit',action,profileKey:this.state!.profileKey},()=>this.toast(message));
  }
  show(panel:Panel){
    if(this.panel==='bag')this.inventory=new BagState();
    this.weaponPreview=undefined;
    this.panel=panel;this.heroMenu=0;this.until=0;this.page=this.pick=this.tab=0;
  }
  open(panel:Panel,tab=0){
    this.run(async()=>{
      const refreshGuide=panel==='guide'&&(!this.market||this.market.revision!==this.state?.marketRevision);
      if(panel==='market'||panel==='bag'||panel==='mail'||refreshGuide)this.market=await this.net.request('market');
      if(panel==='quests')this.quests=await this.net.request('quests');
      if(panel==='friends'||panel==='mail')this.social=await this.net.request('social',{});
      if(panel==='farm'){
        this.walk=new Walker();
        this.board=await this.net.request('farm',{});this.farmAt=Date.now();
      }
      if(panel==='market')this.shop=new Market();
      this.show(panel);this.tab=tab;
    });
  }
  farm(action?:FarmAction,owner=this.board!.owner){
    this.run(async()=>{
      this.board=await this.net.request<FarmBoard>('farm',action?
        {action,owner,nonce:receipt(),revision:this.board!.revision}:{owner});
      this.farmAt=Date.now();if(this.board.message)this.toast(this.board.message);
      if(action)await this.accept(await this.net.state());
    });
  }
  friends(input:SocialInput){
    this.run(async()=>{this.social=await this.net.request<SocialData>('social',input);});
  }
  sendLetter(letter:Delivery){
    const content=JSON.stringify(letter);
    if(this.draft.delivery?.content!==content)this.draft.delivery={content,nonce:receipt()};
    const nonce=this.draft.delivery.nonce;
    this.run(async()=>{
      this.social=await this.net.request('social',{type:'sendMail',nonce,...letter});
      this.draft=new MailDraft();
      this.show('mail');this.toast('已寄出');
      if(letter.attachments.length)await this.accept(await this.net.state());
    });
  }
  letter(action:{type:'claimAll'}|{type:'read'|'claim'|'delete';id:string}){
    this.run(async()=>{
      this.social=await this.net.request('social',action);
      if(action.type.startsWith('claim'))await this.accept(await this.net.state());
    });
  }
  redeem(code:string){
    this.run(async()=>{
      await this.net.request('redeem',{code});
      await this.accept(await this.net.state());this.toast('兑换成功，奖励已发放');
    });
  }
}
