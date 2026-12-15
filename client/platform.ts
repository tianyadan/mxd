import type {CampTransport} from '../assets/scripts/online/protocol';
// Minimal adapter surface used by this game. No DOM polyfill or browser cookies.
type Callback<T> = (result:T)=>void;
export interface Socket {
  onOpen(cb:()=>void):void;
  onMessage(cb:Callback<{data:unknown}>):void;
  onClose(cb:Callback<{code:number}>):void;
  onError(cb:()=>void):void;
  close(options:object):void;
}
export interface Network {
  getStorageSync?(key:string):unknown;
  setStorageSync?(key:string,value:string):void;
  removeStorageSync?(key:string):void;
  request(o:{url:string;header:Record<string,string>;method:'GET'|'POST';data?:unknown;timeout:number;
    success:Callback<{statusCode:number;data:unknown;header:Record<string,string>}>;fail:()=>void}):void;
  connectSocket(o:{url:string;header:Record<string,string>;success:()=>void;fail:()=>void}):Socket;
}

export interface WindowInfo {windowWidth:number;windowHeight:number;pixelRatio:number;
  safeArea?:{top:number;left:number;right:number;bottom:number}}
export type Touch = {identifier:number;clientX:number;clientY:number};
type Tap = Callback<{changedTouches:Touch[]}>;
export interface Control {
  x:number;y:number;w:number;h:number;
  label:string; action:()=>void;
  field?:Field;
}
export type Field={name:string;hint:string;value:string;secret:boolean;autocomplete:'new-password'|'current-password'|'username';limit:number;save:(s:string)=>void;submit:()=>void};
export type Controls=(items:Control[],width:number,height:number,left:number,top:number,scale:number)=>void;
export interface GameHost extends Pick<Network,'request'|'getStorageSync'|'setStorageSync'> {
  controls?:Controls;
  onHover?(fn:(x:number,y:number)=>void):void;
  onKey?(fn:(key:string,pressed:boolean,repeat:boolean)=>void):void;
  legacy?():void;
  fullScreen?():void;
  savePhoto?(canvas:HTMLCanvasElement,done:(message:string)=>void):void;
  invitation?:string;
  shareRoom?(code:string,done:(message:string)=>void):void;
  audioContext?():AudioContext|undefined;
  createCanvas(): HTMLCanvasElement;
  createImage(): HTMLImageElement;
  createOffscreenCanvas?(o:{type:'2d';width:number;height:number}):HTMLCanvasElement;
  getWindowInfo?():WindowInfo;
  getSystemInfoSync():WindowInfo;
  onWindowResize?(cb:()=>void):void;
  onTouchStart(cb:Tap):void;
  onTouchMove?(cb:Tap):void;
  onTouchEnd(cb:Tap):void;
  onTouchCancel(cb:Tap):void;
  onShow(cb:()=>void):void;
  onHide(cb:()=>void):void;
  onMemoryWarning?(cb:()=>void):void;
  showKeyboard(o:{defaultValue:string;maxLength:number;multiple:boolean;confirmType:'done';confirmHold:boolean;fail:()=>void}):void;
  hideKeyboard(o:object):void;
  onKeyboardInput(cb:Callback<{value:string}>):void;
  onKeyboardConfirm(cb:Callback<{value:string}>):void;
  onKeyboardComplete(cb:Callback<{value:string}>):void;
  env?:{USER_DATA_PATH:string};
  getFileSystemManager?():{
    readdirSync(path:string):string[];
    unlinkSync(path:string):void;
    statSync(path:string):{size:number;lastModifiedTime:number};
    renameSync(src:string,dest:string):void;
    readFileSync(path:string,encoding:'utf8'):string;
  };
  downloadFile?(o:{url:string;filePath:string;timeout:number;success:Callback<{statusCode:number}>;fail:()=>void}):void;
}

export interface Channel {
  readonly origin:string;
  request(path:string,data?:object):Promise<unknown>;
  connect(url:string,failed:()=>void):Socket;
  clearSession?():void;
  clearRemembered?():void;
}
export interface Transport extends CampTransport {
  readonly origin:string;
  request<T>(path:string,data?:object):Promise<T>;
}
