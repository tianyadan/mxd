import type {GameHost,Control,Field,Touch} from './platform';
import type {Artwork} from './art';
import type {Look} from '../assets/scripts/online/look';
import type {Motion} from '../web/avatar-render';

export const ink='#60321d',gold='#fff09e',milk='#fff9de';
export type Action=()=>void;

type Release=(cancelled:boolean)=>void;
type Drag=(x:number,y:number,end:boolean)=>void;
type Target=Control & {interval?:number;release?:Release;start?:(x:number,y:number)=>Drag};
type Style='teal'|'red'|'orange'|'cream';

export class Stage {
  c:CanvasRenderingContext2D;
  now=0;
  private hits:Target[]=[];
  private drags=new Map<number,Drag>();
  drag(x:number,y:number,w:number,h:number,label:string,start:(x:number,y:number)=>Drag,action:Action){
    this.hits.push({x,y,w,h,label,start,action});
  }
  private dragPoint(p:Touch,end:boolean){
    const fn=this.drags.get(p.identifier);if(!fn)return;
    const {scale,x,y}=this.viewport;
    if(end)this.drags.delete(p.identifier);
    fn((p.clientX-x)/scale,(p.clientY-y)/scale,end);
  }
  surface(width:number,height:number){
    return this.host.createOffscreenCanvas?.({type:'2d',width,height});
  }
  private pressed?:{id:number|string;release:Release};
  private repeating?:{id:number|string;label:string;next:number};
  private lastLabel='';
  private born=Date.now();
  get animation(){return this.now-this.born;}
  invoke(label:string){this.hits.find(h=>h.label===label)?.action();}
  pressSpace(){
    const button=this.hits.find(h=>h.label==='按住蓄力'||h.label==='蓄力飞行');
    if(button)this.press(button,'space');
    else this.invoke('松开发射');
  }
  hold(x:number,y:number,w:number,h:number,label:string,action:Action,release:Release){
    this.hits.push({x,y,w,h,label,action,release});
  }
  repeat(x:number,y:number,w:number,h:number,label:string,interval:number,action:Action){
    this.hits.push({x,y,w,h,label,action,interval});
  }
  pressKey(label:string,key:string){
    const hit=this.hits.find(h=>h.label===label);
    if(hit)this.press(hit,key);
  }
  private press(button:Target,id:number|string){
    if(button.release){
      if(this.pressed)return;
      this.pressed={id,release:button.release};
      this.repeating=undefined;
    }
    if(button.interval)this.repeating={id,label:button.label,next:Date.now()+button.interval};
    button.action();
  }
  cancelTouches(){
    this.drags.clear();
    this.repeating=undefined;
    if(this.pressed)this.release(this.pressed.id,true);
  }
  release(id:number|string,cancelled=false){
    if(this.repeating?.id===id)this.repeating=undefined;
    const current=this.pressed;
    if(current?.id!==id)return;
    this.pressed=undefined;
    current.release(cancelled);
  }
  private viewport={scale:1,x:0,y:0,density:1};
  private cursor?:{x:number;y:number};
  hovering(x:number,y:number,w:number,h:number){
    const p=this.cursor;
    return !!p&&p.x>=x&&p.x<x+w&&p.y>=y&&p.y<y+h;
  }
  get pointer(){return this.ripple;}
  private ripple?:{x:number;y:number;time:number};
  readonly canvas:HTMLCanvasElement;
  art!:Artwork;
  constructor(private host:GameHost) {
    this.canvas=host.createCanvas();
    this.c=this.canvas.getContext('2d')!;
    this.resize();host.onWindowResize?.(()=>this.resize());
    host.onHover?.((mx,my)=>{
      const {x,y,scale}=this.viewport;
      this.cursor={x:(mx-x)/scale,y:(my-y)/scale};
    });
    host.onTouchStart(({changedTouches})=>{
      const p=changedTouches[0];if(!p)return;
      const {scale,x:left,y:top}=this.viewport;
      const x=(p.clientX-left)/scale,y=(p.clientY-top)/scale;
      this.ripple={x,y,time:Date.now()};
      for(let i=this.hits.length-1;i>=0;i--){
        const h=this.hits[i]!;
        if(x>=h.x&&y>=h.y&&x<h.x+h.w&&y<h.y+h.h){
          if(h.start)this.drags.set(p.identifier,h.start(x,y));
          else this.press(h,p.identifier);
          break;
        }
      }
    });
    host.onTouchMove?.(({changedTouches})=>changedTouches.forEach(p=>this.dragPoint(p,false)));
    host.onTouchEnd(({changedTouches})=>changedTouches.forEach(p=>{
      this.dragPoint(p,true);this.release(p.identifier);
    }));
    host.onTouchCancel(({changedTouches})=>{
      if(!changedTouches.length)this.cancelTouches();
      else changedTouches.forEach(p=>{this.drags.delete(p.identifier);this.release(p.identifier,true);});
    });
  }
  private resize(){
    const info=this.host.getWindowInfo?.()??this.host.getSystemInfoSync();
    const {windowWidth:w,windowHeight:h,safeArea:s}=info;
    const l=s?.left??0,t=s?.top??0,r=Math.min(s?.right??w,w),b=Math.min(s?.bottom??h,h);
    const scale=Math.min((r-l)/1280,(b-t)/720),density=Math.min(2,info.pixelRatio||1);
    this.canvas.width=Math.round(w*density);this.canvas.height=Math.round(h*density);
    this.viewport={x:l+(r-l-1280*scale)/2,y:t+(b-t-720*scale)/2,scale,density};
  }
  savePhoto(done:(s:string)=>void){
    if(!this.host.savePhoto)return done('当前设备不支持保存');
    const {x,y,scale,density}=this.viewport;
    const copy=this.host.createCanvas();
    if(copy===this.canvas)return this.host.savePhoto(this.canvas,done);
    copy.width=1280;copy.height=720;
    copy.getContext('2d')!.drawImage(this.canvas,x*density,y*density,1280*scale*density,720*scale*density,0,0,1280,720);
    this.host.savePhoto(copy,done);
  }
  begin(){
    this.hits=[];this.now=Date.now();
    const {x,y,scale,density}=this.viewport,c=this.c;
    c.save();
    c.fillStyle='#102547';c.fillRect(0,0,this.canvas.width,this.canvas.height);
    c.scale(density,density);c.translate(x,y);c.scale(scale,scale);
    c.lineJoin='round';c.textAlign='center';c.textBaseline='middle';
  }
  end(busy=false){
    // Resolve the current frame's action so repeated movement sees fresh stamina,
    // position and turn. Never queue catch-up steps after an outstanding command.
    const hold=this.repeating;
    if(hold&&!busy){
      const next=this.hits.find(h=>h.label===hold.label&&h.interval);
      if(!next?.interval)this.repeating=undefined;
      else if(this.now>=hold.next){
        hold.next=this.now+next.interval;
        next.action();
      }
    }
    const p=this.ripple;
    if(p){
      const t=(this.now-p.time)/540;
      if(t>1)this.ripple=undefined;
      else{
        this.c.save();this.c.globalAlpha=.86*(1-t);
        for(const f of [1,.7,.36])this.circle(p.x,p.y,(6+62*t)*f,'#b5fafb22','#d1ffff',4);
        this.c.restore();
      }
    }
    this.c.restore();
    const v=this.viewport;
    this.host.controls?.(this.hits,this.canvas.width/v.density,this.canvas.height/v.density,v.x,v.y,v.scale);
  }
  hit(x:number,y:number,w:number,h:number,action:Action,label=this.lastLabel,field?:Field){
    this.hits.push({x,y,w,h,action,label,field});
  }
  block(){this.hits=[];}
  rect(x:number,y:number,w:number,h:number,color:string|CanvasGradient,r=16,stroke='',line=2){
    const c=this.c;
    if(w<=0||h<=0)return;
    this.rounded(x,y,w,h,r);
    c.fillStyle=color;c.fill();
    if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke();}
  }
  rounded(x:number,y:number,w:number,h:number,r:number){
    const c=this.c;
    r=Math.min(r,w/2,h/2);
    c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);
    c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();
  }
  gradient(y:number,h:number,top:string,bottom:string){
    const g=this.c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,top);g.addColorStop(1,bottom);return g;
  }
  circle(x:number,y:number,r:number,fill:string,stroke='',line=2){
    const c=this.c;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
    if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke();}
  }
  text(s:string|number,x:number,y:number,size=26,color=ink,max=1250,stroke=''){
    const c=this.c,word=String(s);this.lastLabel=word;
    // Some canvas hosts have no symbol fallback for a CJK default font.
    const family=/[⚑⌃⌄➜✦ϟ✧♥▶◀✓]/.test(word)?'px "DejaVu Sans","Arial Unicode MS",sans-serif':'px sans-serif';
    c.font='bold '+size+family;
    const width=c.measureText(word).width;
    if(width>max)c.font='bold '+Math.max(13,Math.floor(size*max/width))+family;
    if(stroke){c.lineWidth=Math.max(3,size/6);c.strokeStyle=stroke;c.strokeText(word,x,y);}
    c.fillStyle=color;c.fillText(word,x,y);
  }
  image(name:string,x:number,y:number,w:number,h:number,fit:'contain'|'cover'|'fill'='contain'){
    const img=this.art.image(name);
    if(!img || !img.width || !img.height)return false;
    const c=this.c;
    if(fit==='cover'){
      const scale=Math.max(w/img.width,h/img.height);
      c.drawImage(img,(img.width-w/scale)/2,(img.height-h/scale)/2,w/scale,h/scale,x,y,w,h);
    }else if(fit==='fill')c.drawImage(img,x,y,w,h);
    else{
      const ratio=Math.min(w/img.width,h/img.height),dw=img.width*ratio,dh=img.height*ratio;
      c.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
    }
    return true;
  }
  background(name='town'){
    const {x,y,scale}=this.viewport;
    const dx=x/scale+12,dy=y/scale+12;
    const backdrop=this.art.image(name);
    this.rect(-dx,-dy,1280+dx*2,720+dy*2,this.gradient(0,720,'#48b6eb','#b4f0ee'),0);
    if(backdrop){
      this.image(name,-dx,-dy,1280+2*dx,720+2*dy,'cover');
      this.rect(-dx,-dy,1280+2*dx,720+2*dy,'#0b285074',0);
      this.image(name,0,0,1280,720,'cover');
    }
  }
  hero(look:Look,x:number,y:number,height:number,motion:Partial<Motion>={}){
    if(!this.art.avatar(this.c,look,{x,y,height,time:this.animation,...motion})){
      this.image('hero/'+(look.top==='00'?'02':'01'),x-height*.38,y-height,height*.76,height);
    }
  }
  shade(){this.rect(0,0,1280,720,'rgba(13,27,55,.56)',0);}
  frame(x:number,y:number,w:number,h:number,title=''){
    this.rect(x,y+7,w,h,'#7d3e29',32,'#66301d',4);
    this.rect(x,y,w,h,this.gradient(y,h,'#ffe3a0','#cc8545'),32,'#fff0aa',4);
    this.rect(x+10,y+10,w-20,h-20,this.gradient(y,h,'#fff8da','#ffe8c1'),23,'#df9454',3);
    if(title){
      const cx=x+w/2;
      this.rect(cx-142,y-25,284,60,this.gradient(y-25,60,'#ff915e','#c42f38'),18,'#ffe49b',4);
      for(const offset of [-112,112]){
        this.c.save();this.c.translate(cx+offset,y+4);this.c.rotate(Math.PI/4);
        this.rect(-8,-8,16,16,gold,3,'#fff9e1');this.c.restore();
      }
      this.text(title,cx,y+5,32,milk,185,'#9f3132');
    }
  }
  button(label:string,x:number,y:number,w:number,h:number,action:Action|undefined,style:Style='orange',size=25,release?:Release){
    const c=this.c;c.save();
    if(!action)c.globalAlpha=.57;
    if(!this.image('ui/'+style,x,y,w,h,'fill')){
      this.rect(x,y,w,h,({teal:'#10b7ae',orange:'#ed8832',red:'#df4851',cream:'#ffeabe'})[style],18,'#ffe7a8');
    }
    this.text(label,x+w/2,y+h*.49,size,style==='cream'?ink:'#fffef1',w-22,
      ({teal:'#067679',orange:'#ad470c',cream:'',red:'#a02330'})[style]);
    c.restore();
    if(action)this.hits.push({x,y,w,h,action,label,release});
  }
  badge(word:string,x:number,y:number,w:number,h=44,color=milk,size=22){
    this.rect(x,y,w,h,'rgba(19,38,67,.84)',h/2,'#ffecaf94',2);
    this.text(word,x+w/2,y+h/2,size,color,w-16);
  }
  loading(what:string,ratio:number){
    this.block();this.shade();
    this.rect(378,277,524,149,'#173451e8',35,'#fff2b0',4);
    this.text(what,640,325,30,milk,470);
    this.rect(422,361,436,26,'#081b34',15,'#fff4b6',3);
    this.rect(426,365,428*ratio,18,this.gradient(365,18,'#edff80','#7cca36'));
    if(this.art)this.image('pet/01',403+424*ratio,332+Math.sin(this.now/110)*4,56,56);
  }
}
