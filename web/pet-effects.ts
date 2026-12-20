import type { Profile } from '../assets/scripts/online/progression';
import { pets } from '../assets/scripts/online/progression-data';
import { petStage } from '../assets/scripts/online/pet-growth';
import { petMotion } from './pet-motion';
import { gameAudio } from './game-audio';

interface Rise { id:string; from:number; to:number }
type Levels=Record<string,number>;

// Remember numeric levels independently of mutable profile snapshots. Split a
// double evolution so the intermediate form is seen even on a single large feed.
export function petRises(shown:Levels,current:Levels):Rise[] {
  const queue:Rise[]=[];
  for(const [id,to] of Object.entries(current)) {
    const from=shown[id];
    if(!from || from>=to) continue;
    if(from<20 && to>=40) queue.push({id,from,to:20},{id,from:20,to});
    else queue.push({id,from,to});
  }
  return queue;
}

export class PetEffects {
  private self?:string;
  private shown:Levels={};
  private current:Levels={};
  private timer?:ReturnType<typeof setTimeout>;
  private remove?:()=>void;
  constructor(private host:HTMLElement) {}

  private stop() {
    clearTimeout(this.timer);
    this.timer=undefined;
    this.remove?.();
    this.remove=undefined;
  }

  reset() {
    this.stop();
    this.self=undefined;
    this.shown={};
    this.current={};
  }

  update(self:string,owned:Profile['pets'],busy:boolean) {
    if(this.self!==self) {this.reset();this.self=self}
    this.current=Object.fromEntries(Object.entries(owned).map(([id,p])=>[id,p.level]));
    for(const [id,level] of Object.entries(this.current)) this.shown[id]??=level;
    if(busy) return this.stop();
    if(this.timer===undefined) this.next();
  }

  private next() {
    this.stop();
    const change=petRises(this.shown,this.current)[0];
    if(!change) return;
    const doc=this.host.ownerDocument;
    if(doc.hidden || this.host.hasAttribute('aria-busy') || this.host.querySelector('.lv-rise')) {
      this.timer=setTimeout(()=>this.next(),220);
      return;
    }
    const {id,from,to}=change, evolved=petStage(from)!==petStage(to);
    this.shown[id]=to;
    const node=doc.createElement('div');
    node.className='pn-rise'+(evolved?' pn-evolution':'');
    node.role='status';
    const name=pets.find(p=>p.id===id)?.name;
    node.innerHTML=`<div class="pn-halo"></div><div class="pn-sparks">${'<i></i>'.repeat(8)}</div>
      ${evolved?'<div class="pn-form-before">'+petMotion(id,false,'',from)+'</div>':''}
      <div class="pn-form-after">${petMotion(id,false,'',to)}</div>
      <strong>${name} · ${evolved?'进化':'升级'}</strong>
      <b>Lv.${from} <span>➜</span> Lv.${to}</b>`;
    this.host.append(node);
    const endSound=gameAudio.levelUp();
    this.remove=()=>{endSound?.();node.remove()};
    this.timer=setTimeout(()=>this.next(),evolved?2600:1900);
  }
}
