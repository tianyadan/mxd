// Keep the decoded images used by the canvas; the browser can still evict
// inactive resources. Remove failed entries so a retry really fetches them.
type Picture={image:HTMLImageElement,ready:Promise<void>};
const pictures=new Map<string,Picture>();
function picture(name:string) {
  const hit=pictures.get(name);
  if(hit){
    pictures.delete(name);
    pictures.set(name,hit);
    return hit;
  }
  const image=new Image();
  image.decoding='async';
  image.src='/game-art/'+name+'.webp';
  const ready=image.decode().then(()=>{
    let pixels=0;
    for(const [id,p] of Array.from(pictures).reverse()){
      const size=p.image.naturalWidth*p.image.naturalHeight;
      if(size && pixels+size>12_000_000) pictures.delete(id);
      else pixels+=size;
    }
  }).catch(()=>{
    if(pictures.get(name)?.image===image)pictures.delete(name);
    throw Error('素材读取失败 · '+name);
  });
  const entry={image,ready};
  pictures.set(name,entry);
  return entry;
}

export function canvasImage(name:string) {
  const entry=picture(name);
  void entry.ready.catch(()=>{}); // A missing optional effect has a vector fallback.
  return entry.image;
}

type Job=Promise<unknown>;
function visibleJobs(host:HTMLElement):Job[] {
  const jobs:Job[]=[];
  for(const img of Array.from(host.querySelectorAll<HTMLImageElement>('img[src]'))){
    if(img.loading==='lazy'||!img.getAttribute('src'))continue;
    jobs.push(img.decode().catch(e=>{
      // Polling can replace a panel or the same seat's portrait mid-decode.
      if(img.isConnected && !img.naturalWidth)throw e;
    }));
  }
  for(const avatar of Array.from(host.querySelectorAll<HTMLElement & {ready?:Job}>('moss-avatar'))){
    if(avatar.ready)jobs.push(avatar.ready);
  }
  return jobs;
}

// Every scene owns one ticket. Late decode, HTTP or timeout callbacks from
// an old scene can neither unlock a newer one nor acknowledge a stale room.
export class SceneLoad {
  private serial=0;
  private started=0;
  private layer:HTMLElement;
  private bar:HTMLElement;
  private until=0;
  private animation=0;
  private displayed=0;
  private wanted=0;
  private cancel?:()=>void;
  constructor(private stage:HTMLElement){
    this.layer=stage.querySelector('#loading')!;
    this.bar=this.layer.querySelector('[role=progressbar]')!;
    const suppress=(e:Event)=>{
      if(this.layer.hidden)return;
      e.stopImmediatePropagation();
      if(e.cancelable)e.preventDefault();
    };
    for(const type of ['keydown','keyup','pointerdown','pointerup','click','submit','wheel','touchstart'])
      window.addEventListener(type,suppress,{capture:true,passive:false});
  }
  get busy(){return !this.layer.hidden;}
  begin(title:string,versus=false){
    this.cancel?.();
    clearTimeout(this.until);
    cancelAnimationFrame(this.animation);
    this.animation=this.displayed=this.wanted=0;
    this.started=performance.now();
    this.layer.classList.toggle('duel-pass',versus);
    this.layer.hidden=false;
    this.stage.setAttribute('aria-busy','true');
    this.layer.querySelector('strong')!.textContent=title;
    for(const el of Array.from(this.stage.children)) if(el instanceof HTMLElement && el!==this.layer) el.inert=true;
    this.progress(0);
    return ++this.serial;
  }
  // The bar, mascot and label share one eased value, never ahead of work.
  private advance(n:number){
    this.wanted=n;
    if(this.animation)return;
    const step=()=>{
      this.displayed+=Math.min(10,Math.ceil((this.wanted-this.displayed)*.32));
      this.progress(this.displayed);
      this.animation=this.displayed<this.wanted?requestAnimationFrame(step):0;
    };
    this.animation=requestAnimationFrame(step);
  }
  private progress(n:number){
    this.bar.setAttribute('aria-valuenow',String(n));
    this.bar.style.setProperty('--loaded',n+'%');
    this.layer.querySelector('output')!.textContent=n+'%';
  }
  end(id:number){
    if(this.serial!==id)return;
    this.serial++;
    this.cancel?.();
    this.cancel=undefined;
    cancelAnimationFrame(this.animation);
    clearTimeout(this.until);
    this.stage.removeAttribute('aria-busy');
    this.layer.hidden=true;
    for(const el of Array.from(this.stage.children))if(el instanceof HTMLElement && el!==this.layer)el.inert=false;
  }
  async prepare(id:number,keys:string[],extra:Job[]=[],host?:HTMLElement,progress?:(percent:number)=>void) {
    if(id!==this.serial)return false;
    const jobs:Job[]=[...new Set(keys)].map(k=>picture(k).ready);
    jobs.push(...extra);
    if(host)jobs.push(...visibleJobs(host));
    let done=0;
    // Data requests may replace a loading placeholder with new portraits
    // or thumbnails. Wait for those too before making the scene interactive.
    const recheck=host && extra.length>0;
    const loaded=Promise.all(jobs.map(j=>j.then(()=>{
      if(id===this.serial) {
        const percent=Math.floor((recheck?86:96)*(++done)/jobs.length);
        this.advance(percent);
        progress?.(percent);
      }
    }))).then(async()=>{
      if(recheck && id===this.serial)await Promise.all(visibleJobs(host));
    });
    try{
      await Promise.race([loaded,new Promise<void>(resolve=>{this.cancel=resolve;}),new Promise<never>((_,reject)=>{
        this.until=window.setTimeout(()=>reject(Error('场景读取超时，请重试')),progress?90000:18000);
      })]);
      if(id!==this.serial)return false;
      clearTimeout(this.until);
      this.advance(100);
      progress?.(100);
      // One short settle for the spring on the bar, not a simulated download.
      await new Promise<void>(resolve=>setTimeout(resolve,Math.max(265,this.started+(progress?1300:480)-performance.now())));
      if(id===this.serial)this.progress(100);
      return id===this.serial;
    }catch(error){
      if(id!==this.serial)return false;
      throw error;
    }
  }
}
