import {buildUI,checkAdapter} from './build-ui.mjs';
import {build} from 'esbuild';
import {mkdir,mkdtemp,cp,writeFile,readFile,chmod,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {packageCamp} from './package-camp.mjs';
import {publishArt} from './dual-art.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const json=async(file,data)=>writeFile(file,JSON.stringify(data,null,2)+'\n');
function origin(value) {
  const url=new URL(value);
  if(!/^https?:$/.test(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)
    throw Error('服务地址只允许 http(s)://主机[:端口]');
  return url.origin;
}

async function miniGame(out) {
  const apiOrigin=origin(process.env.MOSS_API_URL||'http://127.0.0.1:18081');
  const appid=process.env.WX_APPID||'touristappid';
  if(appid!=='touristappid' && !/^wx[\da-f]{16}$/i.test(appid))throw Error('请检查 WX_APPID');
  await mkdir(out,{recursive:true});
  if(onlyWX)await buildUI(out);
  else await cp(join(root,'dist/game-ui.js'),join(out,'game-ui.js'));
  const adapter=await build({
    absWorkingDir:root,metafile:true,
    entryPoints:[join(root,'wechat/main.ts')],outfile:join(out,'game.js'),tsconfig:join(root,'tsconfig.check.json'),
    platform:'neutral',mainFields:['module','main'],target:'es2019',bundle:true,minify:true,format:'cjs',
    external:['./config.js','./game-ui.js'],
  });
  checkAdapter(adapter,'wechat');
  await writeFile(join(out,'config.js'),"// 接口地址指向与 H5 相同的服务。美术地址留空时跟随服务端。\nmodule.exports = "+
    JSON.stringify({apiOrigin,artOrigin:''},null,2)+';\n');
  await json(join(out,'project.config.json'),{
    appid,compileType:'game',projectname:'Star-Prologue',description:'星轨序章 · 联机内测',
    setting:{es6:false,minified:false,urlCheck:apiOrigin.startsWith('https:')},
  });
  await json(join(out,'game.json'),{deviceOrientation:'landscape',showStatusBar:false,
    networkTimeout:{request:12000,connectSocket:12000,downloadFile:20000}});
}

await mkdir(join(root,'build'),{recursive:true});
const onlyWX=process.argv.includes('--wechat');
const dest=await mkdtemp(join(root,'build',onlyWX?'Wechat-':'Dual-'));
await miniGame(join(dest,'wechat'));
if(!onlyWX){
  const game=join(dest,'game'),art=join(dest,'art');
  await packageCamp(game,true);
  const source=await publishArt(join(root,'dist/game-art'),join(art,'public/game-art'));
  const manifest={origin:origin(process.env.MOSS_ART_URL||'http://127.0.0.1:18082'),...source};
  await writeFile(join(game,'dist','art-manifest.json'),JSON.stringify(manifest));
  await cp(join(root,'tools/serve-art.mjs'),join(art,'serve-art.mjs'));
  for(const folder of ['game','art'])await cp(join(root,'deploy',folder+'.yaml'),join(dest,folder,'compose.yaml'));
  await cp(join(root,'docs/dual-client.md'),join(dest,'README.md'));
  const compose=join(game,'compose.yaml');
  await writeFile(compose,(await readFile(compose,'utf8')).replace('http://127.0.0.1:18082',manifest.origin));
  console.log('美术版本',source.revision,'文件数',Object.keys(source.files).length);
}
// Generated public releases can be mounted read-only by a non-root runtime.
async function normalize(dir){
  await chmod(dir,0o755);
  for(const f of await readdir(dir,{withFileTypes:true})){
    const path=join(dir,f.name);
    if(f.isDirectory())await normalize(path);
    else if(f.isFile())await chmod(path,f.name==='start.sh'?0o755:0o644);
  }
}
await normalize(dest);
console.log('输出目录',dest);
