import {artFile} from './resources';
import type { Look, Gender } from '../assets/scripts/online/look';
import type { Pose } from './avatar-art';
import type { StarterRig } from './starter-2d';

export type StarterFit = {
  suit:Gender;
  head:boolean;
  top:boolean;
  bottom:boolean;
  shoes:boolean;
  key:string;
};

// Use the existing intrinsic slot ids. Saving an outfit still goes through
// normal ownership checks. A new hat or coat doesn't replace the wearer.
export function starterFit(o:Look,pose:Pose):StarterFit | undefined {
  const suit = o.frontHair==='00' || o.backHair==='00' || o.top==='00' ||
    o.shoes==='00' || o.bottom==='00' ? 'female' : 'male';
  const style = suit==='male' ? '01' : '00';
  const head = o.frontHair===style && o.backHair===style && o.hairColor==='01' &&
    o.faceType===(suit==='male'?'02':'01');
  const singles = pose!=='face' && !o.dress;
  const top = singles && o.top===style;
  const bottom = singles && o.bottom===style;
  const shoes = pose!=='face' && o.shoes===style;
  if (o.skin!=='01' || !(head || top || bottom || shoes)) return;
  // The prone artwork is a side view. Retain the existing mixed-outfit
  // battle renderer whenever a garment in this pose has been replaced.
  const mixed = pose==='prone' && !(top && bottom && shoes);
  if (mixed && !head) return;
  return {suit,head,top:top&&!mixed,bottom:bottom&&!mixed,shoes:shoes&&!mixed,key:'starter-2d-'+suit};
}

const rigs = new Map<string,StarterRig>();

export async function loadRig(key:string) {
  if (!key.startsWith('starter-2d-') || rigs.has(key)) return;
  const src = '/starter-2d/runtime.js';
  const [lib, response]: [typeof import('./starter-2d'), Response] = await Promise.all([
    import(src), fetch(artFile('doll/'+key+'.json')),
  ]);
  if (!response.ok) throw Error('无法读取新手角色骨骼');
  rigs.set(key,new lib.StarterRig(await response.json()));
}

export const findRig = (key:string) => rigs.get(key);
