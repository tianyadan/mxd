import { advance, farmRoute, farmStride, keyboardStep, type Foot } from './farm-layout';
export { fieldPoint, type Foot } from './farm-layout';

const speed=172;
const directions:Record<string,[number,number]>={
  ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],
  KeyA:[-1,0],KeyD:[1,0],KeyW:[0,-1],KeyS:[0,1],
};
export class FarmWalk {
  private pos:Foot={x:270,y:392};
  private route:Foot[]=[];
  private left=true;
  private distance=0;
  private keys=new Set<string>();
  private frame=0;
  private last=0;
  private player?:HTMLElement;
  private avatar?:HTMLElement;
  private mark?:HTMLElement;
  private reduced=matchMedia('(prefers-reduced-motion: reduce)');
  constructor(private allow:()=>boolean,private follow:(foot:Foot)=>void,signal:AbortSignal) {
    window.addEventListener('keydown',e=>{
      if (!(e.code in directions) || e.altKey || e.ctrlKey || e.metaKey || !this.allow() ||
        (e.target instanceof Element && e.target.closest('input,select,textarea,[contenteditable]'))) return;
      e.preventDefault();
      this.keys.add(e.code);this.route=[];this.start();
    },{signal});
    window.addEventListener('keyup',e=>this.keys.delete(e.code),{signal});
    window.addEventListener('blur',()=>this.stop(),{signal});
    signal.addEventListener('abort',()=>cancelAnimationFrame(this.frame),{once:true});
  }
  get foot():Readonly<Foot> {return this.pos}
  attach(field:Element) {
    this.player=field.querySelector<HTMLElement>('.fm-player')!;
    this.avatar=this.player.querySelector<HTMLElement>('moss-avatar')!;
    this.mark=field.querySelector<HTMLElement>('.fm-destination')!;
    this.paint(!!this.frame);
  }
  go(x:number,y:number) {
    this.route=farmRoute(this.pos,x,y);
    if(!this.route.length) return this.stop();
    this.keys.clear();
    this.start();
  }
  stop() {
    this.route=[];this.keys.clear();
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
    const travel=Math.min(50,Math.max(0,now-this.last))*speed/1000;
    this.last=now;
    const from=this.pos, waypoint=this.route[0];
    if(waypoint) {
      this.pos=advance(from,waypoint,travel);
      if(this.pos===waypoint) this.route.shift();
    } else {
      let dx=0,dy=0;
      for(const key of this.keys) {
        const [vx,vy]=directions[key]!;
        dx+=vx;dy+=vy;
      }
      this.pos=keyboardStep(from,dx,dy,travel);
    }
    const dx=this.pos.x-from.x, step=Math.hypot(dx,this.pos.y-from.y);
    // A vertical path can drift a fraction of a pixel along a plot edge.
    // On a real reversal, reflect the stride within the same half-cycle.
    // The supporting boot stays planted and the lifted knee stays lifted.
    if(Math.abs(dx)>Math.max(.01,step*.06) && this.left!==(dx<0)) {
      this.left=dx<0;
      this.distance=(1.5*farmStride-this.distance)%farmStride;
    }
    this.distance=(this.distance+step)%farmStride;
    const active=!!(this.route.length || this.keys.size);
    this.paint(active && step>.01);
    if(step>.01) this.follow(this.pos);
    if(active) this.frame=requestAnimationFrame(this.step);
  };
  private paint(moving:boolean) {
    if (!this.player || !this.avatar || !this.mark) return;
    const {x,y}=this.pos;
    this.player.style.transform=`translate3d(${x-82}px,${y-173}px,0)`;
    this.player.style.zIndex=String(10+Math.floor((y-292)/52));
    // Facing and stride are consumed together by the same canvas frame.
    this.avatar.dataset.facing=this.left?'left':'right';
    if(moving && !this.reduced.matches) this.avatar.dataset.stride=String(this.distance/farmStride);
    else delete this.avatar.dataset.stride;
    const goal=this.route[this.route.length-1];
    this.mark.hidden=!goal;
    if(goal) this.mark.style.transform=`translate(${goal.x}px,${goal.y}px)`;
  }
}
