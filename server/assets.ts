import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {artPath,type ArtIndex} from '../shared/resources';

function artOrigin(value:string) {
  if (!value) return '';
  const url=new URL(value);
  if (!/^https?:$/.test(url.protocol) || url.username || url.password ||
      url.pathname!=='/' || url.search || url.hash) throw Error('MOSS_ART_URL 只接受 HTTP(S) 源站地址');
  return url.origin;
}

/** Snapshot the release at startup so the CSS, JS and mini game all see one version. */
export function resourceRelease(root:string,override?:string) {
  const path=join(root,'art-manifest.json');
  const manifest:ArtIndex=existsSync(path) ? JSON.parse(readFileSync(path,'utf8')) :
    {origin:'',revision:'local',files:{}};
  manifest.origin=artOrigin(override??manifest.origin);
  const split=!!manifest.origin || manifest.revision!=='local';
  const cache=new Map<string,{stamp:number;data:Buffer;etag:string}>();
  function publicText(file:string,stamp:number) {
    if(!split || !/\.(html|css)$/.test(file))return;
    const old=cache.get(file);
    if(old && old.stamp===stamp)return old;
    const text=readFileSync(file,'utf8')
      .replace(/\/game-art\/([a-z0-9_./-]+\.(?:webp|json))/gi,(_,key)=>artPath(manifest,key))
      .replace('<head>', '<head><script src="/art-config.js"></script>');
    const data=Buffer.from(text);
    const etag='"'+createHash('sha256').update(data).digest('hex')+'"';
    const entry={data,etag,stamp};
    cache.set(file,entry);
    return entry;
  }
  return {manifest,publicText,bootstrap:'globalThis.__starArt='+JSON.stringify(manifest).replace(/</g,'\\u003c')+';'};
}
