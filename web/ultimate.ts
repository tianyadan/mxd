import type {Player} from '../assets/scripts/online/arena';
import {drawAvatar} from './avatar';
import {drawUltimate} from '../client/ultimate';
export {rageAura} from '../client/ultimate';

export function paintUltimate(canvas:HTMLCanvasElement,p:Player,t:number,get:(key:string)=>HTMLImageElement,reduced:boolean) {
  const c=canvas.getContext('2d')!;
  c.clearRect(0,0,canvas.width,canvas.height);
  drawUltimate(c,p,t,get,reduced,drawAvatar);
}
