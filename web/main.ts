import type {Control,GameHost,WindowInfo} from '../client/platform';
import {connect,request} from './transport';
import type {mount} from '../client/main';

declare const StarGame:{mount:typeof mount};
let created=false;
const surface=document.querySelector<HTMLCanvasElement>('#game')!;
const controls=document.querySelector<HTMLElement>('#controls')!;
const rotate=document.querySelector<HTMLElement>('#rotate')!;
const keyboard=document.querySelector<HTMLInputElement>('#keyboard')!;
const scope=window as Window & {__starArt?:unknown};
let active:Control[]=[], signature='';
const info=():WindowInfo=>{
  const w=innerWidth,h=innerHeight,s=getComputedStyle(document.body);
  return {windowWidth:w,windowHeight:h,pixelRatio:devicePixelRatio,
    safeArea:{left:parseFloat(s.paddingLeft),right:w-parseFloat(s.paddingRight),top:parseFloat(s.paddingTop),bottom:h-parseFloat(s.paddingBottom)}};
};
let onInput=(e:{value:string})=>{},onConfirm=onInput,onComplete=onInput;
const finish=(confirm:boolean)=>{
  if(keyboard.hidden)return;
  const value=keyboard.value;
  keyboard.hidden=true;keyboard.value='';
  (confirm?onConfirm:onComplete)({value});
};
keyboard.oninput=()=>onInput({value:keyboard.value});
keyboard.onblur=()=>finish(false);
keyboard.onkeydown=e=>{
  if(e.key==='Escape'){keyboard.hidden=true;keyboard.value='';}
  if(e.key==='Enter'&&!e.isComposing)finish(true);
};

