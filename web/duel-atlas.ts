import { distanceUnit } from '../assets/scripts/online/arena-aim';
import { duelMaps } from '../assets/scripts/online/duel-maps';
import type { DuelMap } from '../assets/scripts/online/duel-shapes';
import { drawPanorama } from './duel-render';
import { canvasImage } from './scene-load';
import { pic, safe } from './views';

export const mapIcon=`<svg aria-hidden="true" viewBox="0 0 64 60">
  <g stroke="#83421c" stroke-width="2.6" stroke-linejoin="round">
    <path fill="#f5b24b" d="M3 14 21 6 40 13 57 6 62 46 43 55 22 48 3 57Z"/>
    <path fill="#fff0ac" stroke="#fff7cd" stroke-width="1.5" d="M6 16 21 9 40 16 55 10 59 44 43 51 22 45 6 52Z"/>
    <path fill="#edbd65" stroke="none" d="M21 9 40 16 43 51 22 45Z"/>
    <path fill="#4baf75" stroke="#3f9468" d="M7 32 16 20 20 26 27 19 35 31 22 28Z"/>
    <path fill="none" stroke="#a75836" stroke-dasharray="3 3" d="M11 42 Q15 32 24 37 T41 35 L46 26"/>
    <path fill="#fd6a35" d="M44 32Q22 7 45 4Q66 6 44 32Z"/>
    <circle cx="44" cy="14" r="5" fill="#fffdd6" stroke="#b53720"/>
  </g>
</svg>`;

// Pins stay legible on a 20-distance chart. Their tips are the actual
// spawn coordinates, even on a split-level starting platform.
function pin(c:CanvasRenderingContext2D,x:number,y:number,left:boolean) {
  c.save();
  c.translate(x,y);
  c.lineJoin='round';
  c.beginPath();
  c.moveTo(0,0);
  c.bezierCurveTo(-4,-6,-15,-14,-15,-25);
  c.arc(0,-25,15,Math.PI,2*Math.PI);
  c.bezierCurveTo(15,-14,4,-6,0,0);
  c.closePath();
  const light=c.createLinearGradient(0,-40,0,-4);
  light.addColorStop(0,left?'#94fdff':'#ffbe71');
  light.addColorStop(.49,left?'#0cbbee':'#ff4149');
  light.addColorStop(1,left?'#0555ba':'#ba1740');
  c.strokeStyle=left?'#153766':'#801331';
  c.lineWidth=5;c.stroke();
  c.strokeStyle='#fffacc';c.lineWidth=2.25;c.stroke();
  c.fillStyle=light;c.fill();
  c.beginPath();
  c.arc(0,-25,6,0,2*Math.PI);
  c.fillStyle='white';c.fill();
  c.restore();
}

function preview(canvas:HTMLCanvasElement,map:DuelMap,photo:HTMLImageElement) {
  const width=800, scale=width/map.width;
  canvas.width=width*2;
  canvas.height=Math.ceil(540*scale*2);
  const c=canvas.getContext('2d')!;
  c.scale(2,2);
  c.save();
  c.scale(scale,scale);
  drawPanorama(c,map,photo);
  c.restore();
  map.spawns.forEach(({x,y},i)=>pin(c,x*scale,y*scale,i<map.spawns.length/2));
}

