import {artPath,type ArtIndex} from '../shared/resources';
import {artwork,type Pose} from '../web/avatar-art';
import {renderAvatar,keysFor,type Motion} from '../web/avatar-render';
import {fitting,garmentImage} from '../web/wardrobe-art';
import {StarterRig} from '../web/starter-2d';
import type {Look} from '../assets/scripts/online/look';
import type {GameHost} from './platform';

const megabyte=1024*1024;
const owned=/^star-v1-[\da-f]{16}\.(webp|json)$/;
type FileApi=ReturnType<NonNullable<GameHost['getFileSystemManager']>>;

// Only this namespace is disposable. Never clear the player's storage.
class DiskCache {
  private fs?:FileApi;
  private root='';
  private saved=new Map<string,number>();
  private total=0;
  private downloading=new Map<string,Promise<string>>();
  constructor(private host:GameHost){
    if(!host.env?.USER_DATA_PATH || !host.getFileSystemManager || !host.downloadFile)return;
    this.root=host.env.USER_DATA_PATH+'/';
    try{
      const fs=this.fs=host.getFileSystemManager();
      const files=fs.readdirSync(host.env.USER_DATA_PATH).filter(f=>owned.test(f))
        .map(f=>({path:this.root+f,stat:fs.statSync(this.root+f)}));
      for(const f of files.sort((a,b)=>a.stat.lastModifiedTime-b.stat.lastModifiedTime)){
        this.total+=f.stat.size;this.saved.set(f.path,f.stat.size);
      }
      this.trim();
    }catch{this.fs=undefined;}
  }
  remove(path:string){
    if(!this.saved.has(path))return;
    this.total-=this.saved.get(path)!;this.saved.delete(path);
    try{this.fs?.unlinkSync(path);}catch{/* The runtime may have evicted it already. */}
  }
  private trim(){
    for(const key of this.saved.keys()){
      if(this.total<=24*megabyte)break;
      this.remove(key);
    }
  }
  async obtain(url:string){
    const match=/\.([\da-f]{16}\.(?:webp|json))$/.exec(url);
    if(!match||!this.fs)return url;
    const path=this.root+'star-v1-'+match[1];
    const existing=this.saved.get(path);
    if(existing){
      this.saved.delete(path);this.saved.set(path,existing);
      return path;
    }
    const current=this.downloading.get(path);
    if(current)return current;
    const fs=this.fs;
    const job=new Promise<string>(resolve=>{
      const discard=()=>{
        try{fs.unlinkSync(path);}catch{/* The downloader may have removed the partial file. */}
        resolve(url);
      };
      this.host.downloadFile!({url,filePath:path,timeout:18000,
        fail:discard,
        success:r=>{
          try{
            if(r.statusCode!==200)throw Error();
            const size=fs.statSync(path).size;
            if(!size)throw Error();
            this.saved.set(path,size);this.total+=size;this.trim();
            resolve(this.saved.has(path)?path:url);
          }catch{discard();}
        }});
    }).finally(()=>this.downloading.delete(path));
    this.downloading.set(path,job);
    return job;
  }
  read(path:string){return JSON.parse(this.fs!.readFileSync(path,'utf8'));}
}

export class Artwork {
  private cache:DiskCache;
  private images=new Map<string,HTMLImageElement>();
  private rigs=new Map<string,StarterRig>();
  private pending=new Map<string,Promise<void>>();
  private failed=new Map<string,number>();
  private queue:Array<()=>void>=[];
  private active=0;
  private pixels=0;
  constructor(private host:GameHost, private index:ArtIndex){
    this.cache=new DiskCache(host);
  }
  private url(file:string){return artPath(this.index,file);}
  private async load(file:string) {
    const url=this.url(file);
    let path=await this.cache.obtain(url);
    const read=async()=>{
      if(file.endsWith('.json')){
        const body=path===url?await new Promise<ConstructorParameters<typeof StarterRig>[0]>((resolve,reject)=>{
          this.host.request({url,method:'GET',timeout:12000,header:{},fail:reject,
            success:r=>r.statusCode===200?resolve(r.data as ConstructorParameters<typeof StarterRig>[0]):reject()});
        }):this.cache.read(path);
        this.rigs.set(file,new StarterRig(body));
      }else{
        const image=this.host.createImage();
        await new Promise<void>((resolve,reject)=>{
          image.onload=()=>resolve();image.onerror=reject;image.src=path;
        });
        this.images.set(file,image);
        this.pixels+=image.width*image.height;
        this.trim();
      }
    };
    try{await read();}
    catch(e){
      if(path===url)throw e;
      this.cache.remove(path);path=url;
      await read();
    }
  }
  trim(limit=14_000_000) {
    for(const [k,v] of this.images){
      if(this.pixels<=limit)break;
      this.pixels-=v.width*v.height;this.images.delete(k);
    }
  }
  private start(file:string) {
    const hit=this.pending.get(file);
    if(hit)return hit;
    if(this.images.has(file)||this.rigs.has(file))return Promise.resolve();
    if((this.failed.get(file)??0)>Date.now())return Promise.resolve();
    const job=new Promise<void>(done=>{
      const work=()=>{
        this.active++;
        this.load(file).catch(()=>this.failed.set(file,Date.now()+10000)).finally(()=>{
          this.pending.delete(file);this.active--;done();this.queue.shift()?.();
        });
      };
      if(this.active<4)work();else this.queue.push(work);
    });
    this.pending.set(file,job);
    return job;
  }
  image(name:string){
    const file=name+'.webp';
    const img=this.images.get(file);
    if(img){this.images.delete(file);this.images.set(file,img);}
    else if(!this.index.revision || this.index.revision==='local'||this.index.files[file])void this.start(file);
    return img;
  }
  async prepare(names:string[],progress?:(done:number,total:number)=>void){
    let count=0;
    const files=Array.from(new Set(names));
    await Promise.all(files.map(async name=>{
      await this.start(name.endsWith('.json')?name:name+'.webp');
      progress?.(++count,files.length);
    }));
  }
  avatarFiles(look:Look,pose:Pose){
    const files=[...keysFor(artwork(look,pose),look,pose)].map(k=>'doll/'+k);
    const fit=fitting(look,pose);
    if(fit)files.push('doll/'+fit.key+'.json');
    return files;
  }
  avatar(c:CanvasRenderingContext2D,look:Look,opts:Motion){
    const pose=opts.pose??'stand',fit=fitting(look,pose);
    const meta=fit && 'doll/'+fit.key+'.json';
    const rig=meta?this.rigs.get(meta):undefined;
    if(meta&&!rig)void this.start(meta);
    const layers=artwork(look,pose);
    const original=(key:string)=>this.image('doll/'+key);
    let ready=!meta||!!rig;
    for(const key of keysFor(layers,look,pose))if(!original(key))ready=false;
    if(!ready)return false;
    const image=(key:string)=>{
      const raw=original(key);
      return this.host.createOffscreenCanvas ? garmentImage(raw,key,look.skin,()=>this.host.createOffscreenCanvas!({type:'2d',width:1,height:1})):raw;
    };
    renderAvatar(c,look,layers,opts,(ctx,key,x,y,w,h)=>{
      const img=original(key);
      if(img)ctx.drawImage(img,x,y,w,h??w*img.height/img.width);
    },{rig,image});
    return true;
  }
}
