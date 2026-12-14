// Coordinates are foot positions on the 1408 × 880 painted meadow.
export type Foot = {x:number;y:number};
type Edge = [number,number,number];
// Fence / water line and foreground hedge, sampled left to right.
const bounds: Edge[] = [
  [104,510,550],[210,456,694],[234,302,715],[435,208,743],[610,184,768],
  [880,200,768],[1060,263,716],[1160,320,699],[1220,556,670],[1300,575,625],
];
export function fieldPoint(x:number,y:number):Foot {
  x=Math.max(bounds[0]![0],Math.min(bounds[bounds.length-1]![0],x));
  const i=bounds.findIndex(p=>p[0]>=x);
  const [x0,lo,hi]=bounds[Math.max(0,i-1)]!, [x1,top,bottom]=bounds[i]!;
  const u=(x-x0)/(x1-x0||1);
  return {x,y:Math.max(lo+(top-lo)*u,Math.min(hi+(bottom-hi)*u,y))};
}

const directions:Record<string,[number,number]>={
  ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],
  KeyA:[-1,0],KeyD:[1,0],KeyW:[0,-1],KeyS:[0,1],
};
export class FarmWalk {
  private pos:Foot={x:270,y:392};
  private goal?:Foot;
  private left=false;
  private distance=0;
  private keys=new Set<string>();
  private frame=0;
  private last=0;
  private player?:HTMLElement;
  private avatar?:HTMLElement;
  private mark?:HTMLElement;
  private reduced=matchMedia('(prefers-reduced-motion: reduce)');
  constructor(private allow:()=>boolean,private follow:(foot:Foot)=>void,signal:AbortSignal) {
    const clear=()=>this.keys.clear();
    window.addEventListener('keydown',e=>{
      if (!(e.code in directions) || e.altKey || e.ctrlKey || e.metaKey || !this.allow() ||
        (e.target instanceof Element && e.target.closest('input,select,textarea,[contenteditable]'))) return;
      e.preventDefault();
      this.keys.add(e.code);this.goal=undefined;this.start();
    },{signal});
    window.addEventListener('keyup',e=>this.keys.delete(e.code),{signal});
    window.addEventListener('blur',clear,{signal});
    signal.addEventListener('abort',()=>cancelAnimationFrame(this.frame),{once:true});
  }
  attach(field:Element) {
    this.player=field.querySelector<HTMLElement>('.fm-player')!;
    this.avatar=this.player.querySelector<HTMLElement>('moss-avatar')!;
    this.mark=field.querySelector<HTMLElement>('.fm-destination')!;
    this.paint(false);
  }
  go(x:number,y:number) {
    this.goal=fieldPoint(x,y);
    this.keys.clear();
    this.start();
  }
  stop() {
    this.goal=undefined;this.keys.clear();
    cancelAnimationFrame(this.frame);this.frame=0;
    this.paint(false);
  }
  private start() {
    if(this.frame) return;
    this.last=performance.now();
    this.frame=requestAnimationFrame(this.step);
  }
  private step=(now:number)=>{
    this.frame=0;
    if(!this.allow()) return this.stop();
    const travel=Math.min(50,Math.max(1,now-this.last))*.32;
    this.last=now;
    const {x,y}=this.pos;
    let dx=0,dy=0;
    if(this.goal) {dx=this.goal.x-x;dy=this.goal.y-y}
    else for(const k of this.keys) {
      const [vx,vy]=directions[k]!;
      dx+=vx*travel;dy+=vy*travel;
    }
    const d=Math.hypot(dx,dy);
    if(!d) return this.stop();
    const u=Math.min(1,travel/d);
    this.pos=fieldPoint(x+dx*u,y+dy*u);
    const step=Math.hypot(this.pos.x-x,this.pos.y-y);
    if (Math.abs(dx)>.01) this.left=dx<0;
    this.distance+=step;
    if (this.goal && d<=travel) this.goal=undefined;
    this.paint(step>0);
    this.follow(this.pos);
    if(this.goal || this.keys.size) this.frame=requestAnimationFrame(this.step);
    else this.paint(false);
  };
  private paint(moving:boolean) {
    if (!this.player || !this.avatar || !this.mark) return;
    const {x,y}=this.pos;
    this.player.style.transform=`translate3d(${x-82}px,${y-173}px,0)`;
    this.player.style.zIndex=String(10+Math.floor((y-292)/52));
    this.avatar.style.transform=`scaleX(${this.left?-1:1})`;
    if(moving && !this.reduced.matches) this.avatar.dataset.stride=String((this.distance/124)%1);
    else delete this.avatar.dataset.stride;
    this.mark.hidden=!this.goal;
    if(this.goal) this.mark.style.transform=`translate(${this.goal.x}px,${this.goal.y}px)`;
  }
}
