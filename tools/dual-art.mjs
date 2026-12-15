import {createHash} from 'node:crypto';
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import path from 'node:path';

const hash = bytes => createHash('sha256').update(bytes).digest('hex').slice(0,16);

// The delivery tree contains data only. A stable logical file ID is shared by
// both clients while changes to a different outfit never invalidate this URL.
export async function publishArt(source,target) {
  const files={};
  async function visit(dir) {
    await mkdir(path.join(target,dir),{recursive:true});
    const entries=await readdir(path.join(source,dir),{withFileTypes:true});
    for (const entry of entries.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)) {
      const id=path.posix.join(dir,entry.name);
      if(entry.isDirectory()) {await visit(id);continue;}
      if(!entry.isFile() || !/\.(json|webp)$/.test(id) || id==='entrance.webp') continue;
      if(!/^[\w.-]+(?:\/[\w.-]+)*$/.test(id))throw Error('非法资源名 '+id);
      const bytes=await readFile(path.join(source,id));
      const digest=files[id]=hash(bytes);
      const versioned=id.replace(/\.(webp|json)$/,'.'+digest+'.$1');
      await writeFile(path.join(target,versioned),bytes);
    }
  }
  await visit('');
  return {revision:hash(JSON.stringify(files)),files};
}
