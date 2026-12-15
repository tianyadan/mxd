import {trace} from '../web/trace';
import type {Stage} from './ui';

// Draw only the SVG primitives produced by the built-in skill, badge, wind
// and scenery templates. No external documents, image URLs or script nodes.
type Attr=Record<string,string>;
type Node={tag:string;a:Attr;children:Node[];text:string};
type Ctx=CanvasRenderingContext2D;
type Bounds=[number,number,number,number];
const numbers=(s:string)=>(s.match(/-?(?:\d*\.?\d+)(?:e[-+]?\d+)?/g)??[]).map(Number);

// Some mini-game runtimes implement ES2019 without String.matchAll.
function* matches(src:string,pattern:RegExp){
  let match:RegExpExecArray|null;
  while((match=pattern.exec(src)))yield match;
}

function tree(src:string){
  const root:Node={tag:'g',a:{},children:[],text:''};
  const stack=[root],ids=new Map<string,Node>();
  for(const m of matches(src,/<(\/?)(\w+)([^>]*)>([^<]*)/g)){
    if(m[1]){stack.pop();continue;}
    const a:Attr={};
    for(const v of matches(m[3]!,/([\w-]+)="([^"]*)"/g))a[v[1]!]=v[2]!;
    const n:Node={tag:m[2]!,a,children:[],text:m[4]!.trim()};
    if(a.id)ids.set(a.id,n);
    stack[stack.length-1]!.children.push(n);
    if(!m[3]!.endsWith('/'))stack.push(n);
  }
  const svg=root.children[0]!;
  return {svg,ids,box:numbers(svg.a.viewBox!) as Bounds};
}

function color(c:Ctx,value:string,ids:Map<string,Node>,[x,y,w,h]:Bounds){
  const def=ids.get(value.slice(5,-1));
  if(!def)return value;
  const a=def.a;
  const g=def.tag==='radialGradient'?
    c.createRadialGradient(x+w*Number(a.cx??.5),y+h*Number(a.cy??.5),0,
      x+w*Number(a.cx??.5),y+h*Number(a.cy??.5),Math.max(w,h)*Number(a.r??.5)):
    c.createLinearGradient(x,y,x+w*Number(a.x2??1),y+h*Number(a.y2??0));
  for(const stop of def.children){
    const v=stop.a,raw=v['stop-color']??'#000000';
    const hex=raw==='white'?'#ffffff':raw;
    const alpha=Math.round(255*Number(v['stop-opacity']??1)).toString(16).padStart(2,'0');
    g.addColorStop(Number(v.offset??0),hex.length===7?hex+alpha:hex);
  }
  return g;
}

function pathBox(d:string):Bounds{
  const v=numbers(d);
  if(v.length<4)return [0,0,68,68];
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
  for(let i=0;i<v.length-1;i+=2){
    const x=v[i]!,y=v[i+1]!;
    l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);
  }
  return [l,t,r-l,b-t];
}

function paint(c:Ctx,src:string,width:number,height:number,layer:boolean){
  const {svg,ids,box}=tree(src);
  const draw=(n:Node,fill='black',stroke='none',line=1)=>{
    const {a,tag}=n;
    if(tag==='defs'||tag==='mask')return;
    c.save();
    if(a.transform)for(const tr of matches(a.transform,/(\w+)\(([^)]+)\)/g)){
      const [x=0,y]=numbers(tr[2]!);
      if(tr[1]==='translate')c.translate(x,y??0);
      if(tr[1]==='scale')c.scale(x,y??x);
      if(tr[1]==='rotate')c.rotate(x*Math.PI/180);
    }
    if(a.opacity)c.globalAlpha*=Number(a.opacity);
    fill=a.fill??fill;stroke=a.stroke??stroke;line=Number(a['stroke-width']??line);
    const x=Number(a.x??0),y=Number(a.y??0);
    if(tag==='use'){
      const ref=ids.get(a.href!.slice(1));
      if(ref){c.translate(x,y);draw(ref,fill,stroke,line);}
    }else if(tag==='svg'||tag==='g'){
      for(const child of n.children)draw(child,fill,stroke,line);
      if(layer&&a.mask){
        const mask=ids.get(a.mask.slice(5,-1));
        if(mask){
          c.globalCompositeOperation='destination-in';
          for(const child of mask.children)draw(child);
        }
      }
    }else if(tag==='image'&&a.href?.startsWith('data:image/svg+xml,')){
      paint(c,decodeURIComponent(a.href.split(',')[1]!),Number(a.width),Number(a.height),layer);
    }else{
      let bounds:Bounds=box;
      c.beginPath();
      if(tag==='path'){
        trace(c,a.d!);
        if(fill.startsWith('url('))bounds=pathBox(a.d!);
      }else if(tag==='circle'||tag==='ellipse'){
        const cx=Number(a.cx??0),cy=Number(a.cy??0),rx=Number(a.r??a.rx),ry=Number(a.r??a.ry);
        c.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);
        bounds=[cx-rx,cy-ry,rx*2,ry*2];
      }else if(tag==='rect'){
        bounds=[x,y,Number(a.width),Number(a.height)];
        c.rect(...bounds);
      }else if(tag==='text'){
        c.font=(a['font-style']==='italic'?'italic ':'')+'900 '+a['font-size']+'px Arial,sans-serif';
        c.textBaseline='alphabetic';c.textAlign=a['text-anchor']==='end'?'right':'center';
      }
      c.lineJoin='round';c.lineCap='round';c.lineWidth=line;
      const outline=()=>{
        if(stroke==='none')return;
        c.strokeStyle=color(c,stroke,ids,bounds);
        if(tag==='text')c.strokeText(n.text,x,y);else c.stroke();
      };
      if(a['paint-order'])outline();
      if(fill!=='none'){
        c.fillStyle=color(c,fill,ids,bounds);
        if(tag==='text')c.fillText(n.text,x,y);else c.fill();
      }
      if(!a['paint-order'])outline();
    }
    c.restore();
  };
  c.save();
  c.scale(width/box[2],height/box[3]);
  c.translate(-box[0],-box[1]);
  draw(svg);
  c.restore();
}

// Cache transient surfaces only. No second set of art files is generated or
// distributed. Keep at most the two adjacent full-size landscape overlays.
export class Vectors {
  private small=new Map<string,HTMLCanvasElement>();
  private scenery=new Map<string,HTMLCanvasElement>();
  constructor(private u:Stage){}
  draw(id:string,make:()=>string,x:number,y:number,w:number,h:number){
    const landscape=w>1000,cache=landscape?this.scenery:this.small;
    let layer=cache.get(id);
    if(!layer){
      const density=landscape?1:2;
      layer=this.u.surface(w*density,h*density);
      const ctx=layer?.getContext('2d');
      if(!layer||!ctx){
        const c=this.u.c;c.save();c.translate(x,y);paint(c,make(),w,h,false);c.restore();
        return;
      }
      paint(ctx,make(),layer.width,layer.height,true);
      if(cache.size>=(landscape?2:32))cache.delete(cache.keys().next().value!);
      cache.set(id,layer);
    }
    this.u.c.drawImage(layer,x,y,w,h);
  }
}
