import type {Arena,Player,Target} from '../assets/scripts/online/arena';
import {dungeons,dungeonFor,isFinal,isMeadow,sceneKey} from '../assets/scripts/online/arena-data';
import {ground,distanceUnit,screenWidth as W} from '../assets/scripts/online/arena-aim';
import type {Vectors} from './vectors';
import {scenery,followX,frameRatio,miniX,nearHome,viewportX,worldX} from './projection';
import {type Stage} from './ui';

// Positions are always in world units. Only the viewport moves, including
// while an incoming snapshot replaces the actors or a volley changes wave.
export class Camera {
  x=0;
  manual=false;
  watch='';
  private last?:number;
  pan(a:Arena,left:number){
    this.manual=true;this.watch='';
    this.x=viewportX(a.width,left+W/2);
  }
  home(){this.manual=false;this.watch='';}
  update(a:Arena,focus:number,now:number,tracking?:number){
    const home=followX(a,focus);
    const goal=tracking!==undefined
      ?tracking>=home+67&&tracking<=home+1160?home:followX(a,tracking,true)
      :this.watch?viewportX(a.width,focus):home;
    const step=this.last===undefined?a.width:Math.min(56,Math.max(0,now-this.last))*2.2;
    this.last=now;
    if(!this.manual)this.x+=Math.max(-step,Math.min(step,goal-this.x));
    this.x=viewportX(a.width,Math.round(this.x)+W/2);
  }
}

export function sceneBackground(u:Stage,a:Arena,left:number,layers:Vectors){
  const d=dungeonFor(a.dungeonId);
  const bg=sceneKey(d,a.stage,a.difficulty==='hard');
  const deck=d.deck[a.stage-1]!,y=Math.min(0,ground-deck),height=Math.max(720,Math.round(720*ground/deck));
  const c=u.c;
  if(isMeadow(a)){
    u.image(bg,-left,y,a.width,height,'fill');
  }else{
    // Adjacent plates reflect about their shared edge so the terrain meets
    // exactly. Keep landmarks and their numbers upright.
    const first=Math.floor(left/W);
    for(let n=first;n<=first+1&&n*W<a.width;n++){
      const x=n*W-left;
      c.save();c.translate(x,0);
      if(n%2){c.translate(W,0);c.scale(-1,1);}
      u.image(bg,0,y,W,height,'fill');
      c.restore();
      const region=dungeons.indexOf(d);
      const sun=c.createLinearGradient(0,0,0,510);
      sun.addColorStop(0,'#00000000');sun.addColorStop(.5,(n+region+a.stage)%2?'#ff995416':'#5c62ff14');
      sun.addColorStop(1,'#00000000');
      u.rect(x,0,W,510,sun,0);
      layers.draw('plate'+n,()=>scenery(region,n,isFinal(a)),x,0,1280,510);
    }
  }
  return u.art.image(bg);
}

export function visibleUnit(unit:Target|Player,a:Arena,self:string){
  if('kind' in unit)return unit.maxHp===0||unit.hp>0;
  return !(a.duel&&unit.id!==self&&unit.hidden);
}

export function minimap(u:Stage,a:Arena,cam:Camera,self:string,target:string,focus:number,bg?:HTMLImageElement){
  const x=16,y=44,w=206,h=60,c=u.c;
  const difficulty={easy:'简单',normal:'普通',hard:'困难'}[a.difficulty];
  const caption=a.duel?'星雪竞技场 · 1 对 1':difficulty+' · '+dungeonFor(a.dungeonId).stages[a.stage-1]!;
  u.rect(14,13,210,94,u.gradient(13,94,'#211524ac','#21130597'),8,'#ffecb368',1);
  u.text(caption,119,29,17,'#ffe8a0',199,'#38150088');
  c.save();c.translate(x,y);
  c.beginPath();c.rect(0,0,w,h);c.clip();
    if (bg?.width) {
      const tile = isMeadow(a)?w:miniX(a.width, W);
      c.save();
      c.globalAlpha = .65;
      c.drawImage(bg,0,0,tile,65);
      if (tile < w) {
        c.translate(tile*2,0);
        c.scale(-1,1);
        c.drawImage(bg,0,0,tile,65);
      }
      c.restore();
    }
    c.fillStyle = '#ffda78'; c.fillRect(0,46,w,1);
    for(let i=1;i<a.width/distanceUnit;i++) c.fillRect(miniX(a.width,i*distanceUnit),46,1,i%5 ? 4 : 8);
    for(const t of [...a.targets,...a.players]) {
      const friend = !('kind' in t);
      const rival = a.duel && friend && t.id!==self;
      if(!visibleUnit(t,a,self))continue;
      const enemy = !friend && (t.kind === 'boss' || t.kind === 'enemy');
      c.save();
      c.translate(miniX(a.width,t.x), friend || enemy ? 39 : 27);
      c.fillStyle = rival ? '#ff4146' : friend ? t.hp ? '#0ec5ff':'#87889b' : enemy ? '#ed3742' : t.lit ? '#ffcf00':'#ff9435';
      c.strokeStyle = '#fff'; c.lineWidth = friend || t.id === target ? 2 : 1;
      c.beginPath();
      if (friend) c.arc(0,0,3,0,7);
      else if (t.kind === 'boss') {
        c.moveTo(-4,3); c.lineTo(-5,-3); c.lineTo(-2,0); c.lineTo(0,-4);
        c.lineTo(2,0); c.lineTo(5,-3); c.lineTo(4,3); c.closePath();
      } else { c.rotate(Math.PI/4); c.rect(-2.5,-2.5,5,5); }
      c.fill(); c.stroke(); c.restore();
    }
  const frame=miniX(a.width,cam.x),edge=w*frameRatio(a.width);
  u.rect(0,0,frame,h,'#08080ca1',0);
  u.rect(frame+edge,0,w-frame-edge,h,'#08080ca1',0);
  u.rect(frame+1,1,edge-2,h-3,'#fffdea21',0,'#fff6b1',2);
  c.restore();
  u.drag(x-4,y-4,w+8,h+8,'拖动小地图',(start)=>{
    const turn=a.turn;
    const seek=(mx:number)=>cam.pan(a,worldX(a.width,(mx-x)/w)-W/2);
    seek(start);
    return (mx,_y,done)=>{
      if(turn!==a.turn)return;
      seek(mx);
      if(done&&nearHome(a.width,cam.x,followX(a,focus)))cam.home();
    };
  },()=>cam.home());
  const label=cam.manual||cam.watch?'归位':(a.width/distanceUnit)+' 距';
  u.rect(232,72,58,32,cam.manual||cam.watch?u.gradient(71,34,'#2fdac1','#16766c'):'#492f19de',16,'#ffe8a1',2);
  u.text(label,261,88,16,'#fff6bf',57,'#412503');
  u.hit(231,71,60,34,()=>cam.home(),'回到角色');
}
