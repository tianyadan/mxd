import { visibleLook } from '../assets/scripts/online/suits';
import { fashionGlow } from '../assets/scripts/online/smith';
import { giltLight } from './gild';
import type { Profile } from '../assets/scripts/online/progression';
import { avatarHtml, type AvatarExpression } from './avatar';
import { useMaplePainting } from './maple-visual';
import { gestures } from './expressions';
import { FrameGate } from './preferences';
import { art } from './views';

const scenes = [
  ['浮岛营地', 'town', 509],
  ['云上花园', 'sky-garden', 568],
  ['溪谷', 'stage/01-1', 555],
  ['月下长桥', 'stage/02-night', 486],
  ['星夜台', 'stage/05-2', 565],
] as const;
const grades = [
  ['原色',''], ['暖阳','#ffb05d'], ['薄荷','#62e4c4'], ['樱粉','#ff8aae'], ['黑白','#777'],
] as const;

function controls() {
  return `<canvas width="1280" height="720" tabindex="0" role="button" aria-label="显示或隐藏拍照选项"></canvas>
    <button class="exit-camera" data-plaza="exit">×　退出拍照</button>
    <div class="camera-tray">
      <div class="scene-picker">${scenes.map(([label,path],i)=>`<button data-scene="${i}" aria-pressed="${i===0}">
        <img alt="" src="${art(path)}"><b>${label}</b></button>`).join('')}</div>
      <div class="grade-picker">${grades.map(([label,color],i)=>`<button data-grade="${i}" aria-pressed="${i===0}">
        <i style="background:${color||'linear-gradient(135deg,#ffe995,#7fe7fb)'}"></i>${label}</button>`).join('')}</div>
      <button class="shutter" data-plaza="save" disabled aria-label="拍照保存"><i></i>拍照保存</button>
      <button class="clear-camera" data-plaza="clean">净屏</button>
    </div>
    <output>准备画面…</output>`;
}

// Preview and download share one canvas. DOM controls are never part of the picture.
function openCamera(root: HTMLElement, name: string) {
  const hero=root.querySelector<HTMLCanvasElement>('.your-hero canvas')!;
  const avatar=hero.parentElement as HTMLElement & { ready: Promise<unknown> };
  const weapon=root.querySelector<HTMLImageElement>('.my-weapon img')!;
  const tags=root.querySelector<HTMLElement>('.your-hero')!.dataset;
  const goldWeapon=weapon.parentElement?.dataset.gilt==='true';
  const hat=tags.giltHat==='true';
  const pet=root.querySelector<HTMLCanvasElement>('.plaza-pet canvas');
  const studio=document.createElement('section');
  studio.className='photo-mode';
  studio.innerHTML=controls();
  root.append(studio);
  const images=studio.querySelectorAll<HTMLImageElement>('.scene-picker img');
  const tray=studio.querySelector<HTMLElement>('.camera-tray')!;
  const shutter=studio.querySelector<HTMLButtonElement>('.shutter')!;
  const message=studio.querySelector('output')!;
  const canvas=studio.querySelector('canvas')!;
  const ctx=canvas.getContext('2d')!;
  ctx.imageSmoothingQuality='high';
  const gate=new FrameGate();
  let scene=0, grade=0, frame=0, pending=0;

  function place(image:HTMLImageElement|HTMLCanvasElement, x:number, bottom:number, size:number, lift=0) {
    const w=image instanceof HTMLImageElement ? image.naturalWidth : image.width;
    const h=image instanceof HTMLImageElement ? image.naturalHeight : image.height;
    const scale=size/Math.max(w,h);
    ctx.save();
    ctx.translate(x,bottom);
    ctx.scale(size*.31, size*.057);
    const shadow=ctx.createRadialGradient(0,0,0,0,0,1);
    shadow.addColorStop(0,'#331c287f'); shadow.addColorStop(1,'#331c2800');
    ctx.fillStyle=shadow; ctx.fillRect(-1,-1,2,2); ctx.restore();
    ctx.drawImage(image,x-w*scale/2,bottom-h*scale-lift,w*scale,h*scale);
  }
  function paint() {
    const y=scenes[scene]![2];
    ctx.drawImage(images[scene]!,0,0,1280,720);
    place(weapon,404,y-14,168,53);
    if(pet) place(pet,868,y,147);
    place(hero,640,y,390,-4);
    if(goldWeapon) giltLight(ctx,'weapon',404,y-67,168,168,0);
    if(hat) giltLight(ctx,'hat',640,y,235,365,0);
    const color=grades[grade]![1];
    if(color) {
      ctx.save();
      ctx.globalCompositeOperation=grade===4?'color':'soft-light';
      ctx.fillStyle=color; ctx.fillRect(0,0,1280,720);
      ctx.restore();
    }
  }
  function draw(now:number) {
    if(!studio.isConnected) return;
    if(gate.due(now,30)) paint();
    frame=requestAnimationFrame(draw);
  }
  async function load() {
    const turn=++pending;
    cancelAnimationFrame(frame);
    shutter.disabled=true;
    message.hidden=false;
    message.textContent='准备画面…';
    try {
      await Promise.all([images[scene]!.decode(),avatar.ready,weapon.decode()]);
      if(turn!==pending || !studio.isConnected) return;
      message.hidden=true;
      paint();
      shutter.disabled=false;
      frame=requestAnimationFrame(draw);
    } catch {
      if(turn===pending) message.textContent='画面未就绪，请重新选择背景';
    }
  }
  studio.onclick=e=>{
    const choice=(e.target as Element).closest('button');
    if(e.target===canvas || choice?.dataset.plaza==='clean') {
      tray.hidden=!tray.hidden;
      canvas.focus();
    } else if(choice?.dataset.plaza==='save' && !shutter.disabled) {
      const link=document.createElement('a');
      link.download=`星轨序章合影-${name}-${Date.now()}.png`;
      link.href=canvas.toDataURL('image/png');
      link.click();
      tray.hidden=true;
      canvas.focus();
    } else if(choice && (choice.dataset.scene || choice.dataset.grade)) {
      choice.parentElement!.querySelector('[aria-pressed=true]')!.setAttribute('aria-pressed','false');
      choice.setAttribute('aria-pressed','true');
      if(choice.dataset.scene) {scene=Number(choice.dataset.scene);void load();}
      else {grade=Number(choice.dataset.grade);if(!shutter.disabled)paint();}
    }
  };
  canvas.onkeydown=e=>{
    if(e.key==='Enter' || e.key===' ') {e.preventDefault();canvas.click();}
  };
  void load();
  canvas.focus();
  return ()=>{cancelAnimationFrame(frame);studio.remove();};
}

