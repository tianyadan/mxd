import {CONTENT_VERSION,type Snapshot,type Envelope} from '../assets/scripts/online/protocol';
import type {Gender} from '../assets/scripts/online/look';
import type {Channel,Socket,Transport} from './platform';

// Receipts deduplicate actions. Only the server can mint an authentication token.
export const receipt=()=>Array.from({length:4},()=>Math.floor(Math.random()*0x100000000).toString(16).padStart(8,'0')).join('');

export class GameTransport implements Transport {
  constructor(private channel:Channel){}
  get origin(){return this.channel.origin;}

  async request<T>(path:string,data?:object):Promise<T>{
    const body=await this.channel.request(path,data);
    const version=(body as {version?:unknown}|null)?.version;
    if(version&&version!==CONTENT_VERSION)
      throw Object.assign(new Error('游戏版本已更新，请重新打开最新版客户端'),{status:409});
    return body as T;
  }
  enter(type:'register'|'login',name:string,password:string,gender?:Gender,remember=false,useSaved=false){
    return this.request<Snapshot>(type,{name,password,gender,remember,useSaved});
  }
  status(){return this.request<{urls:string[];authenticated:boolean;remembered?:string}>('status');}
  state(){return this.request<Snapshot>('state');}
  resume(){return this.request<Snapshot>('resume',{});}
  async forget(){
    try{return await this.request<{ok:boolean}>('forget',{});}
    finally{this.channel.clearRemembered?.();}
  }
  async logout(){
    try{return await this.request<{ok:boolean}>('logout',{});}
    finally{this.channel.clearSession?.();}
  }
  async command(envelope:Envelope){
    try{return await this.request<Snapshot>('command',envelope);}
    catch(error){
      // Only a lost response is retryable. Reuse the exact same receipt.
      if((error as {status?:number}|null)?.status!==0)throw error;
      return this.request<Snapshot>('command',envelope);
    }
  }

  subscribe(changed:()=>void){
    let socket:Socket|undefined;
    let stopped=false,online=false;
    let retry:ReturnType<typeof setTimeout>|undefined;
    let pending:ReturnType<typeof setTimeout>|undefined;
    const notify=()=>{
      if(stopped||pending!==undefined)return;
      pending=setTimeout(()=>{pending=undefined;if(!stopped)changed();},25);
    };
    const reconnect=()=>{
      online=false;
      if(stopped||retry!==undefined)return;
      retry=setTimeout(()=>{retry=undefined;connect();},3000);
    };
    const connect=()=>{
      if(stopped)return;
      try{
        const active=this.channel.connect(this.origin.replace(/^http/,'ws')+'/api/live',reconnect);
        socket=active;
        const current=()=>!stopped&&socket===active;
        active.onOpen(()=>{if(current()){online=true;notify();}});
        active.onMessage(()=>{if(current())notify();});
        active.onClose(e=>{
          if(!current())return;
          socket=undefined;online=false;
          if(e.code===4001)notify();else reconnect();
        });
        active.onError(()=>{
          if(!current())return;
          socket=undefined;reconnect();active.close({});
        });
      }catch{reconnect();}
    };
    connect();
    // Heartbeats also recover missed updates when an app is backgrounded.
    let last=Date.now();
    const poll=setInterval(()=>{
      if(online&&Date.now()-last<5000)return;
      last=Date.now();notify();
    },2500);
    return ()=>{
      if(stopped)return;
      stopped=true;clearInterval(poll);clearTimeout(retry);clearTimeout(pending);socket?.close({});
    };
  }
}
