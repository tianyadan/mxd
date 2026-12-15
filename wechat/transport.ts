import type {Channel,Network} from '../client/platform';

export class NetworkError extends Error {
  constructor(message:string,readonly status:number){super(message);}
}

export class WxChannel implements Channel {
  private session='';
  private readonly storeKey:string;
  private saved='';
  constructor(private wx:Network,readonly origin:string) {
    this.storeKey='star.remember.1.'+origin;
    try{
      const value=wx.getStorageSync?.(this.storeKey);
      if(typeof value==='string'&&/^[\w-]{43}$/.test(value))this.saved=value;
    }catch{/* a fresh login remains available when device storage is disabled */}
  }
  private remember(value=''){
    this.saved=value;
    try{
      if(value)this.wx.setStorageSync?.(this.storeKey,value);
      else this.wx.removeStorageSync?.(this.storeKey);
    }catch{/* retain only the in-memory token if storage is unavailable */}
  }
  private headers(path='') {
    const header:Record<string,string>={'X-Star-Client':'minigame'};
    if(this.saved && ['status','forget','login','register'].includes(path))header['X-Star-Remember']=this.saved;
    if(this.session)header.Authorization='Bearer '+this.session;
    return header;
  }
  request<T>(path:string,data?:object):Promise<T> {
    const session=this.session;
    return new Promise((resolve,reject)=>{
      this.wx.request({url:this.origin+'/api/'+path,method:data?'POST':'GET',data,timeout:10000,
        header:{...this.headers(path),'Content-Type':'application/json'},
        fail:()=>reject(new NetworkError('连接中断，请检查网络和服务地址',0)),
        success:r=>{
          const body=r.data as {version?:string;error?:string};
          if(r.statusCode!==200 || !body || typeof body!=='object'){
            if(r.statusCode===401 && this.session===session)this.session='';
            return reject(new NetworkError(body?.error || '无法访问游戏服务',r.statusCode));
          }
          if(path==='login'||path==='register'){
            const name=Object.keys(r.header).find(h=>h.toLowerCase()==='x-star-session');
            const key=name && r.header[name];
            if(!key || !/^[\w-]{43}$/.test(key))return reject(new NetworkError('请更新联机服务端',409));
            this.session=key;
            const header=Object.keys(r.header).find(h=>h.toLowerCase()==='x-star-remember');
            this.remember(header?r.header[header]:'');
          }
          if(path==='status' && !(body as {remembered?:string}).remembered && !this.session)this.remember();
          resolve(r.data as T);
        }});
    });
  }
  clearRemembered(){this.remember();}
  clearSession(){this.session='';}
  connect(url:string,fail:()=>void){
    return this.wx.connectSocket({url,header:this.headers(),success:()=>{},fail});
  }
}