// Mirror the current canvas hit targets for keyboard navigation, autofill,
// screen readers and IMEs. This adapter owns no page layouts or routing.
function installTargets(items:Control[],width:number,height:number,left:number,top:number,k:number){
  active=items;
  const key=[width,height,left,top,k,...items.map(h=>[h.x,h.y,h.w,h.h,h.label,h.field?.name].join(','))].join('|');
  if(key===signature){
    for(let i=0;i<items.length;i++){
      const field=items[i]?.field,el=controls.children[i];
      if(field&&el instanceof HTMLInputElement&&el!==document.activeElement&&el.value!==field.value)el.value=field.value;
    }
    return;
  }
  signature=key;
  controls.style.transform='translate('+left+'px,'+top+'px) scale('+k+')';
  rotate.hidden=width>height;
  controls.replaceChildren(...items.map((h,i)=>{
    const el=document.createElement(h.field?'input':'button');
    el.setAttribute('aria-label',h.label);
    Object.assign(el.style,{left:h.x+'px',top:h.y+'px',width:h.w+'px',height:h.h+'px'});
    if(el instanceof HTMLInputElement && h.field){
      const f=h.field;
      el.name=f.name;el.type=f.secret?'password':'text';el.value=f.value;el.maxLength=f.limit;
      el.placeholder=f.hint;el.spellcheck=false;el.autocapitalize='off';
      el.autocomplete=f.autocomplete;
      el.oninput=()=>active[i]?.field?.save(el.value);
      el.onkeydown=e=>{
        if(e.key==='Enter'&&!e.isComposing){e.preventDefault();active[i]?.field?.submit();}
      };
    }else{
      el.textContent=h.label;
      // Physical taps are dispatched once by the canvas pointer handler.
      el.onclick=e=>{if(!e.detail)active[i]?.action();};
    }
    return el;
  }));
}
function savePhoto(canvas:HTMLCanvasElement,done:(s:string)=>void){
  canvas.toBlob(blob=>{
    if(!blob)return done('无法保存照片');
    const link=document.createElement('a');
    link.download='星轨序章-'+Date.now()+'.png';link.href=URL.createObjectURL(blob);
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);done('照片已导出');
  });
}
const host:GameHost={
  getStorageSync:key=>localStorage.getItem(key),
  setStorageSync:(key,value)=>localStorage.setItem(key,String(value)),
  audioContext:()=>typeof AudioContext==='undefined'||!navigator.userActivation?.hasBeenActive?undefined:new AudioContext(),
  createCanvas:()=>{if(created)return document.createElement('canvas');created=true;return surface;},
  createOffscreenCanvas:({width,height})=>Object.assign(document.createElement('canvas'),{width,height}),
  createImage:()=>{const img=new Image();img.crossOrigin='anonymous';return img;},
  request(o){
    fetch(o.url,{credentials:'omit',signal:AbortSignal.timeout(o.timeout)}).then(async r=>{
      o.success({statusCode:r.status,data:await r.json(),header:{}});
    }).catch(o.fail);
  },
  controls:installTargets,
  getSystemInfoSync:info,
  onWindowResize:cb=>window.addEventListener('resize',cb),
  onHover(fn){
    window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')fn(e.clientX,e.clientY);});
    window.addEventListener('pointerout',e=>{if(!e.relatedTarget)fn(-1,-1);});
  },
  onTouchStart(fn){
    window.addEventListener('pointerdown',e=>{
      if(e.button!==0||e.target instanceof HTMLInputElement)return;
      e.preventDefault();
      if(e.isTrusted&&e.buttons)surface.setPointerCapture?.(e.pointerId);
      if(document.activeElement instanceof HTMLInputElement)document.activeElement.blur();
      fn({changedTouches:[{identifier:e.pointerId,clientX:e.clientX,clientY:e.clientY}]});
    });
  },
  onTouchMove(fn){window.addEventListener('pointermove',e=>{
    if(e.buttons&1)fn({changedTouches:[{identifier:e.pointerId,clientX:e.clientX,clientY:e.clientY}]});
  });},
  onTouchEnd(fn){window.addEventListener('pointerup',e=>fn({changedTouches:[
    {identifier:e.pointerId,clientX:e.clientX,clientY:e.clientY}]}));},
  onTouchCancel(fn){
    window.addEventListener('blur',()=>fn({changedTouches:[]}));
    window.addEventListener('pointercancel',e=>fn({changedTouches:[
    {identifier:e.pointerId,clientX:e.clientX,clientY:e.clientY}]}));},
  onHide:cb=>document.addEventListener('visibilitychange',()=>{if(document.hidden)cb();}),
  onShow:cb=>document.addEventListener('visibilitychange',()=>{if(!document.hidden)cb();}),
  onKey(fn){
    const key=(e:KeyboardEvent)=>{
      if(e.target instanceof HTMLInputElement||e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.target instanceof HTMLButtonElement&&(e.key===' '||e.key==='Enter'))return;
      if([' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))e.preventDefault();
      fn(e.key,e.type==='keydown',e.repeat);
    };
    window.addEventListener('keydown',key);window.addEventListener('keyup',key);
  },
  onKeyboardInput:cb=>onInput=cb,onKeyboardConfirm:cb=>onConfirm=cb,onKeyboardComplete:cb=>onComplete=cb,
  showKeyboard(o){keyboard.hidden=false;keyboard.value=o.defaultValue;keyboard.maxLength=o.maxLength;keyboard.focus();},
  hideKeyboard(){finish(false);},
  legacy:()=>location.assign('/legacy.html'),
  fullScreen:()=>void(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()),
  savePhoto,
  async shareRoom(code,done){
    const url=location.origin+'/?room='+code;
    try{await navigator.clipboard.writeText(url);done('邀请链接已复制');}
    catch{done('请好友输入房间号 '+code+' 加入');}
  },
  invitation:/^\d{5}$/.test(new URLSearchParams(location.search).get('room')??'')?new URLSearchParams(location.search).get('room')!:'',
};
StarGame.mount(host,{
  origin:location.origin,connect,
  request(path,data){
    if(path==='assets'&&scope.__starArt)return Promise.resolve(scope.__starArt);
    return request(path,data);
  }
});
