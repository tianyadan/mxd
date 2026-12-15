// Local counterpart of the isolated static file service. Public root contains
// data only. No game sessions, uploaded executables, SQLite or directory index.
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat,realpath} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

export function artServer(dir){
  const root=resolve(dir);
  return createServer(async(req,res)=>{
    res.setHeader('Access-Control-Allow-Origin','*');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Star-Source','assets');
    if(req.url==='/healthz'){res.writeHead(204).end();return;}
    const route=req.url.split('?')[0];
    if(!['GET','HEAD'].includes(req.method) || !/^\/game-art\/(?:[\w-]+\/)*[\w.-]+\.[\da-f]{16}\.(webp|json)$/.test(route)){
      res.writeHead(404).end();return;
    }
    const target=resolve(root,'.'+route);
    try{
      if(!target.startsWith(root+sep)||await realpath(target)!==target)throw Error();
      const f=await stat(target);
      if(!f.isFile())throw Error();
      res.writeHead(200,{'Content-Type':route.endsWith('.webp')?'image/webp':'application/json',
        'Content-Length':f.size,'Cache-Control':'public,max-age=31536000,immutable'});
      if(req.method==='HEAD')res.end();
      else createReadStream(target).on('error',()=>res.destroy()).pipe(res);
    }catch{res.writeHead(404).end();}
  });
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const root=fileURLToPath(new URL('./public',import.meta.url));
  const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||18082);
  artServer(root).listen(port,host,()=>console.log('星轨序章 · 美术资源',host,port));
}