export function bindPlaza(root:HTMLElement, player:Profile) {
  const menu=root.querySelector<HTMLElement>('.hero-menu')!;
  const stances=root.querySelector<HTMLElement>('.stance-menu')!;
  const hero=root.querySelector<HTMLElement>('.your-hero')!;
  const action=menu.querySelector<HTMLElement>('[data-plaza=actions]')!;
  const events=new AbortController();
  let closeCamera:(()=>void)|undefined;
  const options=gestures(player.gender);
  stances.innerHTML=Object.entries(options).map(([key,label])=>
    `<button data-gesture="${key}" aria-pressed="${key==='idle'}">${label}</button>`).join('');
  function toggle(show=false, list=false) {
    menu.hidden=!show;
    stances.hidden=!list;
    hero.setAttribute('aria-expanded',String(show));
    action.setAttribute('aria-expanded',String(list));
  }
  function exit() {
    closeCamera?.();
    closeCamera=undefined;
    toggle();
    hero.focus({preventScroll:true});
  }
  root.addEventListener('click',e=>{
    const btn=(e.target as Element).closest('button');
    const command=btn?.dataset.plaza;
    if(closeCamera) {
      if(command==='exit') exit();
      return;
    }
    if(command==='hero') toggle(menu.hidden);
    else if(command==='actions') toggle(true,stances.hidden);
    else if(command==='camera') {
      toggle();
      closeCamera=openCamera(root,player.name);
    } else if(btn?.dataset.gesture && Object.prototype.hasOwnProperty.call(options,btn.dataset.gesture)) {
      const gesture=btn.dataset.gesture as AvatarExpression;
      const look=visibleLook(player);
      hero.innerHTML=avatarHtml(look,'stand','',gesture==='idle'&&useMaplePainting(look)?'maple-letter':gesture,undefined,fashionGlow(player));
      stances.querySelector('[aria-pressed=true]')!.setAttribute('aria-pressed','false');
      btn.setAttribute('aria-pressed','true');
      toggle(true);
    } else toggle();
  },{signal:events.signal});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && (closeCamera || !menu.hidden)) exit();
  },{signal:events.signal});
  return ()=>{events.abort();closeCamera?.();};
}
