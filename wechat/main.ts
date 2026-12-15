import type {GameHost,Network} from '../client/platform';
import {WxChannel} from './transport';

type SaveOptions={success:()=>void;fail:()=>void};
declare const wx:GameHost & Network & {
  createWebAudioContext?():AudioContext;
  getLaunchOptionsSync?():{query?:{room?:string}};
  shareAppMessage?(opts:{title:string;query:string}):void;
  saveImageToPhotosAlbum?(o:SaveOptions & {filePath:string}):void;
};
const {mount}=require('./game-ui.js') as typeof import('../client/main');
const config=require('./config.js') as {apiOrigin:string;artOrigin?:string};
const room=wx.getLaunchOptionsSync?.().query?.room??'';
// Keep the platform object intact. Some native methods require wx as their receiver.
const host=new Proxy({} as GameHost,{
  get(target,key:keyof GameHost){
    if(Object.prototype.hasOwnProperty.call(target,key))return target[key];
    const value=wx[key];
    return typeof value==='function'?value.bind(wx):value;
  }
});
host.audioContext=()=>wx.createWebAudioContext?.();
host.invitation=/^\d{5}$/.test(room)?room:'';
if(wx.shareAppMessage)host.shareRoom=code=>wx.shareAppMessage!({title:'加入我的星轨序章房间',query:'room='+code});
host.savePhoto=(canvas,done)=>{
  const target=canvas as HTMLCanvasElement & {
    toTempFilePath?(o:{success:(r:{tempFilePath:string})=>void;fail:()=>void}):void;
  };
  const fail=()=>done('未能保存照片，请检查相册权限');
  if(!target.toTempFilePath||!wx.saveImageToPhotosAlbum)return fail();
  target.toTempFilePath({fail,success:({tempFilePath})=>wx.saveImageToPhotosAlbum!({
    filePath:tempFilePath,success:()=>done('照片已存入相册'),fail})});
};
mount(host,new WxChannel(wx,config.apiOrigin.replace(/\/$/,'')),config.artOrigin??'');
