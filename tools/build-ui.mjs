import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
export async function buildUI(out) {
  const license=await readFile(join(root,'node_modules/@esotericsoftware/spine-core/LICENSE'),'utf8');
  const result=await build({
    absWorkingDir:root,entryPoints:['client/main.ts'],outfile:join(out,'game-ui.js'),
    tsconfig:'tsconfig.check.json',platform:'neutral',mainFields:['module','main'],
    target:'es2019',bundle:true,minify:true,format:'iife',globalName:'StarGame',metafile:true,
    banner:{js:'/*!\n'+license+'*/'},
    footer:{js:'if(typeof module!=="undefined") module.exports=StarGame;'}
  });
  for(const id in result.metafile.inputs){
    if(id.startsWith('wechat/')||id==='web/main.ts'||id==='web/transport.ts')
      throw Error('共享界面不能引用平台入口 '+id);
  }
}

// Platform shims can translate input and networking, but must not bundle
// another copy of a scene or link back to a platform-specific scene.
export function checkAdapter(result,platform){
  const allowed=new Set([platform+'/main.ts',platform+'/transport.ts']);
  if(platform==='web'){allowed.add('web/metrics.ts');allowed.add('web/preferences.ts');}
  for(const path of Object.keys(result.metafile.inputs)){
    const id=path.replaceAll('\\','/');
    if(id.startsWith('client/') || (/^(web|wechat)\//.test(id) && !allowed.has(id))){
      throw Error(platform+' 入口只能加载平台适配代码。请把共享逻辑放到 client/。发现 '+id);
    }
  }
}
