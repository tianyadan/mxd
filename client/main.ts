import {mail} from './mail';
import {profile,settings,guide,forge,practice,versus} from './menus';
import {photo} from './town';
import {Session} from './session';
import {Stage,milk} from './ui';
import {lobby,login,gift} from './lobby';
import {bag} from './bag';
import {companions,orbs} from './items';
import {adventure,rooms,room} from './rooms';
import {farm} from './farm';
import {friends,quests} from './social';
import {Battle} from './battle';
import {GameTransport} from './transport';
import type {GameHost,Channel} from './platform';

function render(u:Stage,g:Session,fight:Battle){
  if(g.art)u.art=g.art;
  if(g.loading)return u.loading(g.loading,g.percent);
  if(g.error){
    u.frame(243,171,794,382,'暂时无法连接');
    u.text(g.error,640,313,27,'#ab452e',702);
    u.button('重试',506,399,268,76,()=>g.boot());
    return;
  }
  if(!g.state)return login(u,g);
  if(!g.state.profile.gender){
    u.background();u.frame(293,172,694,381,'选择角色');
    u.text('选好后，手机和网页会显示同一个角色',640,302);
    u.button('女角色',378,383,232,80,()=>g.edit({type:'chooseGender',gender:'female'}),'red');
    u.button('男角色',666,383,232,80,()=>g.edit({type:'chooseGender',gender:'male'}),'teal');
    return;
  }
  const r=g.state.room;
  if(!r||r.phase==='loading'||r.phase==='lobby')fight.reset();
  if(r?.phase==='loading')return u.loading('等待队友进入战场',r.seats.filter(s=>s.loaded).length/r.seats.length);
  if(r?.phase==='battle'||r?.phase==='result')return fight.draw(u,g);
  switch(g.panel){
    case 'profile':return profile(u,g);
    case 'settings':return settings(u,g);
    case 'guide':return guide(u,g);
    case 'mail':return mail(u,g);
    case 'forge':return forge(u,g);
    case 'practice':return practice(u,g);
    case 'versus':return versus(u,g);
    case 'photo':return photo(u,g);
    case 'home':return r?room(u,g):lobby(u,g);
    case 'market':return g.shop.draw(u,g);
    case 'bag':return bag(u,g);
    case 'pets':return companions(u,g);
    case 'orbs':return orbs(u,g);
    case 'gifts':return gift(u,g);
    case 'quests':return quests(u,g);
    case 'friends':return friends(u,g);
    case 'rooms':return rooms(u,g);
    case 'adventure':return adventure(u,g);
    case 'farm':return farm(u,g);
  }
}
export function mount(host:GameHost,channel:Channel,origin=''){
  const fight=new Battle();
  const stage=new Stage(host);
  const session=new Session(host,new GameTransport(channel),origin);
  host.onKey?.((key,down,repeat)=>{
    if(!down){stage.release(key===' '?'space':key.toLowerCase());return;}
    if(session.busy||session.loading||session.hidden)return;
    if(session.confirm){
      if(key==='Escape')session.confirm=undefined;
      return;
    }
    if(!session.state){if(key==='Enter'&&!repeat)session.login();return;}
    const r=session.state.room;
    if(session.panel==='farm')session.walk.step(key);
    if(!r&&session.panel==='home'&&key==='Enter'){session.open('friends',3);return;}
    if(r?.phase==='battle'){
      fight.key(stage,session,key,repeat);
    }else if(key==='Escape'){
      if(session.weaponPreview){session.weaponPreview=undefined;return;}
      if(session.panel==='bag'&&session.inventory.back())return;
      if(session.panel==='home')session.heroMenu=0;else session.show('home');
    }
  });
  function loop(){
    if(session.hidden)stage.cancelTouches();
    else if(Date.now()-stage.now>=1000/session.settings.fps-3){
      stage.begin();
      render(stage,session,fight);
      const choice=session.confirm;
      if(choice){
        stage.shade();stage.block();stage.frame(302,208,676,303,choice.title);
        stage.text(choice.message,640,324,26,'#673221',613);
        stage.button('取消',366,390,250,68,()=>session.confirm=undefined,'cream');
        stage.button('确定',663,390,250,68,()=>{session.confirm=undefined;choice.ok();},'teal');
      }
      if(session.busy)stage.block();
      if(session.notice && stage.now<session.until)stage.badge(session.notice,267,session.panel==='bag'?658:93,746,53,milk,24);
      stage.end(session.busy);
    }
    requestAnimationFrame(loop);
  }
  void session.boot();
  loop();
}