export function openDuelAtlas(dialog:HTMLElement, selection?:string) {
  const total=duelMaps.length;
  const firstTeam=duelMaps.findIndex(m=>m.eightOnly);
  dialog.hidden=false;
  dialog.innerHTML=`<section class="duel-atlas" aria-label="竞技地图图鉴" role="dialog" aria-modal="true">
    <header>${mapIcon}<h1>${selection===undefined?'地图图鉴':'选择地图'}</h1><span>1 对 1 / 2 对 2 / 4 对 4　·　随机地图优先真人，指定地图匹配机器人</span></header>
    <button type="button" class="star-close" data-go="dismiss" aria-label="返回竞技场">${pic('ui/close')}</button>
    <nav aria-label="地图列表">
      <div class="da-pools"><button data-pool="all">通用场景</button><button data-pool="team">4 对 4</button></div>
      <div class="da-list">${duelMaps.map((map,i)=>
      `<button data-chart="${i}"${map.id==='21'?' class="da-season"':''}><b>${map.id}</b>${safe(map.name)}${map.eightOnly?'<small>'+map.width/distanceUnit+' 距</small>':''}</button>`).join('')}</div>
    </nav>
    <article>
      <div class="da-heading"><h2></h2><span></span>
        <button class="da-prev" aria-label="上一张地图"></button>
        <b aria-live="polite"></b>
        <button class="da-next" aria-label="下一张地图"></button>
      </div>
      <div class="da-field"><canvas role="img"></canvas><button class="da-load" disabled></button></div>
      ${selection===undefined?`<div class="da-rules">
        <p><b>出生点</b>双方分居两侧，队友在同侧相邻位置随机出生。</p>
        <p><b>地形规则</b>开局随机决定能否破坏地形，固定地形无法挖坑。</p>
      </div>`:`<div class="ct-choose">
        <button class="wood cream" data-go="duel-map">随机地图</button>
        <button class="wood teal" data-go="duel-map" data-select-map>选定地图</button></div>`}
    </article>
  </section>`;
  const panel=dialog.querySelector<HTMLElement>('.duel-atlas')!;
  const buttons=Array.from(panel.querySelectorAll<HTMLElement>('[data-chart]'));
  const canvas=panel.querySelector('canvas')!;
  const load=panel.querySelector<HTMLButtonElement>('.da-load')!;
  let index=0,version=0;
  async function choose(i:number) {
    index=(i+total)%total;
    const request=++version;
    const map=duelMaps[index]!;
    const select=panel.querySelector<HTMLButtonElement>('[data-select-map]');
    if(select) {
      select.dataset.go='duel-map:'+map.id;
      select.textContent=map.eightOnly?'选定并切至 4 对 4':'选定地图';
    }
    panel.querySelector('.da-list')!.classList.toggle('da-team',!!map.eightOnly);
    panel.querySelector('[data-pool=all]')!.setAttribute('aria-pressed',String(!map.eightOnly));
    panel.querySelector('[data-pool=team]')!.setAttribute('aria-pressed',String(!!map.eightOnly));
    buttons.forEach((button,n)=>{
      button.hidden=!!duelMaps[n]!.eightOnly!==!!map.eightOnly;
      button.setAttribute('aria-pressed',String(n===index));
    });
    const active=buttons[index]!, list=active.parentElement!;
    const offset=active.offsetTop-list.scrollTop;
    if(offset<0) list.scrollTop=active.offsetTop;
    if(offset+active.offsetHeight>list.clientHeight) list.scrollTop=active.offsetTop+active.offsetHeight-list.clientHeight;
    panel.querySelector('h2')!.textContent=map.name+(map.eightOnly?' · 仅 4 对 4':'');
    panel.querySelector('.da-heading span')!.textContent=map.width/distanceUnit+' 距';
    panel.querySelector('.da-heading b')!.textContent=map.id+' / '+total;
    canvas.setAttribute('aria-label',map.name+'全景，左右各有两个出生点');
    canvas.hidden=true;
    load.hidden=false;
    load.disabled=true;
    load.textContent='正在展开地图…';
    const photo=canvasImage(map.sky);
    try {
      await photo.decode();
    } catch {
      if(request===version) {
        load.disabled=false;
        load.textContent='地图加载失败，点此重试';
      }
      return;
    }
    if(request!==version || !panel.isConnected) return;
    preview(canvas,map,photo);
    canvas.parentElement!.style.setProperty('--sky',`url("${photo.src}")`);
    canvas.hidden=false;
    load.hidden=true;
  }
  panel.querySelector('[data-pool=all]')!.addEventListener('click',()=>void choose(0));
  panel.querySelector('[data-pool=team]')!.addEventListener('click',()=>void choose(firstTeam));
  buttons.forEach((button,i)=>button.addEventListener('click',()=>void choose(i)));
  panel.querySelector('.da-prev')!.addEventListener('click',()=>void choose(index-1));
  panel.querySelector('.da-next')!.addEventListener('click',()=>void choose(index+1));
  load.addEventListener('click',()=>void choose(index));
  void choose(Math.max(0,duelMaps.findIndex(m=>m.id===selection)));
}
